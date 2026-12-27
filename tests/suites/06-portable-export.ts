/**
 * Exam Playbook — Behavioral Suite 06: Portable HTML Export, Clean Template & Offline Round-Trip
 */
import type { RegisterSuiteFn } from '../types.ts';
import { must } from '../types.ts';

function extractEmbeddedJson(exportedHtml: string): string {
  const match = /<script id="embedded-user-state" type="application\/json">([\s\S]*?)<\/script>/.exec(exportedHtml);
  if (!match || !match[1]) {
    throw new Error('Exported HTML missing #embedded-user-state script');
  }
  return match[1].trim();
}

export const registerSuite: RegisterSuiteFn = ({ test, assert, createSandbox }) => {
  test('06a. Personal HTML backup flushes dirty notes, confirms unsaved error draft, sanitizes clone & round-trips offline', async () => {
    const sb = createSandbox();
    await sb.PB.createApp().start();
    await sb.flushTimers();

    sb.getEl('btn-theme').click();
    must(sb.qs('.xat-chk[data-xat-chk="xat-dm-stack"]')).click();
    const errForm = sb.getEl('error-log-form');
    must(errForm.elements.namedItem('cause')).value = 'Misread stem negation';
    must(errForm.elements.namedItem('correction')).value = 'Underline EXCEPT / NOT';
    errForm.dispatchEvent({ type: 'submit', bubbles: true });
    await sb.flushTimers();

    must(errForm.elements.namedItem('cause')).value = 'Unsaved draft';
    sb.window.confirmResult = false;
    sb.getEl('btn-export-html').click();
    await sb.tick();
    assert.equal(sb.blobs.size, 0, 'Cancelled unsaved-draft prompt must abort export');

    const noteOv = must(sb.qs('textarea[data-note-key="overview"]'));
    noteOv.value = 'Dirty unsaved note flushed on export';
    sb.window.confirmResult = true;
    sb.getEl('btn-export-html').click();
    await sb.tick();
    await sb.flushTimers();

    assert.equal(sb.blobs.size, 1);
    const fallback = sb.getEl('export-fallback');
    assert.equal(fallback.hidden, false);
    assert.equal(fallback.download, 'xat_2027_exam_day_playbook.html');
    assert.equal(sb.getEl('toast').textContent, 'Personal HTML backup ready — use the download link if needed');

    const exportedHtml = must(sb.blobs.get(fallback.href)).text;
    assert.ok(exportedHtml.startsWith('<!DOCTYPE html>\n<html'));
    assert.equal(exportedHtml.includes('Unsaved draft'), false, 'Unsaved form draft must be stripped from clone');
    assert.match(exportedHtml, /<[^>]*id="storage-status"[^>]*\bhidden\b[^>]*>Loading…<\//);

    const embeddedRaw = extractEmbeddedJson(exportedHtml);
    const sbOffline = createSandbox({ embeddedSnapshot: embeddedRaw, idbEnabled: true });
    await sbOffline.PB.createApp().start();
    await sbOffline.flushTimers();

    assert.equal(sbOffline.document.documentElement.classList.contains('dark'), true);
    assert.equal(must(sbOffline.qs('.xat-chk[data-xat-chk="xat-dm-stack"]')).checked, true);
    assert.equal(must(sbOffline.qs('textarea[data-note-key="overview"]')).value, 'Dirty unsaved note flushed on export');
    assert.equal(sbOffline.getEl('error-log-count').textContent, '1 entries · 1 open');
  });

  test('06b. Clean shareable template keeps prefs & custom profiles while stripping personal notes, checks & errors', async () => {
    const sb = createSandbox();
    await sb.PB.createApp().start();
    await sb.flushTimers();

    const noteOv = must(sb.qs('textarea[data-note-key="overview"]'));
    noteOv.value = 'Private mock scores 42/75';
    noteOv.dispatchEvent({ type: 'input', bubbles: true });
    must(sb.qs('.xat-chk[data-xat-chk="xat-gk-20"]')).click();
    const errForm = sb.getEl('error-log-form');
    must(errForm.elements.namedItem('cause')).value = 'Private mistake';
    must(errForm.elements.namedItem('correction')).value = 'Private fix';
    errForm.dispatchEvent({ type: 'submit', bubbles: true });

    sb.getEl('btn-exam-profile').click();
    sb.getEl('btn-new-custom-profile').click();
    const cform = sb.getEl('custom-profile-form');
    must(cform.elements.namedItem('name')).value = 'SNAP 60-Min Sprint';
    must(cform.elements.namedItem('badge')).value = 'SNAP';
    must(cform.elements.namedItem('subtitle')).value = '60 MIN · 60 Qs';
    must(cform.elements.namedItem('goal')).value = '44+ / 60';
    cform.dispatchEvent({ type: 'submit', bubbles: true });
    await sb.flushTimers();

    sb.getEl('btn-exam-profile').click();
    sb.getEl('btn-share-clean-html').click();
    await sb.tick();
    await sb.flushTimers();

    const fallback = sb.getEl('export-fallback');
    assert.equal(fallback.download, 'exam_playbook_share_template.html');
    const cleanHtml = must(sb.blobs.get(fallback.href)).text;
    assert.equal(cleanHtml.includes('Private mock scores'), false);
    assert.equal(cleanHtml.includes('Private mistake'), false);

    const parsed = JSON.parse(extractEmbeddedJson(cleanHtml)) as {
      schemaVersion: number;
      records: Array<{ key: string }>;
    };
    assert.equal(parsed.schemaVersion, 3);
    assert.equal(parsed.records.some((r) => r.key.startsWith('note:')), false);
    assert.equal(parsed.records.some((r) => r.key.startsWith('check:')), false);
    assert.equal(parsed.records.some((r) => r.key.startsWith('error:')), false);
    assert.equal(parsed.records.some((r) => r.key.startsWith('profile:')), true);
    assert.equal(parsed.records.some((r) => r.key === 'pref:activeProfile'), true);

    sb.window.dispatchEvent({ type: 'pagehide', persisted: false });
    assert.equal(sb.revokedUrls.length, 1);
  });
};
