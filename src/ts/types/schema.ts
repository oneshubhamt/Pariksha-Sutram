/* =========================================================================
 * SCHEMA v3 RECORD, PROJECTION & PORTABLE SNAPSHOT CONTRACTS (DOM-FREE)
 * ========================================================================= */
import type {
  CheckRecordKey,
  ErrorRecordKey,
  ErrorStatus,
  IsoDateKey,
  NoteRecordKey,
  ProfileRecordKey,
  RecordKey,
  ThemeMode
} from './ids';
import type { CustomProfile } from './profile';
import type { CatVarcMode, XatOrderMode } from './strategy';

export interface ErrorEntry {
  readonly profile: string;
  readonly date: IsoDateKey;
  readonly section: string;
  readonly category: string;
  readonly status: ErrorStatus;
  readonly reference: string;
  readonly cause: string;
  readonly correction: string;
  readonly marks: number | null;
  readonly minutes: number | null;
}

export interface RecordBase<K extends RecordKey, V> {
  readonly key: K;
  readonly value: V;
  readonly time: number;
  readonly seq: number;
  readonly writer: string;
}

export type ThemeRecord = RecordBase<'pref:theme', ThemeMode>;
export type ActiveProfileRecord = RecordBase<'pref:activeProfile', string>;
export type VarcOrderRecord = RecordBase<'pref:varcOrder', CatVarcMode>;
export type XatOrderRecord = RecordBase<'pref:xatOrder', XatOrderMode>;
export type PackModeRecord = RecordBase<`pref:mode:${string}`, string>;
export type CheckRecord = RecordBase<CheckRecordKey, boolean>;
export type NoteRecord = RecordBase<NoteRecordKey, string>;
export type CustomProfileRecord = RecordBase<ProfileRecordKey, CustomProfile | null>;
export type ErrorRecord = RecordBase<ErrorRecordKey, ErrorEntry | null>;

export type StoredRecord =
  | ThemeRecord
  | ActiveProfileRecord
  | VarcOrderRecord
  | XatOrderRecord
  | PackModeRecord
  | CheckRecord
  | NoteRecord
  | CustomProfileRecord
  | ErrorRecord;


export type RecordValueFor<K extends RecordKey> =
  K extends 'pref:theme' ? ThemeMode :
  K extends 'pref:activeProfile' ? string :
  K extends 'pref:varcOrder' ? CatVarcMode :
  K extends 'pref:xatOrder' ? XatOrderMode :
  K extends `pref:mode:${string}` ? string :
  K extends CheckRecordKey ? boolean :
  K extends NoteRecordKey ? string :
  K extends ProfileRecordKey ? CustomProfile | null :
  K extends ErrorRecordKey ? ErrorEntry | null :
  never;

export interface PlaybookState {
  readonly theme: ThemeMode;
  readonly activeProfile: string;
  readonly varcOrder: CatVarcMode;
  readonly xatOrder: XatOrderMode;
  readonly packModes: Readonly<Record<string, string>>;
  readonly checklist: Readonly<Record<string, boolean>>;
  readonly notes: Readonly<Record<string, string>>;
  readonly errors: Readonly<Record<string, ErrorEntry>>;
  readonly customProfiles: Readonly<Record<string, CustomProfile>>;
}

export interface SnapshotV3 {
  readonly schemaVersion: 3;
  readonly records: readonly StoredRecord[];
}
