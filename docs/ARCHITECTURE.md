# Architecture

**Exam Playbook** (`v1.0.12`, `SCHEMA_VERSION = 3`) uses a strict TypeScript 7.1 ES module architecture split into an **exam-agnostic core engine** (`src/ts/`) and **extensible exam-family packs** (`src/exams/<family>/<pack>/`), compiled by [`build.py`](../build.py) and `esbuild` into a single 100% offline HTML file (`dist/exam-playbook.html`).

---

## 1. Build Pipeline & Module Graph

`build.py` stitches [`src/index.template.html`](../src/index.template.html), ordered HTML partials from each registered pack in `src/exams/<family>/<pack>/partials/`, four ordered CSS modules from `src/css/`, and the `esbuild`-bundled standalone IIFE from [`src/ts/15-bootstrap.ts`](../src/ts/15-bootstrap.ts) into `dist/exam-playbook.html`.

```mermaid
flowchart LR
  tpl["src/index.template.html"]
  parts["src/exams/<family>/<pack>/partials/*.html"]
  css["src/css/01..04-*.css (01 via tools/offline_css.py)"]
  ts["src/ts/01..15-*.ts + src/exams/*.ts"]
  bld["build.py (Python 3 stdlib + esbuild IIFE)"]
  out["dist/exam-playbook.html (100% offline single file)"]
  qa["tsc --noEmit + build.py QA + tests/qa_full.py + tests/behavioral.ts"]

  tpl --> bld
  parts --> bld
  css --> bld
  ts --> bld
  bld --> out
  out --> qa
```

### Strictly Top-Down Acyclic Dependency DAG

```text
src/ts/types/* (zero runtime bytes)
  -> 01-constants -> 02a-utils-pure (DOM-free) -> 02b-dom
                       |-> src/exams/<family>/<pack>/{strategy,meta}.ts
                       |-> src/exams/_catalog.ts (DOM-free registry)
                       \-> 03-profiles -> 04-schema -> 05-record-model -> 06-persistence
                                                                                |
                                                                                v
                       07-feedback, 08-shell, 09-checklist, 10-notes, 11-error-log,
                       12-custom-view, 13-profile-modal, 14-export,
                       src/exams/<family>/<pack>/view.ts -> src/exams/_views.ts
                                                                                |
                                                                                v
                                                                          15-bootstrap
```

Numeric prefixes (`01-`..`15-`) enforce strict top-down initialization and import order (`0` circular Tarjan SCCs, `0` upward filename-order edges), verified natively across all `.ts` files by [`tests/qa_full.py`](../tests/qa_full.py).

---

## 2. Source Layout

```text
package.json                       # Minimal devDependencies (typescript@^7.1.2, esbuild@^0.28.2, @types/node@^24; zero runtime deps)
package-lock.json                  # Deterministic npm v3 lockfile synced to APP_VERSION
tsconfig.json                      # Strict browser TS 7.1 config (types: [], strict, noUncheckedIndexedAccess, erasableSyntaxOnly)
tsconfig.tests.json                # Scoped Node 24+ test TS config (extends tsconfig.json, types: ["node"], allowImportingTsExtensions)
build.py                           # Single-file offline HTML builder, esbuild IIFE bundler & CLEER QA orchestrator (--check)
tools/offline_css.py               # Dependency-free offline utility CSS compiler scanning template, partials & TS sources (370 utilities)
.github/workflows/
├── build-dist.yml                 # Builds & uploads dist/exam-playbook.html artifact on main / workflow_dispatch
└── mobile-browser.yml             # Runs source QA (tsc, build --check, behavioral) + parallel Playwright browser QA on working
src/
├── index.template.html            # Lean shell: header, 4 panel shells with pack slots, custom views, shared error log & notes, profile modal, footer, toast
├── css/                           # 4 ordered stylesheets preserving exact cascade
│   ├── 01-utilities.css           # Generated offline utility CSS (emits into #cat-offline-css)
│   ├── 02-mobile-layout.css       # Authored responsive overrides & touch targets (emits into #cat-mobile-layout)
│   ├── 03-multi-exam.css          # Profile modal, tablet header (768–960px), custom-bar & XAT clock styles (emits into #multi-exam-css)
│   └── 04-print.css               # All-tabs print rules (emits into print <style>)
├── exams/                         # Extensible built-in exam packs grouped by exam family
│   ├── _catalog.ts                # DOM-free single source of truth for all built-in ExamPackDescriptor entries
│   ├── _views.ts                  # Optional pack view-controller registry (imported only by 15-bootstrap.ts)
│   └── mba-india/                 # Indian MBA exam family
│       ├── xat-2027/              # Pack ID 'xat' (XAT 2027 · XLRI BM — default)
│       │   ├── strategy.ts        # Pure DOM-free XAT 170m order definitions & checklist keys
│       │   ├── meta.ts            # ExamPackDescriptor: metadata, revision/checklist hooks, modePref, cloneSeed()
│       │   ├── view.ts            # XAT 3-order switcher & interactive 170m master clock controller
│       │   └── partials/          # overview.html, sec-0.html, sec-1.html, sec-2.html
│       └── cat-99/                # Pack ID 'cat' (CAT 99+ Playbook)
│           ├── strategy.ts        # Pure DOM-free CAT 3-mode VARC, fixed clocks, score targets & scenarios
│           ├── meta.ts            # ExamPackDescriptor: metadata, revision/checklist hooks, modePref, cloneSeed()
│           ├── view.ts            # CAT 3-mode VARC toggle, fixed-bar/plan bindings & scenario table controller
│           └── partials/          # overview.html, sec-0.html, sec-1.html, sec-2.html
└── ts/                            # 100% exam-agnostic core engine (16 runtime modules + 8 type modules)
    ├── types/                     # Zero-runtime-byte type spine: ids.ts, strategy.ts, profile.ts, exam-pack.ts, schema.ts, storage.ts, ui.ts, index.ts
    ├── 01-constants.ts            # APP_VERSION, SCHEMA_VERSION (3), DB/journal constants, validation caps & UI class maps
    ├── 02a-utils-pure.ts          # Pure DOM-free helpers: isRecord, isOneOf, brandId, deepFreeze, uid, localDateIso, parsePhases, slugifyFilename, cloners
    ├── 02b-dom.ts                 # Runtime-checked DOM/form helpers: byId, byButton, bySelect, byForm, byAnchor, queryAllAs, queryOneAs, el()
    ├── 03-profiles.ts             # Generic profile resolver & clone-seed builder backed by src/exams/_catalog.ts (DOM-free)
    ├── 04-schema.ts               # Strict Schema v3 initialState, unknown-typed exact-key validators, LWW comparator & snapshot codec (DOM-free)
    ├── 05-record-model.ts         # Private immutable copy-on-write state projection, canonical getRecord() & per-record LWW versioning (DOM-free)
    ├── 06-persistence.ts          # IndexedDB transport, sole localStorage.setItem emergency journal, canonical staging, reconciliation & lifecycle
    ├── 07-feedback.ts             # Toast notifications & storage status bar renderer
    ├── 08-shell.ts                # Theme toggle, tabs, keyboard shortcuts, toolbar measurement, quick revision, chrome sync & print hooks
    ├── 09-checklist.ts            # Generic catalog-looping + custom-mode readiness checklist renderer & reset handlers
    ├── 10-notes.ts                # Profile-scoped personal notes drawers, 25k-char clamping, caret-preserving updates, autosave & badges
    ├── 11-error-log.ts            # Profile-scoped daily error log CRUD, per-profile filter/draft memory, option preservation, renamed-section edit & discardProfileState()
    ├── 12-custom-view.ts          # Dynamic renderer & interactive buildPacingBar() clocks for user-created / cloned Custom Mode exam profiles
    ├── 13-profile-modal.ts        # Profile switcher modal (inert + Tab/Shift+Tab trap), draft-guarded create/edit/clone form, safe delete & JSON import/export
    ├── 14-export.ts               # Self-cloning portable HTML backup & clean shareable template export (sole .outerHTML site)
    └── 15-bootstrap.ts            # Composition root (createApp), dependency wiring & DOMContentLoaded startup
tests/
├── types.ts                       # Strict mock DOM/IDB/localStorage/VM contracts & runtime narrowers
├── harness-entry.ts               # Test-only TS entry mounting globalThis.__PLAYBOOK__ (31 keys, never bundled into dist/)
├── behavioral.ts                  # Native Node 24+ typed VM behavioral harness (bundles harness-entry.ts via esbuild)
├── suites/                        # 6 strictly typed behavioral suites (01-strategy-profiles.ts .. 06-portable-export.ts; 22 tests)
├── qa_full.py                     # Zero-dependency full static, DAG, doc & architectural QA gate (20 Domain QA checks; invoked by build.py --check)
└── visual/                        # Optional Playwright mobile/desktop visual & stateful browser QA suite targeting dist/exam-playbook.html
```

---

## 3. HTML Navigation Anchors & UI Contracts

Stable HTML region markers across [`src/index.template.html`](../src/index.template.html) and pack partials (`src/exams/<family>/<pack>/partials/*.html`):

| HTML Marker / ID | Ownership |
| --- | --- |
| `region:design-tokens` / `#cat-offline-css`, `region:print-styles` | Generated utility CSS (`01-utilities.css`) and print rules (`04-print.css`) |
| `region:mobile-layout` / `#cat-mobile-layout` | Authored responsive overrides, touch sizing & mobile table cards (`02-mobile-layout.css`) |
| `region:multi-exam-styles` / `#multi-exam-css` | Profile selector modal & exam/custom layout additions (`03-multi-exam.css`) |
| `region:portable-state` / `#embedded-user-state` | Portable v3 JSON snapshot payload (empty in build baseline) |
| `region:toolbar` / `#playbook-header` | Sticky header controls, Exam Profile pill, 4-tab strip & storage warning bar |
| `region:quick-revision`, `region:rule-hierarchy`, `region:exam-logistics` | Compact 60-second revision, decision precedence & dated source-qualified logistics |
| `region:dilr-personal-selection`, `region:dilr-case-discipline`, `region:qa-skip-routing` | Personalized DILR triage, hypothetical-case separation & QA skip classes |
| `region:strategy-detail-*` / `data-strategy-detail` | Native expandable reading disclosures (local view state, not persisted) |
| `#cat-app` | Bundled classic IIFE application script (`src/ts/15-bootstrap.ts`) |

- **Header (`#playbook-header`):** Brand badge (`#brand-badge`), exam title/subtitle, Exam Profile selector pill (`#btn-exam-profile`), 60s Quick Revision toggle (`#btn-quick-revision`), Download HTML / Save (`#btn-export-html`), Print (`#btn-print`), Dark mode toggle (`#btn-theme`, stable `aria-label="Dark mode"`), 4-tab navigation strip (`#tab-overview`, `#tab-varc`, `#tab-dilr`, `#tab-qa`), and conditional `#toolbar-storage` warning bar.
- **4 Tab Panels (`#panel-overview`, `#panel-varc`, `#panel-dilr`, `#panel-qa`):** Each panel hosts one `[data-profile-view="<packId>"]` wrapper per registered built-in exam pack plus `[data-profile-view="custom"]`, followed by shared profile-scoped tools (`#shared-overview-tools` containing `#error-log-form`, `[data-storage-help]`, and notes drawers across all 4 tabs; hidden during `60s revision` and restored on close/print/export).
- **Profile Modal (`#profile-modal-backdrop` / `#profile-modal`):** Lists every registered built-in pack from `EXAM_CATALOG` alongside user Custom Profiles, sets background landmarks (`#playbook-header`, `#playbook-main`, `footer`) `inert` with `Tab`/`Shift+Tab` focus wrapping, provides Switch / Clone / Edit / Delete actions, **Share clean template HTML**, keyboard-focusable JSON profile export/import (`#btn-import-profile-json`, `exam-playbook-profile-v1`), and the draft-guarded `#custom-profile-form`.

---

## 4. How to Add a New Exam Pack

Adding a new built-in exam strategy (for example, `gmat-focus` inside a new `mba-global` family) requires **zero changes** to core modules `src/ts/03-profiles.ts` through `src/ts/14-export.ts`:

1. **Create the pack folder:**
   ```text
   src/exams/mba-global/gmat-focus/
   ├── strategy.ts         # Pure DOM-free strategy data (modes, clocks, targets)
   ├── meta.ts             # Export ExamPackDescriptor (`id: 'gmat'`, `familyId: 'mba-global'`, `familyLabel: 'Global MBA'`, `meta`, `revision`, `checklist`, optional `modePref: { recordKey: 'pref:mode:gmat', ... }`, `cloneSeed`)
   ├── view.ts             # Optional interactive controller exporting ExamPackViewFactory (only if the pack has custom interactive clocks/toggles)
   └── partials/
       ├── overview.html   # Wrapped in <div data-profile-view="gmat" hidden class="space-y-6">...</div>
       ├── sec-0.html      # Wrapped in <div data-profile-view="gmat" hidden class="space-y-6">...</div>
       ├── sec-1.html      # Wrapped in <div data-profile-view="gmat" hidden class="space-y-6">...</div>
       └── sec-2.html      # Wrapped in <div data-profile-view="gmat" hidden class="space-y-6">...</div>
   ```
2. **Register metadata in [`src/exams/_catalog.ts`](../src/exams/_catalog.ts):** Import `gmatFocusPack` from `./mba-global/gmat-focus/meta` and append it to `EXAM_CATALOG`.
3. **Register optional view controller in [`src/exams/_views.ts`](../src/exams/_views.ts):** If `view.ts` exists, import its factory and add `gmat: createGmatPackView` to `PACK_VIEW_FACTORIES`.
4. **Register build order in [`build.py`](../build.py):** Append `"mba-global/gmat-focus"` to `EXAM_PACK_PATHS` (matching `EXAM_CATALOG` order).
5. **Regenerate offline utility CSS & verify:**
   ```sh
   python3 tools/offline_css.py
   npm run typecheck
   python3 build.py --check
   ```
   `tools/offline_css.py` compiles any new utility classes used in the pack's HTML partials or `view.ts` into `src/css/01-utilities.css`, and `build.py --check` + `tests/qa_full.py` validate HTML ID uniqueness, DAG acyclicity, strict TypeScript, and pack symmetry automatically.

---

## 5. Runtime & Static QA Invariants

`python3 build.py --check` and `python3 tests/qa_full.py` enforce all of the following:
- **Strict TypeScript 7.1 (`tsc --noEmit`):** Enforces `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `0` `any`, `0` `@ts-*`, and `0` `!` non-null assertions across all `41` `.ts` files (`src/` and `tests/`).
- **Single-file offline HTML & bundle integrity:** 4 `<style>` blocks (no `@import` or `url()`), balanced HTML tags, 119 unique DOM IDs, valid `aria-controls`/`aria-labelledby`/`for` targets, empty v3 `#embedded-user-state`, classic IIFE inside `#cat-app` with zero ES module syntax and zero `__PLAYBOOK__` leakage, zero external runtime resource tags, and zero runtime network APIs.
- **Architectural & Domain QA locks (`20/20`):** `0` circular Tarjan SCCs, `0` upward numeric DAG edges in `src/ts/`, `0` cross-file `export let` bindings, `0` unimported runtime value exports, exact 31-key `PLAYBOOK_TEST_BRIDGE` parity, DOM-free core/catalog modules (`01`..`05`, `types/*`, `strategy.ts`, `meta.ts`, `_catalog.ts`), exam-agnostic core (`03`, `08`..`14`), single `localStorage.setItem(` (`06-persistence.ts`), single `.outerHTML` (`14-export.ts`), `_views.ts` isolation (`15-bootstrap.ts` only), `EXAM_PACK_PATHS` ↔ `_catalog.ts` ↔ `_views.ts` symmetry, `APP_VERSION` alignment (including `package-lock.json` and docs), offline CSS sync (`370` utilities), doc link/anchor/module checks (`7/7`), and automatic `node tests/behavioral.ts` execution (`22` tests across 6 suites) when `node` is on `PATH`.
