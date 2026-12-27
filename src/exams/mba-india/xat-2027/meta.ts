/* =========================================================================
 * XAT 2027 · XLRI BM EXAM PACK DESCRIPTOR (DOM-FREE)
 * ========================================================================= */
import { DEFAULT_XAT_ORDER } from '../../../ts/01-constants';
import type { CustomProfile, ExamPackDescriptor, ProfileDisplayMeta } from '../../../ts/types/index';
import { XAT_CHECKLIST_KEYS, XAT_VALID_MODES } from './strategy';

const XAT_META: ProfileDisplayMeta = Object.freeze({
  id: 'xat',
  builtIn: true,
  familyId: 'mba-india',
  familyLabel: 'Indian MBA',
  name: 'XAT 2027 · XLRI BM',
  shortPill: 'XAT 2027',
  badge: 'XLRI',
  title: 'XAT 2027 · XLRI BM Playbook',
  subtitle: 'JAN 3 · 2:00–5:00 PM · 170m + 10m GK',
  footer: 'XAT 2027 XLRI BM PLAYBOOK · FOCUS TABS: ARROWS OR 1–4',
  tabs: Object.freeze([
    Object.freeze({ key: 'varc' as const, short: 'VA & LR', full: 'Verbal Ability and Logical Reasoning (VA & LR)' }),
    Object.freeze({ key: 'dilr' as const, short: 'DM', full: 'Decision Making (DM)' }),
    Object.freeze({ key: 'qa' as const, short: 'QA & DI', full: 'Quantitative Aptitude and Data Interpretation (QA & DI)' })
  ] as const),
  errorSections: Object.freeze(['VA & LR', 'DM', 'QA & DI', 'GK']),
  errorCategories: Object.freeze([
    'Overthinking / 50-50',
    'DM bias / dual-constraint',
    'DS / boundary trap',
    'Selection',
    'Time management',
    'Comprehension',
    'Arithmetic / execution',
    'Verification',
    'Other'
  ]),
  notePlaceholders: Object.freeze({
    overview: 'Log XAT mock attempt counts, blank counts, starred 50/50 hit rates, or centre notes...',
    varc: 'Log VA/RC traps, grammar rules you missed, poem cues, or 50/50 overthinking checks...',
    dilr: 'Log your 1-page Personal Bias Log: which reflex fooled you vs XLRI precedent rule...',
    qa: 'Log Geometry/Mensuration/Stats formulas, DI skip lessons, or DS boundary traps...'
  }),
  errorPlaceholders: Object.freeze({
    reference: 'e.g. XAT 2026, DM Set 3, Q14',
    cause: 'e.g. Talked myself out of the plain option on a 50/50 without naming a flaw.',
    correction: 'e.g. Run 15s Prosecutor tie-break; keep obvious answer unless a text-backed flaw exists.'
  })
});

function createXatCloneSeed(): CustomProfile {
  return {
    name: 'XAT 2027 (Custom Copy)',
    badge: 'XAT',
    subtitle: '170m PART 1 + 10m GK',
    goal: '98.5–99+ Overall · 90+ Every Section',
    scoringRule: 'Part 1: +1 / -0.25; 12 free blanks, -0.10 past 12. Sweet spot 55–62 attempts. Skip 0–1 cuts; skip 2 cuts by default; attempt true 50/50s (3 cuts) in <=15s without rejecting the plain answer baselessly.',
    priorityRule: '1. Sectional cutoffs (<=5m overflow cap) > 2. Bailouts & Eliminate-3 guessing > 3. High-ROI ordering > 4. Buffer to Quant & 20/20 GK.',
    sections: [
      {
        short: 'VA & LR',
        title: 'Verbal Ability & Logical Reasoning',
        target: '26 Qs · 50m · 20–22 att',
        phases: '0-15 Verbal & CR | 15-22 Poems | 22-50 Cleanest RCs',
        moveon: 'Skip opaque RC after Para 1; <=15s 50/50 tie-break.',
        rules: 'Grammar: spot 2 certain sentences to cut options in 30s.\n5-option PJs: scan options first, lock 1 mandatory pair.\nPoems: read twice for literal scene + single tension.\nRCs: do 2–3 cleanest passages first.'
      },
      {
        short: 'DM',
        title: 'Decision Making',
        target: '21 Qs · 45m · 17–19 att',
        phases: '0-10 Numerical DM | 10-40 Caselets | 40-45 Audit',
        moveon: 'Skip only if 2 options tie across all 5 filters equally.',
        rules: 'Hit Numerical DM sets first for objective anchor marks.\nApply 5-Tier Stack: Stem Lock -> Legality/Ethics -> Role/Feasibility -> Viability + Stakeholders -> Root Cause/Facts.\nIndict 4 options with 2-word disqualifier tags; avoid corporate martyrdom.'
      },
      {
        short: 'QA & DI',
        title: 'Quantitative Aptitude & DI',
        target: '28 Qs · 60m + Buffer · 18–21 att',
        phases: '0-2 DI Scan | 2-37 R1 Quant | 37-60 Clean DI/DS/R2',
        moveon: 'Drop ugly DI set in 2m scan; 4m hard Quant bailout.',
        rules: 'Scan all 3 DI sets in 2m; tag 1–2 crisp math sets.\nR1 Quant: Arithmetic, Algebra, Geometry, Stats; exploit 5 options.\nDS: erase Stmt 1, definite No = sufficient, test 0/negatives/fractions.\nDeploy >=10m of final buffer here for BM anchor.'
      }
    ],
    checklist: [
      'Lock 170m order & <=5m overflow cap',
      'Follow Eliminate-3 guessing & anti-overthinking',
      '2-min DI triage + 4m Quant bailout',
      'DM 5-Tier Stack + Prosecutor tags',
      'Finish Part 2 GK 20/20',
      'Admit card, original photo ID, balanced lunch by 12:30 PM'
    ]
  };
}

export const xat2027Pack: ExamPackDescriptor = Object.freeze({
  id: 'xat',
  familyId: 'mba-india',
  familyLabel: 'Indian MBA',
  meta: XAT_META,
  revision: Object.freeze({
    quickRevisionId: 'xat-quick-revision',
    fullOverviewId: 'xat-overview-full',
    titleId: 'xat-quick-revision-title',
    closeButtonId: 'xat-btn-close-revision'
  }),
  checklist: Object.freeze({
    checkboxSelector: '.xat-chk',
    itemAttr: 'data-xat-chk',
    progressId: 'xat-checklist-progress',
    resetButtonId: 'xat-btn-reset-checklist',
    resetToast: 'XAT checklist cleared',
    knownKeys: XAT_CHECKLIST_KEYS
  }),
  modePref: Object.freeze({
    recordKey: 'pref:xatOrder' as const,
    defaultValue: DEFAULT_XAT_ORDER,
    validValues: XAT_VALID_MODES
  }),
  cloneSeed: createXatCloneSeed
});
