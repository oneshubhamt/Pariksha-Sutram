/* =========================================================================
 * 04. SCHEMA v3 DEFAULTS, UNKNOWN-TYPED VALIDATORS & SNAPSHOT CODEC (DOM-FREE)
 * ========================================================================= */
import { isValidPackModePref } from '../exams/_catalog';
import {
  CHECK_KEY_RE,
  DEFAULT_PROFILE_ID,
  DEFAULT_THEME,
  DEFAULT_VARC_ORDER,
  DEFAULT_XAT_ORDER,
  ERROR_KEY_RE,
  ERROR_STATUSES,
  MAX_CHECKLIST_ITEM_LEN,
  MAX_CHECKLIST_ITEMS,
  MAX_ERROR_CATEGORY_LEN,
  MAX_ERROR_MARKS,
  MAX_ERROR_MINUTES,
  MAX_ERROR_REF_LEN,
  MAX_ERROR_SECTION_LEN,
  MAX_ERROR_TEXT_LEN,
  MAX_NOTE_LEN,
  MAX_PROFILE_BADGE_LEN,
  MAX_PROFILE_GOAL_LEN,
  MAX_PROFILE_NAME_LEN,
  MAX_PROFILE_RULE_LEN,
  MAX_PROFILE_SUBTITLE_LEN,
  MAX_SECTION_MOVEON_LEN,
  MAX_SECTION_PHASES_LEN,
  MAX_SECTION_RULES_LEN,
  MAX_SECTION_SHORT_LEN,
  MAX_SECTION_TARGET_LEN,
  MAX_SECTION_TITLE_LEN,
  MAX_WRITER_LEN,
  NOTE_KEY_RE,
  PACK_MODE_KEY_RE,
  PROFILE_ID_RE,
  PROFILE_KEY_RE,
  SCHEMA_VERSION,
  THEME_MODES
} from './01-constants';
import { isOneOf, isRecord, isValidIsoDate, nullProtoRecord } from './02a-utils-pure';
import type {
  CustomProfile,
  CustomSection,
  ErrorEntry,
  PlaybookState,
  SnapshotV3,
  StoredRecord
} from './types/index';

export function initialState(): PlaybookState {
  return {
    theme: DEFAULT_THEME,
    activeProfile: DEFAULT_PROFILE_ID,
    varcOrder: DEFAULT_VARC_ORDER,
    xatOrder: DEFAULT_XAT_ORDER,
    packModes: nullProtoRecord<string>(),
    checklist: nullProtoRecord<boolean>(),
    notes: nullProtoRecord<string>(),
    errors: nullProtoRecord<ErrorEntry>(),
    customProfiles: nullProtoRecord<CustomProfile>()
  };
}

const RECORD_KEYS: readonly string[] = Object.freeze(['key', 'value', 'time', 'seq', 'writer']);
const CUSTOM_SECTION_KEYS: readonly string[] = Object.freeze([
  'short',
  'title',
  'target',
  'phases',
  'moveon',
  'rules'
]);
const CUSTOM_PROFILE_KEYS: readonly string[] = Object.freeze([
  'name',
  'badge',
  'subtitle',
  'goal',
  'scoringRule',
  'priorityRule',
  'sections',
  'checklist'
]);
const ERROR_ENTRY_KEYS: readonly string[] = Object.freeze([
  'profile',
  'date',
  'section',
  'category',
  'status',
  'reference',
  'cause',
  'correction',
  'marks',
  'minutes'
]);

function hasExactKeys(obj: Record<string, unknown>, allowed: readonly string[]): boolean {
  const keys = Object.keys(obj);
  return keys.length === allowed.length && keys.every((k) => allowed.includes(k));
}

function isValidCustomSection(value: unknown): value is CustomSection {
  if (!isRecord(value) || !hasExactKeys(value, CUSTOM_SECTION_KEYS)) return false;
  return (
    typeof value.short === 'string' &&
    value.short.trim().length > 0 &&
    value.short.length <= MAX_SECTION_SHORT_LEN &&
    typeof value.title === 'string' &&
    value.title.trim().length > 0 &&
    value.title.length <= MAX_SECTION_TITLE_LEN &&
    typeof value.target === 'string' &&
    value.target.length <= MAX_SECTION_TARGET_LEN &&
    typeof value.phases === 'string' &&
    value.phases.length <= MAX_SECTION_PHASES_LEN &&
    typeof value.moveon === 'string' &&
    value.moveon.length <= MAX_SECTION_MOVEON_LEN &&
    typeof value.rules === 'string' &&
    value.rules.length <= MAX_SECTION_RULES_LEN
  );
}

export function isValidCustomProfile(value: unknown): value is CustomProfile {
  if (!isRecord(value) || !hasExactKeys(value, CUSTOM_PROFILE_KEYS)) return false;
  if (typeof value.name !== 'string' || !value.name.trim() || value.name.length > MAX_PROFILE_NAME_LEN) {
    return false;
  }
  if (typeof value.badge !== 'string' || !value.badge.trim() || value.badge.length > MAX_PROFILE_BADGE_LEN) {
    return false;
  }
  if (typeof value.subtitle !== 'string' || value.subtitle.length > MAX_PROFILE_SUBTITLE_LEN) return false;
  if (typeof value.goal !== 'string' || value.goal.length > MAX_PROFILE_GOAL_LEN) return false;
  if (typeof value.scoringRule !== 'string' || value.scoringRule.length > MAX_PROFILE_RULE_LEN) return false;
  if (typeof value.priorityRule !== 'string' || value.priorityRule.length > MAX_PROFILE_RULE_LEN) return false;
  if (!Array.isArray(value.sections) || value.sections.length !== 3) return false;
  for (const section of value.sections) {
    if (!isValidCustomSection(section)) return false;
  }
  if (
    !Array.isArray(value.checklist) ||
    value.checklist.length > MAX_CHECKLIST_ITEMS ||
    !value.checklist.every((item) => typeof item === 'string' && item.length <= MAX_CHECKLIST_ITEM_LEN)
  ) {
    return false;
  }
  return true;
}

export function isValidErrorEntry(value: unknown): value is ErrorEntry {
  if (!isRecord(value) || !hasExactKeys(value, ERROR_ENTRY_KEYS)) return false;
  return (
    typeof value.profile === 'string' &&
    PROFILE_ID_RE.test(value.profile) &&
    isValidIsoDate(value.date) &&
    typeof value.section === 'string' &&
    value.section.trim().length > 0 &&
    value.section.length <= MAX_ERROR_SECTION_LEN &&
    typeof value.category === 'string' &&
    value.category.trim().length > 0 &&
    value.category.length <= MAX_ERROR_CATEGORY_LEN &&
    isOneOf(ERROR_STATUSES, value.status) &&
    typeof value.reference === 'string' &&
    value.reference.length <= MAX_ERROR_REF_LEN &&
    typeof value.cause === 'string' &&
    value.cause.trim().length > 0 &&
    value.cause.length <= MAX_ERROR_TEXT_LEN &&
    typeof value.correction === 'string' &&
    value.correction.trim().length > 0 &&
    value.correction.length <= MAX_ERROR_TEXT_LEN &&
    (value.marks === null ||
      (typeof value.marks === 'number' &&
        Number.isFinite(value.marks) &&
        value.marks >= 0 &&
        value.marks <= MAX_ERROR_MARKS)) &&
    (value.minutes === null ||
      (typeof value.minutes === 'number' &&
        Number.isFinite(value.minutes) &&
        value.minutes >= 0 &&
        value.minutes <= MAX_ERROR_MINUTES))
  );
}

export function isValidRecord(value: unknown): value is StoredRecord {
  if (!isRecord(value) || !hasExactKeys(value, RECORD_KEYS)) return false;
  const { key, time, seq, writer } = value;
  if (
    typeof key !== 'string' ||
    typeof time !== 'number' ||
    !Number.isSafeInteger(time) ||
    time < 0 ||
    typeof seq !== 'number' ||
    !Number.isSafeInteger(seq) ||
    seq < 0 ||
    typeof writer !== 'string' ||
    writer.length > MAX_WRITER_LEN
  ) {
    return false;
  }
  const v = value.value;
  if (key === 'pref:theme') return isOneOf(THEME_MODES, v);
  if (key === 'pref:activeProfile') return typeof v === 'string' && PROFILE_ID_RE.test(v);
  if (key === 'pref:varcOrder') return isValidPackModePref(key, v);
  if (key === 'pref:xatOrder') return isValidPackModePref(key, v);
  if (PACK_MODE_KEY_RE.test(key)) return isValidPackModePref(key, v);
  if (CHECK_KEY_RE.test(key)) return typeof v === 'boolean';
  if (NOTE_KEY_RE.test(key)) return typeof v === 'string' && v.length <= MAX_NOTE_LEN;
  if (PROFILE_KEY_RE.test(key)) return v === null || isValidCustomProfile(v);
  if (ERROR_KEY_RE.test(key)) return v === null || isValidErrorEntry(v);
  return false;
}

export function isNewerRecord(a: StoredRecord, b: StoredRecord | undefined): boolean {
  if (!b) return true;
  if (a.time !== b.time) return a.time > b.time;
  if (a.seq !== b.seq) return a.seq > b.seq;
  return a.writer > b.writer;
}

export function readSnapshot(raw: string): StoredRecord[] {
  const parsed: unknown = JSON.parse(raw);
  if (!isRecord(parsed) || !Array.isArray(parsed.records)) {
    throw new Error('Invalid snapshot');
  }
  if (parsed.schemaVersion !== SCHEMA_VERSION) {
    throw new Error('Unsupported schemaVersion');
  }
  const seenKeys = new Set<string>();
  const valid: StoredRecord[] = [];
  for (const item of parsed.records) {
    if (!isValidRecord(item) || seenKeys.has(item.key)) {
      throw new Error('Invalid v3 record snapshot');
    }
    seenKeys.add(item.key);
    valid.push(item);
  }
  return valid;
}

export function makeSnapshot(records: Iterable<StoredRecord>): SnapshotV3 {
  return { schemaVersion: SCHEMA_VERSION, records: Array.from(records) };
}

export function encodeSnapshot(records: Iterable<StoredRecord>): string {
  return JSON.stringify(makeSnapshot(records)).replace(/</g, '\\u003c');
}

