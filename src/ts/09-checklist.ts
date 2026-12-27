/* =========================================================================
 * 09. PROFILE-SCOPED READINESS CHECKLISTS (ALL BUILT-IN PACKS & CUSTOM)
 * ========================================================================= */
import { EXAM_CATALOG } from '../exams/_catalog';
import { byIdOrNull, queryAllAs } from './02b-dom';
import { resolveActiveProfile } from './03-profiles';
import type { ChecklistApi, PersistenceApi } from './types/index';

export function createChecklistView(
  storage: PersistenceApi,
  showToast: (message: string) => void
): ChecklistApi {
  function renderGroup(
    profileId: string,
    selector: string,
    attrName: string,
    progressId: string
  ): void {
    const checkboxes = queryAllAs(document, selector, HTMLInputElement);
    const checklistState = storage.view().checklist;
    let checkedCount = 0;
    checkboxes.forEach((chk) => {
      const id = chk.getAttribute(attrName);
      const isChecked = id ? Boolean(checklistState[`${profileId}:${id}`]) : false;
      chk.checked = isChecked;
      if (isChecked) checkedCount++;
    });
    const progressEl = byIdOrNull(progressId);
    if (progressEl) {
      progressEl.textContent = `${checkedCount} / ${checkboxes.length} Ready`;
      const allDone = checkboxes.length > 0 && checkedCount === checkboxes.length;
      progressEl.classList.toggle('text-dilr', allDone);
      progressEl.classList.toggle('border-dilr/40', allDone);
    }
  }

  function render(): void {
    for (const pack of EXAM_CATALOG) {
      renderGroup(
        pack.id,
        pack.checklist.checkboxSelector,
        pack.checklist.itemAttr,
        pack.checklist.progressId
      );
    }
    const active = resolveActiveProfile(storage.view());
    if (active.kind === 'custom') {
      renderGroup(active.id, '.custom-chk', 'data-custom-chk', 'custom-checklist-progress');
    }
  }

  function bind(): void {
    for (const pack of EXAM_CATALOG) {
      const spec = pack.checklist;
      queryAllAs(document, spec.checkboxSelector, HTMLInputElement).forEach((chk) => {
        chk.addEventListener('change', () => {
          const itemId = chk.getAttribute(spec.itemAttr);
          if (!itemId) return;
          storage.setRecord(`check:${pack.id}:${itemId}`, chk.checked);
          render();
        });
      });

      byIdOrNull(spec.resetButtonId)?.addEventListener('click', () => {
        if (spec.knownKeys && spec.knownKeys.length > 0) {
          for (const key of spec.knownKeys) {
            storage.setRecord(`check:${pack.id}:${key}`, false);
          }
        } else {
          queryAllAs(document, spec.checkboxSelector, HTMLInputElement).forEach((chk) => {
            const itemId = chk.getAttribute(spec.itemAttr);
            if (itemId) storage.setRecord(`check:${pack.id}:${itemId}`, false);
          });
        }
        render();
        showToast(spec.resetToast);
      });
    }

    byIdOrNull('custom-btn-reset-checklist')?.addEventListener('click', () => {
      const active = resolveActiveProfile(storage.view());
      if (active.kind !== 'custom') return;
      queryAllAs(document, '.custom-chk', HTMLInputElement).forEach((chk) => {
        const itemId = chk.getAttribute('data-custom-chk');
        if (itemId) storage.setRecord(`check:${active.id}:${itemId}`, false);
      });
      render();
      showToast('Checklist cleared');
    });
  }

  return Object.freeze({ render, bind });
}
