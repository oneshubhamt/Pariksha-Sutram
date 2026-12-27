/* =========================================================================
 * BUILT-IN EXAM PACK CATALOG (DOM-FREE SINGLE SOURCE OF TRUTH)
 * Add new exam families & packs under src/exams/<family>/<pack>/ and register
 * their ExamPackDescriptor here. Order matches build.py EXAM_PACK_PATHS.
 * ========================================================================= */
import { DEFAULT_PROFILE_ID } from '../ts/01-constants';
import type { ExamPackDescriptor } from '../ts/types/index';
import { cat99Pack } from './mba-india/cat-99/meta';
import { xat2027Pack } from './mba-india/xat-2027/meta';

export const EXAM_CATALOG: readonly ExamPackDescriptor[] = Object.freeze([
  xat2027Pack,
  cat99Pack
]);

const PACK_BY_ID: ReadonlyMap<string, ExamPackDescriptor> = new Map(
  EXAM_CATALOG.map((pack) => [pack.id, pack])
);

const PACK_BY_MODE_KEY: ReadonlyMap<string, ExamPackDescriptor> = new Map(
  EXAM_CATALOG.flatMap((pack) =>
    pack.modePref ? [[pack.modePref.recordKey, pack] as const] : []
  )
);

export function getExamPackById(id: string): ExamPackDescriptor | null {
  return PACK_BY_ID.get(id) ?? null;
}

export function getDefaultExamPack(): ExamPackDescriptor {
  const preferred = PACK_BY_ID.get(DEFAULT_PROFILE_ID);
  if (preferred) return preferred;
  const first = EXAM_CATALOG[0];
  if (!first) throw new Error('EXAM_CATALOG must contain at least one built-in exam pack');
  return first;
}

export function isValidPackModePref(key: string, value: unknown): value is string {
  if (typeof value !== 'string' || !value || value.length > 60) return false;
  const pack = PACK_BY_MODE_KEY.get(key);
  if (pack?.modePref) {
    return pack.modePref.validValues.includes(value);
  }
  return /^[a-zA-Z0-9_-]{1,60}$/.test(value);
}
