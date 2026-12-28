# Visual Browser QA & Regression Comparisons

Optional Playwright visual and stateful browser checks live under `tests/visual/` and target the compiled single-file artifact `dist/exam-playbook.html` without adding Playwright, `pngjs`, or `pixelmatch` to `package.json`.

> **Multi-exam v3 coverage:** All 8 scripts in `tests/visual/*.cjs` target `../../dist/exam-playbook.html` with full Schema v3 multi-exam coverage — exercising the default **XAT 2027** pack (3 modes, 4 tabs with contrast audits, overview & section disclosures/glossary, 60s revision, checklist & error log), profile switching to **CAT 99+** (3 VARC modes + reverse sync, 24 fixed segments, 7 disclosures, 60s revision, error log), **Profile Modal** (`#playbook-header`/`#playbook-main`/`footer` `inert`, `Tab`/`Shift+Tab` wrap, Escape draft guard, 44px button & 16px mobile input audit), **Custom Mode** (cloned profile overview & section pacing bars), v3 emergency journals (`exam_playbook_emergency_v3:`), and v3 portable export/reopen.

---

## 1. Responsive & Layout Targets (`src/css/02-mobile-layout.css`, `src/css/03-multi-exam.css`)

- At `320px`, all four tabs must fit without horizontal overflow, and `#profile-modal` header/form action buttons (`#btn-close-profile-modal`, `#btn-cancel-custom-form`) must never clip horizontally (`flex-shrink:0;white-space:nowrap` with `min-width:0` heading siblings).
- Across `768–960px` tablet widths, `#playbook-header` compacts cleanly to a single row without wrapping.
- Primary interactive controls maintain `44px` minimum touch targets; editable inputs/selects/textareas (including inside `#profile-modal`) use `16px` font size on phones to avoid iOS zoom.
- Maintain the measured pinned navigation strip (`--toolbar-main-height` / `--toolbar-pinned-height`), Light/Dark contrast, responsive pacing tiles, labelled mobile table cells (`data-cell-label` / `data-cell-value`), and readable disclosure content.
- Never mask horizontal overflow or clipping with document-level overflow rules.

---

## 2. Coverage Policy (`tests/visual/visual-matrix.cjs`)

Run distinct, justified device/theme/mode profiles rather than a full Cartesian product:

| Tier | Visual profiles | Stateful journeys | Extra responsive edges |
| --- | ---: | ---: | ---: |
| Core | 8 (5 deep) | 4 | — |
| Full | 17 (6 deep) | 6 | 10 sizes × 7 views |

- **Core** covers Chromium and WebKit across `320`/`390`/`430px` phones, a `768px` tablet, short landscape, and desktop, with both Light/Dark themes and all screenshot modes represented per engine.
- **Full** adds Firefox, `360`/`1024`/`1440px`, further theme combinations, and boundary layout checks at `639/640`, `767/768`, `1023/1024`, `1279/1280px` plus short-landscape heights `499/501px` across XAT overview/quick and all CAT tabs/quick (`7` views per size).
- **Network isolation:** All local-file contexts block HTTP(S) requests; WebKit uses route-based isolation instead of Playwright offline emulation (which blocks `file://` navigation), while Chromium and Firefox additionally use native offline emulation. CI pins Ubuntu 24.04 for Playwright `1.56.1` compatibility.
- **Stateful journeys:** Cover hosted-origin IndexedDB persistence, multi-exam switching, notes across all sections, checklist/mode resets, XAT + CAT error-log validation/CRUD/review/filtering, cross-tab reconciliation, local-file WebKit export/reopen, journal fallback/retry, memory-only backup, keyboard/modal `inert` + `Tab`/`Shift+Tab` + Escape draft guard/live resize, and durable Firefox. Always use synthetic fixtures in fresh contexts — never a user's personal backup.

---

## 3. Run & Inspect Evidence

```sh
python3 build.py
node tests/visual/visual-contract.cjs
npm install --no-save --package-lock=false playwright@1.56.1
npx playwright install chromium webkit firefox
node tests/visual/mobile-browser.cjs --list
node tests/visual/mobile-browser.cjs
CAT_TIER=full node tests/visual/mobile-browser.cjs
CAT_TIER=full CAT_ENGINE=chromium CAT_PROFILE=boundaries node tests/visual/mobile-browser.cjs
CAT_ENGINE=webkit CAT_PROFILE=w390-light node tests/visual/mobile-browser.cjs
```

- Set `CAT_SCREENSHOTS` to a fresh directory when keeping previous runs (default: `artifacts/mobile/`).
- Open `artifacts/mobile/index.html` to inspect full-resolution screenshots, scenario results, geometry audits, and failure traces alongside `layout-report.json`.
- Geometry checks catch document/control overflow, clipped content (including inside `#profile-modal`), wrong active tabs, empty rendered bindings, undersized touch targets, and pinned/landscape header defects. Contrast warnings require human review — never weaken a failing geometric assertion merely to get a green run.

---

## 4. Pixel Regression Comparisons (`tests/visual/visual-compare.cjs`)

Compare two evidence directories captured on the same OS, architecture, and browser version:

```sh
npm install --no-save --package-lock=false pngjs@7.0.0 pixelmatch@5.3.0
node tests/visual/visual-compare.cjs /path/to/approved /path/to/current
node tests/visual/visual-compare.cjs /path/to/approved /path/to/current --strict
```

- Default changed-pixel review threshold: `0.5%` (`CAT_DIFF_RATIO=0.005`), pixelmatch color threshold `0.1` excluding antialiasing.
- `--strict` fails on visual changes or missing coverage; never auto-approve baselines or treat pixel equality as a substitute for usability review.

---

## 5. CI Workflow & Module Map

[`.github/workflows/mobile-browser.yml`](../.github/workflows/mobile-browser.yml) runs `npm run typecheck`, `python3 build.py --check`, and visual contract/syntax checks on Node 24 first, then runs browser jobs in parallel (`working` pushes run `core`; commits containing `[visual-full]` or manual `workflow_dispatch` select `full`). Separately, [`.github/workflows/build-dist.yml`](../.github/workflows/build-dist.yml) builds and uploads `dist/exam-playbook.html` on pushes to `main` or manual dispatch.

| Module (`tests/visual/`) | Role |
| --- | --- |
| `visual-matrix.cjs` | Profile/journey selection and coverage policy |
| `visual-contract.cjs` | Dependency-free matrix coverage guards |
| `mobile-browser.cjs` | Orchestration, browser isolation & `dist/exam-playbook.html` runner |
| `visual-audit.cjs` | DOM geometry, modal bounds, overflow, touch-target & contrast measurements |
| `visual-screens.cjs` | XAT, CAT, Profile Modal, Custom Mode & boundary layout audits |
| `visual-journeys.cjs` | Stateful persistence, modal keyboard/inert, journal fallback & export/reopen journeys |
| `visual-report.cjs` | Evidence gallery (`index.html`) and JSON report generator |
| `visual-compare.cjs` | Optional approved-baseline PNG diff tool |
