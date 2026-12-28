/**
 * Exam Playbook — Behavioral Suite 04: App Boot, Shell, XAT & CAT Views, Notes & Checklists
 */
import type { CatPlanBindingKey, CatPlanValues } from '../../src/ts/types/index.ts';
import type { RegisterSuiteFn } from '../types.ts';
import { must } from '../types.ts';

function isCatPlanBindingKey(
  key: string | undefined,
  values: CatPlanValues
): key is CatPlanBindingKey {
  return typeof key === 'string' && Object.hasOwn(values, key);
}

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
    assert.equal(sb.getEl('export-fallback').download, 'cat_99_exam_day_playbook.html');
    const errRef = must(sb.getEl('error-log-form').elements.namedItem('reference'));
    assert.ok(errRef.placeholder.includes('Mock 2'), 'CAT error-log placeholder must replace XAT default');
    assert.equal(sb.getEl('tab-varc').textContent.includes('VARC'), true);
    assert.equal(sb.getEl('tab-dilr').textContent.includes('DILR'), true);
    assert.equal(sb.getEl('tab-qa').textContent.includes('QA'), true);

    const fixedSegs = sb.qsa('[data-profile-view="cat"] [data-fixed-segment]');
    assert.equal(fixedSegs.length, 24, 'All 24 CAT fixed timeline segments must render');
    for (const seg of fixedSegs) {
      assert.ok(seg.style.width.endsWith('%'), `Missing width on ${seg.dataset.fixedSegment}`);
      const clockText = seg.querySelector('[data-clock-time]')?.textContent ?? '';
      assert.match(clockText, /^\d+–\d+m$/, `Invalid clock time on ${seg.dataset.fixedSegment}`);
    }

    const stdValues = sb.PB.catPlanValues('standard');
    const planEls = sb.qsa('[data-profile-view="cat"] [data-plan]');
    assert.ok(planEls.length >= 20);
    for (const node of planEls) {
      const key = node.dataset.plan;
      if (isCatPlanBindingKey(key, stdValues)) {
        const expected = stdValues[key];
        assert.ok(expected.length > 0, `Empty expected value for data-plan=${key}`);
        assert.equal(node.textContent.trim(), expected, `Exact data-plan=${key} binding mismatch`);
      } else {
        assert.fail(`Unknown data-plan=${String(key)}`);
      }
    }

    const gateChk = must(sb.qs('.cat-chk[data-cat-chk="chk-varc-gate"]'));
    gateChk.click();
    assert.equal(gateChk.checked, true);

    const splitBtn = must(sb.qs('#panel-overview [data-profile-view="cat"] .varc-order-btn[data-varc-order="split"]'));
    splitBtn.click();
    assert.equal(gateChk.checked, false, 'Changing VARC mode must clear check:cat:chk-varc-gate');
    assert.equal(sb.getEl('overview-varc-bar').children.length, 5);
    assert.equal(sb.getEl('varc-tab-bar').children.length, 5);
    assert.equal(sb.getEl('cat-scenario-rows').children.length, 3);
    assert.equal(
      must(sb.qs('#panel-varc [data-profile-view="cat"] .varc-order-btn[data-varc-order="split"]')).getAttribute('aria-pressed'),
      'true',
      'Overview VARC switch must sync to VARC tab switch'
    );

    must(sb.getEl('overview-varc-bar').children[0]).click();
    assert.ok(sb.getEl('cat-timeline-readout').textContent.includes('VARC | Min 0–17'));

    // Reverse sync: switch mode from VARC tab and verify Overview switch + reload persistence
    const varcReadable = must(sb.qs('#panel-varc [data-profile-view="cat"] .varc-order-btn[data-varc-order="readable"]'));
    varcReadable.click();
    assert.equal(
      must(sb.qs('#panel-overview [data-profile-view="cat"] .varc-order-btn[data-varc-order="readable"]')).getAttribute('aria-pressed'),
      'true',
      'VARC tab switch must reverse-sync to Overview switch'
    );
    await sb.flushTimers();

    const sbReload = createSandbox({ sharedIdb: sb.idb });
    await sbReload.PB.createApp().start();
    await sbReload.flushTimers();
    assert.equal(sbReload.getEl('brand-badge').textContent, '99+');
    assert.equal(
      must(sbReload.qs('#panel-overview [data-profile-view="cat"] .varc-order-btn[data-varc-order="readable"]')).getAttribute('aria-pressed'),
      'true',
      'Active profile and VARC mode must persist in UI across reload'
    );
  });

  test('04c. Quick revision, dark mode, roving keyboard shortcuts, notes autosave & checklists persist across reload', async () => {
    const sb = createSandbox();
    await sb.PB.createApp().start();
    await sb.flushTimers();

    sb.getEl('btn-quick-revision').click();
    assert.equal(sb.getEl('xat-quick-revision').hidden, false);
    assert.equal(sb.getEl('xat-overview-full').hidden, true);
    assert.equal(sb.getEl('shared-overview-tools').hidden, true);
    assert.equal(sb.getEl('btn-quick-revision').getAttribute('aria-pressed'), 'true');

    sb.getEl('tab-overview').dispatchEvent({ type: 'keydown', key: 'ArrowRight', bubbles: true });
    assert.equal(sb.getEl('panel-varc').classList.contains('hidden'), false);
    assert.equal(sb.getEl('xat-quick-revision').hidden, true);
    assert.equal(sb.getEl('shared-overview-tools').hidden, false);
    assert.equal(sb.getEl('tab-varc').getAttribute('aria-selected'), 'true');
    assert.equal(sb.getEl('tab-varc').getAttribute('tabindex'), '0');
    assert.equal(sb.getEl('tab-overview').getAttribute('tabindex'), '-1');

    sb.getEl('tab-varc').dispatchEvent({ type: 'keydown', key: 'ArrowLeft', bubbles: true });
    assert.equal(sb.getEl('tab-overview').getAttribute('aria-selected'), 'true');
    assert.equal(sb.getEl('tab-overview').getAttribute('tabindex'), '0');

    sb.getEl('tab-overview').dispatchEvent({ type: 'keydown', key: 'End', bubbles: true });
    assert.equal(sb.getEl('tab-qa').getAttribute('aria-selected'), 'true');
    assert.equal(sb.getEl('tab-qa').getAttribute('tabindex'), '0');

    sb.getEl('tab-qa').dispatchEvent({ type: 'keydown', key: 'Home', bubbles: true });
    assert.equal(sb.getEl('tab-overview').getAttribute('aria-selected'), 'true');

    sb.getEl('tab-overview').dispatchEvent({ type: 'keydown', key: '4', bubbles: true });
    assert.equal(sb.getEl('panel-qa').classList.contains('hidden'), false);
    assert.equal(sb.getEl('tab-qa').getAttribute('aria-selected'), 'true');

    // Typing digits inside a note textarea must never hijack tab navigation
    const noteQa = must(sb.qs('textarea[data-note-key="qa"]'));
    noteQa.dispatchEvent({ type: 'keydown', key: '1', bubbles: true });
    assert.equal(sb.getEl('panel-qa').classList.contains('hidden'), false, 'Typing in textarea must not switch tabs');

    sb.getEl('btn-theme').click();
    assert.equal(sb.document.documentElement.classList.contains('dark'), true);
    assert.equal(sb.getEl('btn-theme').getAttribute('aria-pressed'), 'true');

    const noteOv = must(sb.qs('textarea[data-note-key="overview"]'));
    noteOv.value = 'x'.repeat(25050);
    noteOv.dispatchEvent({ type: 'input', bubbles: true });
    assert.equal(noteOv.value.length, 25000, 'Over-limit note input must clamp safely without throwing');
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

  test('04d. Runtime DOMContentLoaded listener boots the application automatically', async () => {
    const sb = createSandbox();
    assert.equal(sb.document.documentElement.dataset.appVersion, undefined);
    assert.equal(sb.getEl('xat-master-bar').children.length, 0);

    sb.document.dispatchEvent('DOMContentLoaded');
    await sb.flushTimers();

    assert.equal(sb.document.documentElement.dataset.appVersion, sb.PB.APP_VERSION);
    assert.equal(sb.document.body.inert, false);
    assert.equal(sb.getEl('brand-badge').textContent, 'XLRI');
    assert.equal(sb.getEl('xat-master-bar').children.length, 4);
  });
};
