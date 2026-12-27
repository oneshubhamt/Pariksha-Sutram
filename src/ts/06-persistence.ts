/* =========================================================================
 * 06. INDEXEDDB TRANSPORT, BOUNDED EMERGENCY JOURNAL & RECONCILIATION
 * ========================================================================= */
import {
  DB_NAME,
  DB_VERSION,
  IDB_OPEN_TIMEOUT_MS,
  IDB_READ_TIMEOUT_MS,
  IDB_STORE,
  IDB_WRITE_TIMEOUT_MS,
  JOURNAL_LIMIT_BYTES,
  JOURNAL_PREFIX
} from './01-constants';
import { uid } from './02a-utils-pure';
import { isNewerRecord, isValidRecord, makeSnapshot, readSnapshot } from './04-schema';
import { createRecordModel } from './05-record-model';
import type {
  PersistenceApi,
  PersistenceCallbacks,
  RecordKey,
  RecordValueFor,
  RecoveredJournalEntry,
  StoredRecord
} from './types/index';

export function createPersistence({
  onStatus,
  onReconcile,
  readEmbedded
}: PersistenceCallbacks): PersistenceApi {
  const writer = uid();
  const model = createRecordModel(writer);

  let journalKey: string | null = null;
  let journalRaw: string | null = null;
  let journalSerial = 0;
  const pending = new Map<RecordKey, StoredRecord>();
  let db: IDBDatabase | null = null;
  let saving = false;
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  let recoveredKeys: RecoveredJournalEntry[] = [];
  let journalOK = true;

  function reportStorage(message: string): void {
    onStatus(message, Boolean(db));
  }

  function writeJournal(): boolean {
    try {
      if (!pending.size) {
        if (journalKey) localStorage.removeItem(journalKey);
        journalKey = null;
        journalRaw = null;
        journalOK = true;
        return true;
      }
      const raw = JSON.stringify(makeSnapshot(pending.values()));
      if (raw.length * 2 > JOURNAL_LIMIT_BYTES) {
        throw new Error('Emergency journal limit exceeded');
      }
      if (journalKey && raw === journalRaw && localStorage.getItem(journalKey) === raw) {
        journalOK = true;
        return true;
      }
      const nextKey = `${JOURNAL_PREFIX}${writer}:${++journalSerial}`;
      localStorage.setItem(nextKey, raw);
      const previous = journalKey;
      journalKey = nextKey;
      journalRaw = raw;
      journalOK = true;
      if (previous) {
        try { localStorage.removeItem(previous); } catch { /* ignore */ }
      }
      return true;
    } catch (err: unknown) {
      journalOK = false;
      console.warn('Emergency journal unavailable:', err);
      return false;
    }
  }

  function stage(record: StoredRecord): void {
    if (model.applyRecord(record)) {
      const canonical = model.getRecord(record.key);
      if (canonical) pending.set(canonical.key, canonical);
    }
  }

  function mergeDurable(raw: unknown): boolean {
    if (!isValidRecord(raw)) return false;
    const dirty = pending.get(raw.key);
    if (dirty && !isNewerRecord(dirty, raw)) {
      pending.delete(raw.key);
    }
    return model.applyRecord(raw);
  }

  function recoverJournals(): void {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(JOURNAL_PREFIX)) keys.push(key);
      }
      for (const key of keys) {
        try {
          const raw = localStorage.getItem(key);
          if (!raw || raw.length * 2 > JOURNAL_LIMIT_BYTES) continue;
          readSnapshot(raw).forEach(stage);
          if (!recoveredKeys.some((item) => item.key === key)) {
            recoveredKeys.push({ key, raw });
          }
        } catch (err: unknown) {
          console.warn('Unreadable recovery journal retained:', err);
        }
      }
    } catch (err: unknown) {
      journalOK = false;
      console.warn('Journal recovery unavailable:', err);
    }
  }

  function openDatabase(): Promise<IDBDatabase> {
    return new Promise<IDBDatabase>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        settled = true;
        reject(new Error('IndexedDB open timeout'));
      }, IDB_OPEN_TIMEOUT_MS);

      const finishResolve = (database: IDBDatabase): void => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(database);
        }
      };
      const finishReject = (reason: unknown): void => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(reason);
        }
      };

      try {
        const idbFactory: IDBFactory | undefined = globalThis.indexedDB;
        if (!idbFactory) {
          finishReject(new Error('IndexedDB unavailable'));
          return;
        }
        const req = idbFactory.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(IDB_STORE)) {
            req.result.createObjectStore(IDB_STORE, { keyPath: 'key' });
          }
        };
        req.onerror = () => finishReject(req.error);
        req.onblocked = () => finishReject(new Error('IndexedDB upgrade blocked'));
        req.onsuccess = () => {
          if (settled) {
            req.result.close();
            return;
          }
          finishResolve(req.result);
        };
      } catch (err: unknown) {
        finishReject(err);
      }
    });
  }

  function readDatabase(database: IDBDatabase): Promise<unknown[]> {
    return new Promise<unknown[]>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      const timer = setTimeout(() => {
        try { tx.abort(); } catch { /* ignore */ }
        reject(new Error('Read timed out'));
      }, IDB_READ_TIMEOUT_MS);
      tx.oncomplete = () => {
        clearTimeout(timer);
        resolve(Array.isArray(req.result) ? req.result : []);
      };
      tx.onabort = tx.onerror = () => {
        clearTimeout(timer);
        reject(tx.error || req.error || new Error('Read failed'));
      };
    });
  }

  function writeDatabase(database: IDBDatabase, batch: readonly StoredRecord[]): Promise<StoredRecord[]> {
    return new Promise<StoredRecord[]>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const winners: StoredRecord[] = [];
      const timer = setTimeout(() => {
        try { tx.abort(); } catch { /* ignore */ }
        reject(new Error('Write timed out'));
      }, IDB_WRITE_TIMEOUT_MS);
      tx.oncomplete = () => {
        clearTimeout(timer);
        resolve(winners);
      };
      tx.onabort = tx.onerror = () => {
        clearTimeout(timer);
        reject(tx.error || new Error('Write failed'));
      };
      for (const r of batch) {
        const req = store.get(r.key);
        req.onsuccess = () => {
          const existing: unknown = req.result;
          if (!isValidRecord(existing) || isNewerRecord(r, existing)) {
            store.put(r);
            winners.push(r);
          } else {
            winners.push(existing);
          }
        };
      }
    });
  }

  function closeDatabase(): void {
    if (db) db.close();
    db = null;
  }

  async function flushPending(): Promise<void> {
    const database = db;
    if (saving || !database || (!pending.size && !recoveredKeys.length)) return;
    saving = true;
    const batch = Array.from(pending.values());
    try {
      const winners = batch.length ? await writeDatabase(database, batch) : [];
      let changed = false;
      for (const r of winners) changed = mergeDurable(r) || changed;
      for (const r of batch) {
        if (pending.get(r.key) === r) pending.delete(r.key);
      }
      if (changed) onReconcile('Updated from another tab');
      for (const item of recoveredKeys) {
        try {
          if (localStorage.getItem(item.key) === item.raw) {
            localStorage.removeItem(item.key);
          }
        } catch { /* ignore */ }
      }
      recoveredKeys = [];
      writeJournal();
      reportStorage(
        pending.size
          ? (journalOK ? 'Saving…' : 'Saving — keep this page open')
          : 'Saved'
      );
    } catch (err: unknown) {
      console.warn('IndexedDB write failed:', err);
      closeDatabase();
      writeJournal();
      reportStorage(
        journalOK
          ? 'Temporary save only — download HTML for a backup'
          : 'Not saved — download HTML now'
      );
    } finally {
      saving = false;
      if (db && pending.size) scheduleSave(0);
    }
  }

  function scheduleSave(delay = 0): void {
    if (saveTimer !== null && delay > 0) return;
    if (saveTimer !== null) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      void flushPending();
    }, delay);
  }

  function setRecord<K extends RecordKey>(
    key: K,
    value: RecordValueFor<K>,
    delay = 0
  ): void {
    const record = model.createRecord(key, value);
    stage(record);
    writeJournal();
    reportStorage(
      db
        ? (journalOK ? 'Saving…' : 'Saving — keep this page open')
        : (journalOK
            ? 'Temporary save only — download HTML for a backup'
            : 'Not saved — download HTML now')
    );
    if (db) scheduleSave(delay);
  }

  async function loadState(): Promise<void> {
    try {
      const opened = await openDatabase();
      db = opened;
      opened.onversionchange = () => {
        closeDatabase();
        writeJournal();
        reportStorage('Saving interrupted — reload or download HTML');
      };
      opened.onclose = () => {
        db = null;
        reportStorage('Saving interrupted — reload or download HTML');
      };
      const existing = await readDatabase(opened);
      existing.forEach(mergeDurable);
    } catch (err: unknown) {
      console.warn('IndexedDB unavailable:', err);
      closeDatabase();
    }
    try {
      readSnapshot(readEmbedded()).forEach(stage);
    } catch (err: unknown) {
      console.warn('Embedded recovery snapshot unavailable:', err);
    }
    recoverJournals();
    if (pending.size || journalKey) writeJournal();
    if (db) {
      await flushPending();
      if (db && !pending.size) reportStorage('Saved');
    } else {
      reportStorage(
        journalOK
          ? 'Temporary save only — download HTML for a backup'
          : 'Saving unavailable — download HTML now'
      );
    }
  }

  async function reconcileDatabase(): Promise<boolean> {
    const database = db;
    if (!database) return false;
    try {
      let changed = false;
      for (const r of await readDatabase(database)) {
        changed = mergeDurable(r) || changed;
      }
      if (pending.size || journalKey) writeJournal();
      if (changed) onReconcile();
      return true;
    } catch (err: unknown) {
      console.warn('Could not refresh IndexedDB:', err);
      return false;
    }
  }

  function isOpen(): boolean {
    return Boolean(db);
  }

  function isSaving(): boolean {
    return saving;
  }

  function bindLifecycle(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && pending.size) {
        writeJournal();
        void flushPending();
      }
    });
    window.addEventListener('pagehide', () => {
      if (pending.size) {
        writeJournal();
        void flushPending();
      }
    });
    window.addEventListener('beforeunload', (event) => {
      if (pending.size && !journalOK) {
        event.preventDefault();
        event.returnValue = '';
      }
    });
  }

  return Object.freeze({
    view: model.view,
    recordTime: model.recordTime,
    safeSnapshot: model.safeSnapshot,
    setRecord,
    loadState,
    reconcileDatabase,
    flushPending,
    isOpen,
    isSaving,
    bindLifecycle
  });
}
