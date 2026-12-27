/**
 * Exam Playbook — Behavioral Suite 04: App Boot, Shell, XAT & CAT Views, Notes & Checklists
 */
import type { RegisterSuiteFn } from '../types.ts';
import { must } from '../types.ts';

export const registerSuite: RegisterSuiteFn = ({ test, assert, createSandbox }) => {
  test('04a. App boots with XAT 2027 active, releases inert body, renders XAT clock & switches XAT orders', async () => {
    const sb = createSandbox();
    const app = sb.PB.createApp();
    await app.start();
    await sb.flushTimers();

    assert.equal(sb.document.body.inert, false);
    assert.equal(sb.document.documentElement.dataset.appVersion, sb.PB.APP_VERSION);
    assert.equal(sb.getEl('brand-badge').textContent, 'XLRI');
    assert.equal(sb.getEl('exam-pill-label').textContent, 'XAT 2027');
    assert.equal(sb.getEl('panel-overview').classList.contains('hidden'), false);
    assert.equal(sb.getEl('panel-varc').classList.contains('hidden'), true);
    assert.equal(sb.getEl('btn-theme').getAttribute('aria-pressed'), 'false');

    const barBtns = sb.getEl('xat-master-bar').children;
    assert.equal(barBtns.length, 4);
    must(barBtns[0]).click();
    assert.ok(sb.getEl('xat-timeline-readout').textContent.includes('VA & LR | 0–50m'));

    const quantBtn = must(sb.qs('.xat-order-btn[data-xat-order="quant"]'));
    quantBtn.click();
    assert.equal(quantBtn.getAttribute('aria-pressed'), 'true');
    assert.equal(sb.getEl('xat-master-bar').children[0]?.textContent.includes('QA & DI'), true);
    assert.equal(sb.getEl('toast').textContent, 'XAT Order: Quant-First Lock (QA → VA → DM → Buffer)');
  });

  test('04b. Switching to CAT 99+ syncs chrome, renders all plan bindings, toggles VARC modes & resets chk-varc-gate', async () => {
    const sb = createSandbox();
    await sb.PB.createApp().start();
    await sb.flushTimers();

    sb.getEl('btn-exam-profile').click();
    const catCard = must(
      sb.qsa('#profile-list .profile-card').find((c) => c.textContent.includes('CAT 99+ Playbook')),
      'CAT 99+ card must be listed in profile modal'
    );
    must(catCard.querySelector('button'), 'Switch button expected on CAT card').click();
    await sb.flushTimers();

    assert.equal(sb.getEl('brand-badge').textContent, '99+');
    assert.equal(sb.getEl('exam-pill-label').textContent, 'CAT 99+');
    assert.equal(sb.getEl('tab-varc').textContent.includes('VARC'), true);
    assert.equal(sb.getEl('tab-dilr').textContent.includes('DILR'), true);
    assert.equal(sb.getEl('tab-qa').textContent.includes('QA'), true);

    const planEls = sb.qsa('[data-profile-view="cat"] [data-plan]');
    assert.ok(planEls.length >= 20);
    for (const node of planEls) {
      assert.ok(node.textContent.trim().length > 0, `Empty data-plan=${node.dataset.plan}`);
    }

    const gateChk = must(sb.qs('.cat-chk[data-cat-chk="chk-varc-gate"]'));
    gateChk.click();
    assert.equal(gateChk.checked, true);

    const splitBtn = must(sb.qs('.varc-order-btn[data-varc-order="split"]'));
    splitBtn.click();
    assert.equal(gateChk.checked, false, 'Changing VARC mode must clear check:cat:chk-varc-gate');
    assert.equal(sb.getEl('overview-varc-bar').children.length, 5);
    assert.equal(sb.getEl('varc-tab-bar').children.length, 5);
    assert.equal(sb.getEl('cat-scenario-rows').children.length, 3);

    must(sb.getEl('overview-varc-bar').children[0]).click();
    assert.ok(sb.getEl('cat-timeline-readout').textContent.includes('VARC | Min 0–17'));
  });

  test('04c. Quick revision, dark mode, roving keyboard shortcuts, notes autosave & checklists persist across reload', async () => {
    const sb = createSandbox();
    await sb.PB.createApp().start();
    await sb.flushTimers();

    sb.getEl('btn-quick-revision').click();
    assert.equal(sb.getEl('xat-quick-revision').hidden, false);
    assert.equal(sb.getEl('xat-overview-full').hidden, true);
    assert.equal(sb.getEl('btn-quick-revision').getAttribute('aria-pressed'), 'true');

    sb.getEl('tab-overview').dispatchEvent({ type: 'keydown', key: 'ArrowRight', bubbles: true });
    assert.equal(sb.getEl('panel-varc').classList.contains('hidden'), false);
    assert.equal(sb.getEl('xat-quick-revision').hidden, true);
    assert.equal(sb.getEl('tab-varc').getAttribute('aria-selected'), 'true');

    sb.getEl('tab-varc').dispatchEvent({ type: 'keydown', key: '4', bubbles: true });
    assert.equal(sb.getEl('panel-qa').classList.contains('hidden'), false);
    assert.equal(sb.getEl('tab-qa').getAttribute('aria-selected'), 'true');

    sb.getEl('btn-theme').click();
    assert.equal(sb.document.documentElement.classList.contains('dark'), true);
    assert.equal(sb.getEl('btn-theme').getAttribute('aria-pressed'), 'true');

    const noteOv = must(sb.qs('textarea[data-note-key="overview"]'));
    noteOv.value = 'Arrive 45m early for biometric check';
    noteOv.dispatchEvent({ type: 'input', bubbles: true });
    assert.equal(must(sb.qs('[data-note-badge="overview"]')).classList.contains('hidden'), false);

    must(sb.qs('.xat-chk[data-xat-chk="xat-clock-cap"]')).click();
    assert.equal(sb.getEl('xat-checklist-progress').textContent, '1 / 6 Ready');
    await sb.flushTimers();

    const sbReload = createSandbox({ sharedIdb: sb.idb });
    await sbReload.PB.createApp().start();
    await sbReload.flushTimers();
    assert.equal(sbReload.document.documentElement.classList.contains('dark'), true);
    assert.equal(sbReload.getEl('btn-theme').getAttribute('aria-pressed'), 'true');
    assert.equal(must(sbReload.qs('textarea[data-note-key="overview"]')).value, 'Arrive 45m early for biometric check');
    assert.equal(sbReload.getEl('xat-checklist-progress').textContent, '1 / 6 Ready');

    sbReload.getEl('xat-btn-reset-checklist').click();
    assert.equal(sbReload.getEl('xat-checklist-progress').textContent, '0 / 6 Ready');
    assert.equal(sbReload.getEl('toast').textContent, 'XAT checklist cleared');
  });
};
