# Instructions for AI Agents

These rules apply to every AI coding agent working in this repository. Only the repository owner's explicit instruction in the current conversation overrides them.

## Engineering Philosophy: CLEER

- **Clean:** Clear module boundaries, readable naming, zero debug hooks (`console.log`, `debugger`) or commented-out dead blocks.
- **Lean:** Strictly zero external runtime dependencies or automatic network requests; devDependencies are capped to `typescript` (`^7.1.2`), `esbuild` (`^0.28.2`), and `@types/node` (`^24.0.0`), orchestrated by Python 3 stdlib (`build.py` + `tools/offline_css.py`). No PWA / Service Worker.
- **Efficient:** Preserve pure DOM-free strategy/schema/model layers and avoid redundant DOM churn or duplicate logic.
- **Elegant:** Keep core modules (`src/ts/`) 100% exam-agnostic by routing built-in exam capabilities through `src/exams/_catalog.ts` and `src/exams/_views.ts`.
- **Robust & Reliable:** Preserve single-file offline `file://` portability (`dist/exam-playbook.html`), transactional IndexedDB + write-ahead emergency journal durability, and automated QA gates.

## Pre-Release Data Topology Policy (No Compatibility Machinery)

- **New app in active development:** There is **no past production user data** to migrate or preserve across schema iterations.
- **No migration or compatibility shims:** Any change to IndexedDB topology, `SCHEMA_VERSION`, record keyspace, portable snapshot format, or profile JSON envelope **does not** require backwards-compatibility readers, dual-format fallbacks, or data-migration code. Clean breaking changes are acceptable and preferred until the repository owner explicitly declares a production schema freeze.
- Do not add legacy version branches (`schemaVersion < current`), dual-format import fallbacks, or cross-DB migration code unless explicitly requested.

## Mandatory 5-Step Pass Discipline

Execute these five steps in order on every pass:
1. **Audit:** Inspect current source modules, exam packs, styles, DOM IDs, data attributes, and tests before editing.
2. **Plan & Objectives:** Map every objective to concrete files and invariants.
3. **Implement:** Edit cleanly within assigned ownership lanes without regressing runtime behavior or UI parity.
4. **Verify:** Check every objective explicitly (`npm run typecheck`, `python3 build.py --check`, `node tests/behavioral.ts`, `python3 tests/qa_full.py`).
5. **Targeted / Full QA:** Exercise affected UI surfaces across Light/Dark themes, mobile (`320px`/`360px`) and desktop widths, and offline `file://` export/reopen; run full codebase QA after substantial changes and report actual observed results honestly.

## Zero Dead Code & Zero Duplication

- Remove dead functions, unused types/exports, unused CSS rules, and obsolete shims (`tests/qa_full.py` enforces `0` unimported runtime value exports and exact bidirectional `PLAYBOOK_TEST_BRIDGE` parity).
- Extract shared helpers rather than copy-pasting logic across modules or views.
- Keep `README.md`, `docs/ARCHITECTURE.md`, `docs/DATA_AND_STORAGE.md`, `docs/VISUAL_QA.md`, and `CHANGELOG.md` aligned with actual code.

## Working Agreement, Branches & File-Ownership Lanes

- **Branches:** Make all changes on `working`; never commit, force-push, or merge to `main` without explicit owner approval.
- **Separate content from refactors:** Keep exam-strategy/content edits separate from structural refactors. Do not change exam rules, targets, dates, or historical claims without explicit scope and evidence.
- **Dev-only boundaries:** `AGENTS.md`, `CLAUDE.md`, `docs/`, `tests/`, and `tools/` are development-only; the compiled `dist/exam-playbook.html` must never depend on them.

| Lane | Allowed paths |
| --- | --- |
| **Build, TS config, CSS compiler & docs** | `build.py`, `tools/offline_css.py`, `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.tests.json`, `src/ts/types/**`, `.editorconfig`, `.gitignore`, `.github/**`, `AGENTS.md`, `CLAUDE.md`, `CHANGELOG.md`, `README.md`, `docs/**` |
| **Shell HTML & stylesheets** | `src/index.template.html`, `src/css/**` |
| **Exam-family packs** | `src/exams/**` (`_catalog.ts`, `_views.ts`, `<family>/<pack>/{strategy.ts,meta.ts,view.ts,partials/*.html}`) |
| **Core pure engine & persistence** | `src/ts/01-constants.ts`, `02a-utils-pure.ts`, `02b-dom.ts`, `03-profiles.ts`, `04-schema.ts`, `05-record-model.ts`, `06-persistence.ts` |
| **Core UI views, modal, export & bootstrap** | `src/ts/07-feedback.ts`–`15-bootstrap.ts` |
| **QA & tests** | `tests/**` |

## Versioning Rule (Mandatory)

When code, UI, accessibility, storage, or tooling changes merit a release:
- Bump `APP_VERSION` in `src/ts/01-constants.ts` and sync matching version strings across `package.json`, `package-lock.json`, `README.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md`, `tests/qa_full.py`, and `tests/suites/01-strategy-profiles.ts` (`tests/qa_full.py` enforces version alignment).
- Prepend a concise release entry to `CHANGELOG.md` and keep older patch history compacted into milestone summaries.

## Content, Strategy & UI Invariants

- **Canonical strategy data:** Edit exam timing/mode specs inside each pack's `strategy.ts` (never reintroduce separate hardcoded numeric UI constants). Segment `start`/`end` are elapsed minutes covering the section clock contiguously without gaps or overlaps (`0–170m` XAT, `0–40m` CAT). Use `data-plan`, `data-xat-plan`, and `data-fixed-segment` bindings for synchronized dynamic content, and review human-authored prose whenever timing changes.
- **Content & readability:** Use plain, direct English and short action-led headings. State what to do, when to do it, and what exception matters. Prefer short lists, paired decision cards, labelled timelines, or compact tables over dense paragraphs; use visual emphasis for time limits and key decisions, not decoration. Preserve deductions, examples, verification steps, conditional rules, numerical targets, and source qualifications; avoid jargon or motivational filler. Use established reading patterns (`data-read-steps`, `data-selection-steps`, `data-decision-grid`, `data-glossary`).
- **Strategy & logistics maintenance:** Respect the four-level hierarchy (`official instructions/safeguards > adaptive checkpoints > default plans > preferences`). Keep Overview decision cards, 60-second revision, clocks, section guides, and checklists consistent. Score scenarios use raw marks after penalties; never turn timing targets or TITA availability into unconditional quotas; keep QA rolling triage and DILR master-vs-hypothetical separation intact. Verify official exam portals before updating dated logistics (the 26 Nov 2026 CAT review used mirrored IIM releases and qualified secondary reporting — never promote reported details to official verification; personal admit-card instructions control). Ordinary user-activated source links are allowed only if they create zero automatic network requests.
- **Disclosures, accessibility & mobile layout:** Native `details[data-strategy-detail]` disclosures are local view state (not persisted records); never hide primary pacing, personalized DILR selection/recovery, or QA skip routing inside collapsed disclosures. Keep the theme toggle's stable accessible name (`Dark mode`) with synchronized `aria-pressed`. Keep all three mode-switcher controls in a single row at every supported viewport, ensure `320px` fits all four tabs, maintain `44px` primary touch targets and `16px` editable fields on phones, fit timeline labels without truncation, and never mask overflow with document-level clipping.
- **Feedback, filters & shortcuts:** Healthy autosave must not occupy the sticky header (show only actionable saving warnings, retry, or backup controls in plain language; storage-engine jargon belongs in developer diagnostics). Keep error-list filtering independent of the edit form across cancel/save/delete. Scope single-character `1–4` tab shortcuts to focused tabs while preserving `Arrow`/`Home`/`End`.
- **Offline CSS maintenance:** `tools/offline_css.py` compiles only the utility vocabulary used by the app into `src/css/01-utilities.css` (not general Tailwind). Never hand-edit `src/css/01-utilities.css`; update `tools/offline_css.py` if adding new utility tokens and run `python3 tools/offline_css.py` (`--check`).

## Hard Architectural & Security Invariants

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DATA_AND_STORAGE.md](docs/DATA_AND_STORAGE.md), and [docs/VISUAL_QA.md](docs/VISUAL_QA.md).

- **Single-file offline contract:** Output is one self-contained file (`dist/exam-playbook.html`) with classic IIFE JS (no ES-module runtime tags), zero external `<script src>` / `<link href>` / CSS `@import` / `url()`, zero runtime network APIs (`fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`), and zero `__PLAYBOOK__` leakage. Preserve local `file://` download/reopen as well as hosted static use.
- **Strict TypeScript 7.1 invariants:** `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `0` `any`, `0` `@ts-*`, `0` `!` non-null assertions, and `0` `enum`/`namespace`/parameter properties across `src/` and `tests/`.
- **Module & storage boundaries:**
  - `0` circular Tarjan SCCs, `0` upward numeric filename-order edges in `src/ts/`, and `0` cross-file mutable `export let` bindings.
  - DOM-free core/catalog modules: `src/ts/types/*`, `01`–`05`, and all pack `strategy.ts` / `meta.ts` / `_catalog.ts`.
  - Exam-agnostic core: `03-profiles.ts` and `08`–`14` must never hardcode `'xat'` or `'cat'`.
  - UI modules read `storage.view()` (frozen projection) and mutate persisted state only via `storage.setRecord(key, value, delay)`; persistence never queries or renders feature DOM.
  - Exactly `1` `localStorage.setItem(` site (`src/ts/06-persistence.ts`, emergency journal only — no full-state mirroring) and `1` `.outerHTML` site (`src/ts/14-export.ts`, keeping `<` → `\u003c` snapshot escaping and clone sanitization).
  - Zero `.innerHTML`, `.insertAdjacentHTML`, `eval()`, `new Function()`, `document.write()`, or inline `on*=` handlers.
  - `src/exams/_views.ts` is imported only by `src/ts/15-bootstrap.ts` (and `tests/harness-entry.ts`).
- **Ask first** before deleting/moving tracked files beyond scope, rewriting git history, altering exam-day strategic prose/targets without evidence, adding npm dependencies, or converting to a PWA.
- **Privacy & honesty:** Never commit secrets, personal backups (`*_exam_day_playbook.html`, `*_profile.json`), `node_modules/`, `dist/`, `artifacts/`, or `__pycache__/`. Report only checks that were actually run; state plainly if any check was skipped or failed.

## Validation

```sh
npm run typecheck          # Strict tsc --noEmit (tsconfig.json + tsconfig.tests.json)
python3 build.py --check   # Build dist/exam-playbook.html + offline CSS + tsc + tests/qa_full.py + behavioral.ts
node tests/behavioral.ts   # Standalone Node 24+ typed VM behavioral suite (6 suites, 22 tests)
python3 tests/qa_full.py   # Standalone full static & architectural QA gate
```

For UI, layout, or storage changes, also open `dist/exam-playbook.html` in a real browser over `file://` (with network disabled) across Light/Dark themes and mobile (`320px`/`360px`) / desktop widths: switch exam profiles, modes, and tabs; toggle quick revision and theme; edit notes, checklists, and error log; reload; and test personal backup + clean shareable template export/reopen. See [docs/VISUAL_QA.md](docs/VISUAL_QA.md) for optional Playwright browser QA and pixel-regression comparisons.
