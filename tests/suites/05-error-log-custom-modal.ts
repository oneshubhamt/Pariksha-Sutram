/**
 * Exam Playbook — Behavioral Suite 05: Error Log CRUD, Profile Modal & Custom Exam Profiles
 */
import type { RegisterSuiteFn } from '../types.ts';
import { must } from '../types.ts';

export const registerSuite: RegisterSuiteFn = ({ test, assert, createSandbox }) => {
  test('05a. Error Log CRUD: validation, creation, filtering, edit, mark reviewed/reopen & delete', async () => {
    const sb = createSandbox();
    await sb.PB.createApp().start();
    await sb.flushTimers();

    const form = sb.getEl('error-log-form');
    const setField = (name: string, val: string): void => {
      must(form.elements.namedItem(name), `Missing error form field: ${name}`).value = val;
    };

    setField('cause', '   ');
    setField('correction', '');
    form.dispatchEvent({ type: 'submit', bubbles: true });
    assert.equal(sb.getEl('toast').textContent, 'Check required error-log fields');
    assert.equal(sb.getEl('error-log-count').textContent, '0 entries · 0 open');

    setField('section', 'DM');
    setField('category', 'DM bias / dual-constraint');
    setField('reference', 'XAT 2025 Set 2');
    setField('cause', 'Ignored legal constraint');
    setField('correction', 'Run Tier-2 legality check first');
    setField('marks', '1.25');
    setField('minutes', '4');
    form.dispatchEvent({ type: 'submit', bubbles: true });

    assert.equal(sb.getEl('error-log-count').textContent, '1 entries · 1 open');
    assert.equal(sb.getEl('toast').textContent, 'Error saved to XAT 2027');

    const filter = sb.getEl('error-log-filter');
    filter.value = 'GK';
    filter.dispatchEvent({ type: 'change', bubbles: true });
    assert.ok(sb.getEl('error-log-list').textContent.includes('No error-log entries'));
    filter.value = 'all';
    filter.dispatchEvent({ type: 'change', bubbles: true });

    must(sb.qsa('#error-log-list button').find((b) => b.textContent === 'Edit')).click();
    assert.equal(sb.getEl('error-log-submit').textContent, 'Save edit');
    assert.equal(sb.getEl('error-log-cancel').hidden, false);
    setField('correction', 'Apply 5-tier stack strictly');
    form.dispatchEvent({ type: 'submit', bubbles: true });
    assert.ok(sb.getEl('error-log-list').textContent.includes('Apply 5-tier stack strictly'));

    must(sb.qsa('#error-log-list button').find((b) => b.textContent === 'Mark reviewed')).click();
    assert.equal(sb.getEl('error-log-count').textContent, '1 entries · 0 open');

    sb.window.confirmResult = false;
    must(sb.qsa('#error-log-list button').find((b) => b.textContent === 'Delete')).click();
    assert.equal(sb.getEl('error-log-count').textContent, '1 entries · 0 open');

    sb.window.confirmResult = true;
    must(sb.qsa('#error-log-list button').find((b) => b.textContent === 'Delete')).click();
    assert.equal(sb.getEl('error-log-count').textContent, '0 entries · 0 open');
  });

  test('05b. Profile Modal: create custom exam, render dynamic custom views/clocks/checklist, edit, JSON export/import & delete fallback', async () => {
    const sb = createSandbox();
    await sb.PB.createApp().start();
    await sb.flushTimers();

    sb.getEl('btn-exam-profile').click();
    assert.equal(sb.getEl('profile-modal-backdrop').hidden, false);
    sb.getEl('btn-new-custom-profile').click();

    const form = sb.getEl('custom-profile-form');
    assert.equal(form.hidden, false);
    const setField = (name: string, val: string): void => {
      must(form.elements.namedItem(name), `Missing custom form field: ${name}`).value = val;
    };
    setField('name', 'GMAT Focus Edition');
    setField('badge', 'gmat');
    setField('subtitle', '135 MIN · 3 SECTIONS · 45m EACH');
    setField('goal', '705+ (99th Percentile)');
    setField('scoringRule', 'Adaptive 205–805; review & edit up to 3 answers per section.');
    setField('priorityRule', 'Never leave a question unanswered.');
    setField('s0_short', 'VR');
    setField('s0_title', 'Verbal Reasoning');
    setField('s0_target', '23 Qs · 45m');
    setField('s0_phases', '0-20 RCs | 20-40 CR | 40-45 Review');
    setField('s0_moveon', 'Bail at 2:15');
    setField('s0_rules', 'Pre-think CR gaps\nBookmark unsure Qs');
    setField('s1_short', 'DI');
    setField('s1_title', 'Data Insights');
    setField('s1_target', '20 Qs · 45m');
    setField('s1_phases', '0-22 DS/TPA | 22-42 Graphs/MSR | 42-45 Edit');
    setField('s1_moveon', 'Cap MSR at 7m');
    setField('s1_rules', 'Verify units');
    setField('s2_short', 'QR');
    setField('s2_title', 'Quantitative Reasoning');
    setField('s2_target', '21 Qs · 45m');
    setField('s2_phases', '0-22 Q1-11 | 22-42 Q12-21 | 42-45 Edit');
    setField('s2_moveon', 'Bookmark at 2:30');
    setField('s2_rules', 'Double-check requested variable');
    setField('checklistLines', 'Lock section order\nVerify passport ID');

    form.dispatchEvent({ type: 'submit', bubbles: true });
    await sb.flushTimers();

    assert.equal(sb.getEl('profile-modal-backdrop').hidden, true);
    assert.equal(sb.getEl('brand-badge').textContent, 'GMAT');
    assert.equal(sb.getEl('exam-pill-label').textContent, 'GMAT');
    assert.equal(sb.getEl('tab-varc').textContent.includes('VR'), true);
    assert.equal(sb.getEl('tab-dilr').textContent.includes('DI'), true);
    assert.equal(sb.getEl('tab-qa').textContent.includes('QR'), true);
    assert.equal(sb.getEl('custom-kpi-cards').children.length, 3);
    assert.equal(sb.getEl('custom-qr-cards').children.length, 3);
    assert.equal(sb.getEl('custom-sec-0').children.length, 3);

    must(sb.qs('#custom-clocks-wrap button.custom-bar-seg')).click();
    assert.ok(sb.getEl('custom-timeline-readout').textContent.includes('VR | 0–20m: RCs'));

    must(sb.qs('.custom-chk[data-custom-chk="c0"]')).click();
    assert.equal(sb.getEl('custom-checklist-progress').textContent, '1 / 2 Ready');
    sb.getEl('custom-btn-reset-checklist').click();
    assert.equal(sb.getEl('custom-checklist-progress').textContent, '0 / 2 Ready');

    sb.getEl('btn-exam-profile').click();
    sb.getEl('btn-export-profile-json').click();
    assert.equal(sb.blobs.size, 1);
    const exportedJson = Array.from(sb.blobs.values())[0]?.text ?? '';
    const parsedExport = JSON.parse(exportedJson) as { format: string; profile: Record<string, unknown> };
    assert.equal(parsedExport.format, 'exam-playbook-profile-v1');
    assert.equal(parsedExport.profile.name, 'GMAT Focus Edition');

    const fileInput = sb.getEl('input-import-profile-json');
    // Reject bare/unwrapped profile JSON (strict canonical envelope only)
    fileInput.files = [{ name: 'bare.json', text: async () => JSON.stringify(parsedExport.profile) }];
    fileInput.dispatchEvent({ type: 'change', bubbles: true });
    await sb.tick();
    assert.equal(sb.getEl('toast').textContent, 'Could not import profile JSON');
    assert.equal(sb.getEl('brand-badge').textContent, 'GMAT');

    const renamed = JSON.stringify({
      format: 'exam-playbook-profile-v1',
      profile: { ...parsedExport.profile, name: 'GRE Quant 170', badge: 'GRE' }
    });
    fileInput.files = [{ name: 'gre.json', text: async () => renamed }];
    fileInput.dispatchEvent({ type: 'change', bubbles: true });
    await sb.tick();
    await sb.flushTimers();
    assert.equal(sb.getEl('brand-badge').textContent, 'GRE');

    sb.document.dispatchEvent({ type: 'keydown', key: 'Escape', bubbles: true });
    assert.equal(sb.getEl('profile-modal-backdrop').hidden, true);

    sb.getEl('btn-exam-profile').click();
    const cards = sb.qsa('#profile-list .profile-card');
    assert.ok(cards.some((c) => c.textContent.includes('GMAT Focus Edition')), 'Importing a second profile must not overwrite existing custom profiles');
    const greCard = must(
      cards.find((c) => c.textContent.includes('GRE Quant 170'))
    );
    sb.window.confirmResult = true;
    must(greCard.querySelectorAll('button').find((b) => b.textContent === 'Delete')).click();
    await sb.flushTimers();
    assert.equal(sb.getEl('brand-badge').textContent, 'XLRI');
    assert.equal(sb.getEl('toast').textContent, 'Profile deleted');
  });
};
