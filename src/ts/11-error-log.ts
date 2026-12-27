/* =========================================================================
 * 11. PROFILE-SCOPED DAILY ERROR LOG CRUD & FILTERING
 * ========================================================================= */
import { ERROR_STATUSES } from './01-constants';
import { isOneOf, isValidIsoDate, localDateIso, uid } from './02a-utils-pure';
import {
  byButton,
  byForm,
  byId,
  byIdOrNull,
  bySelect,
  createOption,
  el,
  getFormField,
  readFormString,
  setFormFieldValue,
  setTextById
} from './02b-dom';
import { resolveActiveProfile } from './03-profiles';
import { isValidErrorEntry } from './04-schema';
import type { ErrorEntry, ErrorLogApi, PersistenceApi } from './types/index';

export function createErrorLogView(
  storage: PersistenceApi,
  showToast: (message: string) => void
): ErrorLogApi {
  let editingError: string | null = null;
  let lastProfileId: string | null = null;

  function resetErrorForm(): void {
    const form = byForm('error-log-form');
    editingError = null;
    form.reset();
    setFormFieldValue(form, 'date', localDateIso());
    setTextById('error-log-submit', 'Add error');
    const cancelBtn = byIdOrNull('error-log-cancel');
    if (cancelBtn) cancelBtn.hidden = true;
  }

  function syncFormOptions(): void {
    const active = resolveActiveProfile(storage.view());
    const formEl = byIdOrNull('error-log-form');
    const filterEl = byIdOrNull('error-log-filter');
    if (!(formEl instanceof HTMLFormElement) || !(filterEl instanceof HTMLSelectElement)) return;
    if (lastProfileId === active.id) return;
    lastProfileId = active.id;

    const secSelect = getFormField(formEl, 'section');
    const catSelect = getFormField(formEl, 'category');
    if (secSelect instanceof HTMLSelectElement) {
      secSelect.replaceChildren(...active.meta.errorSections.map((s) => createOption(s, s)));
    }
    if (catSelect instanceof HTMLSelectElement) {
      catSelect.replaceChildren(...active.meta.errorCategories.map((c) => createOption(c, c)));
    }
    filterEl.replaceChildren(
      createOption('all', 'All sections'),
      ...active.meta.errorSections.map((s) => createOption(s, s))
    );
    setTextById('error-log-profile-tag', active.meta.shortPill);
    resetErrorForm();
  }

  function populateFormForEdit(id: string, entry: ErrorEntry): void {
    editingError = id;
    const form = byForm('error-log-form');
    setFormFieldValue(form, 'date', entry.date);
    setFormFieldValue(form, 'section', entry.section);
    setFormFieldValue(form, 'category', entry.category);
    setFormFieldValue(form, 'status', entry.status);
    setFormFieldValue(form, 'reference', entry.reference);
    setFormFieldValue(form, 'cause', entry.cause);
    setFormFieldValue(form, 'correction', entry.correction);
    setFormFieldValue(form, 'marks', entry.marks === null ? '' : String(entry.marks));
    setFormFieldValue(form, 'minutes', entry.minutes === null ? '' : String(entry.minutes));
    setTextById('error-log-submit', 'Save edit');
    byButton('error-log-cancel').hidden = false;
    form.scrollIntoView({ block: 'center' });
    getFormField(form, 'cause')?.focus();
  }

  function render(): void {
    syncFormOptions();
    const state = storage.view();
    const active = resolveActiveProfile(state);
    const list = byId('error-log-list');
    const filter = bySelect('error-log-filter').value;
    const all = Object.entries(state.errors).filter(([, entry]) => entry.profile === active.id);
    const openCount = all.filter(([, entry]) => entry.status === 'open').length;
    setTextById('error-log-count', `${all.length} entries · ${openCount} open`);

    list.replaceChildren();
    const shown = all
      .filter(([, entry]) => filter === 'all' || entry.section === filter)
      .sort(
        (a, b) =>
          b[1].date.localeCompare(a[1].date) ||
          storage.recordTime(`error:${b[0]}`) - storage.recordTime(`error:${a[0]}`)
      );

    if (!shown.length) {
      list.append(
        el('p', {
          text: `No error-log entries for ${active.meta.shortPill} in this view.`,
          className: 'text-muted dark:text-darkMuted'
        })
      );
      return;
    }

    for (const [id, entry] of shown) {
      const card = el('article', {
        className: 'border border-hairline dark:border-darkHairline rounded-lg p-3 space-y-2 break-inside-avoid'
      });

      card.append(
        el('h4', {
          text: [
            entry.date,
            entry.section,
            entry.category,
            entry.status === 'open' ? 'Open' : 'Reviewed'
          ].join(' · '),
          className: 'font-semibold'
        })
      );

      if (entry.reference) {
        card.append(
          el('p', {
            text: entry.reference,
            className: 'text-muted dark:text-darkMuted break-words'
          })
        );
      }

      card.append(
        el('p', {
          text: `Root cause: ${entry.cause}`,
          className: 'whitespace-pre-wrap break-words'
        }),
        el('p', {
          text: `Correction / recall: ${entry.correction}`,
          className: 'whitespace-pre-wrap break-words font-medium'
        })
      );

      if (entry.marks !== null || entry.minutes !== null) {
        const lossText = [
          entry.marks === null ? '' : `${entry.marks} marks lost`,
          entry.minutes === null ? '' : `${entry.minutes} min lost`
        ]
          .filter(Boolean)
          .join(' · ');
        card.append(
          el('p', {
            text: lossText,
            className: 'text-muted dark:text-darkMuted'
          })
        );
      }

      const actions = el(
        'div',
        { className: 'no-print flex flex-wrap gap-4' },
        el('button', {
          type: 'button',
          text: 'Edit',
          className: 'underline font-medium',
          onClick: () => populateFormForEdit(id, entry)
        }),
        el('button', {
          type: 'button',
          text: entry.status === 'open' ? 'Mark reviewed' : 'Reopen',
          className: 'underline font-medium',
          onClick: () => {
            storage.setRecord(`error:${id}`, {
              ...entry,
              status: entry.status === 'open' ? 'reviewed' : 'open'
            });
            if (editingError === id) resetErrorForm();
            render();
          }
        }),
        el('button', {
          type: 'button',
          text: 'Delete',
          className: 'underline font-medium',
          onClick: () => {
            if (!window.confirm('Delete this error-log entry?')) return;
            storage.setRecord(`error:${id}`, null);
            if (editingError === id) resetErrorForm();
            render();
          }
        })
      );

      card.append(actions);
      list.append(card);
    }
  }

  function bind(): void {
    const form = byForm('error-log-form');
    syncFormOptions();
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const active = resolveActiveProfile(storage.view());
      const fd = new FormData(form);
      const rawDate = readFormString(fd, 'date');
      const rawStatus = readFormString(fd, 'status');
      const marksRaw = readFormString(fd, 'marks');
      const minutesRaw = readFormString(fd, 'minutes');

      if (!isValidIsoDate(rawDate) || !isOneOf(ERROR_STATUSES, rawStatus)) {
        showToast('Check required error-log fields');
        return;
      }

      const candidate: ErrorEntry = {
        profile: active.id,
        date: rawDate,
        section: readFormString(fd, 'section'),
        category: readFormString(fd, 'category'),
        status: rawStatus,
        reference: readFormString(fd, 'reference').trim(),
        cause: readFormString(fd, 'cause').trim(),
        correction: readFormString(fd, 'correction').trim(),
        marks: marksRaw === '' ? null : Number(marksRaw),
        minutes: minutesRaw === '' ? null : Number(minutesRaw)
      };

      if (!isValidErrorEntry(candidate)) {
        showToast('Check required error-log fields');
        return;
      }

      const id = editingError || uid();
      try {
        storage.setRecord(`error:${id}`, candidate);
      } catch {
        showToast('Check required error-log fields');
        return;
      }
      resetErrorForm();
      render();
      showToast(`Error saved to ${active.meta.shortPill}`);
    });

    byButton('error-log-cancel').addEventListener('click', resetErrorForm);
    bySelect('error-log-filter').addEventListener('change', render);
  }

  return Object.freeze({ render, bind });
}
