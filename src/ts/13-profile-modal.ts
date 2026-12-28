/* =========================================================================
 * 13. EXAM PROFILE MODAL: SWITCHING, CREATION, CLONING & JSON IMPORT/EXPORT
 * ========================================================================= */
import { EXAM_CATALOG, getDefaultExamPack } from '../exams/_catalog';
import { MAX_CHECKLIST_FORM_ITEMS, PROFILE_EXPORT_FORMAT } from './01-constants';
import { isRecord, slugifyFilename, uid } from './02a-utils-pure';
import {
  byForm,
  byId,
  byIdOrNull,
  el,
  getFormField,
  queryAllAs,
  queryOneAs,
  readFormString,
  setFormFieldValue
} from './02b-dom';
import { cloneSeedFor, resolveActiveProfile } from './03-profiles';
import { isValidCustomProfile } from './04-schema';
import type {
  CustomProfile,
  CustomProfileExportEnvelope,
  CustomSection,
  PersistenceApi,
  ProfileModalApi,
  ProfileModalCallbacks
} from './types/index';

interface ProfileListEntry {
  readonly id: string;
  readonly name: string;
  readonly badge: string;
  readonly subtitle: string;
  readonly builtIn: boolean;
}

const SECTION_INDICES = [0, 1, 2] as const;

function isVisibleInTree(node: HTMLElement | null, stopAt: HTMLElement | null = null): node is HTMLElement {
  if (!node) return false;
  let cur: HTMLElement | null = node;
  let reachedBoundary = stopAt === null;
  while (cur) {
    if (cur.hidden || cur.classList.contains('hidden')) return false;
    if (stopAt !== null && cur === stopAt) {
      reachedBoundary = true;
      break;
    }
    cur = cur.parentElement;
  }
  return reachedBoundary;
}

export function createProfileModal(
  storage: PersistenceApi,
  {
    onProfileChanged,
    onProfileDeleted,
    onShareCleanTemplate,
    showToast,
    hasUnsavedErrorDraft
  }: ProfileModalCallbacks
): ProfileModalApi {
  const backdrop = byId('profile-modal-backdrop');
  const modalEl = byId('profile-modal');
  const listEl = byId('profile-list');
  const form = byForm('custom-profile-form');
  const formHeading = byId('custom-form-heading');

  let openerEl: HTMLElement | null = null;
  let formTriggerEl: HTMLElement | null = null;
  let formBaseline = '';

  function setBackgroundInert(inert: boolean): void {
    const targets: Array<Element | null> = [
      byIdOrNull('playbook-header'),
      byIdOrNull('playbook-main'),
      document.querySelector('footer')
    ];
    for (const target of targets) {
      if (target instanceof HTMLElement) {
        target.inert = inert;
      }
    }
  }

  function snapshotCustomForm(): string {
    const values: string[] = [];
    queryAllAs(form, 'input, textarea, select', HTMLElement).forEach((ctrl) => {
      if (
        ctrl instanceof HTMLInputElement ||
        ctrl instanceof HTMLTextAreaElement ||
        ctrl instanceof HTMLSelectElement
      ) {
        values.push(`${ctrl.name}=${ctrl.value}`);
      }
    });
    return values.join('\u0000');
  }

  function readFormId(): string {
    const field = getFormField(form, 'id');
    return field ? field.value.trim() : '';
  }

  function hasUnsavedCustomDraft(): boolean {
    return !form.hidden && snapshotCustomForm() !== formBaseline;
  }

  function confirmDiscardCustomDraft(
    message = 'Discard unsaved custom profile changes?'
  ): boolean {
    return !hasUnsavedCustomDraft() || window.confirm(message);
  }

  function clearCustomForm(): void {
    form.hidden = true;
    setFormFieldValue(form, 'id', '');
    formBaseline = '';
    formTriggerEl = null;
  }

  function confirmErrorDraftSwitch(): boolean {
    if (!hasUnsavedErrorDraft?.()) return true;
    return window.confirm(
      'You have an unsaved error-log draft for the current profile. Switch exam profile anyway? Your draft will be kept for when you return.'
    );
  }

  function getModalFocusables(): HTMLElement[] {
    return queryAllAs(modalEl, 'button, input, select, textarea, a, [tabindex]', HTMLElement).filter(
      (node) => {
        if (!isVisibleInTree(node, modalEl)) return false;
        if (node instanceof HTMLInputElement && node.type === 'hidden') return false;
        if (
          (node instanceof HTMLButtonElement ||
            node instanceof HTMLInputElement ||
            node instanceof HTMLSelectElement ||
            node instanceof HTMLTextAreaElement) &&
          node.disabled
        ) {
          return false;
        }
        if (node instanceof HTMLAnchorElement && !node.hasAttribute('href')) return false;
        const tabIdx = node.getAttribute('tabindex');
        if (tabIdx !== null && Number(tabIdx) < 0) return false;
        return true;
      }
    );
  }

  function openFormFor(
    seedId: string | null,
    isClone: boolean,
    trigger: HTMLElement | null = null
  ): void {
    if (!confirmDiscardCustomDraft()) return;
    const state = storage.view();
    const existing = seedId ? state.customProfiles[seedId] : undefined;
    const data: CustomProfile = isClone
      ? cloneSeedFor(seedId, state.customProfiles)
      : existing ?? cloneSeedFor(null, state.customProfiles);

    formTriggerEl = trigger;
    form.hidden = false;
    setFormFieldValue(form, 'id', !isClone && seedId ? seedId : '');
    formHeading.textContent =
      !isClone && seedId
        ? 'Edit Custom Profile'
        : isClone
          ? 'Clone Profile as Custom Exam'
          : 'Create Custom Exam Profile';
    setFormFieldValue(form, 'name', data.name || '');
    setFormFieldValue(form, 'badge', data.badge || '');
    setFormFieldValue(form, 'subtitle', data.subtitle || '');
    setFormFieldValue(form, 'goal', data.goal || '');
    setFormFieldValue(form, 'scoringRule', data.scoringRule || '');
    setFormFieldValue(form, 'priorityRule', data.priorityRule || '');

    for (const i of SECTION_INDICES) {
      const s = data.sections[i];
      setFormFieldValue(form, `s${i}_short`, s.short || '');
      setFormFieldValue(form, `s${i}_title`, s.title || '');
      setFormFieldValue(form, `s${i}_target`, s.target || '');
      setFormFieldValue(form, `s${i}_phases`, s.phases || '');
      setFormFieldValue(form, `s${i}_moveon`, s.moveon || '');
      setFormFieldValue(form, `s${i}_rules`, s.rules || '');
    }
    setFormFieldValue(form, 'checklistLines', data.checklist.join('\n'));
    formBaseline = snapshotCustomForm();
    form.scrollIntoView({ block: 'nearest' });
    getFormField(form, 'name')?.focus();
  }

  function cancelCustomForm(): void {
    if (!confirmDiscardCustomDraft()) return;
    const trigger = formTriggerEl;
    clearCustomForm();
    const nextFocus = isVisibleInTree(trigger, modalEl)
      ? trigger
      : byIdOrNull('btn-new-custom-profile') ?? byIdOrNull('btn-close-profile-modal');
    nextFocus?.focus();
  }

  function requestClose(force = false): boolean {
    if (!force && !confirmDiscardCustomDraft()) {
      return false;
    }
    backdrop.hidden = true;
    clearCustomForm();
    setBackgroundInert(false);
    byIdOrNull('btn-exam-profile')?.setAttribute('aria-expanded', 'false');
    const restoreTarget = isVisibleInTree(openerEl) ? openerEl : byIdOrNull('btn-exam-profile');
    openerEl = null;
    restoreTarget?.focus();
    return true;
  }

  function close(): void {
    requestClose(true);
  }

  function renderList(): void {
    const state = storage.view();
    const active = resolveActiveProfile(state);
    listEl.replaceChildren();

    const allProfiles: ProfileListEntry[] = [
      ...EXAM_CATALOG.map((pack) => ({
        id: pack.id,
        name: pack.meta.name,
        badge: pack.meta.badge,
        subtitle: pack.meta.subtitle,
        builtIn: true
      })),
      ...Object.entries(state.customProfiles).map(([id, p]) => ({
        id,
        name: p.name,
        badge: p.badge,
        subtitle: p.subtitle,
        builtIn: false
      }))
    ];

    for (let cardIndex = 0; cardIndex < allProfiles.length; cardIndex++) {
      const p = allProfiles[cardIndex];
      if (!p) continue;
      const isActive = active.id === p.id;
      const top = el(
        'div',
        { className: 'flex items-start justify-between gap-2' },
        el(
          'div',
          undefined,
          el('div', { className: 'text-sm font-semibold', text: p.name }),
          el('div', {
            className: 'text-[11px] font-mono text-muted dark:text-darkMuted mt-0.5',
            text: p.subtitle || 'Custom playbook'
          })
        ),
        el('span', {
          className:
            'font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-ink/10 dark:bg-darkInk/15 shrink-0',
          text: isActive ? 'ACTIVE' : p.badge
        })
      );

      const actions = el('div', { className: 'flex flex-wrap items-center gap-2 text-xs' });
      const addAction = (
        label: string,
        className: string,
        onClick: (btn: HTMLButtonElement) => void
      ): void => {
        const btn = el('button', {
          type: 'button',
          text: label,
          className,
          onClick: () => onClick(btn)
        });
        actions.append(btn);
      };

      if (!isActive) {
        addAction(
          'Switch to exam',
          'px-2.5 py-1 rounded-md bg-ink dark:bg-darkInk text-canvas dark:text-darkCanvas font-semibold',
          () => {
            if (!confirmErrorDraftSwitch()) return;
            if (!confirmDiscardCustomDraft('Discard unsaved custom profile changes and switch exam?')) {
              return;
            }
            storage.setRecord('pref:activeProfile', p.id);
            onProfileChanged();
            requestClose(true);
            showToast(`Switched to ${p.name}`);
          }
        );
      }
      addAction(
        'Clone',
        'px-2.5 py-1 rounded-md border border-hairline dark:border-darkHairline font-medium',
        (btn) => openFormFor(p.id, true, btn)
      );
      if (!p.builtIn) {
        addAction(
          'Edit',
          'px-2.5 py-1 rounded-md border border-hairline dark:border-darkHairline font-medium',
          (btn) => openFormFor(p.id, false, btn)
        );
        addAction('Delete', 'px-2 py-1 text-alert underline font-medium', () => {
          const isActiveProfile = resolveActiveProfile(storage.view()).id === p.id;
          const isEditingTarget = !form.hidden && readFormId() === p.id;
          const hasActiveErrorDraft = isActiveProfile && Boolean(hasUnsavedErrorDraft?.());
          const hasTargetFormDraft = isEditingTarget && hasUnsavedCustomDraft();
          const discardNote =
            hasActiveErrorDraft && hasTargetFormDraft
              ? ' Your unsaved error-log draft and unsaved edits to this profile will be discarded.'
              : hasActiveErrorDraft
                ? ' Your unsaved error-log draft for this profile will be discarded.'
                : hasTargetFormDraft
                  ? ' Your unsaved edits to this profile will be discarded.'
                  : '';
          if (!window.confirm(`Delete custom profile "${p.name}"?${discardNote}`)) return;
          if (isEditingTarget) clearCustomForm();
          onProfileDeleted?.(p.id);
          storage.setRecord(`profile:${p.id}`, null);
          if (isActiveProfile) {
            storage.setRecord('pref:activeProfile', getDefaultExamPack().id);
          }
          onProfileChanged();
          renderList();
          const remainingCards = queryAllAs(listEl, '.profile-card', HTMLElement);
          const targetCard = remainingCards[Math.min(cardIndex, remainingCards.length - 1)] ?? null;
          const nextFocus =
            (targetCard ? queryOneAs(targetCard, 'button', HTMLButtonElement) : null) ??
            byIdOrNull('btn-new-custom-profile') ??
            byIdOrNull('btn-close-profile-modal');
          nextFocus?.focus();
          showToast('Profile deleted');
        });
      }

      listEl.append(
        el(
          'div',
          {
            className: 'profile-card flex flex-col justify-between gap-2.5',
            attrs: { 'data-active': String(isActive) }
          },
          top,
          actions
        )
      );
    }
  }

  function openModal(editCustomId: string | null, trigger: HTMLElement | null): void {
    openerEl =
      trigger ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : byIdOrNull('btn-exam-profile'));
    backdrop.hidden = false;
    setBackgroundInert(true);
    byIdOrNull('btn-exam-profile')?.setAttribute('aria-expanded', 'true');
    renderList();
    if (editCustomId) {
      openFormFor(editCustomId, false, null);
    } else {
      clearCustomForm();
      byIdOrNull('btn-close-profile-modal')?.focus();
    }
  }

  function open(editCustomId: string | null = null): void {
    openModal(editCustomId, null);
  }

  function exportActiveProfileJson(): void {
    const state = storage.view();
    const active = resolveActiveProfile(state);
    const payload: CustomProfileExportEnvelope = {
      format: PROFILE_EXPORT_FORMAT,
      profile:
        active.kind === 'custom'
          ? active.custom
          : cloneSeedFor(active.id, state.customProfiles)
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyFilename(active.meta.shortPill)}_profile.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Exported profile JSON');
  }

  function readSectionFromForm(fd: FormData, index: 0 | 1 | 2): CustomSection {
    return {
      short: readFormString(fd, `s${index}_short`).trim(),
      title: readFormString(fd, `s${index}_title`).trim(),
      target: readFormString(fd, `s${index}_target`).trim(),
      phases: readFormString(fd, `s${index}_phases`).trim(),
      moveon: readFormString(fd, `s${index}_moveon`).trim(),
      rules: readFormString(fd, `s${index}_rules`).trim()
    };
  }

  function bind(): void {
    byIdOrNull('btn-exam-profile')?.addEventListener('click', () => {
      openModal(null, byIdOrNull('btn-exam-profile'));
    });
    byIdOrNull('btn-close-profile-modal')?.addEventListener('click', () => {
      requestClose(false);
    });
    byIdOrNull('btn-edit-active-custom')?.addEventListener('click', () => {
      const active = resolveActiveProfile(storage.view());
      if (active.kind === 'custom') {
        openModal(active.id, byIdOrNull('btn-edit-active-custom'));
      }
    });
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) requestClose(false);
    });
    document.addEventListener('keydown', (event) => {
      if (backdrop.hidden) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose(false);
        return;
      }
      if (event.key === 'Tab') {
        const focusables = getModalFocusables();
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement;
        const idx = activeEl instanceof HTMLElement ? focusables.indexOf(activeEl) : -1;
        if (event.shiftKey) {
          if (idx <= 0 && last) {
            event.preventDefault();
            last.focus();
          }
        } else if ((idx < 0 || idx === focusables.length - 1) && first) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    byIdOrNull('btn-new-custom-profile')?.addEventListener('click', () => {
      openFormFor(null, false, byIdOrNull('btn-new-custom-profile'));
    });
    byIdOrNull('btn-cancel-custom-form')?.addEventListener('click', cancelCustomForm);
    byIdOrNull('btn-share-clean-html')?.addEventListener('click', () => {
      if (!requestClose(false)) return;
      void onShareCleanTemplate();
    });
    byIdOrNull('btn-export-profile-json')?.addEventListener('click', exportActiveProfileJson);
    byIdOrNull('btn-import-profile-json')?.addEventListener('click', () => {
      byIdOrNull('input-import-profile-json')?.click();
    });

    byIdOrNull('input-import-profile-json')?.addEventListener('change', async (event) => {
      if (!(event.target instanceof HTMLInputElement)) return;
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        const parsed: unknown = JSON.parse(await file.text());
        if (
          !isRecord(parsed) ||
          parsed.format !== PROFILE_EXPORT_FORMAT ||
          !isValidCustomProfile(parsed.profile)
        ) {
          throw new Error('Invalid profile format');
        }
        if (!confirmErrorDraftSwitch()) return;
        if (
          !confirmDiscardCustomDraft(
            'Discard unsaved custom profile changes and activate imported profile?'
          )
        ) {
          return;
        }
        const prof = parsed.profile;
        const newId = `cust_${Date.now().toString(36)}_${uid().slice(0, 8)}`;
        storage.setRecord(`profile:${newId}`, prof);
        storage.setRecord('pref:activeProfile', newId);
        onProfileChanged();
        requestClose(true);
        showToast(`Imported & activated: ${prof.name}`);
      } catch (err: unknown) {
        console.warn('Profile import failed:', err);
        showToast('Could not import profile JSON');
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const fd = new FormData(form);
      const id = readFormString(fd, 'id').trim() || `cust_${Date.now().toString(36)}_${uid().slice(0, 8)}`;
      const profile: CustomProfile = {
        name: readFormString(fd, 'name').trim(),
        badge: readFormString(fd, 'badge').trim().toUpperCase(),
        subtitle: readFormString(fd, 'subtitle').trim(),
        goal: readFormString(fd, 'goal').trim(),
        scoringRule: readFormString(fd, 'scoringRule').trim(),
        priorityRule: readFormString(fd, 'priorityRule').trim(),
        sections: [
          readSectionFromForm(fd, 0),
          readSectionFromForm(fd, 1),
          readSectionFromForm(fd, 2)
        ],
        checklist: readFormString(fd, 'checklistLines')
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, MAX_CHECKLIST_FORM_ITEMS)
      };
      if (!isValidCustomProfile(profile)) {
        showToast('Please complete all required profile fields');
        return;
      }
      const active = resolveActiveProfile(storage.view());
      if (id !== active.id && !confirmErrorDraftSwitch()) return;
      storage.setRecord(`profile:${id}`, profile);
      storage.setRecord('pref:activeProfile', id);
      onProfileChanged();
      requestClose(true);
      showToast(`Saved & activated: ${profile.name}`);
    });
  }

  return Object.freeze({ open, close, bind });
}
