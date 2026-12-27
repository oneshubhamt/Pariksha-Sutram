/* =========================================================================
 * RECORD MODEL & PERSISTENCE TRANSPORT CONTRACTS
 * ========================================================================= */
import type { RecordKey } from './ids';
import type { PlaybookState, RecordValueFor, StoredRecord } from './schema';

export type RecordFilterFn = (record: StoredRecord) => boolean;

export interface RecordModelApi {
  readonly view: () => PlaybookState;
  readonly getRecord: (key: RecordKey) => StoredRecord | undefined;
  readonly recordTime: (key: RecordKey) => number;
  readonly allRecords: () => StoredRecord[];
  readonly safeSnapshot: (filterFn?: RecordFilterFn) => string;
  readonly createRecord: <K extends RecordKey>(key: K, value: RecordValueFor<K>) => StoredRecord;
  readonly applyRecord: (record: unknown) => boolean;
}

export interface PersistenceCallbacks {
  readonly onStatus: (message: string, available: boolean) => void;
  readonly onReconcile: (message?: string) => void;
  readonly readEmbedded: () => string;
}

export interface PersistenceApi {
  readonly view: () => PlaybookState;
  readonly recordTime: (key: RecordKey) => number;
  readonly safeSnapshot: (filterFn?: RecordFilterFn) => string;
  readonly setRecord: <K extends RecordKey>(
    key: K,
    value: RecordValueFor<K>,
    delay?: number
  ) => void;
  readonly loadState: () => Promise<void>;
  readonly reconcileDatabase: () => Promise<boolean>;
  readonly flushPending: () => Promise<void>;
  readonly isOpen: () => boolean;
  readonly isSaving: () => boolean;
  readonly bindLifecycle: () => void;
}

export interface RecoveredJournalEntry {
  readonly key: string;
  readonly raw: string;
}
