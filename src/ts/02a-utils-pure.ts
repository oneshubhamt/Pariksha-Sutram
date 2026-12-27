/* =========================================================================
 * 02A. PURE UTILITIES, TYPE GUARDS, CLONERS & PHASE PARSER (DOM-FREE)
 * ========================================================================= */
import { ISO_DATE_RE } from './01-constants';
import type {
  BrandedId,
  CustomProfile,
  ErrorEntry,
  IsoDateKey,
  ParsedPhase
} from './types/index';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

/** Zero-runtime-cost phantom brand boundary helper (use only after validation). */
export function brandId<T extends BrandedId>(raw: string): T {
  return raw as T;
}

export function isValidIsoDate(value: unknown): value is IsoDateKey {
  return typeof value === 'string' && ISO_DATE_RE.test(value);
}

export function nullProtoRecord<V>(seed?: Readonly<Record<string, V>>): Record<string, V> {
  const out = Object.create(null) as Record<string, V>;
  if (seed) Object.assign(out, seed);
  return out;
}

export function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value as Record<string, unknown>)) {
      deepFreeze(child);
    }
    Object.freeze(value);
  }
  return value;
}

export function uid(): string {
  const randomUuid = globalThis.crypto?.randomUUID;
  if (typeof randomUuid === 'function') {
    return randomUuid.call(globalThis.crypto);
  }
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}

export function localDateIso(now: Date = new Date()): IsoDateKey {
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return brandId<IsoDateKey>(`${yyyy}-${mm}-${dd}`);
}

export function formatRange(values: readonly number[]): string {
  return values.join('–');
}

export function slugifyFilename(label: string): string {
  return (
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'exam'
  );
}

export function parsePhases(str: string): readonly ParsedPhase[] {
  const raw = String(str || '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  const out: ParsedPhase[] = [];
  for (const item of raw) {
    const match = item.match(/^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s+(.+)$/);
    if (match && match[1] !== undefined && match[2] !== undefined && match[3] !== undefined) {
      const start = Number(match[1]);
      const end = Number(match[2]);
      if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
        out.push({ start, end, label: match[3].trim() });
        continue;
      }
    }
    out.push({ start: out.length * 15, end: (out.length + 1) * 15, label: item });
  }
  if (out.length > 0) return out;
  return [
    { start: 0, end: 30, label: 'Pass 1' },
    { start: 30, end: 45, label: 'Review' }
  ];
}

export function cloneCustomProfile(profile: CustomProfile): CustomProfile {
  const [s0, s1, s2] = profile.sections;
  return {
    name: profile.name,
    badge: profile.badge,
    subtitle: profile.subtitle,
    goal: profile.goal,
    scoringRule: profile.scoringRule,
    priorityRule: profile.priorityRule,
    sections: [{ ...s0 }, { ...s1 }, { ...s2 }],
    checklist: [...profile.checklist]
  };
}

export function cloneErrorEntry(entry: ErrorEntry): ErrorEntry {
  return {
    profile: entry.profile,
    date: entry.date,
    section: entry.section,
    category: entry.category,
    status: entry.status,
    reference: entry.reference,
    cause: entry.cause,
    correction: entry.correction,
    marks: entry.marks,
    minutes: entry.minutes
  };
}

