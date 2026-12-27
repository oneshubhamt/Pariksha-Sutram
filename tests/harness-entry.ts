/* =========================================================================
 * TYPED BEHAVIORAL TEST HARNESS ENTRY
 * -------------------------------------------------------------------------
 * Standalone TypeScript entry bundled in-memory by esbuild inside
 * tests/behavioral.ts. Mounts globalThis.__PLAYBOOK__ with the exact surface
 * exercised by tests/suites/01..06 (bidirectional parity enforced by
 * tests/qa_full.py) so dist/exam-playbook.html stays 100% free of test hooks.
 * Checked strictly by `tsc --noEmit -p tsconfig.tests.json`.
 * ========================================================================= */
import {
  EXAM_CATALOG,
  getDefaultExamPack,
  getExamPackById,
  isValidPackModePref
} from '../src/exams/_catalog';
import {
  CAT_FIXED_BARS,
  CAT_ORDERS,
  CAT_VALID_MODES,
  catPlanValues,
  catScenarioValues
} from '../src/exams/mba-india/cat-99/strategy';
import {
  XAT_CHECKLIST_KEYS,
  XAT_ORDERS,
  XAT_VALID_MODES
} from '../src/exams/mba-india/xat-2027/strategy';
import {
  APP_VERSION,
  DB_NAME,
  DB_VERSION,
  DEFAULT_PROFILE_ID,
  IDB_STORE,
  JOURNAL_LIMIT_BYTES,
  JOURNAL_PREFIX,
  SCHEMA_VERSION
} from '../src/ts/01-constants';
import { brandId, parsePhases } from '../src/ts/02a-utils-pure';
import { cloneSeedFor, resolveActiveProfile } from '../src/ts/03-profiles';
import {
  initialState,
  isValidCustomProfile,
  isValidRecord,
  readSnapshot
} from '../src/ts/04-schema';
import { createRecordModel } from '../src/ts/05-record-model';
import { createPersistence } from '../src/ts/06-persistence';
import { createApp } from '../src/ts/15-bootstrap';

export const PLAYBOOK_TEST_BRIDGE = Object.freeze({
  APP_VERSION,
  SCHEMA_VERSION,
  DB_NAME,
  DB_VERSION,
  IDB_STORE,
  JOURNAL_PREFIX,
  JOURNAL_LIMIT_BYTES,
  DEFAULT_PROFILE_ID,
  brandId,
  parsePhases,
  EXAM_CATALOG,
  getExamPackById,
  getDefaultExamPack,
  isValidPackModePref,
  XAT_VALID_MODES,
  XAT_CHECKLIST_KEYS,
  XAT_ORDERS,
  CAT_VALID_MODES,
  CAT_FIXED_BARS,
  CAT_ORDERS,
  catPlanValues,
  catScenarioValues,
  cloneSeedFor,
  resolveActiveProfile,
  initialState,
  isValidCustomProfile,
  isValidRecord,
  readSnapshot,
  createRecordModel,
  createPersistence,
  createApp
});

export type PlaybookTestBridge = typeof PLAYBOOK_TEST_BRIDGE;

declare global {
  var __PLAYBOOK__: PlaybookTestBridge | undefined;
}

globalThis.__PLAYBOOK__ = PLAYBOOK_TEST_BRIDGE;
