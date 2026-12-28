/**
 * Exam Playbook — Behavioral Suite 03: Persistence, Cross-Tab Reconciliation & Emergency Journal Recovery
 */
import type { IsoDateKey } from '../../src/ts/types/index.ts';
import type { RegisterSuiteFn } from '../types.ts';

export const registerSuite: RegisterSuiteFn = ({ test, assert, createSandbox }) => {
  test('03a. Persists to IndexedDB, retires dirty emergency journal on commit, and hydrates across reload', async () => {
    const sb1 = createSandbox();
    const statuses: string[] = [];
    const p1 = sb1.PB.createPersistence({
      onStatus: (msg) => statuses.push(msg),
      onReconcile: () => undefined,
      readEmbedded: () => '{"schemaVersion":3,"records":[]}'
    });

    await p1.loadState();
    assert.equal(p1.isOpen(), true);
    assert.equal(statuses[statuses.length - 1], 'Saved');

    p1.setRecord('pref:theme', 'dark');
    // Debounced note write must journal to localStorage immediately before the timer fires
    p1.setRecord('note:xat:varc', 'Watch poem tone', 200);
    assert.equal(sb1.ls.store.size, 1);
    assert.equal(sb1.idb.getAllRecords().length, 0, 'Debounced write must not have committed to IDB yet');
    const rawJournal = Array.from(sb1.ls.store.values())[0] ?? '';
    assert.ok(rawJournal.includes('Watch poem tone'), 'Note must be journaled immediately pre-debounce');
    const [dirtyKey] = Array.from(sb1.ls.store.keys());
    assert.ok(dirtyKey && dirtyKey.startsWith(sb1.PB.JOURNAL_PREFIX));

    p1.setRecord('check:xat:xat-clock-cap', true);
    assert.equal(sb1.ls.store.size, 1);
    const [nextKey] = Array.from(sb1.ls.store.keys());
    assert.notEqual(nextKey, dirtyKey);

    await sb1.flushTimers();
    assert.equal(sb1.ls.store.size, 0, 'Committed records must retire the emergency journal');
    assert.equal(sb1.idb.getAllRecords().length, 3);

    const sb2 = createSandbox({ sharedIdb: sb1.idb });
    const p2 = sb2.PB.createPersistence({
      onStatus: () => undefined,
      onReconcile: () => undefined,
      readEmbedded: () => '{"schemaVersion":3,"records":[]}'
    });
    await p2.loadState();
    assert.equal(p2.view().theme, 'dark');
    assert.equal(p2.view().notes['xat:varc'], 'Watch poem tone');
    assert.equal(p2.view().checklist['xat:xat-clock-cap'], true);
  });

  test('03b. Cross-tab LWW reconciliation merges independent writes & tombstones protect against stale exports', async () => {
    const sbA = createSandbox();
    const sbB = createSandbox({ sharedIdb: sbA.idb });
    const reconcileMsgs: Array<string | undefined> = [];

    const pA = sbA.PB.createPersistence({
      onStatus: () => undefined,
      onReconcile: (msg) => reconcileMsgs.push(msg),
      readEmbedded: () => '{"schemaVersion":3,"records":[]}'
    });
    const pB = sbB.PB.createPersistence({
      onStatus: () => undefined,
      onReconcile: () => undefined,
      readEmbedded: () => '{"schemaVersion":3,"records":[]}'
    });
    await pA.loadState();
    await pB.loadState();

    pA.setRecord('error:err-1', {
      profile: 'xat',
      date: sbA.PB.brandId<IsoDateKey>('2026-12-27'),
      section: 'DM',
      category: 'Selection',
      status: 'open',
      reference: 'M1',
      cause: 'Rushed',
      correction: 'Slow down',
      marks: 1,
      minutes: 2
    });
    await sbA.flushTimers();
    const staleExport = pA.safeSnapshot();

    await pB.reconcileDatabase();
    pB.setRecord('note:xat:qa', 'Check DS 0/negatives');
    pB.setRecord('error:err-1', null);
    await sbB.flushTimers();

    assert.equal(await pA.reconcileDatabase(), true);
    assert.equal(pA.view().notes['xat:qa'], 'Check DS 0/negatives');
    assert.equal(pA.view().errors['err-1'], undefined);
    assert.ok(reconcileMsgs.length >= 1);

    const sbC = createSandbox({ sharedIdb: sbA.idb, embeddedSnapshot: staleExport });
    const pC = sbC.PB.createPersistence({
      onStatus: () => undefined,
      onReconcile: () => undefined,
      readEmbedded: () => staleExport
    });
    await pC.loadState();
    assert.equal(pC.view().errors['err-1'], undefined);

    // Concurrent un-reconciled writes on independent keys from two tabs must both survive
    pA.setRecord('note:xat:varc', 'Tab A concurrent note');
    pB.setRecord('note:xat:dilr', 'Tab B concurrent note');
    await sbA.flushTimers();
    await sbB.flushTimers();
    await pA.reconcileDatabase();
    await pB.reconcileDatabase();
    assert.equal(pA.view().notes['xat:varc'], 'Tab A concurrent note');
    assert.equal(pA.view().notes['xat:dilr'], 'Tab B concurrent note');
    assert.equal(pB.view().notes['xat:varc'], 'Tab A concurrent note');
    assert.equal(pB.view().notes['xat:dilr'], 'Tab B concurrent note');
  });

  test('03c. Emergency journal fallback when IDB unavailable, replay on recovery & aborted write retention', async () => {
    const sbOffline = createSandbox({ idbEnabled: false });
    const statuses: string[] = [];
    const pOff = sbOffline.PB.createPersistence({
      onStatus: (m) => statuses.push(m),
      onReconcile: () => undefined,
      readEmbedded: () => '{"schemaVersion":3,"records":[]}'
    });
    await pOff.loadState();
    assert.equal(pOff.isOpen(), false);
    assert.equal(statuses[statuses.length - 1], 'Temporary save only — download HTML for a backup');

    pOff.setRecord('note:xat:overview', 'Recovered from journal');
    assert.equal(sbOffline.ls.store.size, 1);

    const sbOnline = createSandbox({ sharedStorage: sbOffline.ls, idbEnabled: true });
    const pOn = sbOnline.PB.createPersistence({
      onStatus: () => undefined,
      onReconcile: () => undefined,
      readEmbedded: () => '{"schemaVersion":3,"records":[]}'
    });
    await pOn.loadState();
    assert.equal(pOn.view().notes['xat:overview'], 'Recovered from journal');
    assert.equal(sbOnline.ls.store.size, 0, 'Recovered journal key must be cleaned up after durable commit');
    assert.equal(sbOnline.idb.getAllRecords().length, 1);

    sbOnline.idb.abortNextWrite = true;
    pOn.setRecord('pref:xatOrder', 'quant');
    await sbOnline.flushTimers();
    assert.equal(pOn.isOpen(), false);
    assert.equal(pOn.view().xatOrder, 'quant');
    assert.equal(sbOnline.ls.store.size, 1);

    await pOn.loadState();
    assert.equal(pOn.isOpen(), true);
    assert.equal(sbOnline.ls.store.size, 0);
    assert.ok(sbOnline.idb.getAllRecords().some((r) => {
      if (!r || typeof r !== 'object' || !('key' in r) || !('value' in r)) return false;
      const rec = r as { readonly key: unknown; readonly value: unknown };
      return rec.key === 'pref:xatOrder' && rec.value === 'quant';
    }));
  });

  test('03d. Oversized journal (>64 KiB) & total storage outage retain in-memory data and report warning', async () => {
    const sb = createSandbox({ idbEnabled: false });
    const statuses: string[] = [];
    const p = sb.PB.createPersistence({
      onStatus: (m) => statuses.push(m),
      onReconcile: () => undefined,
      readEmbedded: () => '{"schemaVersion":3,"records":[]}'
    });
    await p.loadState();
    const bigNote = 'x'.repeat(24000);
    p.setRecord('note:xat:overview', bigNote);
    p.setRecord('note:xat:varc', bigNote);
    assert.equal(p.view().notes['xat:varc'], bigNote);
    assert.equal(sb.ls.store.size, 1, 'Previous valid emergency journal generation must be retained on overflow');
    assert.equal(statuses[statuses.length - 1], 'Not saved — download HTML now');

    const sbMem = createSandbox({ idbEnabled: false, lsEnabled: false });
    const memStatuses: string[] = [];
    const pMem = sbMem.PB.createPersistence({
      onStatus: (m) => memStatuses.push(m),
      onReconcile: () => undefined,
      readEmbedded: () => '{"schemaVersion":3,"records":[]}'
    });
    await pMem.loadState();
    assert.equal(memStatuses[memStatuses.length - 1], 'Saving unavailable — download HTML now');
    pMem.setRecord('pref:theme', 'dark');
    assert.equal(pMem.view().theme, 'dark');
    assert.equal(sbMem.ls.store.size, 0, 'Total storage outage must write zero localStorage entries');
    assert.equal(memStatuses[memStatuses.length - 1], 'Not saved — download HTML now');
  });
};
