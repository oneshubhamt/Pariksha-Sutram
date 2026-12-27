/* =========================================================================
 * EXTENSIBLE BUILT-IN EXAM PACK CONTRACTS (src/exams/<family>/<pack>/)
 * ========================================================================= */
import type { PackModePrefKey } from './ids';
import type { CustomProfile, ProfileDisplayMeta } from './profile';
import type { PlaybookState } from './schema';
import type { PersistenceApi } from './storage';
import type { ChecklistApi } from './ui';

export interface ExamPackChecklistSpec {
  readonly checkboxSelector: string;
  readonly itemAttr: string;
  readonly progressId: string;
  readonly resetButtonId: string;
  readonly resetToast: string;
  readonly knownKeys?: readonly string[];
}

export interface ExamPackRevisionSpec {
  readonly quickRevisionId: string;
  readonly fullOverviewId: string;
  readonly titleId: string;
  readonly closeButtonId: string;
}

export interface ExamPackModePrefSpec {
  readonly recordKey: PackModePrefKey;
  readonly defaultValue: string;
  readonly validValues: readonly string[];
}

export interface ExamPackDescriptor {
  readonly id: string;
  readonly familyId: string;
  readonly familyLabel: string;
  readonly meta: ProfileDisplayMeta;
  readonly revision: ExamPackRevisionSpec;
  readonly checklist: ExamPackChecklistSpec;
  readonly modePref?: ExamPackModePrefSpec;
  readonly cloneSeed: () => CustomProfile;
}

export interface ExamPackViewContext {
  readonly storage: PersistenceApi;
  readonly checklist: ChecklistApi;
  readonly showToast: (message: string) => void;
}

export interface ExamPackViewController {
  readonly render: (state: PlaybookState) => void;
  readonly bind: () => void;
}

export type ExamPackViewFactory = (ctx: ExamPackViewContext) => ExamPackViewController;
