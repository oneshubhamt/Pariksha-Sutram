/* =========================================================================
 * 01. APPLICATION CONSTANTS, STORAGE KEYS, SCHEMA LIMITS & UI MAPS (DOM-FREE)
 * ========================================================================= */
import type {
  AccentKey,
  CatVarcMode,
  CustomSectionAccentPalette,
  ErrorStatus,
  NoteSlot,
  TabKey,
  ThemeMode,
  XatOrderMode
} from './types/index';

export const APP_VERSION = '1.0.10';
export const SCHEMA_VERSION = 3 as const;

export const DB_NAME = 'exam_playbook_db';
export const DB_VERSION = 1;
export const IDB_STORE = 'records';
export const JOURNAL_PREFIX = 'exam_playbook_emergency_v3:';
export const JOURNAL_LIMIT_BYTES = 64 * 1024;

export const PROFILE_EXPORT_FORMAT = 'exam-playbook-profile-v1' as const;

export const DEFAULT_PROFILE_ID = 'xat';
export const DEFAULT_THEME: ThemeMode = 'light';
export const DEFAULT_VARC_ORDER: CatVarcMode = 'standard';
export const DEFAULT_XAT_ORDER: XatOrderMode = 'default';

export const IDB_OPEN_TIMEOUT_MS = 2500;
export const IDB_READ_TIMEOUT_MS = 2500;
export const IDB_WRITE_TIMEOUT_MS = 4000;
export const TOAST_DURATION_MS = 2300;
export const NOTE_AUTOSAVE_DELAY_MS = 200;

export const TAB_KEYS: readonly TabKey[] = Object.freeze(['overview', 'varc', 'dilr', 'qa']);
export const NOTE_SLOTS: readonly NoteSlot[] = TAB_KEYS;
export const THEME_MODES: readonly ThemeMode[] = Object.freeze(['light', 'dark']);
export const ERROR_STATUSES: readonly ErrorStatus[] = Object.freeze(['open', 'reviewed']);

export const MAX_WRITER_LEN = 100;
export const MAX_NOTE_LEN = 25000;
export const MAX_PROFILE_NAME_LEN = 100;
export const MAX_PROFILE_BADGE_LEN = 8;
export const MAX_PROFILE_SUBTITLE_LEN = 120;
export const MAX_PROFILE_GOAL_LEN = 140;
export const MAX_PROFILE_RULE_LEN = 2000;
export const MAX_SECTION_SHORT_LEN = 20;
export const MAX_SECTION_TITLE_LEN = 80;
export const MAX_SECTION_TARGET_LEN = 100;
export const MAX_SECTION_PHASES_LEN = 260;
export const MAX_SECTION_MOVEON_LEN = 240;
export const MAX_SECTION_RULES_LEN = 2500;
export const MAX_CHECKLIST_ITEMS = 12;
export const MAX_CHECKLIST_FORM_ITEMS = 8;
export const MAX_CHECKLIST_ITEM_LEN = 200;
export const MAX_ERROR_SECTION_LEN = 40;
export const MAX_ERROR_CATEGORY_LEN = 60;
export const MAX_ERROR_REF_LEN = 200;
export const MAX_ERROR_TEXT_LEN = 2000;
export const MAX_ERROR_MARKS = 300;
export const MAX_ERROR_MINUTES = 180;

export const PROFILE_ID_RE = /^[a-zA-Z0-9_-]{1,60}$/;
export const CHECK_KEY_RE = /^check:[a-zA-Z0-9_-]{1,60}:[a-zA-Z0-9_-]{1,60}$/;
export const NOTE_KEY_RE = /^note:[a-zA-Z0-9_-]{1,60}:(overview|varc|dilr|qa)$/;
export const PROFILE_KEY_RE = /^profile:[a-zA-Z0-9_-]{2,50}$/;
export const ERROR_KEY_RE = /^error:[a-zA-Z0-9-]{1,100}$/;
export const PACK_MODE_KEY_RE = /^pref:mode:[a-zA-Z0-9_-]{1,60}$/;
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const CUSTOM_ERROR_CATEGORIES: readonly string[] = Object.freeze([
  'Selection',
  'Time management',
  'Overthinking / 50-50',
  'Comprehension',
  'Logic / deduction',
  'Calculation / execution',
  'Verification',
  'Other'
]);

export const CUSTOM_SECTION_ACCENTS: readonly [
  CustomSectionAccentPalette,
  CustomSectionAccentPalette,
  CustomSectionAccentPalette
] = Object.freeze([
  Object.freeze({
    key: 'varc' as const,
    text: 'text-varc',
    borderL: 'border-l-varc',
    borderT: 'border-t-varc',
    bg: Object.freeze([
      'bg-varc text-white',
      'bg-varc/75 text-white',
      'bg-varc/40 text-ink dark:text-darkInk',
      'bg-varc/20 text-varc dark:text-indigo-300'
    ] as const)
  }),
  Object.freeze({
    key: 'dilr' as const,
    text: 'text-dilr',
    borderL: 'border-l-dilr',
    borderT: 'border-t-dilr',
    bg: Object.freeze([
      'bg-dilr text-white',
      'bg-dilr/80 text-white',
      'bg-dilr/40 text-ink dark:text-darkInk',
      'bg-dilr/20 text-dilr dark:text-emerald-300'
    ] as const)
  }),
  Object.freeze({
    key: 'qa' as const,
    text: 'text-qa',
    borderL: 'border-l-qa',
    borderT: 'border-t-qa',
    bg: Object.freeze([
      'bg-qa text-white',
      'bg-qa/75 text-white',
      'bg-qa/40 text-ink dark:text-darkInk',
      'bg-qa/20 text-qa dark:text-amber-300'
    ] as const)
  })
] as const);

export const ACCENT_DOT_CLASS: Readonly<Record<AccentKey, string>> = Object.freeze({
  varc: 'bg-varc',
  dilr: 'bg-dilr',
  qa: 'bg-qa',
  ink: 'bg-ink dark:bg-darkInk'
});

export const TAB_ACTIVE_CLASS: Readonly<Record<TabKey, string>> = Object.freeze({
  overview: 'border-ink dark:border-darkInk text-ink dark:text-darkInk',
  varc: 'border-varc text-varc',
  dilr: 'border-dilr text-dilr',
  qa: 'border-qa text-qa'
});

export const TAB_INACTIVE_CLASS =
  'border-transparent text-muted dark:text-darkMuted hover:text-ink dark:hover:text-darkInk';

export const TAB_BASE_CLASS =
  'tab-btn group relative px-3.5 py-2.5 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors border-b-2 cursor-pointer ';
