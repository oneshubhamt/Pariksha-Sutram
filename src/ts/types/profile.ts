/* =========================================================================
 * EXAM PROFILE & CUSTOM PROFILE CONTRACTS (DOM-FREE)
 * ========================================================================= */
import type { SectionTabKey } from './ids';

export interface ProfileTabDescriptor {
  readonly key: SectionTabKey;
  readonly short: string;
  readonly full: string;
}

export interface NotePlaceholderMap {
  readonly overview: string;
  readonly varc: string;
  readonly dilr: string;
  readonly qa: string;
}

export interface ErrorPlaceholderMap {
  readonly reference: string;
  readonly cause: string;
  readonly correction: string;
}

export interface ProfileDisplayMeta {
  readonly id: string;
  readonly builtIn: boolean;
  readonly familyId: string;
  readonly familyLabel: string;
  readonly name: string;
  readonly shortPill: string;
  readonly badge: string;
  readonly title: string;
  readonly subtitle: string;
  readonly footer: string;
  readonly tabs: readonly [ProfileTabDescriptor, ProfileTabDescriptor, ProfileTabDescriptor];
  readonly errorSections: readonly string[];
  readonly errorCategories: readonly string[];
  readonly notePlaceholders: NotePlaceholderMap;
  readonly errorPlaceholders: ErrorPlaceholderMap;
}

export interface CustomSection {
  readonly short: string;
  readonly title: string;
  readonly target: string;
  readonly phases: string;
  readonly moveon: string;
  readonly rules: string;
}

export interface CustomProfile {
  readonly name: string;
  readonly badge: string;
  readonly subtitle: string;
  readonly goal: string;
  readonly scoringRule: string;
  readonly priorityRule: string;
  readonly sections: readonly [CustomSection, CustomSection, CustomSection];
  readonly checklist: readonly string[];
}

export interface CustomProfileExportEnvelope {
  readonly format: 'exam-playbook-profile-v1';
  readonly profile: CustomProfile;
}

export type ResolvedProfile =
  | {
      readonly id: string;
      readonly kind: 'built-in';
      readonly viewKey: string;
      readonly meta: ProfileDisplayMeta;
      readonly custom: null;
    }
  | {
      readonly id: string;
      readonly kind: 'custom';
      readonly viewKey: 'custom';
      readonly meta: ProfileDisplayMeta;
      readonly custom: CustomProfile;
    };

export interface CustomSectionAccentPalette {
  readonly key: SectionTabKey;
  readonly text: string;
  readonly borderL: string;
  readonly borderT: string;
  readonly bg: readonly [string, string, string, string];
}
