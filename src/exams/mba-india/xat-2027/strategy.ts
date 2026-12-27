/* =========================================================================
 * XAT 2027 · XLRI JAMSHEDPUR BM STRATEGY DATA (DOM-FREE)
 * ========================================================================= */
import { isOneOf } from '../../../ts/02a-utils-pure';
import type { XatOrderMode, XatOrderSpec } from '../../../ts/types/index';

export const XAT_VALID_MODES: readonly XatOrderMode[] = Object.freeze([
  'default',
  'case',
  'quant'
] as const);

export const XAT_CHECKLIST_KEYS: readonly string[] = Object.freeze([
  'xat-clock-cap',
  'xat-guess-rule',
  'xat-di-triage',
  'xat-dm-stack',
  'xat-gk-20',
  'xat-logistics'
]);

export const XAT_ORDERS: Readonly<Record<XatOrderMode, XatOrderSpec>> = Object.freeze({
  default: Object.freeze({
    modeShort: 'Default BM (VA → DM → QA → Buffer)',
    label: '(Default BM · VA → DM → QA → Buffer)',
    orderSummary: '0–50m VA & LR · 50–95m DM · 95–155m QA & DI · 155–170m Buffer (cap overflow ≤5m)',
    winValr: '0–50m (left: 170→120m)',
    winDm: '50–95m (left: 120→75m)',
    winQadi: '95–155m (left: 75→15m) + Buffer',
    toast: 'XAT Order: Default BM (VA → DM → QA → Buffer)',
    segments: Object.freeze([
      Object.freeze({
        start: 0,
        end: 50,
        label: 'VA & LR (50m)',
        accent: 'varc' as const,
        classes: 'bg-varc hover:bg-varc/90 text-white',
        detail: 'VA & LR | 0–50m (170→120m left): Fresh verbal focus. 0–15m Grammar/PJ/Cloze/CR → 15–22m Poems → 22–50m cleanest 2–3 RCs. Cap overflow at +5m.'
      }),
      Object.freeze({
        start: 50,
        end: 95,
        label: 'DM (45m)',
        accent: 'dilr' as const,
        classes: 'bg-dilr hover:bg-dilr/90 text-white',
        detail: 'DM | 50–95m (120→75m left): 0–10m Numerical DM first → 10–40m Caselets (~5m/set, 5-Tier Stack, Prosecutor mode) → 40–45m 50/50 audit.'
      }),
      Object.freeze({
        start: 95,
        end: 155,
        label: 'QA & DI (60m)',
        accent: 'qa' as const,
        classes: 'bg-qa hover:bg-qa/90 text-white',
        detail: 'QA & DI | 95–155m (75→15m left): Brain reset to calculation mode. 0–2m DI scan → 2–37m R1 Quant sitters → 37–60m Clean DI + DS + marked R2.'
      }),
      Object.freeze({
        start: 155,
        end: 170,
        label: 'Buffer (15m)',
        accent: 'ink' as const,
        classes: 'bg-ink hover:bg-ink/80 text-white',
        detail: 'Final Buffer | 155–170m (15→0m left): Deploy ≥10m into solvable Quant sitters (BM anchor), then revisit genuine 50/50s (cut 3) in ≤15s each.'
      })
    ])
  }),
  case: Object.freeze({
    modeShort: 'Case Warm-up (DM → VA → QA → Buffer)',
    label: '(Case Warm-up · DM → VA → QA → Buffer)',
    orderSummary: '0–45m DM · 45–95m VA & LR · 95–155m QA & DI · 155–170m Buffer (cap overflow ≤5m)',
    winValr: '45–95m (left: 125→75m)',
    winDm: '0–45m (left: 170→125m)',
    winQadi: '95–155m (left: 75→15m) + Buffer',
    toast: 'XAT Order: Case Warm-up (DM → VA → QA → Buffer)',
    segments: Object.freeze([
      Object.freeze({
        start: 0,
        end: 45,
        label: 'DM (45m)',
        accent: 'dilr' as const,
        classes: 'bg-dilr hover:bg-dilr/90 text-white',
        detail: 'DM | 0–45m (170→125m left): Warm up on structured business cases. Numerical DM first (0–10m), then Caselets with 5-Tier Stack. Hard stop by 50m.'
      }),
      Object.freeze({
        start: 45,
        end: 95,
        label: 'VA & LR (50m)',
        accent: 'varc' as const,
        classes: 'bg-varc hover:bg-varc/90 text-white',
        detail: 'VA & LR | 45–95m (125→75m left): Bank Grammar, 5-opt PJs, Cloze, CR (15m) → Poems (7m) → 2–3 cleanest RCs (28m). Hard stop by 100m.'
      }),
      Object.freeze({
        start: 95,
        end: 155,
        label: 'QA & DI (60m)',
        accent: 'qa' as const,
        classes: 'bg-qa hover:bg-qa/90 text-white',
        detail: 'QA & DI | 95–155m (75→15m left): 2m DI triage → 35m R1 Quant sitters → 23m Clean DI, DS 4-Trap Shield & marked Quant.'
      }),
      Object.freeze({
        start: 155,
        end: 170,
        label: 'Buffer (15m)',
        accent: 'ink' as const,
        classes: 'bg-ink hover:bg-ink/80 text-white',
        detail: 'Final Buffer | 155–170m (15→0m left): Prioritize solvable Quant (BM steepest gate), then genuine 50/50s (cut 3) without overthinking.'
      })
    ])
  }),
  quant: Object.freeze({
    modeShort: 'Quant-First (QA → VA → DM → Buffer)',
    label: '(Quant-First · QA → VA → DM → Buffer)',
    orderSummary: '0–60m QA & DI · 60–110m VA & LR · 110–155m DM · 155–170m Buffer (cap overflow ≤5m)',
    winValr: '60–110m (left: 110→60m)',
    winDm: '110–155m (left: 60→15m)',
    winQadi: '0–60m (left: 170→110m) + Buffer',
    toast: 'XAT Order: Quant-First Lock (QA → VA → DM → Buffer)',
    segments: Object.freeze([
      Object.freeze({
        start: 0,
        end: 60,
        label: 'QA & DI (60m)',
        accent: 'qa' as const,
        classes: 'bg-qa hover:bg-qa/90 text-white',
        detail: 'QA & DI | 0–60m (170→110m left): Lock BM steepest gate immediately while fresh. 2m DI triage → 35m R1 Quant → 23m Clean DI & DS. Hard stop at 65m max.'
      }),
      Object.freeze({
        start: 60,
        end: 110,
        label: 'VA & LR (50m)',
        accent: 'varc' as const,
        classes: 'bg-varc hover:bg-varc/90 text-white',
        detail: 'VA & LR | 60–110m (110→60m left): Fast Verbal/CR (15m) → Poems (7m) → cleanest 2–3 RCs (28m). Hard stop at 115m.'
      }),
      Object.freeze({
        start: 110,
        end: 155,
        label: 'DM (45m)',
        accent: 'dilr' as const,
        classes: 'bg-dilr hover:bg-dilr/90 text-white',
        detail: 'DM | 110–155m (60→15m left): Numerical DM first → Caselets via 5-Tier Stack. Guard against fatigue-driven gut traps; apply Prosecutor tags.'
      }),
      Object.freeze({
        start: 155,
        end: 170,
        label: 'Buffer (15m)',
        accent: 'ink' as const,
        classes: 'bg-ink hover:bg-ink/80 text-white',
        detail: 'Final Buffer | 155–170m (15→0m left): Return to marked Round-2 Quant sitters or unresolved 50/50s (cut 3). Protect accuracy.'
      })
    ])
  })
});

export function isXatOrderMode(value: unknown): value is XatOrderMode {
  return isOneOf(XAT_VALID_MODES, value);
}

