/* =========================================================================
 * CANONICAL NOMINAL / BRANDED ID & RECORD KEYSPACE TYPES (SCHEMA_VERSION = 3)
 * ========================================================================= */

/** Zero-runtime-cost nominal phantom brand wrapper. */
export type Brand<T, B extends string> = T & { readonly __brand: B };

/** Local civil date in strict YYYY-MM-DD format. */
export type IsoDateKey = Brand<string, 'IsoDateKey'>;

export type ProfileId = Brand<string, 'ProfileId'>;
export type CustomProfileId = Brand<string, 'CustomProfileId'>;
export type ErrorId = Brand<string, 'ErrorId'>;
export type CheckItemId = Brand<string, 'CheckItemId'>;

export type BrandedId =
  | IsoDateKey
  | ProfileId
  | CustomProfileId
  | ErrorId
  | CheckItemId;

export type TabKey = 'overview' | 'varc' | 'dilr' | 'qa';
export type SectionTabKey = 'varc' | 'dilr' | 'qa';
export type NoteSlot = TabKey;
export type AccentKey = 'varc' | 'dilr' | 'qa' | 'ink';
export type ThemeMode = 'light' | 'dark';
export type ErrorStatus = 'open' | 'reviewed';

export type PackModePrefKey =
  | 'pref:varcOrder'
  | 'pref:xatOrder'
  | `pref:mode:${string}`;

export type PrefRecordKey =
  | 'pref:theme'
  | 'pref:activeProfile'
  | PackModePrefKey;

export type CheckRecordKey = `check:${string}:${string}`;
export type NoteRecordKey = `note:${string}:${NoteSlot}`;
export type ProfileRecordKey = `profile:${string}`;
export type ErrorRecordKey = `error:${string}`;

export type RecordKey =
  | PrefRecordKey
  | CheckRecordKey
  | NoteRecordKey
  | ProfileRecordKey
  | ErrorRecordKey;
