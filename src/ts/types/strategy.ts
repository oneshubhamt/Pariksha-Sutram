/* =========================================================================
 * PURE STRATEGY & TIMELINE CONTRACTS (DOM-FREE)
 * ========================================================================= */
import type { AccentKey } from './ids';

export type CatVarcMode = 'standard' | 'split' | 'readable';
export type XatOrderMode = 'default' | 'case' | 'quant';

export type CatFixedSection = 'dilr' | 'qa';
export type CatRecoveryKey = 'first' | 'second';
export type CatFixedBarSection = CatFixedSection | CatRecoveryKey;

export interface ParsedPhase {
  readonly start: number;
  readonly end: number;
  readonly label: string;
}

export interface CatModeSegmentSpec {
  readonly start: number;
  readonly end: number;
  readonly label: string;
  readonly classes: string;
  readonly detail: string;
  readonly caption: string;
}

export interface CatComputedSegment {
  readonly label: string;
  readonly classes: string;
  readonly detail: string;
  readonly caption: string;
  readonly width: number;
  readonly time: string;
}

export interface CatModeSpec {
  readonly heading: string;
  readonly attempts: readonly [number, number];
  readonly summary: string;
  readonly gate: string;
  readonly checkTitle: string;
  readonly checkDetail: string;
  readonly scoreExample: string;
  readonly label: string;
  readonly title: string;
  readonly toast: string;
  readonly segments: readonly CatModeSegmentSpec[];
}

export interface CatOrderView {
  readonly label: string;
  readonly title: string;
  readonly toast: string;
  readonly segments: readonly CatComputedSegment[];
}

export interface CatDetailFixedSegment {
  readonly start: number;
  readonly end: number;
  readonly label: string;
  readonly quick: string;
  readonly caption: string;
  readonly rule: string;
}

export interface CatBarDetailSegment {
  readonly start: number;
  readonly end: number;
  readonly label: string;
  readonly caption: string;
  readonly rule: string;
}

export interface CatRecoverySegment {
  readonly start: number;
  readonly end: number;
  readonly label: string;
}

export type CatBarSegment = CatBarDetailSegment | CatRecoverySegment;

export interface CatCheckpoints {
  readonly dilrReassess: readonly [number, number];
  readonly dilrSwitch: readonly [number, number];
  readonly qaIgnition: number;
  readonly qaRound1: number;
  readonly qaRound2: number;
}

export interface CatScenarioBase {
  readonly label: string;
  readonly varc: number;
  readonly dilr: number;
  readonly qa: number;
  readonly action: string;
}

export interface CatScenarioComputed extends CatScenarioBase {
  readonly total: number;
}

export interface CatPlanValues {
  readonly heading: string;
  readonly attempts: string;
  readonly summary: string;
  readonly gate: string;
  readonly checkTitle: string;
  readonly checkDetail: string;
  readonly scoreExample: string;
  readonly label: string;
  readonly title: string;
  readonly toast: string;
  readonly quick: string;
  readonly dilrReassess: string;
  readonly dilrSwitch: string;
  readonly dilrScan: string;
  readonly qaFirstEnd: string;
  readonly qaSecondEnd: string;
  readonly dilrBudget: string;
  readonly qaIgnition: string;
  readonly qaRound1: string;
  readonly qaRound2: string;
  readonly dilrQuick: string;
  readonly dilrMarks: string;
  readonly dilrCorrect: string;
  readonly dilrTime0: string;
  readonly dilrCaption0: string;
  readonly dilrRule0: string;
  readonly dilrTime1: string;
  readonly dilrCaption1: string;
  readonly dilrRule1: string;
  readonly dilrTime2: string;
  readonly dilrCaption2: string;
  readonly dilrRule2: string;
  readonly dilrTime3: string;
  readonly dilrCaption3: string;
  readonly dilrRule3: string;
  readonly qaQuick: string;
  readonly qaMarks: string;
  readonly qaCorrect: string;
  readonly qaTime0: string;
  readonly qaCaption0: string;
  readonly qaRule0: string;
  readonly qaTime1: string;
  readonly qaCaption1: string;
  readonly qaRule1: string;
  readonly qaTime2: string;
  readonly qaCaption2: string;
  readonly qaRule2: string;
  readonly firstRecovery: string;
  readonly secondRecovery: string;
}

export type CatPlanBindingKey = keyof CatPlanValues;

export interface XatOrderSegment {
  readonly start: number;
  readonly end: number;
  readonly label: string;
  readonly accent: AccentKey;
  readonly classes: string;
  readonly detail: string;
}

export interface XatOrderSpec {
  readonly modeShort: string;
  readonly label: string;
  readonly orderSummary: string;
  readonly winValr: string;
  readonly winDm: string;
  readonly winQadi: string;
  readonly toast: string;
  readonly segments: readonly XatOrderSegment[];
}

export type XatPlanBindingKey =
  | 'modeShort'
  | 'label'
  | 'orderSummary'
  | 'winValr'
  | 'winDm'
  | 'winQadi';
