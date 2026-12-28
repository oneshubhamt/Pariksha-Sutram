# Exam Playbook

**Exam Playbook** (`v1.0.12`, `SCHEMA_VERSION = 3`) is a local-first, extensible multi-exam strategy and exam-day execution workspace compiled into a **single 100% offline HTML file** (`dist/exam-playbook.html`). Strict TypeScript 7.1 ES modules (`src/ts/`, `src/exams/`) and modular CSS (`src/css/`) are bundled via `esbuild` and stitched by Python 3 stdlib (`build.py`) with strictly zero runtime dependencies and no PWA/Service Worker footprint.

## Quick Start & Build

Day-to-day usage requires no server, npm, or internet connection — open `dist/exam-playbook.html` directly in any modern browser over `file://` or host it as a static file.

```sh
npm ci                           # Deterministic local devDependencies (typescript@^7.1.2, esbuild@^0.28.2, @types/node@^24)
npm run typecheck                # Strict tsc --noEmit (tsconfig.json + tsconfig.tests.json)
python3 build.py                 # Build single-file offline dist/exam-playbook.html
python3 build.py --check         # Build + offline CSS + tsc --noEmit + full CLEER QA + behavioral tests
python3 build.py --out path.html # Optional custom single-file output path
node tests/behavioral.ts         # Standalone Node 24+ typed VM behavioral suite (6 suites, 22 tests)
python3 tests/qa_full.py         # Standalone zero-dependency full static & architectural QA gate
```

> **Offline & zero-dependency guarantee:** `dist/exam-playbook.html` has zero runtime libraries, zero automatic network requests, and zero external CSS/JS/font assets. All personal data stays locally in browser IndexedDB (`exam_playbook_db`, v1) with a bounded 64 KiB `localStorage` write-ahead emergency journal and self-contained portable HTML backups (see [Data & Storage](docs/DATA_AND_STORAGE.md)).

## Built-In Exam Families & Custom Mode

- **Extensible Exam-Family Packs (`src/exams/<family>/<pack>/`):**
  - `src/exams/mba-india/xat-2027/` — **XAT 2027 · XLRI BM** (default profile): 170-minute 3-order section switcher, interactive master timeline, Part 1/2 scoring & guessing rules, 60-second revision view, and readiness checklist.
  - `src/exams/mba-india/cat-99/` — **CAT 99+ Playbook**: 3-mode VARC pacing switcher (`Standard`, `Anti-Fatigue Split`, `Readable-Paper`), derived DILR/QA fixed clocks & recovery timelines, score scenarios, 7 native strategy disclosures, and dated exam logistics.
- **Custom Mode (built into the app):** Create new 3-section exam packages (e.g., GMAT Focus, GRE, SNAP, PGDBA) or clone any built-in pack in one click, persist them in IndexedDB (`profile:<id>`), share via `exam-playbook-profile-v1` JSON export/import, or export a **Clean shareable template HTML** that keeps strategies and custom profiles while stripping personal notes, checklists, and error logs.
- **Shared Exam-Day Tools:** Profile-scoped personal notes drawers with debounced autosave, profile-scoped Daily Error Log (CRUD + section filtering + open/reviewed status + draft preservation), Light/Dark theme, keyboard tab navigation (`Arrow`/`Home`/`End` and `1–4` on focused tabs), print-optimized all-tabs layout, and self-cloning portable HTML backup.

## Visual Browser QA (Optional)

Playwright browser tests live under `tests/visual/` and cover the v3 multi-exam `dist/exam-playbook.html` build (XAT 2027 default, CAT 99+ switched, Profile Modal, Custom Mode, and v3 persistence/export) without adding Playwright to `package.json`:

```sh
node tests/visual/visual-contract.cjs
npm install --no-save --package-lock=false playwright@1.56.1
npx playwright install chromium webkit
node tests/visual/mobile-browser.cjs
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — build pipeline, module DAG, exam-family layout, QA invariants, and **"How to Add a New Exam Pack"** guide
- [Data & Storage](docs/DATA_AND_STORAGE.md) — IndexedDB `exam_playbook_db`, strict Schema v3 record keyspace, emergency journal, portable backups & pre-release topology policy
- [Visual QA](docs/VISUAL_QA.md) — Playwright coverage policy, responsive targets, pixel-regression comparisons & CI workflow
- [Changelog](CHANGELOG.md) — current release and compacted milestone history
- [Agent Rules](AGENTS.md) — CLEER philosophy, pass discipline, ownership lanes, and validation rules
