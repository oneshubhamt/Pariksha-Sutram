/**
 * Exam Playbook — Behavioral Suite 01: Strategies, Exam Catalog & Profile Resolution
 */
import type { RegisterSuiteFn } from '../types.ts';
import { must } from '../types.ts';

export const registerSuite: RegisterSuiteFn = ({ test, assert, createSandbox }) => {
  test('01a. Version & constant lock: APP_VERSION=1.0.12, SCHEMA_VERSION=3, DB=exam_playbook_db', () => {
    const { PB } = createSandbox();
    assert.equal(PB.APP_VERSION, '1.0.12');
    assert.equal(PB.SCHEMA_VERSION, 3);
    assert.equal(PB.DB_NAME, 'exam_playbook_db');
    assert.equal(PB.DB_VERSION, 1);
    assert.equal(PB.IDB_STORE, 'records');
    assert.equal(PB.JOURNAL_PREFIX, 'exam_playbook_emergency_v3:');
    assert.equal(PB.JOURNAL_LIMIT_BYTES, 64 * 1024);
    assert.equal(PB.DEFAULT_PROFILE_ID, 'xat');
  });

  test('01b. XAT 2027 strategy: 3 modes cover 0–170m contiguously without gaps or overlaps & remain frozen', () => {
    const { PB } = createSandbox();
    assert.equal(PB.XAT_VALID_MODES.join(','), 'default,case,quant');
    assert.equal(PB.XAT_CHECKLIST_KEYS.length, 6);
    assert.equal(Object.isFrozen(PB.XAT_ORDERS), true);

    for (const mode of PB.XAT_VALID_MODES) {
      const spec = PB.XAT_ORDERS[mode];
      assert.ok(spec.label.length > 0);
      assert.ok(spec.toast.length > 0);
      let cursor = 0;
      for (const seg of spec.segments) {
        assert.equal(seg.start, cursor, `XAT ${mode}: gap/overlap before ${seg.label}`);
        assert.ok(seg.end > seg.start, `XAT ${mode}: zero-width segment ${seg.label}`);
        cursor = seg.end;
      }
      assert.equal(cursor, 170, `XAT ${mode}: segments must sum to 170m`);
      assert.equal(Object.isFrozen(spec.segments), true);
    }
  });

  test('01c. CAT 99+ strategy: 3 VARC modes cover 0–40m, fixed clocks, score targets & scenarios are consistent', () => {
    const { PB } = createSandbox();
    assert.equal(PB.CAT_VALID_MODES.join(','), 'standard,split,readable');
    assert.equal(Object.isFrozen(PB.CAT_ORDERS), true);
    assert.equal(Object.isFrozen(PB.CAT_FIXED_BARS), true);

    const expectedFixedBars: Readonly<Record<'dilr' | 'qa' | 'first' | 'second', readonly { readonly start: number; readonly end: number; readonly label: string }[]>> = {
      dilr: [
        { start: 0, end: 4, label: 'Scan' },
        { start: 4, end: 18, label: 'Set 1' },
        { start: 18, end: 32, label: 'Set 2' },
        { start: 32, end: 40, label: 'Optional + audit' }
      ],
      qa: [
        { start: 0, end: 22, label: 'Round 1 · Sitters' },
        { start: 22, end: 36, label: 'Round 2 · Mediums' },
        { start: 36, end: 40, label: 'Cleanup' }
      ],
      first: [
        { start: 0, end: 4, label: 'Scan' },
        { start: 4, end: 11, label: 'Stalled first' },
        { start: 11, end: 25, label: 'Next set' },
        { start: 25, end: 39, label: 'Another set' },
        { start: 39, end: 40, label: 'Audit' }
      ],
      second: [
        { start: 0, end: 4, label: 'Scan' },
        { start: 4, end: 18, label: 'Verified first' },
        { start: 18, end: 25, label: 'Stalled second' },
        { start: 25, end: 39, label: 'Next set' },
        { start: 39, end: 40, label: 'Audit' }
      ]
    };
    for (const sectionKey of ['dilr', 'qa', 'first', 'second'] as const) {
      const bar = PB.CAT_FIXED_BARS[sectionKey];
      const expectedBar = expectedFixedBars[sectionKey];
      assert.equal(Object.isFrozen(bar), true, `CAT_FIXED_BARS.${sectionKey} must be frozen`);
      assert.equal(bar.length, expectedBar.length, `CAT_FIXED_BARS.${sectionKey} length mismatch`);
      let cursor = 0;
      let widthSum = 0;
      for (let i = 0; i < bar.length; i += 1) {
        const seg = must(bar[i], `CAT_FIXED_BARS.${sectionKey}[${i}] missing`);
        const exp = must(expectedBar[i], `expectedFixedBars.${sectionKey}[${i}] missing`);
        assert.equal(Object.isFrozen(seg), true, `CAT_FIXED_BARS.${sectionKey} segment must be frozen`);
        assert.equal(seg.start, cursor, `CAT_FIXED_BARS.${sectionKey}: gap/overlap before ${seg.label}`);
        assert.equal(seg.start, exp.start);
        assert.equal(seg.end, exp.end);
        assert.equal(seg.label, exp.label);
        assert.ok(seg.end > seg.start, `CAT_FIXED_BARS.${sectionKey}: zero-width segment ${seg.label}`);
        widthSum += (seg.end - seg.start) * 2.5;
        cursor = seg.end;
      }
      assert.equal(cursor, 40, `CAT_FIXED_BARS.${sectionKey}: must span 0–40m contiguously`);
      assert.equal(widthSum, 100, `CAT_FIXED_BARS.${sectionKey}: derived widths must total 100%`);
    }

    const expectedCounts: Readonly<Record<string, number>> = { standard: 4, split: 5, readable: 4 };
    for (const mode of PB.CAT_VALID_MODES) {
      const order = PB.CAT_ORDERS[mode];
      assert.equal(Object.isFrozen(order), true);
      assert.equal(Object.isFrozen(order.segments), true);
      assert.equal(order.segments.length, expectedCounts[mode]);
      assert.ok(order.label.length > 0 && order.title.length > 0 && order.toast.length > 0);
      const totalWidth = order.segments.reduce((acc, s) => acc + s.width, 0);
      assert.equal(totalWidth, 100, `CAT ${mode}: segment widths must total 100%`);
      let cursor = 0;
      for (const seg of order.segments) {
        assert.equal(Object.isFrozen(seg), true, `CAT ${mode}: segment must be frozen`);
        assert.ok(seg.label.length > 0 && seg.caption.length > 0 && seg.detail.length > 0);
        const match = /^(\d+)–(\d+)m$/.exec(seg.time);
        assert.ok(match, `CAT ${mode}: malformed segment time ${seg.time}`);
        const start = Number(match?.[1]);
        const end = Number(match?.[2]);
        assert.equal(start, cursor, `CAT ${mode}: gap/overlap at ${seg.time}`);
        assert.equal((end - start) * 2.5, seg.width, `CAT ${mode}: width mismatch for ${seg.time}`);
        cursor = end;
      }
      assert.equal(cursor, 40, `CAT ${mode}: segments must span 0–40m`);
      const pv = PB.catPlanValues(mode);
      assert.equal(pv.dilrReassess, '4–6m');
      assert.equal(pv.dilrSwitch, '6–7m');
      assert.equal(pv.dilrScan, '4m');
      assert.equal(pv.dilrBudget, '14m');
      assert.equal(pv.qaFirstEnd, '22');
      assert.equal(pv.qaSecondEnd, '36');
      assert.equal(pv.qaIgnition, '45s');
      assert.equal(pv.dilrMarks, '30–36 before penalties');
      assert.equal(pv.dilrCorrect, '10–12 correct');
      assert.equal(pv.qaMarks, '33–36 before penalties');
      assert.equal(pv.qaCorrect, '11–12 correct');
      assert.ok(pv.firstRecovery.includes('4–11m stalled first'));
      assert.ok(pv.secondRecovery.includes('18–25m stalled second'));
    }

    const stdScen = PB.catScenarioValues('standard');
    const rdScen = PB.catScenarioValues('readable');
    assert.equal(stdScen.length, 3);
    assert.equal(stdScen[0]?.total, 78);
    assert.equal(stdScen[1]?.varc, 38);
    assert.equal(stdScen[1]?.total, 101);
    assert.equal(stdScen[2]?.total, 122);
    assert.equal(rdScen[0]?.total, 78);
    assert.equal(rdScen[1]?.varc, 41);
    assert.equal(rdScen[1]?.total, 104);
    assert.equal(rdScen[2]?.total, 122);
  });

  test('01d. Exam catalog registry, profile resolution, clone seeds & phase parser', () => {
    const { PB } = createSandbox();
    assert.equal(PB.EXAM_CATALOG.length, 2);
    assert.equal(PB.EXAM_CATALOG[0]?.id, 'xat');
    assert.equal(PB.EXAM_CATALOG[0]?.familyId, 'mba-india');
    assert.equal(PB.EXAM_CATALOG[1]?.id, 'cat');
    assert.equal(PB.EXAM_CATALOG[1]?.familyId, 'mba-india');
    assert.equal(PB.getDefaultExamPack().id, 'xat');
    assert.equal(PB.getExamPackById('cat')?.meta.badge, '99+');
    assert.equal(PB.getExamPackById('unknown'), null);

    assert.equal(PB.isValidPackModePref('pref:xatOrder', 'quant'), true);
    assert.equal(PB.isValidPackModePref('pref:xatOrder', 'bogus'), false);
    assert.equal(PB.isValidPackModePref('pref:varcOrder', 'split'), true);
    assert.equal(PB.isValidPackModePref('pref:varcOrder', 'bogus'), false);
    assert.equal(PB.isValidPackModePref('pref:mode:gmat', 'quant-first'), true);
    assert.equal(PB.isValidPackModePref('pref:mode:gmat', 'bad space!'), false);

    const base = PB.initialState();
    const resDefault = PB.resolveActiveProfile(base);
    assert.equal(resDefault.kind, 'built-in');
    assert.equal(resDefault.id, 'xat');

    const resCat = PB.resolveActiveProfile({ ...base, activeProfile: 'cat' });
    assert.equal(resCat.kind, 'built-in');
    assert.equal(resCat.viewKey, 'cat');

    const gmatSeed = PB.cloneSeedFor('xat', {});
    assert.equal(PB.isValidCustomProfile(gmatSeed), true);
    const customState = {
      ...base,
      activeProfile: 'cust_gmat',
      customProfiles: { cust_gmat: { ...gmatSeed, name: 'GMAT Focus', badge: 'gmat' } }
    };
    const resCustom = PB.resolveActiveProfile(customState);
    assert.equal(resCustom.kind, 'custom');
    assert.equal(resCustom.viewKey, 'custom');
    assert.equal(resCustom.meta.badge, 'GMAT');
    assert.equal(resCustom.meta.tabs[0].short, 'VA & LR');

    const resFallback = PB.resolveActiveProfile({ ...base, activeProfile: 'deleted_profile' });
    assert.equal(resFallback.kind, 'built-in');
    assert.equal(resFallback.id, 'xat');

    const copy = PB.cloneSeedFor('cust_gmat', customState.customProfiles);
    assert.equal(copy.name, 'GMAT Focus (Copy)');
    assert.notEqual(copy.sections[0], must(customState.customProfiles.cust_gmat).sections[0]);

    const parsed = PB.parsePhases('0-15 Warmup | 15–40 Core | Extra');
    assert.equal(parsed.length, 3);
    assert.equal(parsed[0]?.start, 0);
    assert.equal(parsed[0]?.end, 15);
    assert.equal(parsed[1]?.label, 'Core');
    assert.equal(parsed[2]?.start, 30);
    assert.equal(parsed[2]?.end, 45);
    assert.equal(PB.parsePhases('').length, 2);
  });
};
