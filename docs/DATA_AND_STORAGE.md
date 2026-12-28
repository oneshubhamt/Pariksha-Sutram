# Data & Storage

**Exam Playbook** stores all personal data strictly on the user's device with zero server or cloud dependencies. Browser persistence combines an IndexedDB record store (`exam_playbook_db`) with a bounded `localStorage` write-ahead emergency journal and self-contained portable HTML backups.

> **Pre-release development policy (no compatibility machinery):** This is a new application in active development with no past production user data. Changes to IndexedDB topology, `SCHEMA_VERSION`, record keys, snapshot shape, or profile JSON format do **not** require backwards-compatibility shims or migration code; clean breaking changes are acceptable until a production schema freeze is explicitly declared.

---

## 1. IndexedDB Topology & Emergency Journal Boundary

| Layer | Identifier | Purpose & Bounds |
| --- | --- | --- |
| **Primary durable store** | IndexedDB `exam_playbook_db` (version `1`, object store `records`, `keyPath: 'key'`) | Stores every versioned `StoredRecord` (`{ key, value, time, seq, writer }`) with per-record transactional last-write-wins (LWW) merging. `stage()` queues canonical cloned & deep-frozen records retrieved via `model.getRecord()`. |
| **Write-ahead emergency journal** | `localStorage` prefix `exam_playbook_emergency_v3:` (`JOURNAL_LIMIT_BYTES = 64 KiB` UTF-16) | Sole `localStorage.setItem(` site (`src/ts/06-persistence.ts`). Persists only dirty uncommitted records under immutable generation keys (`<prefix><writer>:<serial>`), retiring previous keys immediately and deleting the journal once IndexedDB commits cleanly. |
| **Portable embedded snapshot** | `<script id="embedded-user-state" type="application/json">` | Empty baseline `{"schemaVersion":3,"records":[]}` in builds; populated with an `<`-escaped v3 snapshot during portable HTML backup or clean shareable template export. |

---

## 2. Schema v3 Record Keyspace & LWW Resolution

All records share the envelope `{ key, value, time, seq, writer }` validated by `isValidRecord()` (with `hasExactKeys()` and trimmed non-empty field checks) in [`src/ts/04-schema.ts`](../src/ts/04-schema.ts):

| Key Pattern | Value Type & Validation | Notes |
| --- | --- | --- |
| `pref:theme` | `'light' \| 'dark'` | Active color theme |
| `pref:activeProfile` | `string` (`/^[a-zA-Z0-9_-]{1,60}$/`) | Active built-in pack ID (`'xat'`, `'cat'`, ...) or custom profile ID |
| `pref:xatOrder` | `'default' \| 'case' \| 'quant'` | XAT 2027 170m section order |
| `pref:varcOrder` | `'standard' \| 'split' \| 'readable'` | CAT 99+ VARC pacing mode |
| `pref:mode:<packId>` | `string` (validated against `EXAM_CATALOG` or `/^[a-zA-Z0-9_-]{1,60}$/`) | Extensible mode preference keyspace for future built-in exam packs |
| `check:<profile>:<itemId>` | `boolean` | Readiness checklist state scoped per profile |
| `note:<profile>:<slot>` | `string` (`<= 25,000` chars), `<slot>` in `overview \| varc \| dilr \| qa` | Profile-scoped personal notes (200ms debounced autosave; `maxlength="25000"` + graceful clamp/toast in `10-notes.ts` & `14-export.ts`) |
| `profile:<id>` | `CustomProfile \| null` | User-created/cloned custom exam package (`null` = deletion tombstone) |
| `error:<id>` | `ErrorEntry \| null` | Profile-scoped error log entry (`marks` 0–300, `minutes` 0–180, `null` = deletion tombstone) |

**Per-record conflict resolution (`isNewerRecord`):** Records merge deterministically across tabs, emergency journals, and reopened HTML snapshots by comparing `time` (monotonic `Math.max(Date.now(), clock + 1)`), then `seq`, then lexicographical `writer` ID. Deletions of errors and custom profiles store explicit `value: null` tombstones so reopening an older HTML backup never resurrects deleted items.

---

## 3. Portable Exports & JSON Profile Sharing

- **Personal HTML Backup (`exportHtml(false)` in [`src/ts/14-export.ts`](../src/ts/14-export.ts)):** Confirms if an unsaved error-log draft exists, clamps and flushes dirty note textareas, reconciles with IndexedDB, validates the `<`-escaped v3 snapshot (`encodeSnapshot` + `readSnapshot`), clones `document.documentElement`, strips transient DOM state (modal open state, `inert` attributes, quick revision, `#shared-overview-tools` hidden flag, unsaved inputs, toasts, checkbox attributes), embeds the snapshot inside `#embedded-user-state`, and downloads `<slug>_exam_day_playbook.html` (via `slugifyFilename()`, e.g., `xat_2027_exam_day_playbook.html`, `cat_99_exam_day_playbook.html`).
- **Clean Shareable Template (`exportHtml(true)`):** Uses the same sanitized export pipeline while filtering records to `pref:*` and non-null `profile:*`, stripping all personal `note:*`, `check:*`, and `error:*` records into `exam_playbook_share_template.html`.
- **Profile JSON Export / Import (`13-profile-modal.ts`):** Exports and strictly imports the canonical `{ format: 'exam-playbook-profile-v1', profile: CustomProfile }` envelope (using `cloneSeedFor()` when exporting a built-in pack), validating both `format === PROFILE_EXPORT_FORMAT` and `isValidCustomProfile(parsed.profile)` before persisting under `profile:cust_<ts>_<uid>`.
