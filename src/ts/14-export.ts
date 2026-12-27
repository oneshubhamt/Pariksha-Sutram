/* =========================================================================
 * 14. PORTABLE SELF-CLONING HTML BACKUP & CLEAN SHAREABLE TEMPLATE EXPORT
 * ========================================================================= */
import { EXAM_CATALOG } from '../exams/_catalog';
import { MAX_NOTE_LEN, NOTE_SLOTS } from './01-constants';
import { isOneOf, slugifyFilename } from './02a-utils-pure';
import {
  byAnchor,
  byButton,
  byForm,
  byIdOrNull,
  getFormField,
  queryAllAs,
  queryOneAs
} from './02b-dom';
import { resolveActiveProfile } from './03-profiles';
import { readSnapshot } from './04-schema';
import type { ExportApi, PersistenceApi } from './types/index';

export function createExportView(
  storage: PersistenceApi,
  showToast: (message: string) => void
): ExportApi {
  let exporting = false;
  let exportUrl: string | null = null;

  function hasUnsavedErrorDraft(errorForm: HTMLFormElement): boolean {
    const cause = getFormField(errorForm, 'cause')?.value.trim() ?? '';
    const correction = getFormField(errorForm, 'correction')?.value.trim() ?? '';
    const reference = getFormField(errorForm, 'reference')?.value.trim() ?? '';
    return Boolean(cause || correction || reference);
  }

  async function exportHtml(cleanTemplate = false): Promise<void> {
    if (exporting) return;
    const exportButton = byButton('btn-export-html');
    const errorForm = byForm('error-log-form');
    if (
      !cleanTemplate &&
      hasUnsavedErrorDraft(errorForm) &&
      !window.confirm(
        'An error-log draft has not been submitted. Export saved records without this draft?'
      )
    ) {
      return;
    }

    exporting = true;
    exportButton.disabled = true;
    try {
      const active = resolveActiveProfile(storage.view());
      let clampedAny = false;
      if (!cleanTemplate) {
        queryAllAs(document, 'textarea[data-note-key]', HTMLTextAreaElement).forEach((ta) => {
          const slot = ta.dataset.noteKey;
          if (!isOneOf(NOTE_SLOTS, slot)) return;
          if (ta.value.length > MAX_NOTE_LEN) {
            ta.value = ta.value.slice(0, MAX_NOTE_LEN);
            clampedAny = true;
          }
          const fullKey = `${active.id}:${slot}`;
          if (ta.value !== (storage.view().notes[fullKey] ?? '')) {
            storage.setRecord(`note:${active.id}:${slot}`, ta.value);
          }
        });
      }
      const refreshed = storage.isOpen() && (await storage.reconcileDatabase());
      const portable = cleanTemplate
        ? storage.safeSnapshot(
            (r) => r.key.startsWith('pref:') || (r.key.startsWith('profile:') && r.value !== null)
          )
        : storage.safeSnapshot();
      readSnapshot(portable);

      const rawClone = document.documentElement.cloneNode(true);
      if (!(rawClone instanceof HTMLElement)) {
        throw new Error('Could not clone document root');
      }
      const clone = rawClone;
      clone.classList.toggle('dark', storage.view().theme === 'dark');

      queryAllAs(clone, 'textarea[data-note-key]', HTMLTextAreaElement).forEach((ta) => {
        ta.value = '';
        ta.textContent = '';
      });

      const cloneExportBtn = queryOneAs(clone, '#btn-export-html', HTMLButtonElement);
      if (cloneExportBtn) cloneExportBtn.disabled = false;
      const cloneRetryBtn = queryOneAs(clone, '#btn-retry-storage', HTMLButtonElement);
      if (cloneRetryBtn) {
        cloneRetryBtn.disabled = false;
        cloneRetryBtn.hidden = true;
      }
      const cloneBackdrop = queryOneAs(clone, '#profile-modal-backdrop', HTMLElement);
      if (cloneBackdrop) cloneBackdrop.hidden = true;
      const cloneCustomForm = queryOneAs(clone, '#custom-profile-form', HTMLElement);
      if (cloneCustomForm) cloneCustomForm.hidden = true;
      for (const sel of ['#playbook-header', '#playbook-main', 'footer']) {
        const bgEl = queryOneAs(clone, sel, HTMLElement);
        if (bgEl) {
          bgEl.inert = false;
          bgEl.removeAttribute('inert');
        }
      }

      queryAllAs(clone, 'input[type="checkbox"]', HTMLInputElement).forEach((chk) => {
        chk.removeAttribute('checked');
      });

      const embeddedClone = clone.querySelector('#embedded-user-state');
      if (embeddedClone) embeddedClone.textContent = `\n    ${portable}\n  `;

      queryAllAs(clone, '[data-overview-detail]', HTMLDetailsElement).forEach((details) => {
        details.open = false;
      });

      const revisionPairs: ReadonlyArray<readonly [string, string]> = [
        ...EXAM_CATALOG.map(
          (pack) => [pack.revision.quickRevisionId, pack.revision.fullOverviewId] as const
        ),
        ['custom-quick-revision', 'custom-overview-full'] as const
      ];
      for (const [revId, fullId] of revisionPairs) {
        const revEl = queryOneAs(clone, `#${revId}`, HTMLElement);
        if (revEl) revEl.hidden = true;
        const fullEl = queryOneAs(clone, `#${fullId}`, HTMLElement);
        if (fullEl) fullEl.hidden = false;
      }

      const sharedClone = queryOneAs(clone, '#shared-overview-tools', HTMLElement);
      if (sharedClone) sharedClone.hidden = false;
      clone.querySelector('#btn-quick-revision')?.setAttribute('aria-pressed', 'false');
      clone.querySelector('#error-log-list')?.replaceChildren();
      const cloneErrCount = clone.querySelector('#error-log-count');
      if (cloneErrCount) cloneErrCount.textContent = 'Loading…';

      const cloneForm = queryOneAs(clone, '#error-log-form', HTMLFormElement);
      if (cloneForm) {
        cloneForm.reset();
        queryAllAs(cloneForm, 'textarea', HTMLTextAreaElement).forEach((ta) => {
          ta.value = '';
          ta.textContent = '';
        });
        queryAllAs(cloneForm, 'input', HTMLInputElement).forEach((input) => {
          input.value = '';
          input.removeAttribute('value');
        });
      }

      const cloneFallback = queryOneAs(clone, '#export-fallback', HTMLAnchorElement);
      if (cloneFallback) {
        cloneFallback.hidden = true;
        cloneFallback.removeAttribute('href');
      }
      const cloneSubmit = clone.querySelector('#error-log-submit');
      if (cloneSubmit) cloneSubmit.textContent = 'Add error';
      const cloneCancel = queryOneAs(clone, '#error-log-cancel', HTMLElement);
      if (cloneCancel) cloneCancel.hidden = true;

      const cloneStatus = queryOneAs(clone, '#storage-status', HTMLElement);
      if (cloneStatus) {
        cloneStatus.textContent = 'Loading…';
        cloneStatus.hidden = true;
      }
      clone.querySelectorAll('[data-note-status]').forEach((node) => {
        node.textContent = 'Loading…';
      });

      const toastClone = clone.querySelector('#toast');
      if (toastClone) {
        toastClone.textContent = 'Saved';
        toastClone.classList.add('opacity-0', 'translate-y-2');
        toastClone.classList.remove('opacity-100', 'translate-y-0');
      }

      const htmlContent = `<!DOCTYPE html>\n${clone.outerHTML}`;
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      if (exportUrl) URL.revokeObjectURL(exportUrl);
      exportUrl = URL.createObjectURL(blob);

      const fallback = byAnchor('export-fallback');
      const slug = slugifyFilename(active.meta.shortPill);
      fallback.download = cleanTemplate
        ? 'exam_playbook_share_template.html'
        : `${slug}_exam_day_playbook.html`;
      fallback.href = exportUrl;
      fallback.hidden = false;
      fallback.click();

      showToast(
        cleanTemplate
          ? 'Clean shareable template ready (personal notes & errors stripped)'
          : refreshed
            ? clampedAny
              ? `Personal HTML backup ready (over-limit note trimmed to ${MAX_NOTE_LEN.toLocaleString()} chars) — use the download link if needed`
              : 'Personal HTML backup ready — use the download link if needed'
            : 'Backup ready — latest saved changes could not be checked'
      );
    } catch (err: unknown) {
      console.error('Export failed:', err);
      showToast('Export error — please try again');
    } finally {
      exporting = false;
      exportButton.disabled = false;
    }
  }

  function bind(): void {
    window.addEventListener('pagehide', (event) => {
      if (!event.persisted && exportUrl) {
        URL.revokeObjectURL(exportUrl);
        exportUrl = null;
      }
    });
    byIdOrNull('btn-export-html')?.addEventListener('click', () => {
      void exportHtml(false);
    });
  }

  return Object.freeze({
    bind,
    exportCleanTemplate: () => exportHtml(true)
  });
}
