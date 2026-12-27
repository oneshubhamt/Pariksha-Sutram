/* =========================================================================
 * CAT 99+ EXAM PACK DESCRIPTOR (DOM-FREE)
 * ========================================================================= */
import { DEFAULT_VARC_ORDER } from '../../../ts/01-constants';
import type { CustomProfile, ExamPackDescriptor, ProfileDisplayMeta } from '../../../ts/types/index';
import { CAT_VALID_MODES } from './strategy';

const CAT_META: ProfileDisplayMeta = Object.freeze({
  id: 'cat',
  builtIn: true,
  familyId: 'mba-india',
  familyLabel: 'Indian MBA',
  name: 'CAT 99+ Playbook',
  shortPill: 'CAT 99+',
  badge: '99+',
  title: 'CAT 99+ Exam-Day Playbook',
  subtitle: 'NOV 29 · EXAM-DAY GUIDE',
  footer: 'CAT 99+ EXAM-DAY PLAYBOOK · FOCUS TABS: ARROWS OR 1–4',
  tabs: Object.freeze([
    Object.freeze({ key: 'varc' as const, short: 'VARC', full: 'Verbal Ability and Reading Comprehension (VARC)' }),
    Object.freeze({ key: 'dilr' as const, short: 'DILR', full: 'Data Interpretation and Logical Reasoning (DILR)' }),
    Object.freeze({ key: 'qa' as const, short: 'QA', full: 'Quantitative Ability (QA)' })
  ] as const),
  errorSections: Object.freeze(['VARC', 'DILR', 'QA']),
  errorCategories: Object.freeze([
    'Selection',
    'Time management',
    'Comprehension',
    'Representation',
    'Deduction / elimination',
    'Arithmetic / execution',
    'Verification',
    'Interface',
    'Other'
  ]),
  notePlaceholders: Object.freeze({
    overview: 'Add exam-day reminders, slot details, or personal tweaks to your clock splits...',
    varc: 'Log your recurring RC distractor traps, passages to defer at the first-paragraph gate, or VA mock observations...',
    dilr: 'Add personal set-selection lessons, tricky archetype setups, or recent mock error-log takeaways...',
    qa: 'Jot down high-yield Arithmetic formulas, Mensuration shortcuts, or personal QA traps...'
  }),
  errorPlaceholders: Object.freeze({
    reference: 'e.g. Mock 2, RC 3, Q12',
    cause: 'e.g. Talked myself out of the supported option on a 2-option deadlock without checking text evidence.',
    correction: 'e.g. Run the 45s 4-point elimination check; flag genuine coin flips unanswered instead of forcing -1.'
  })
});

function createCatCloneSeed(): CustomProfile {
  return {
    name: 'CAT 99+ (Custom Copy)',
    badge: 'CAT',
    subtitle: '120 MIN · 3 SECTIONS · 40m EACH',
    goal: '99+ Percentile',
    scoringRule: 'MCQ +3 / -1, TITA +3 / 0. Accuracy first; clear accidental responses before marking for review.',
    priorityRule: '1. Official rules & safeguards > 2. Adaptive checkpoints > 3. Default plans > 4. Preferences.',
    sections: [
      {
        short: 'VARC',
        title: 'Verbal Ability & Reading Comprehension',
        target: '24 Qs · 40m · 17–18 att',
        phases: '0-25 3 RCs | 25-32 TITA VA | 32-39 Selected MCQ | 39-40 Cleanup',
        moveon: '45–60s Para-1 gate; 45s 2-option deadlock flag unanswered.',
        rules: 'Read for argument structure (~3:30) then verify evidence.\nCheck scope, tone, cause/effect, and half-right traps.\nProtect penalty-free TITA VA.'
      },
      {
        short: 'DILR',
        title: 'Data Interpretation & Logical Reasoning',
        target: '22 Qs · 40m · 10–12 correct',
        phases: '0-4 Scan | 4-18 Set 1 | 18-32 Set 2 | 32-39 Extra | 39-40 Audit',
        moveon: 'Reassess at 4–6m; switch by 6–7m if stalled.',
        rules: 'Scan and rank all sets in first 4 minutes.\nKeep main model separate from question-specific "if" cases.\nVerify clues and totals before saving.'
      },
      {
        short: 'QA',
        title: 'Quantitative Ability',
        target: '22 Qs · 40m · 11–12 correct',
        phases: '0-22 R1 Sitters | 22-36 R2 Mediums | 36-40 Cleanup',
        moveon: '45s ignition; 2.5m R1 checkpoint.',
        rules: 'Do not skip Arithmetic by length; read first two lines.\nClassify skips L/I/U/X and see all unseen questions before low-value revisits.\n15s audit: requested value, unit, sign, domain.'
      }
    ],
    checklist: [
      'Know exact move-on checkpoints',
      'Commit to VARC pacing mode',
      'Lock DILR 4m scan & accuracy shield',
      'QA pen-down + 15s final audit',
      'Full taper day before exam',
      'Admit card, original ID, route verified'
    ]
  };
}

export const cat99Pack: ExamPackDescriptor = Object.freeze({
  id: 'cat',
  familyId: 'mba-india',
  familyLabel: 'Indian MBA',
  meta: CAT_META,
  revision: Object.freeze({
    quickRevisionId: 'cat-quick-revision',
    fullOverviewId: 'cat-overview-full',
    titleId: 'cat-quick-revision-title',
    closeButtonId: 'cat-btn-close-revision'
  }),
  checklist: Object.freeze({
    checkboxSelector: '.cat-chk',
    itemAttr: 'data-cat-chk',
    progressId: 'cat-checklist-progress',
    resetButtonId: 'cat-btn-reset-checklist',
    resetToast: 'CAT checklist cleared'
  }),
  modePref: Object.freeze({
    recordKey: 'pref:varcOrder' as const,
    defaultValue: DEFAULT_VARC_ORDER,
    validValues: CAT_VALID_MODES
  }),
  cloneSeed: createCatCloneSeed
});
