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
    filter.value = 'DM';
    filter.dispatchEvent({ type: 'change', bubbles: true });
    assert.equal(sb.qsa('#error-log-list article').length, 1);

    must(sb.qsa('#error-log-list button').find((b) => b.textContent === 'Edit')).click();
    assert.equal(sb.getEl('error-log-submit').textContent, 'Save edit');
    assert.equal(sb.getEl('error-log-cancel').hidden, false);
    setField('correction', 'Apply 5-tier stack strictly');
    form.dispatchEvent({ type: 'submit', bubbles: true });
    assert.equal(filter.value, 'DM', 'Submitting an error edit must preserve active filter');
    assert.ok(sb.getEl('error-log-list').textContent.includes('Apply 5-tier stack strictly'));

    must(sb.qsa('#error-log-list button').find((b) => b.textContent === 'Mark reviewed')).click();
    assert.equal(sb.getEl('error-log-count').textContent, '1 entries · 0 open');
    assert.equal(filter.value, 'DM', 'Marking reviewed must preserve active filter');

    must(sb.qsa('#error-log-list button').find((b) => b.textContent === 'Reopen')).click();
    assert.equal(sb.getEl('error-log-count').textContent, '1 entries · 1 open');
    assert.ok(sb.getEl('error-log-list').textContent.includes('Open'));
    assert.equal(filter.value, 'DM', 'Reopening an error must preserve active filter');

    sb.window.confirmResult = false;
    must(sb.qsa('#error-log-list button').find((b) => b.textContent === 'Delete')).click();
    assert.equal(sb.getEl('error-log-count').textContent, '1 entries · 1 open');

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

    must(sb.qs('#custom-sec-0 button.custom-bar-seg')).click();
    assert.ok(
      must(sb.qs('#custom-sec-0 p[role="status"]')).textContent.includes('VR | 0–20m: RCs'),
      'Custom section-tab pacing bar segments must keep live click handlers'
    );

    // Editing active custom profile must refresh Error Log sections & badge immediately
    sb.getEl('btn-edit-active-custom').click();
    setField('badge', 'gmat2');
    setField('s0_short', 'VERB');
    form.dispatchEvent({ type: 'submit', bubbles: true });
    await sb.flushTimers();
    assert.equal(sb.document.activeElement, sb.getEl('btn-edit-active-custom'));
    assert.equal(sb.getEl('error-log-profile-tag').textContent, 'GMAT2');
    const secOpts = sb.qsa('#error-log-form select[name="section"] option').map((o) => o.value);
    assert.equal(secOpts[0], 'VERB');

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
    assert.equal(sb.getEl('brand-badge').textContent, 'GMAT2');

    const renamed = JSON.stringify({
      format: 'exam-playbook-profile-v1',
      profile: { ...parsedExport.profile, name: 'GRE Quant 170', badge: 'GRE' }
    });
    fileInput.files = [{ name: 'gre.json', text: async () => renamed }];
    fileInput.dispatchEvent({ type: 'change', bubbles: true });
    await sb.tick();
    await sb.flushTimers();
    assert.equal(sb.getEl('brand-badge').textContent, 'GRE');
    assert.equal(sb.getEl('profile-modal-backdrop').hidden, true, 'Successful JSON import must close modal cleanly');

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

  test('05c. Profile modal accessibility (inert, Tab wrap, opener focus, cancel focus, Escape draft guard) & error-log filter/draft preservation', async () => {
    const sb = createSandbox();
    await sb.PB.createApp().start();
    await sb.flushTimers();

    // 1. Storage help retains multi-tab & older-backup precedence caveats
    const storageHelpText = must(sb.qs('[data-storage-help]')).textContent;
    assert.ok(storageHelpText.includes('latest save wins'));
    assert.ok(storageHelpText.includes('separate browser profile'));

    // 2. Modal sets background inert, wraps Tab/Shift+Tab, and guards unsaved custom draft on Escape
    sb.getEl('btn-exam-profile').click();
    assert.equal(sb.getEl('playbook-header').inert, true);
    assert.equal(sb.getEl('playbook-main').inert, true);
    assert.equal(must(sb.qs('footer')).inert, true);
    assert.equal(sb.document.activeElement, sb.getEl('btn-close-profile-modal'));

    // Shift+Tab from first focusable wraps to keyboard-reachable Import profile (JSON) button
    sb.document.dispatchEvent({ type: 'keydown', key: 'Tab', shiftKey: true, bubbles: true });
    assert.equal(sb.document.activeElement, sb.getEl('btn-import-profile-json'));
    let fileInputClicks = 0;
    sb.getEl('input-import-profile-json').addEventListener('click', () => {
      fileInputClicks += 1;
    });
    sb.getEl('btn-import-profile-json').click();
    assert.equal(fileInputClicks, 1, 'Clicking #btn-import-profile-json must trigger file input');
    // Tab from last focusable wraps back to first
    sb.document.dispatchEvent({ type: 'keydown', key: 'Tab', bubbles: true });
    assert.equal(sb.document.activeElement, sb.getEl('btn-close-profile-modal'));

    // Dirty custom form guards Escape and restores focus on Cancel
    sb.getEl('btn-new-custom-profile').click();
    const cform = sb.getEl('custom-profile-form');
    must(cform.elements.namedItem('name')).value = 'Unsaved SNAP Draft';
    sb.window.confirmResult = false;
    sb.document.dispatchEvent({ type: 'keydown', key: 'Escape', bubbles: true });
    assert.equal(sb.getEl('profile-modal-backdrop').hidden, false, 'Cancelled Escape must keep modal open');
    assert.equal(cform.hidden, false);

    sb.window.confirmResult = true;
    sb.getEl('btn-cancel-custom-form').click();
    assert.equal(cform.hidden, true);
    assert.equal(sb.document.activeElement, sb.getEl('btn-new-custom-profile'));

    // Closing modal releases inert and restores opener focus
    sb.document.dispatchEvent({ type: 'keydown', key: 'Escape', bubbles: true });
    assert.equal(sb.getEl('profile-modal-backdrop').hidden, true);
    assert.equal(sb.getEl('playbook-header').inert, false);
    assert.equal(sb.getEl('playbook-main').inert, false);
    assert.equal(must(sb.qs('footer')).inert, false);
    assert.equal(sb.document.activeElement, sb.getEl('btn-exam-profile'));

    // 3. Per-profile error-log filter & draft stash/confirm guard across profile switches
    const filter = sb.getEl('error-log-filter');
    filter.value = 'DM';
    filter.dispatchEvent({ type: 'change', bubbles: true });
    const errForm = sb.getEl('error-log-form');
    must(errForm.elements.namedItem('cause')).value = 'XAT unsaved cause';
    must(errForm.elements.namedItem('correction')).value = 'XAT unsaved fix';

    sb.getEl('btn-exam-profile').click();
    const findSwitchBtn = (needle: string) =>
      must(
        must(sb.qsa('#profile-list .profile-card').find((c) => c.textContent.includes(needle)))
          .querySelectorAll('button')
          .find((b) => b.textContent === 'Switch to exam')
      );

    // Declining confirm aborts profile switch
    sb.window.confirmResult = false;
    findSwitchBtn('CAT 99+ Playbook').click();
    assert.equal(sb.getEl('brand-badge').textContent, 'XLRI');

    // Accepting confirm switches to CAT and stashes XAT draft + filter
    sb.window.confirmResult = true;
    findSwitchBtn('CAT 99+ Playbook').click();
    await sb.flushTimers();
    assert.equal(sb.getEl('brand-badge').textContent, '99+');
    assert.equal(filter.value, 'all');
    assert.equal(must(errForm.elements.namedItem('cause')).value, '');

    filter.value = 'VARC';
    filter.dispatchEvent({ type: 'change', bubbles: true });

    // Switch back to XAT -> restores both DM filter and stashed XAT draft
    sb.getEl('btn-exam-profile').click();
    findSwitchBtn('XAT 2027').click();
    await sb.flushTimers();
    assert.equal(sb.getEl('brand-badge').textContent, 'XLRI');
    assert.equal(filter.value, 'DM');
    assert.equal(must(errForm.elements.namedItem('cause')).value, 'XAT unsaved cause');
    assert.equal(must(errForm.elements.namedItem('correction')).value, 'XAT unsaved fix');
  });

  test('05d. Custom profile edge hardening: select preservation, renamed-section edit, modal form-switch guard & safe delete', async () => {
    const sb = createSandbox();
    await sb.PB.createApp().start();
    await sb.flushTimers();

    // Create and activate a custom profile
    sb.getEl('btn-exam-profile').click();
    sb.getEl('btn-new-custom-profile').click();
    const cform = sb.getEl('custom-profile-form');
    const setC = (name: string, val: string): void => {
      must(cform.elements.namedItem(name), `Missing custom form field: ${name}`).value = val;
    };
    setC('name', 'SNAP 2026');
    setC('badge', 'SNAP');
    setC('subtitle', '60 MIN · 3 SECTIONS');
    setC('goal', '99.5+ Percentile');
    setC('scoringRule', '+1 / -0.25');
    setC('priorityRule', 'Speed + accuracy');
    setC('s0_short', 'ENG');
    setC('s0_title', 'General English');
    setC('s0_target', '15 Qs · 10m');
    setC('s0_phases', '0-10 Eng');
    setC('s1_short', 'LR');
    setC('s1_title', 'Logical Reasoning');
    setC('s1_target', '25 Qs · 25m');
    setC('s1_phases', '0-25 LR');
    setC('s2_short', 'QA');
    setC('s2_title', 'Quantitative');
    setC('s2_target', '20 Qs · 25m');
    setC('s2_phases', '0-25 QA');
    cform.dispatchEvent({ type: 'submit', bubbles: true });
    await sb.flushTimers();

    const errForm = sb.getEl('error-log-form');
    const setE = (name: string, val: string): void => {
      must(errForm.elements.namedItem(name), `Missing error form field: ${name}`).value = val;
    };

    // Save an error under ENG before renaming ENG -> VERB
    setE('section', 'ENG');
    setE('category', 'Verification');
    setE('cause', 'Missed idiom nuance');
    setE('correction', 'Eliminate literal distractors');
    errForm.dispatchEvent({ type: 'submit', bubbles: true });
    assert.equal(sb.getEl('error-log-count').textContent, '1 entries · 1 open');

    // Fix #1a: Editing active custom profile preserves current error-log <select> selections
    setE('section', 'LR');
    setE('category', 'Verification');
    setE('cause', 'Draft LR cause');
    sb.getEl('btn-edit-active-custom').click();
    setC('badge', 'SNP2');
    setC('s0_short', 'VERB');
    cform.dispatchEvent({ type: 'submit', bubbles: true });
    await sb.flushTimers();
    assert.equal(must(errForm.elements.namedItem('section')).value, 'LR', 'Same-profile edit must preserve selected section');
    assert.equal(must(errForm.elements.namedItem('category')).value, 'Verification', 'Same-profile edit must preserve selected category');

    // Fix #1b: Editing an older error whose section ('ENG') was renamed still loads & saves cleanly
    must(sb.qsa('#error-log-list button').find((b) => b.textContent === 'Edit')).click();
    const secSelect = must(errForm.elements.namedItem('section'));
    assert.equal(secSelect.value, 'ENG', 'Renamed section must stay selectable when editing legacy entry');
    const secOptLabels = sb.qsa('#error-log-form select[name="section"] option').map((o) => o.textContent);
    assert.ok(secOptLabels.includes('ENG (renamed)'), 'Temporary renamed option must be surfaced cleanly');
    setE('correction', 'Check collocation first');
    errForm.dispatchEvent({ type: 'submit', bubbles: true });
    assert.equal(sb.getEl('toast').textContent, 'Error saved to SNP2');
    assert.ok(sb.getEl('error-log-list').textContent.includes('Check collocation first'));
    const cleanedLabels = sb.qsa('#error-log-form select[name="section"] option').map((o) => o.textContent);
    assert.equal(cleanedLabels.includes('ENG (renamed)'), false, 'Resetting error form must clear temporary renamed option');

    // Fix #3: Opening +New, Clone, or Edit inside modal guards unsaved custom profile drafts
    sb.getEl('btn-exam-profile').click();
    const snapCard = must(sb.qsa('#profile-list .profile-card').find((c) => c.textContent.includes('SNAP 2026')));
    must(snapCard.querySelectorAll('button').find((b) => b.textContent === 'Edit')).click();
    setC('name', 'SNAP 2026 Unsaved Rename');
    sb.window.confirmCalls.length = 0;
    sb.window.confirmResult = false;
    sb.getEl('btn-new-custom-profile').click();
    assert.equal(sb.window.confirmCalls.length, 1);
    assert.equal(must(cform.elements.namedItem('name')).value, 'SNAP 2026 Unsaved Rename');
    const xatCard = must(sb.qsa('#profile-list .profile-card').find((c) => c.textContent.includes('XAT 2027')));
    must(xatCard.querySelectorAll('button').find((b) => b.textContent === 'Clone')).click();
    assert.equal(sb.window.confirmCalls.length, 2);
    assert.equal(must(cform.elements.namedItem('name')).value, 'SNAP 2026 Unsaved Rename');

    // Fix #2a-c: Deleting active custom profile that is also open in #custom-profile-form
    setE('cause', 'Unsaved SNAP error draft');
    sb.window.confirmCalls.length = 0;
    sb.window.confirmResult = false;
    const delBtnBefore = must(snapCard.querySelectorAll('button').find((b) => b.textContent === 'Delete'));
    delBtnBefore.focus();
    delBtnBefore.click();
    assert.equal(sb.window.confirmCalls.length, 1, 'Delete must show a single consolidated confirmation');
    assert.ok(sb.window.confirmCalls[0]?.includes('unsaved error-log draft'), 'Confirm must mention discarded error draft');
    assert.ok(sb.window.confirmCalls[0]?.includes('unsaved edits'), 'Confirm must mention discarded form edits');
    assert.equal(sb.window.confirmCalls[0]?.includes('when you return'), false, 'Delete must not show misleading switch-return copy');
    assert.equal(cform.hidden, false, 'Cancelled delete keeps form open');

    sb.window.confirmCalls.length = 0;
    sb.window.confirmResult = true;
    delBtnBefore.click();
    await sb.flushTimers();
    assert.equal(sb.window.confirmCalls.length, 1);
    assert.equal(cform.hidden, true, 'Deleting the edited profile must close #custom-profile-form');
    assert.equal(must(cform.elements.namedItem('id')).value, '', 'Deleting the edited profile must clear hidden form id');
    assert.equal(sb.getEl('brand-badge').textContent, 'XLRI');
    assert.equal(must(errForm.elements.namedItem('cause')).value, '', 'Active error-log draft from deleted profile must be discarded');
    const modalButtons = sb.qsa('#profile-modal button');
    assert.ok(
      sb.document.activeElement !== null &&
        sb.document.activeElement !== delBtnBefore &&
        modalButtons.includes(sb.document.activeElement),
      'Focus must move to a live button inside #profile-modal after Delete destroys the card'
    );
  });
};
