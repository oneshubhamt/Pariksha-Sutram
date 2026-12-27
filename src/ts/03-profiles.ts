/* =========================================================================
 * 03. GENERIC PROFILE RESOLVER & CUSTOM CLONE SEED BUILDERS (DOM-FREE)
 * ========================================================================= */
import { getDefaultExamPack, getExamPackById } from '../exams/_catalog';
import { CUSTOM_ERROR_CATEGORIES } from './01-constants';
import { cloneCustomProfile } from './02a-utils-pure';
import type {
  CustomProfile,
  PlaybookState,
  ProfileDisplayMeta,
  ResolvedProfile
} from './types/index';

function emptyCustomProfileSeed(): CustomProfile {
  return {
    name: '',
    badge: '',
    subtitle: '',
    goal: '',
    scoringRule: '',
    priorityRule: '',
    sections: [
      {
        short: 'SEC 1',
        title: 'Section 1',
        target: '',
        phases: '0-20 Pass 1 | 20-35 Pass 2 | 35-40 Audit',
        moveon: '',
        rules: ''
      },
      {
        short: 'SEC 2',
        title: 'Section 2',
        target: '',
        phases: '0-20 Pass 1 | 20-35 Pass 2 | 35-40 Audit',
        moveon: '',
        rules: ''
      },
      {
        short: 'SEC 3',
        title: 'Section 3',
        target: '',
        phases: '0-20 Pass 1 | 20-35 Pass 2 | 35-40 Audit',
        moveon: '',
        rules: ''
      }
    ],
    checklist: [
      'Lock section pacing & move-on limits',
      'Verify scoring & guessing thresholds',
      'Confirm exam-day documents & route'
    ]
  };
}

export function cloneSeedFor(
  profileId: string | null,
  customProfiles: Readonly<Record<string, CustomProfile>>
): CustomProfile {
  if (profileId) {
    const builtIn = getExamPackById(profileId);
    if (builtIn) return builtIn.cloneSeed();
    const existing = customProfiles[profileId];
    if (existing) {
      const cloned = cloneCustomProfile(existing);
      return {
        ...cloned,
        name: `${existing.name} (Copy)`
      };
    }
  }
  return emptyCustomProfileSeed();
}

function buildCustomDisplayMeta(id: string, cp: CustomProfile): ProfileDisplayMeta {
  const [s0, s1, s2] = cp.sections;
  const upperBadge = cp.badge.toUpperCase();
  return {
    id,
    builtIn: false,
    familyId: 'custom',
    familyLabel: 'Custom Profiles',
    name: cp.name,
    shortPill: upperBadge,
    badge: upperBadge,
    title: `${cp.name} Playbook`,
    subtitle: cp.subtitle || 'CUSTOM EXAM-DAY GUIDE',
    footer: `${cp.name.toUpperCase()} · FOCUS TABS: ARROWS OR 1–4`,
    tabs: [
      { key: 'varc', short: s0.short, full: s0.title },
      { key: 'dilr', short: s1.short, full: s1.title },
      { key: 'qa', short: s2.short, full: s2.title }
    ],
    errorSections: [s0.short, s1.short, s2.short],
    errorCategories: CUSTOM_ERROR_CATEGORIES,
    notePlaceholders: {
      overview: `Add exam-day reminders, target splits, or venue notes for ${cp.name}...`,
      varc: `Personal notes & traps for ${s0.title}...`,
      dilr: `Personal notes & traps for ${s1.title}...`,
      qa: `Personal notes & traps for ${s2.title}...`
    },
    errorPlaceholders: {
      reference: `e.g. ${cp.name} Mock 1, ${s0.short}, Q12`,
      cause: 'e.g. Misread a constraint or stayed past the move-on checkpoint.',
      correction: 'e.g. Trigger the move-on rule on time and run the final verification check.'
    }
  };
}

export function resolveActiveProfile(state: PlaybookState): ResolvedProfile {
  const id = state.activeProfile;
  const builtIn = getExamPackById(id);
  if (builtIn) {
    return {
      id: builtIn.id,
      kind: 'built-in',
      viewKey: builtIn.id,
      meta: builtIn.meta,
      custom: null
    };
  }
  const cp = state.customProfiles[id];
  if (cp) {
    return {
      id,
      kind: 'custom',
      viewKey: 'custom',
      meta: buildCustomDisplayMeta(id, cp),
      custom: cp
    };
  }
  const fallback = getDefaultExamPack();
  return {
    id: fallback.id,
    kind: 'built-in',
    viewKey: fallback.id,
    meta: fallback.meta,
    custom: null
  };
}
