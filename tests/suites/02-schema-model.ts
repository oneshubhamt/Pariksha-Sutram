/**
 * Exam Playbook — Behavioral Suite 02: Strict Schema v3 Validation & Immutable RecordModel
 */
import type { RegisterSuiteFn } from '../types.ts';
import { must } from '../types.ts';

export const registerSuite: RegisterSuiteFn = ({ test, assert, createSandbox }) => {
  test('02a. Schema v3 validates every record keyspace (prefs, extensible pack modes, checks, notes, profiles, errors & tombstones)', () => {
    const { PB } = createSandbox();
    const base = { time: 1000, seq: 1, writer: 'w1' };

    assert.equal(PB.isValidRecord({ ...base, key: 'pref:theme', value: 'dark' }), true);
    assert.equal(PB.isValidRecord({ ...base, key: 'pref:theme', value: 'neon' }), false);
    assert.equal(PB.isValidRecord({ ...base, key: 'pref:activeProfile', value: 'cust_gmat' }), true);
    assert.equal(PB.isValidRecord({ ...base, key: 'pref:activeProfile', value: 'bad id!' }), false);
    assert.equal(PB.isValidRecord({ ...base, key: 'pref:varcOrder', value: 'readable' }), true);
    assert.equal(PB.isValidRecord({ ...base, key: 'pref:xatOrder', value: 'case' }), true);
    assert.equal(PB.isValidRecord({ ...base, key: 'pref:mode:gmat', value: 'di-first' }), true);
    assert.equal(PB.isValidRecord({ ...base, key: 'check:xat:xat-clock-cap', value: true }), true);
    assert.equal(PB.isValidRecord({ ...base, key: 'check:xat:xat-clock-cap', value: 'yes' }), false);
    assert.equal(PB.isValidRecord({ ...base, key: 'note:cat:varc', value: 'Watch scope traps' }), true);
    assert.equal(PB.isValidRecord({ ...base, key: 'note:cat:unknown', value: 'nope' }), false);
    assert.equal(PB.isValidRecord({ ...base, key: 'profile:cust_1', value: null }), true);
    assert.equal(PB.isValidRecord({ ...base, key: 'profile:cust_1', value: PB.cloneSeedFor('cat', {}) }), true);

    const validErr = {
      profile: 'xat',
      date: '2026-12-27',
      section: 'DM',
      category: 'DM bias / dual-constraint',
      status: 'open',
      reference: 'Mock 4 Q12',
      cause: 'Skipped stakeholder check',
      correction: 'Apply 5-tier stack before picking',
      marks: 1.25,
      minutes: 3.5
    };
    assert.equal(PB.isValidRecord({ ...base, key: 'error:e1', value: validErr }), true);
    assert.equal(PB.isValidRecord({ ...base, key: 'error:e1', value: null }), true);
    assert.equal(PB.isValidRecord({ ...base, key: 'error:e1', value: { ...validErr, cause: '   ' } }), false);
    assert.equal(PB.isValidRecord({ ...base, key: 'error:e1', value: { ...validErr, section: '   ' } }), false);
    assert.equal(PB.isValidRecord({ ...base, key: 'error:e1', value: { ...validErr, category: '   ' } }), false);
    assert.equal(PB.isValidRecord({ ...base, key: 'error:e1', value: { ...validErr, marks: 999 } }), false);
    assert.equal(PB.isValidRecord({ ...base, key: 'error:e1', value: { ...validErr, extra: 'leak' } }), false);
    assert.equal(PB.isValidRecord({ ...base, key: 'pref:theme', value: 'dark', extra: 1 }), false);
  });

  test('02b. Rejects non-v3 snapshots strictly (no legacy migration machinery)', () => {
    const { PB } = createSandbox();
    assert.throws(
      () => PB.readSnapshot(JSON.stringify({ schemaVersion: 1, records: [] })),
      /Unsupported schemaVersion/
    );
    assert.throws(
      () =>
        PB.readSnapshot(
          JSON.stringify({
            schemaVersion: 2,
            records: [{ key: 'pref:theme', value: 'dark', time: 100, seq: 1, writer: 'old' }]
          })
        ),
      /Unsupported schemaVersion/
    );
    assert.throws(() => PB.readSnapshot(JSON.stringify({ schemaVersion: 3 })), /Invalid snapshot/);
  });

  test('02c. Snapshot encoding escapes `<` safely & rejects duplicate keys or unsupported schemaVersion', () => {
    const { PB } = createSandbox();
    const model = PB.createRecordModel('writer-a');
    const noteRec = model.createRecord('note:xat:overview', '</script><script>alert(1)</script>');
    model.applyRecord(noteRec);

    const encoded = model.safeSnapshot();
    assert.equal(encoded.includes('<'), false, 'Snapshot must escape `<` to prevent script breakout');
    assert.equal(encoded.includes('\\u003c'), true);
    const decoded = PB.readSnapshot(encoded);
    assert.equal(decoded.length, 1);
    assert.equal(decoded[0]?.value, '</script><script>alert(1)</script>');

    const dupJson = JSON.stringify({
      schemaVersion: 3,
      records: [
        { key: 'pref:theme', value: 'dark', time: 1, seq: 1, writer: 'a' },
        { key: 'pref:theme', value: 'light', time: 2, seq: 2, writer: 'a' }
      ]
    });
    assert.throws(() => PB.readSnapshot(dupJson), /Invalid v3 record snapshot/);
    assert.throws(() => PB.readSnapshot(JSON.stringify({ schemaVersion: 99, records: [] })), /Unsupported schemaVersion/);
  });

  test('02d. RecordModel enforces copy-on-write immutability, LWW tie-breaking (time -> seq -> writer) & tombstones', () => {
    const { PB } = createSandbox();
    const model = PB.createRecordModel('writer-b');
    const v0 = model.view();
    assert.equal(Object.isFrozen(v0), true);
    assert.equal(Object.isFrozen(v0.checklist), true);

    assert.equal(model.applyRecord({ key: 'pref:theme', value: 'dark', time: 500, seq: 1, writer: 'a' }), true);
    assert.equal(model.applyRecord({ key: 'pref:theme', value: 'light', time: 499, seq: 9, writer: 'z' }), false);
    assert.equal(model.view().theme, 'dark');
    assert.equal(model.applyRecord({ key: 'pref:theme', value: 'light', time: 500, seq: 2, writer: 'a' }), true);
    assert.equal(model.view().theme, 'light');
    assert.equal(model.applyRecord({ key: 'pref:theme', value: 'dark', time: 500, seq: 2, writer: 'b' }), true);
    assert.equal(model.view().theme, 'dark');
    assert.equal(model.applyRecord({ key: 'pref:theme', value: 'light', time: 500, seq: 2, writer: 'a' }), false);
    assert.equal(model.view().theme, 'dark');

    assert.equal(model.applyRecord(model.createRecord('pref:mode:gmat', 'vr-first')), true);
    assert.equal(model.view().packModes.gmat, 'vr-first');

    const seed = PB.cloneSeedFor('cat', {});
    const profRec = model.createRecord('profile:cust_1', seed);
    assert.equal(model.applyRecord(profRec), true);
    const v1 = model.view();
    assert.equal(Object.isFrozen(must(v1.customProfiles.cust_1)), true);
    assert.equal(v0.customProfiles.cust_1, undefined);

    const storedProfRec = must(model.getRecord('profile:cust_1'));
    assert.equal(Object.isFrozen(storedProfRec), true);
    assert.equal(Object.isFrozen(storedProfRec.value), true);

    const delRec = model.createRecord('profile:cust_1', null);
    assert.equal(model.applyRecord(delRec), true);
    assert.equal(model.view().customProfiles.cust_1, undefined);
    assert.equal(v1.customProfiles.cust_1?.name, seed.name);
  });
};
