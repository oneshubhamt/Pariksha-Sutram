/* =========================================================================
 * CAT 99+ EXAM-DAY STRATEGY DATA, DERIVED CLOCKS & SCORE MATH (DOM-FREE)
 * ========================================================================= */
import { deepFreeze, formatRange, isOneOf } from '../../../ts/02a-utils-pure';
import type {
  CatBarDetailSegment,
  CatBarSegment,
  CatCheckpoints,
  CatDetailFixedSegment,
  CatFixedBarSection,
  CatModeSpec,
  CatOrderView,
  CatPlanValues,
  CatRecoverySegment,
  CatScenarioBase,
  CatScenarioComputed,
  CatVarcMode
} from '../../../ts/types/index';

export const CAT_VALID_MODES: readonly CatVarcMode[] = Object.freeze([
  'standard',
  'split',
  'readable'
] as const);

const CAT_CHECKPOINTS: CatCheckpoints = deepFreeze({
  dilrReassess: [4, 6] as const,
  dilrSwitch: [6, 7] as const,
  qaIgnition: 45,
  qaRound1: 2.5,
  qaRound2: 3.5
});

const DILR_CLOCK: readonly [
  CatDetailFixedSegment,
  CatDetailFixedSegment,
  CatDetailFixedSegment,
  CatDetailFixedSegment,
  CatDetailFixedSegment
] = deepFreeze([
  {
    start: 0,
    end: 4,
    label: 'Scan',
    quick: 'scan',
    caption: 'Scan and rank every available set.',
    rule: 'Rank by actual solvability; prefer five questions only if effort and risk are comparable.'
  },
  {
    start: 4,
    end: 18,
    label: 'Set 1',
    quick: 'set 1',
    caption: 'Solve a viable first set and verify.',
    rule: `Reassess after ${formatRange(CAT_CHECKPOINTS.dilrReassess)}m; switch by ${formatRange(CAT_CHECKPOINTS.dilrSwitch)}m if stalled, not while making credible progress.`
  },
  {
    start: 18,
    end: 32,
    label: 'Set 2',
    quick: 'set 2',
    caption: 'Solve the next viable set; check clues, cases and totals.',
    rule: 'Use the recovery clock if stalled.'
  },
  {
    start: 32,
    end: 39,
    label: 'Optional',
    quick: 'optional',
    caption: 'Pursue independent questions or a credible partial set.',
    rule: 'Do not force a third set.'
  },
  {
    start: 39,
    end: 40,
    label: 'Audit',
    quick: 'audit',
    caption: 'Verify saved answers and reasonable penalty-free entries.',
    rule: 'Protect the final minute.'
  }
] as const);

const QA_CLOCK: readonly [
  CatDetailFixedSegment,
  CatDetailFixedSegment,
  CatDetailFixedSegment
] = deepFreeze([
  {
    start: 0,
    end: 22,
    label: 'Round 1 · Sitters',
    quick: 'sitters',
    caption: 'Assess each question. Prefer clear methods: arithmetic, logs/exponents, number theory, mensuration and direct algebra (progressions, linear/quadratic equations).',
    rule: `7–8 attempts, flexible; about ${CAT_CHECKPOINTS.qaRound1}m per question unless finishing.`
  },
  {
    start: 22,
    end: 36,
    label: 'Round 2 · Mediums',
    quick: 'mediums',
    caption: 'Unseen first, then L/I by confidence and time to finish. Try U only after better options.',
    rule: `3–5 additional attempts as feasible; about ${CAT_CHECKPOINTS.qaRound2}m per question.`
  },
  {
    start: 36,
    end: 40,
    label: 'Cleanup',
    quick: 'cleanup',
    caption: 'Check saved answers. Consider TITA estimates, then extra questions if time remains.',
    rule: 'Only attempt extra questions after protecting cleanup.'
  }
] as const);

const RECOVERY_FIRST_CLOCK: readonly [
  CatRecoverySegment,
  CatRecoverySegment,
  CatRecoverySegment,
  CatRecoverySegment,
  CatRecoverySegment
] = deepFreeze([
  { start: 0, end: 4, label: 'Scan' },
  { start: 4, end: 11, label: 'Stalled first' },
  { start: 11, end: 25, label: 'Next set' },
  { start: 25, end: 39, label: 'Another set' },
  { start: 39, end: 40, label: 'Audit' }
] as const);

const RECOVERY_SECOND_CLOCK: readonly [
  CatRecoverySegment,
  CatRecoverySegment,
  CatRecoverySegment,
  CatRecoverySegment,
  CatRecoverySegment
] = deepFreeze([
  { start: 0, end: 4, label: 'Scan' },
  { start: 4, end: 18, label: 'Verified first' },
  { start: 18, end: 25, label: 'Stalled second' },
  { start: 25, end: 39, label: 'Next set' },
  { start: 39, end: 40, label: 'Audit' }
] as const);

const DILR_COMPACT_BAR: readonly [
  CatBarDetailSegment,
  CatBarDetailSegment,
  CatBarDetailSegment,
  CatBarDetailSegment
] = deepFreeze([
  DILR_CLOCK[0],
  DILR_CLOCK[1],
  DILR_CLOCK[2],
  {
    start: DILR_CLOCK[3].start,
    end: DILR_CLOCK[4].end,
    label: 'Optional + audit',
    caption: [DILR_CLOCK[3], DILR_CLOCK[4]]
      .map((seg) => `${seg.start}–${seg.end}m ${seg.caption}`)
      .join(' '),
    rule: [DILR_CLOCK[3], DILR_CLOCK[4]].map((seg) => seg.rule).join(' ')
  }
] as const);

export const CAT_FIXED_BARS: Readonly<Record<CatFixedBarSection, readonly CatBarSegment[]>> = Object.freeze({
  dilr: DILR_COMPACT_BAR,
  qa: QA_CLOCK,
  first: RECOVERY_FIRST_CLOCK,
  second: RECOVERY_SECOND_CLOCK
});

const SCORE_TARGETS: Readonly<{
  dilr: readonly [number, number];
  qa: readonly [number, number];
}> = deepFreeze({
  dilr: [30, 36] as const,
  qa: [33, 36] as const
});

const SCENARIOS: readonly CatScenarioBase[] = deepFreeze([
  {
    label: 'Recovery',
    varc: 30,
    dilr: 24,
    qa: 24,
    action: 'Protect attainable marks; do not compensate recklessly.'
  },
  {
    label: 'Primary',
    varc: 38,
    dilr: 30,
    qa: 33,
    action: 'Execute the selected pacing plan; two viable DILR sets.'
  },
  {
    label: 'Stretch',
    varc: 44,
    dilr: 39,
    qa: 39,
    action: 'Add only viable opportunities after primary work.'
  }
]);

const MODES: Readonly<Record<CatVarcMode, CatModeSpec>> = deepFreeze({
  standard: {
    heading: 'Three RCs, then selective VA',
    attempts: [17, 18] as const,
    summary: 'Read three passages, then choose VA questions you can finish.',
    gate: 'Judge the first paragraph in 45–60s. Aim for 3 readable RCs; try a fourth only if it meets the timing rule.',
    checkTitle: 'Commit to Standard (3 RCs)',
    checkDetail: 'Protect three readable RCs and all available TITA VA; do not force weak MCQs.',
    scoreExample: 'Illustrative: 17–18 attempts, 13–14 correct, 2 wrong MCQs and 2 wrong TITAs = 37–40 raw marks (about 76–78% accuracy).',
    label: '(Standard · 3 RCs)',
    title: 'Three RCs → available TITA → selected VA MCQs → cleanup',
    toast: 'VARC: Standard (3 RCs) active',
    segments: [
      {
        start: 0,
        end: 25,
        label: '3 RCs (10–11 Qs)',
        classes: 'bg-varc hover:bg-varc/90 text-white',
        detail: 'VARC | Min 0–25 (25m): Solve your best 3 RCs (~8m/RC + 1m passage-rejection buffer) → 10–11 Qs. 3:30 structural read + 4:30 Qs; flag unresolved MCQs unanswered at 45s.',
        caption: '3 RCs (~8m each + 1m reject buffer) → 10–11 Qs.'
      },
      {
        start: 25,
        end: 32,
        label: 'Available TITA',
        classes: 'bg-varc/75 hover:bg-varc/65 text-white',
        detail: 'VARC | Min 25–32: Try available type-in questions. If you finish early or have no clear route, use the time for the next phase. Check the marking on screen.',
        caption: 'Try available TITA. Move on early if the remaining questions stall.'
      },
      {
        start: 32,
        end: 39,
        label: 'Selected VA MCQs',
        classes: 'bg-varc/40 hover:bg-varc/50 text-ink dark:text-darkInk',
        detail: 'VARC | Min 32–39: Choose VA multiple-choice questions you can answer from the text. Flag an unresolved two-option choice after 45s. Keep the final minute for cleanup.',
        caption: 'Choose VA MCQs you can support from the text. Leave time to check saved answers.'
      },
      {
        start: 39,
        end: 40,
        label: 'Cleanup',
        classes: 'bg-varc/20 hover:bg-varc/30 text-varc dark:text-indigo-300',
        detail: 'VARC | Min 39–40 (1m): Cleanup — verify saved answers and enter reasonable TITA estimates where time permits; revisit a genuinely shortlisted MCQ only after clearer opportunities and TITA saves.',
        caption: 'Cleanup → verify available TITA entries and saved responses.'
      }
    ]
  },
  split: {
    heading: 'Split three RCs around a VA break',
    attempts: [17, 18] as const,
    summary: 'Read two passages, try available TITA, then return to RC 3.',
    gate: 'Judge the first paragraph in 45–60s. Use the extra minute to switch if needed. Keep time for TITA.',
    checkTitle: 'Commit to Anti-Fatigue Split',
    checkDetail: '2 RCs, TITA VA, 1 RC, MCQ VA; protect the cleanup minute.',
    scoreExample: 'Illustrative: 17–18 attempts, 13–14 correct, 2 wrong MCQs and 2 wrong TITAs = 37–40 raw marks (about 76–78% accuracy).',
    label: '(Anti-Fatigue Split)',
    title: 'Split: 2 RCs → TITA → RC 3 → MCQ → cleanup',
    toast: 'VARC: Anti-Fatigue Split active',
    segments: [
      {
        start: 0,
        end: 17,
        label: '2 RCs',
        classes: 'bg-varc hover:bg-varc/90 text-white',
        detail: 'VARC | Min 0–17 (17m): Solve your first 2 readable RCs (~8m each plus 1m gate allowance) while focus is sharpest. Enforce 45–60s first-paragraph gate.',
        caption: 'First 2 RCs (~8m each + 1m gate) → 6–8 attempts; aim for 10–11 across three RCs.'
      },
      {
        start: 17,
        end: 24,
        label: 'Available TITA',
        classes: 'bg-varc/70 hover:bg-varc/60 text-white',
        detail: 'VARC | Min 17–24: Try available type-in questions. If you finish early or have no clear route, use the time for the next phase. Check the marking on screen.',
        caption: 'Try available TITA. Move on early if the remaining questions stall.'
      },
      {
        start: 24,
        end: 32,
        label: 'RC #3',
        classes: 'bg-varc hover:bg-varc/90 text-white',
        detail: "VARC | Min 24–32 (8m): Return fresh for RC #3. 3:30 structural read + 4:30 Qs; don't force 4/4.",
        caption: 'Return to RC 3; aim for 3–4 answers.'
      },
      {
        start: 32,
        end: 39,
        label: 'Selected VA MCQs',
        classes: 'bg-varc/40 hover:bg-varc/50 text-ink dark:text-darkInk',
        detail: 'VARC | Min 32–39: Choose VA multiple-choice questions you can answer from the text. Flag an unresolved two-option choice after 45s. Keep the final minute for cleanup.',
        caption: 'Choose VA MCQs you can support from the text. Leave time to check saved answers.'
      },
      {
        start: 39,
        end: 40,
        label: 'Cleanup',
        classes: 'bg-varc/20 hover:bg-varc/30 text-varc dark:text-indigo-300',
        detail: 'VARC | Min 39–40 (1m): Cleanup — verify saved answers and enter reasonable TITA estimates where time permits; revisit a genuinely shortlisted MCQ if time remains.',
        caption: 'Final 1m TITA & flag audit.'
      }
    ]
  },
  readable: {
    heading: 'Readable-paper alternative (4 RCs + selective VA)',
    attempts: [18, 20] as const,
    summary: 'Try RC 4 only if three are done by 22m and it beats the remaining VA.',
    gate: 'Try RC 4 only if the first three finish by 22m and it is a better use of time than VA. Otherwise use Standard.',
    checkTitle: 'Understand Readable-Paper trigger',
    checkDetail: 'Fourth RC only if early and worthwhile; protect TITA VA and one-minute cleanup.',
    scoreExample: 'Illustrative: 18–19 attempts, 14–15 correct, 2 wrong MCQs and 2 wrong TITAs = 40–43 raw marks. A 20th attempt is optional, not required.',
    label: '(Readable-Paper · 4 RCs)',
    title: 'RC 4 only if the first three finish by 22m and RC 4 is worth more than remaining VA. Otherwise use Standard.',
    toast: 'VARC: Readable-Paper (4 RCs) backup active',
    segments: [
      {
        start: 0,
        end: 30,
        label: '4 RCs (~7.5m each · 13–14 Qs)',
        classes: 'bg-varc hover:bg-varc/90 text-white',
        detail: 'VARC (Backup) | Min 0–30 (30m): Trigger: first three RCs finished within 22 elapsed minutes and RC #4 is higher-value than remaining VA; otherwise use Standard. Pace ~7.5m/RC → 13–14 Qs; flag unresolved MCQs unanswered at 45s.',
        caption: 'Open RC #4 if first three finish within 22m and it beats remaining VA (~7.5m/RC → 13–14 Qs).'
      },
      {
        start: 30,
        end: 36,
        label: 'Available TITA',
        classes: 'bg-varc/75 hover:bg-varc/65 text-white',
        detail: 'VARC | Min 30–36: Try available type-in questions. If you finish early or have no clear route, use the time for the next phase. Check the marking on screen.',
        caption: 'Try available TITA. Move on early if the remaining questions stall.'
      },
      {
        start: 36,
        end: 39,
        label: 'Selected VA MCQs',
        classes: 'bg-varc/40 hover:bg-varc/50 text-ink dark:text-darkInk',
        detail: 'VARC | Min 36–39: Choose VA multiple-choice questions you can answer from the text. Flag an unresolved two-option choice after 45s. Keep the final minute for cleanup.',
        caption: 'Choose VA MCQs you can support from the text. Leave time to check saved answers.'
      },
      {
        start: 39,
        end: 40,
        label: 'Cleanup',
        classes: 'bg-varc/20 hover:bg-varc/30 text-varc dark:text-indigo-300',
        detail: 'VARC (Backup) | Min 39–40 (1m): Cleanup — confirm available TITA entries are saved, then consider genuinely shortlisted MCQs if time remains.',
        caption: 'Cleanup → verify saved responses and available TITA entries.'
      }
    ]
  }
});

function buildOrderView(mode: CatModeSpec): CatOrderView {
  return deepFreeze({
    label: mode.label,
    title: mode.title,
    toast: mode.toast,
    segments: mode.segments.map(({ start, end, label, classes, detail, caption }) => ({
      label,
      classes,
      detail,
      caption,
      width: (end - start) * 2.5,
      time: `${start}–${end}m`
    }))
  });
}

export const CAT_ORDERS: Readonly<Record<CatVarcMode, CatOrderView>> = Object.freeze({
  standard: buildOrderView(MODES.standard),
  split: buildOrderView(MODES.split),
  readable: buildOrderView(MODES.readable)
});

function timeRange(seg: { readonly start: number; readonly end: number }): string {
  return `${seg.start}–${seg.end}m`;
}

export function isCatVarcMode(value: unknown): value is CatVarcMode {
  return isOneOf(CAT_VALID_MODES, value);
}

export function catPlanValues(key: unknown): CatPlanValues {
  const mode: CatVarcMode = isCatVarcMode(key) ? key : 'standard';
  const p = MODES[mode];
  const [d0, d1, d2, d3] = DILR_COMPACT_BAR;
  const [q0, q1, q2] = QA_CLOCK;

  return {
    heading: `${p.heading} (${formatRange(p.attempts)} attempts)`,
    attempts: `${formatRange(p.attempts)} attempts`,
    summary: p.summary,
    gate: p.gate,
    checkTitle: p.checkTitle,
    checkDetail: p.checkDetail,
    scoreExample: p.scoreExample,
    label: p.label,
    title: p.title,
    toast: p.toast,
    quick: CAT_ORDERS[mode].segments.map((seg) => `${seg.time} ${seg.label}`).join(' · '),
    dilrReassess: `${formatRange(CAT_CHECKPOINTS.dilrReassess)}m`,
    dilrSwitch: `${formatRange(CAT_CHECKPOINTS.dilrSwitch)}m`,
    dilrScan: `${DILR_CLOCK[0].end - DILR_CLOCK[0].start}m`,
    qaFirstEnd: String(QA_CLOCK[0].end),
    qaSecondEnd: String(QA_CLOCK[1].end),
    dilrBudget: `${DILR_CLOCK[1].end - DILR_CLOCK[1].start}m`,
    qaIgnition: `${CAT_CHECKPOINTS.qaIgnition}s`,
    qaRound1: `${CAT_CHECKPOINTS.qaRound1}m`,
    qaRound2: `${CAT_CHECKPOINTS.qaRound2}m`,
    dilrQuick: DILR_CLOCK.map((seg) => `${timeRange(seg)} ${seg.quick}`).join(' · '),
    dilrMarks: `${formatRange(SCORE_TARGETS.dilr)} before penalties`,
    dilrCorrect: `${formatRange(SCORE_TARGETS.dilr.map((mark) => mark / 3))} correct`,
    dilrTime0: timeRange(d0),
    dilrCaption0: d0.caption,
    dilrRule0: d0.rule,
    dilrTime1: timeRange(d1),
    dilrCaption1: d1.caption,
    dilrRule1: d1.rule,
    dilrTime2: timeRange(d2),
    dilrCaption2: d2.caption,
    dilrRule2: d2.rule,
    dilrTime3: timeRange(d3),
    dilrCaption3: d3.caption,
    dilrRule3: d3.rule,
    qaQuick: QA_CLOCK.map((seg) => `${timeRange(seg)} ${seg.quick}`).join(' · '),
    qaMarks: `${formatRange(SCORE_TARGETS.qa)} before penalties`,
    qaCorrect: `${formatRange(SCORE_TARGETS.qa.map((mark) => mark / 3))} correct`,
    qaTime0: timeRange(q0),
    qaCaption0: q0.caption,
    qaRule0: q0.rule,
    qaTime1: timeRange(q1),
    qaCaption1: q1.caption,
    qaRule1: q1.rule,
    qaTime2: timeRange(q2),
    qaCaption2: q2.caption,
    qaRule2: q2.rule,
    firstRecovery: `${RECOVERY_FIRST_CLOCK.map((seg) => `${timeRange(seg)} ${seg.label.toLowerCase()}`).join('; ')}.`,
    secondRecovery: `${RECOVERY_SECOND_CLOCK.map((seg) => `${timeRange(seg)} ${seg.label.toLowerCase()}`).join('; ')}.`
  };
}

export function catScenarioValues(mode: unknown): CatScenarioComputed[] {
  return SCENARIOS.map((item) => {
    const varc = mode === 'readable' && item.label === 'Primary' ? 41 : item.varc;
    return {
      ...item,
      varc,
      total: varc + item.dilr + item.qa
    };
  });
}

