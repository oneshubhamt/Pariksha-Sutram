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
import type { ErrorEntry, ErrorLogApi, PersistenceApi, ResolvedProfile } from './types/index';

interface StashedErrorDraft {
  readonly editingError: string | null;
  readonly date: string;
  readonly section: string;
  readonly category: string;
  readonly status: string;
  readonly reference: string;
  readonly cause: string;
  readonly correction: string;
  readonly marks: string;
  readonly minutes: string;
}

export function createErrorLogView(
  storage: PersistenceApi,
  showToast: (message: string) => void
): ErrorLogApi {
  let editingError: string | null = null;
  let lastProfileId: string | null = null;
  let lastProfileSig: string | null = null;
  const filterByProfile = new Map<string, string>();
  const draftByProfile = new Map<string, StashedErrorDraft>();

  function readFieldValue(form: HTMLFormElement, name: string): string {
    return getFormField(form, name)?.value ?? '';
  }

  function hasUnsavedDraft(): boolean {
    const formEl = byIdOrNull('error-log-form');
    if (!(formEl instanceof HTMLFormElement)) return false;
    if (editingError !== null) return true;
    const reference = readFieldValue(formEl, 'reference').trim();
    const cause = readFieldValue(formEl, 'cause').trim();
    const correction = readFieldValue(formEl, 'correction').trim();
    const marks = readFieldValue(formEl, 'marks').trim();
    const minutes = readFieldValue(formEl, 'minutes').trim();
    return Boolean(reference || cause || correction || marks || minutes);
  }

  function captureDraft(form: HTMLFormElement): StashedErrorDraft {
    return {
      editingError,
      date: readFieldValue(form, 'date'),
      section: readFieldValue(form, 'section'),
      category: readFieldValue(form, 'category'),
      status: readFieldValue(form, 'status'),
      reference: readFieldValue(form, 'reference'),
      cause: readFieldValue(form, 'cause'),
      correction: readFieldValue(form, 'correction'),
      marks: readFieldValue(form, 'marks'),
      minutes: readFieldValue(form, 'minutes')
    };
  }

  function populateSelectOptions(
    select: HTMLSelectElement,
    values: readonly string[],
    selectedValue = '',
    preserveMissing = false
  ): void {
    const opts: HTMLOptionElement[] = values.map((v) => createOption(v, v));
    const hasMatch = selectedValue !== '' && values.includes(selectedValue);
    if (!hasMatch && preserveMissing && selectedValue !== '') {
      opts.push(createOption(selectedValue, `${selectedValue} (renamed)`));
    }
    select.replaceChildren(...opts);
    if (hasMatch || (preserveMissing && selectedValue !== '')) {
      select.value = selectedValue;
    } else if (values[0] !== undefined) {
      select.value = values[0];
    }
  }

  function restoreDraft(
    form: HTMLFormElement,
    draft: StashedErrorDraft,
    active: ResolvedProfile
  ): void {
    form.reset();
    const stillExists =
      draft.editingError !== null && Object.hasOwn(storage.view().errors, draft.editingError);
    editingError = stillExists ? draft.editingError : null;
    const secSelect = getFormField(form, 'section');
    const catSelect = getFormField(form, 'category');
    if (secSelect instanceof HTMLSelectElement) {
      populateSelectOptions(secSelect, active.meta.errorSections, draft.section, editingError !== null);
    }
    if (catSelect instanceof HTMLSelectElement) {
      populateSelectOptions(catSelect, active.meta.errorCategories, draft.category, editingError !== null);
    }
    setFormFieldValue(form, 'date', draft.date || localDateIso());
    if (isOneOf(ERROR_STATUSES, draft.status)) {
      setFormFieldValue(form, 'status', draft.status);
    }
    setFormFieldValue(form, 'reference', draft.reference);
    setFormFieldValue(form, 'cause', draft.cause);
    setFormFieldValue(form, 'correction', draft.correction);
    setFormFieldValue(form, 'marks', draft.marks);
    setFormFieldValue(form, 'minutes', draft.minutes);
    setTextById('error-log-submit', editingError ? 'Save edit' : 'Add error');
    const cancelBtn = byIdOrNull('error-log-cancel');
    if (cancelBtn) cancelBtn.hidden = editingError === null;
  }

  function resetErrorForm(): void {
    const form = byForm('error-log-form');
    const active = resolveActiveProfile(storage.view());
    editingError = null;
    const secSelect = getFormField(form, 'section');
    const catSelect = getFormField(form, 'category');
    if (secSelect instanceof HTMLSelectElement) {
      populateSelectOptions(secSelect, active.meta.errorSections);
    }
    if (catSelect instanceof HTMLSelectElement) {
      populateSelectOptions(catSelect, active.meta.errorCategories);
    }
    form.reset();
    setFormFieldValue(form, 'date', localDateIso());
    setTextById('error-log-submit', 'Add error');
    const cancelBtn = byIdOrNull('error-log-cancel');
    if (cancelBtn) cancelBtn.hidden = true;
    if (lastProfileId) draftByProfile.delete(lastProfileId);
  }

  function discardProfileState(profileId: string): void {
    filterByProfile.delete(profileId);
    draftByProfile.delete(profileId);
    if (lastProfileId === profileId) {
      lastProfileId = null;
      lastProfileSig = null;
      editingError = null;
      const formEl = byIdOrNull('error-log-form');
      if (formEl instanceof HTMLFormElement) {
        formEl.reset();
        setFormFieldValue(formEl, 'date', localDateIso());
      }
      setTextById('error-log-submit', 'Add error');
      const cancelBtn = byIdOrNull('error-log-cancel');
      if (cancelBtn) cancelBtn.hidden = true;
    }
  }

  function syncFormOptions(): void {
    const active = resolveActiveProfile(storage.view());
    const formEl = byIdOrNull('error-log-form');
    const filterEl = byIdOrNull('error-log-filter');
    if (!(formEl instanceof HTMLFormElement) || !(filterEl instanceof HTMLSelectElement)) return;

    const sig = JSON.stringify([
      active.id,
      active.meta.shortPill,
      active.meta.errorSections,
      active.meta.errorCategories,
      active.meta.errorPlaceholders
    ]);
    if (lastProfileSig === sig) return;
    const prevProfileId = lastProfileId;
    const profileSwitched = prevProfileId !== active.id;
    const prevFilter = filterEl.value;
    const secSelect = getFormField(formEl, 'section');
    const catSelect = getFormField(formEl, 'category');
    const prevSection = secSelect instanceof HTMLSelectElement ? secSelect.value : '';
    const prevCategory = catSelect instanceof HTMLSelectElement ? catSelect.value : '';

    if (prevProfileId !== null && profileSwitched) {
      filterByProfile.set(prevProfileId, prevFilter);
      if (hasUnsavedDraft()) {
        draftByProfile.set(prevProfileId, captureDraft(formEl));
      } else {
        draftByProfile.delete(prevProfileId);
      }
    }

    lastProfileId = active.id;
    lastProfileSig = sig;

    const keepMissing = !profileSwitched && editingError !== null;
    if (secSelect instanceof HTMLSelectElement) {
      populateSelectOptions(
        secSelect,
        active.meta.errorSections,
        profileSwitched ? '' : prevSection,
        keepMissing
      );
    }
    if (catSelect instanceof HTMLSelectElement) {
      populateSelectOptions(
        catSelect,
        active.meta.errorCategories,
        profileSwitched ? '' : prevCategory,
        keepMissing
      );
    }
    filterEl.replaceChildren(
      createOption('all', 'All sections'),
      ...active.meta.errorSections.map((s) => createOption(s, s))
    );
    const desiredFilter = profileSwitched ? (filterByProfile.get(active.id) ?? 'all') : prevFilter;
    filterEl.value =
      desiredFilter !== 'all' && active.meta.errorSections.includes(desiredFilter)
        ? desiredFilter
        : 'all';
    filterByProfile.set(active.id, filterEl.value);

    const refField = getFormField(formEl, 'reference');
    const causeField = getFormField(formEl, 'cause');
    const corrField = getFormField(formEl, 'correction');
    if (refField instanceof HTMLInputElement) {
      refField.placeholder = active.meta.errorPlaceholders.reference;
    }
    if (causeField instanceof HTMLTextAreaElement) {
      causeField.placeholder = active.meta.errorPlaceholders.cause;
    }
    if (corrField instanceof HTMLTextAreaElement) {
      corrField.placeholder = active.meta.errorPlaceholders.correction;
    }

    setTextById('error-log-profile-tag', active.meta.shortPill);
    if (profileSwitched) {
      const stashed = draftByProfile.get(active.id);
      if (stashed) restoreDraft(formEl, stashed, active);
      else resetErrorForm();
    }
  }

  function populateFormForEdit(id: string, entry: ErrorEntry): void {
    const active = resolveActiveProfile(storage.view());
    editingError = id;
    const form = byForm('error-log-form');
    const secSelect = getFormField(form, 'section');
    const catSelect = getFormField(form, 'category');
    if (secSelect instanceof HTMLSelectElement) {
      populateSelectOptions(secSelect, active.meta.errorSections, entry.section, true);
    }
    if (catSelect instanceof HTMLSelectElement) {
      populateSelectOptions(catSelect, active.meta.errorCategories, entry.category, true);
    }
    setFormFieldValue(form, 'date', entry.date);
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
    bySelect('error-log-filter').addEventListener('change', () => {
      const active = resolveActiveProfile(storage.view());
      filterByProfile.set(active.id, bySelect('error-log-filter').value);
      render();
    });
  }

  return Object.freeze({ render, bind, hasUnsavedDraft, discardProfileState });
}
