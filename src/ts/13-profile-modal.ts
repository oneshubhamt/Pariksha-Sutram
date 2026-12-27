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

export function createProfileModal(
  storage: PersistenceApi,
  { onProfileChanged, onShareCleanTemplate, showToast }: ProfileModalCallbacks
): ProfileModalApi {
  const backdrop = byId('profile-modal-backdrop');
  const listEl = byId('profile-list');
  const form = byForm('custom-profile-form');
  const formHeading = byId('custom-form-heading');

  function openFormFor(seedId: string | null, isClone: boolean): void {
    const state = storage.view();
    const existing = seedId ? state.customProfiles[seedId] : undefined;
    const data: CustomProfile = isClone
      ? cloneSeedFor(seedId, state.customProfiles)
      : existing ?? cloneSeedFor(null, state.customProfiles);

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
    form.scrollIntoView({ block: 'nearest' });
    getFormField(form, 'name')?.focus();
  }

  function close(): void {
    backdrop.hidden = true;
    form.hidden = true;
    byIdOrNull('btn-exam-profile')?.setAttribute('aria-expanded', 'false');
    byIdOrNull('btn-exam-profile')?.focus();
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

    for (const p of allProfiles) {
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
      const addAction = (label: string, className: string, onClick: () => void): void => {
        actions.append(el('button', { type: 'button', text: label, className, onClick }));
      };

      if (!isActive) {
        addAction(
          'Switch to exam',
          'px-2.5 py-1 rounded-md bg-ink dark:bg-darkInk text-canvas dark:text-darkCanvas font-semibold',
          () => {
            storage.setRecord('pref:activeProfile', p.id);
            onProfileChanged();
            close();
            showToast(`Switched to ${p.name}`);
          }
        );
      }
      addAction(
        'Clone',
        'px-2.5 py-1 rounded-md border border-hairline dark:border-darkHairline font-medium',
        () => openFormFor(p.id, true)
      );
      if (!p.builtIn) {
        addAction(
          'Edit',
          'px-2.5 py-1 rounded-md border border-hairline dark:border-darkHairline font-medium',
          () => openFormFor(p.id, false)
        );
        addAction('Delete', 'px-2 py-1 text-alert underline font-medium', () => {
          if (!window.confirm(`Delete custom profile "${p.name}"?`)) return;
          storage.setRecord(`profile:${p.id}`, null);
          if (active.id === p.id) {
            storage.setRecord('pref:activeProfile', getDefaultExamPack().id);
          }
          onProfileChanged();
          renderList();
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

  function open(editCustomId: string | null = null): void {
    backdrop.hidden = false;
    byIdOrNull('btn-exam-profile')?.setAttribute('aria-expanded', 'true');
    renderList();
    if (editCustomId) openFormFor(editCustomId, false);
    else form.hidden = true;
    byIdOrNull('btn-close-profile-modal')?.focus();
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
    byIdOrNull('btn-exam-profile')?.addEventListener('click', () => open());
    byIdOrNull('btn-close-profile-modal')?.addEventListener('click', close);
    byIdOrNull('btn-edit-active-custom')?.addEventListener('click', () => {
      const active = resolveActiveProfile(storage.view());
      if (active.kind === 'custom') open(active.id);
    });
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !backdrop.hidden) close();
    });

    byIdOrNull('btn-new-custom-profile')?.addEventListener('click', () => openFormFor(null, false));
    byIdOrNull('btn-cancel-custom-form')?.addEventListener('click', () => {
      form.hidden = true;
    });
    byIdOrNull('btn-share-clean-html')?.addEventListener('click', () => {
      close();
      void onShareCleanTemplate();
    });
    byIdOrNull('btn-export-profile-json')?.addEventListener('click', exportActiveProfileJson);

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
        const prof = parsed.profile;
        const newId = `cust_${Date.now().toString(36)}_${uid().slice(0, 8)}`;
        storage.setRecord(`profile:${newId}`, prof);
        storage.setRecord('pref:activeProfile', newId);
        onProfileChanged();
        renderList();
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
      storage.setRecord(`profile:${id}`, profile);
      storage.setRecord('pref:activeProfile', id);
      onProfileChanged();
      close();
      showToast(`Saved & activated: ${profile.name}`);
    });
  }

  return Object.freeze({ open, close, bind });
}
