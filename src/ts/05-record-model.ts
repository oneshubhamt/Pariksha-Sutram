/* =========================================================================
 * 05. PRIVATE IMMUTABLE STATE PROJECTION & PER-RECORD LWW MODEL (DOM-FREE)
 * ========================================================================= */
import {
  cloneCustomProfile,
  cloneErrorEntry,
  deepFreeze,
  nullProtoRecord
} from './02a-utils-pure';
import {
  encodeSnapshot,
  initialState,
  isNewerRecord,
  isValidRecord
} from './04-schema';
import type {
  CheckRecord,
  CustomProfileRecord,
  ErrorRecord,
  NoteRecord,
  PackModeRecord,
  PlaybookState,
  RecordFilterFn,
  RecordKey,
  RecordModelApi,
  RecordValueFor,
  StoredRecord
} from './types/index';

function isPackModeRecord(r: StoredRecord): r is PackModeRecord {
  return r.key.startsWith('pref:mode:');
}

function isCheckRecord(r: StoredRecord): r is CheckRecord {
  return r.key.startsWith('check:');
}

function isNoteRecord(r: StoredRecord): r is NoteRecord {
  return r.key.startsWith('note:');
}

function isCustomProfileRecord(r: StoredRecord): r is CustomProfileRecord {
  return r.key.startsWith('profile:');
}

function isErrorRecord(r: StoredRecord): r is ErrorRecord {
  return r.key.startsWith('error:');
}

export function createRecordModel(writer: string): RecordModelApi {
  const defaults = initialState();
  let state: PlaybookState = Object.freeze({
    ...defaults,
    packModes: Object.freeze(defaults.packModes),
    checklist: Object.freeze(defaults.checklist),
    notes: Object.freeze(defaults.notes),
    errors: Object.freeze(defaults.errors),
    customProfiles: Object.freeze(defaults.customProfiles)
  });
  const records = new Map<RecordKey, StoredRecord>();
  let clock = 0;
  let serial = 0;

  function applyRecord(raw: unknown): boolean {
    if (!isValidRecord(raw) || !isNewerRecord(raw, records.get(raw.key))) return false;
    clock = Math.max(clock, raw.time);

    if (raw.key === 'pref:theme') {
      records.set(raw.key, Object.freeze({ ...raw }));
      state = Object.freeze({ ...state, theme: raw.value });
      return true;
    }
    if (raw.key === 'pref:activeProfile') {
      records.set(raw.key, Object.freeze({ ...raw }));
      state = Object.freeze({ ...state, activeProfile: raw.value });
      return true;
    }
    if (raw.key === 'pref:varcOrder') {
      records.set(raw.key, Object.freeze({ ...raw }));
      state = Object.freeze({ ...state, varcOrder: raw.value });
      return true;
    }
    if (raw.key === 'pref:xatOrder') {
      records.set(raw.key, Object.freeze({ ...raw }));
      state = Object.freeze({ ...state, xatOrder: raw.value });
      return true;
    }
    if (isPackModeRecord(raw)) {
      records.set(raw.key, Object.freeze({ ...raw }));
      const packModes = nullProtoRecord(state.packModes);
      packModes[raw.key.slice(10)] = raw.value;
      state = Object.freeze({ ...state, packModes: Object.freeze(packModes) });
      return true;
    }
    if (isCheckRecord(raw)) {
      records.set(raw.key, Object.freeze({ ...raw }));
      const checklist = nullProtoRecord(state.checklist);
      checklist[raw.key.slice(6)] = raw.value;
      state = Object.freeze({ ...state, checklist: Object.freeze(checklist) });
      return true;
    }
    if (isNoteRecord(raw)) {
      records.set(raw.key, Object.freeze({ ...raw }));
      const notes = nullProtoRecord(state.notes);
      notes[raw.key.slice(5)] = raw.value;
      state = Object.freeze({ ...state, notes: Object.freeze(notes) });
      return true;
    }
    if (isCustomProfileRecord(raw)) {
      const value = raw.value === null ? null : deepFreeze(cloneCustomProfile(raw.value));
      records.set(raw.key, Object.freeze({ ...raw, value }));
      const id = raw.key.slice(8);
      const customProfiles = nullProtoRecord(state.customProfiles);
      if (value === null) delete customProfiles[id];
      else customProfiles[id] = value;
      state = Object.freeze({ ...state, customProfiles: Object.freeze(customProfiles) });
      return true;
    }
    if (isErrorRecord(raw)) {
      const value = raw.value === null ? null : Object.freeze(cloneErrorEntry(raw.value));
      records.set(raw.key, Object.freeze({ ...raw, value }));
      const id = raw.key.slice(6);
      const errors = nullProtoRecord(state.errors);
      if (value === null) delete errors[id];
      else errors[id] = value;
      state = Object.freeze({ ...state, errors: Object.freeze(errors) });
      return true;
    }
    return false;
  }

  function createRecord<K extends RecordKey>(key: K, value: RecordValueFor<K>): StoredRecord {
    const candidate: unknown = {
      key,
      value,
      time: Math.max(Date.now(), clock + 1),
      seq: ++serial,
      writer
    };
    if (!isValidRecord(candidate)) {
      throw new Error(`Invalid record: ${key}`);
    }
    return candidate;
  }

  function view(): PlaybookState {
    return state;
  }

  function getRecord(key: RecordKey): StoredRecord | undefined {
    return records.get(key);
  }

  function recordTime(key: RecordKey): number {
    return records.get(key)?.time ?? 0;
  }

  function allRecords(): StoredRecord[] {
    return Array.from(records.values());
  }

  function safeSnapshot(filterFn?: RecordFilterFn): string {
    const list = filterFn ? allRecords().filter(filterFn) : allRecords();
    return encodeSnapshot(list);
  }

  return Object.freeze({
    view,
    getRecord,
    recordTime,
    allRecords,
    safeSnapshot,
    createRecord,
    applyRecord
  });
}
