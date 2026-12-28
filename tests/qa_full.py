#!/usr/bin/env python3
"""
Exam Playbook v1.0.12 — Full Codebase & Architectural QA Suite (Zero Dependencies)
---------------------------------------------------------------------------------
Verifies the complete strict-TS modular architecture, exam-pack registry symmetry,
ESM dependency DAG (0 Tarjan SCCs, 0 upward numeric edges), strict-TS static
invariants across both src/ and tests/, HTML/CSS/domain invariants, documentation
link/anchor/module parity, and runs `node tests/behavioral.ts` when Node + dist
are available.

Usage:
  python3 tests/qa_full.py
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import build as pb_build

SRC_DIR = ROOT / "src"
TS_DIR = SRC_DIR / "ts"
EXAMS_DIR = SRC_DIR / "exams"
TESTS_DIR = ROOT / "tests"
DIST_HTML = pb_build.DEFAULT_OUT_HTML

REQUIRED_DOCS: tuple[str, ...] = (
    "README.md",
    "AGENTS.md",
    "CLAUDE.md",
    "CHANGELOG.md",
    "docs/ARCHITECTURE.md",
    "docs/DATA_AND_STORAGE.md",
    "docs/VISUAL_QA.md",
)

EXPECTED_SUITES: tuple[str, ...] = (
    "01-strategy-profiles.ts",
    "02-schema-model.ts",
    "03-persistence-recovery.ts",
    "04-ui-shell-notes-checklist.ts",
    "05-error-log-custom-modal.ts",
    "06-portable-export.ts",
)


def collect_all_ts_files() -> list[Path]:
    files: list[Path] = []
    for base in (TS_DIR, EXAMS_DIR, TESTS_DIR):
        if base.is_dir():
            files.extend(sorted(base.rglob("*.ts")))
    return sorted(files)


def check_all_ts_strict_and_dag(include_runtime_checks: bool = True) -> tuple[list[str], dict[str, int]]:
    errors: list[str] = []
    if include_runtime_checks:
        runtime_errs, _runtime_stats = pb_build.check_ts_sources()
        errors.extend(runtime_errs)

    all_ts = collect_all_ts_files()
    import_edges: dict[Path, list[Path]] = {}

    for p in all_ts:
        rel = str(p.relative_to(ROOT))
        raw = p.read_text(encoding="utf-8")
        if re.search(r"@ts-(?:ignore|expect-error|nocheck)\b", raw):
            errors.append(f"{rel}: forbidden @ts-* directive")
        errors.extend(pb_build.check_js_string_literals(raw, rel))
        stripped = pb_build.strip_js_comments_and_strings(raw)
        errors.extend(pb_build.check_delimiters(stripped, rel))
        if re.search(r"(?::\s*any\b|\bas\s+any\b|<\s*any\s*>)", stripped):
            errors.append(f"{rel}: forbidden `any` type")
        if re.search(r"(?:[A-Za-z0-9_)\]]!(?![=])|\b!\.)", stripped):
            errors.append(f"{rel}: forbidden non-null assertion `!`")
        if re.search(r"\b(?:enum|namespace)\b", stripped):
            errors.append(f"{rel}: non-erasable enum/namespace syntax")
        if re.search(r"\bdebugger\b", stripped):
            errors.append(f"{rel}: debug `debugger` statement found")
        if not rel.startswith("tests/") and re.search(r"\bconsole\.log\s*\(", stripped):
            errors.append(f"{rel}: debug `console.log(` call found in runtime source")
        if re.search(r"constructor\s*\([^)]*\b(?:public|private|protected|readonly)\s+[a-zA-Z_]", stripped):
            errors.append(f"{rel}: constructor parameter property forbidden under erasableSyntaxOnly")

        is_node_direct_test = rel.startswith("tests/") and rel != "tests/harness-entry.ts"
        deps: list[Path] = []
        for m in re.finditer(r"^\s*(?:import|export)\s+(type\s+)?[\s\S]*?\bfrom\s+['\"](\.[^'\"]+)['\"]", raw, re.M):
            spec = m.group(2)
            if is_node_direct_test and not spec.endswith(".ts"):
                errors.append(f"{rel}: Node 24 direct-run test import '{spec}' must end with '.ts'")
            target_base = (p.parent / spec).resolve()
            resolved: Path | None = None
            for cand in (target_base, Path(str(target_base) + ".ts"), target_base / "index.ts"):
                if cand.is_file():
                    resolved = cand
                    break
            if resolved is None:
                errors.append(f"{rel}: unresolved relative import '{spec}'")
            else:
                deps.append(resolved)
        import_edges[p.resolve()] = deps

    idx_counter = 0
    stack: list[Path] = []
    on_stack: set[Path] = set()
    indices: dict[Path, int] = {}
    lowlink: dict[Path, int] = {}
    cycles = 0

    def strongconnect(v: Path) -> None:
        nonlocal idx_counter, cycles
        indices[v] = lowlink[v] = idx_counter
        idx_counter += 1
        stack.append(v)
        on_stack.add(v)
        for w in import_edges.get(v, ()):
            if w not in indices:
                strongconnect(w)
                lowlink[v] = min(lowlink[v], lowlink[w])
            elif w in on_stack:
                lowlink[v] = min(lowlink[v], indices[w])
        if lowlink[v] == indices[v]:
            scc: list[Path] = []
            while True:
                w = stack.pop()
                on_stack.remove(w)
                scc.append(w)
                if w == v:
                    break
            if len(scc) > 1:
                cycles += 1
                errors.append("Circular TS import SCC: " + ", ".join(str(x.relative_to(ROOT)) for x in scc))

    for node in sorted(import_edges):
        if node not in indices:
            strongconnect(node)

    return errors, {"all_ts_files": len(all_ts), "cycles": cycles}


def check_exam_packs_and_domain_invariants(html_text: str) -> tuple[list[str], int, int]:
    errors: list[str] = []
    passed_checks = 0
    total_checks = 0

    def assert_domain(label: str, ok: bool) -> None:
        nonlocal passed_checks, total_checks
        total_checks += 1
        if ok:
            passed_checks += 1
        else:
            errors.append(f"Domain invariant failed: {label}")

    const_txt = (TS_DIR / "01-constants.ts").read_text(encoding="utf-8")
    ver_m = re.search(r"export\s+const\s+APP_VERSION\s*=\s*'([^']+)'", const_txt)
    app_ver = ver_m.group(1) if ver_m else ""
    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    lock = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))
    s01 = (TESTS_DIR / "suites" / "01-strategy-profiles.ts").read_text(encoding="utf-8")
    readme_txt = (ROOT / "README.md").read_text(encoding="utf-8")
    arch_doc_txt = (ROOT / "docs" / "ARCHITECTURE.md").read_text(encoding="utf-8")
    changelog_txt = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    assert_domain(
        "APP_VERSION aligned across 01-constants, package*.json, README, ARCHITECTURE, CHANGELOG & suite 01",
        bool(app_ver)
        and pkg.get("version") == app_ver
        and lock.get("version") == app_ver
        and (lock.get("packages") or {}).get("", {}).get("version") == app_ver
        and f"v{app_ver}" in readme_txt
        and f"v{app_ver}" in arch_doc_txt
        and f"v{app_ver}" in changelog_txt
        and f"'{app_ver}'" in s01,
    )

    dev_keys = set((pkg.get("devDependencies") or {}).keys())
    assert_domain(
        "Zero runtime dependencies and minimal 3-package devDependencies",
        "dependencies" not in pkg and dev_keys == {"typescript", "esbuild", "@types/node"},
    )

    cat_txt = (EXAMS_DIR / "_catalog.ts").read_text(encoding="utf-8")
    views_txt = (EXAMS_DIR / "_views.ts").read_text(encoding="utf-8")
    packs_ok = True
    for rel_pack in pb_build.EXAM_PACK_PATHS:
        pack_dir = EXAMS_DIR / rel_pack
        for part in ("overview.html", "sec-0.html", "sec-1.html", "sec-2.html"):
            if not (pack_dir / "partials" / part).is_file():
                packs_ok = False
        if not (pack_dir / "meta.ts").is_file() or not (pack_dir / "strategy.ts").is_file():
            packs_ok = False
        if f"./{rel_pack}/meta" not in cat_txt:
            packs_ok = False
        if (pack_dir / "view.ts").is_file() and f"./{rel_pack}/view" not in views_txt:
            packs_ok = False
    assert_domain("Exam pack registry, partials & view symmetry", packs_ok)

    suite_files = sorted(p.name for p in (TESTS_DIR / "suites").glob("*.ts"))
    beh_txt = (TESTS_DIR / "behavioral.ts").read_text(encoding="utf-8")
    harness_txt = (TESTS_DIR / "harness-entry.ts").read_text(encoding="utf-8")
    assert_domain(
        "All 6 typed behavioral test suites present & wired in tests/behavioral.ts",
        tuple(suite_files) == EXPECTED_SUITES and all(fn in beh_txt for fn in EXPECTED_SUITES),
    )
    assert_domain(
        "tests/harness-entry.ts mounts globalThis.__PLAYBOOK__ cleanly",
        "globalThis.__PLAYBOOK__ = PLAYBOOK_TEST_BRIDGE;" in harness_txt,
    )

    # Bidirectional PLAYBOOK_TEST_BRIDGE <-> tests/suites/* parity & zero unimported src/ value exports
    m_bridge = re.search(r"export const PLAYBOOK_TEST_BRIDGE = Object\.freeze\(\{([\s\S]*?)\}\);", harness_txt)
    bridge_keys = (
        [l.strip().rstrip(",") for l in m_bridge.group(1).splitlines() if l.strip() and not l.strip().startswith("//")]
        if m_bridge else []
    )
    suites_all_txt = "\n".join(
        p.read_text(encoding="utf-8") for p in sorted((TESTS_DIR / "suites").glob("*.ts"))
    )
    used_bridge_keys = sorted(set(re.findall(r"\bPB\.([A-Za-z0-9_]+)\b", suites_all_txt)))
    unused_bridge = sorted(set(bridge_keys) - set(used_bridge_keys))
    missing_bridge = sorted(set(used_bridge_keys) - set(bridge_keys))
    assert_domain(
        f"Bidirectional PLAYBOOK_TEST_BRIDGE parity ({len(bridge_keys)} keys, 0 unused, 0 missing)",
        bool(bridge_keys) and not unused_bridge and not missing_bridge,
    )

    src_runtime_ts = sorted(list(TS_DIR.glob("*.ts")) + list(EXAMS_DIR.rglob("*.ts")))
    src_texts = {p: p.read_text(encoding="utf-8") for p in src_runtime_ts}
    unimported_exports: list[str] = []
    for p, txt in src_texts.items():
        for m in re.finditer(r"^export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z0-9_]+)", txt, re.M):
            sym = m.group(1)
            used_in_src = any(op != p and re.search(rf"\b{re.escape(sym)}\b", otxt) for op, otxt in src_texts.items())
            used_in_bridge = sym in bridge_keys
            if not used_in_src and not used_in_bridge:
                unimported_exports.append(f"{p.relative_to(ROOT)}:{sym}")
    assert_domain(
        f"Zero unimported runtime value exports in src/ ({unimported_exports})",
        len(unimported_exports) == 0,
    )

    # Scoped per-pack strategy disclosure invariants (CAT: 7 total / 2 open; XAT: 4 total / 3 open)
    cat_partials = "\n".join(
        p.read_text(encoding="utf-8")
        for p in sorted((EXAMS_DIR / "mba-india" / "cat-99" / "partials").glob("*.html"))
    )
    xat_partials = "\n".join(
        p.read_text(encoding="utf-8")
        for p in sorted((EXAMS_DIR / "mba-india" / "xat-2027" / "partials").glob("*.html"))
    )
    assert_domain(
        "Native strategy disclosures preserved per pack (CAT: 7 total / 2 open; XAT: 4 total / 3 open)",
        len(re.findall(r'<details data-strategy-detail="', cat_partials)) == 7
        and len(re.findall(r'<details data-strategy-detail="[^"]+" open', cat_partials)) == 2
        and len(re.findall(r'<details data-strategy-detail="', xat_partials)) == 4
        and len(re.findall(r'<details data-strategy-detail="[^"]+" open', xat_partials)) == 3,
    )

    assert_domain(
        "Stable Dark mode toggle label & initial aria-pressed=false",
        'aria-label="Dark mode" aria-pressed="false"' in html_text,
    )
    assert_domain(
        "All 4 tabs link via role=tab and aria-controls to panels",
        all(f'id="tab-{k}" role="tab" aria-controls="panel-{k}"' in html_text for k in ("overview", "varc", "dilr", "qa")),
    )
    assert_domain(
        "Zero PWA / Service Worker artifacts or registrations",
        "serviceWorker" not in html_text and not (SRC_DIR / "pwa").exists(),
    )

    mb_path = TESTS_DIR / "visual" / "mobile-browser.cjs"
    wf_path = ROOT / ".github" / "workflows" / "mobile-browser.yml"
    assert_domain(
        "Playwright runner & CI workflow retargeted to dist/exam-playbook.html",
        mb_path.is_file()
        and "dist/exam-playbook.html" in mb_path.read_text(encoding="utf-8")
        and wf_path.is_file()
        and "python3 build.py" in wf_path.read_text(encoding="utf-8"),
    )

    schema_txt = (TS_DIR / "04-schema.ts").read_text(encoding="utf-8")
    boot_txt = (TS_DIR / "15-bootstrap.ts").read_text(encoding="utf-8")
    assert_domain(
        "encodeSnapshot() escapes '<' as literal \\u003c (XSS guard)",
        r"replace(/</g, '\\u003c')" in schema_txt,
    )
    modal_txt = (TS_DIR / "13-profile-modal.ts").read_text(encoding="utf-8")
    assert_domain(
        "Zero legacy migration or dual-format compatibility shims in 04-schema.ts & 13-profile-modal.ts",
        "upgradeLegacyV2" not in schema_txt
        and "schemaVersion === 2" not in schema_txt
        and "parsed.format !== PROFILE_EXPORT_FORMAT" in modal_txt
        and "'profile' in parsed ?" not in modal_txt,
    )
    assert_domain(
        "15-bootstrap.ts binds live APP_VERSION onto documentElement.dataset.appVersion and registers DOMContentLoaded",
        "document.documentElement.dataset.appVersion = APP_VERSION;" in boot_txt
        and "void APP_VERSION;" not in boot_txt
        and "document.addEventListener('DOMContentLoaded'" in boot_txt,
    )

    # Restored smoke.cjs CAT strategy, logistics, contradiction & shorthand regression guards (P1 #5)
    required_cat_anchors = (
        "region:quick-revision",
        "region:rule-hierarchy",
        "region:exam-logistics",
        "region:dilr-personal-selection",
        "region:dilr-case-discipline",
        "region:qa-skip-routing",
    )
    required_qa_skip_classes = ("L ·", "I ·", "U ·", "X ·", "T ·")
    required_logistics_tokens = (
        "iimcat.ac.in",
        "Reviewed 26 Nov 2026",
        "29 November 2026",
        "data-source-note",
        "Slot 1",
        "Slot 2",
        "Slot 3",
    )
    assert_domain(
        "CAT strategy regions, 5 QA skip classes & dated source-qualified logistics preserved",
        all(tok in cat_partials for tok in required_cat_anchors)
        and all(tok in cat_partials for tok in required_qa_skip_classes)
        and all(tok in cat_partials for tok in required_logistics_tokens)
        and "data-selection-steps" in cat_partials
        and "data-decision-grid" in cat_partials,
    )

    banned_cat_phrases = (
        "Scan all sets blindly? Never",
        "never even open RC #4",
        "P&C",
        "TSD",
        "PLD",
        "T&W",
        "SI/CI",
        "QBR",
    )
    banned_cat_regexes = (
        r"Scan all sets blindly\?\s*Never",
        r"never even open RC #4",
        r"always do 4 RCs",
        r"must attempt all 4 RCs",
        r"skip all (?:VA|Geometry|Algebra)",
        r"\b(?:P&C|TSD|PLD|T&W|SI/CI|QBR)\b",
    )
    assert_domain(
        "CAT partials free of retired contradictions & unexplained shorthand",
        all(phrase not in cat_partials for phrase in banned_cat_phrases)
        and all(re.search(pat, cat_partials, re.I) is None for pat in banned_cat_regexes),
    )

    # Restored responsive DOM-hook, 44px/16px/tabular-nums CSS & offline utility guards (P1 #5, P2 #19)
    css_01 = (SRC_DIR / "css" / "01-utilities.css").read_text(encoding="utf-8")
    css_02 = (SRC_DIR / "css" / "02-mobile-layout.css").read_text(encoding="utf-8")
    css_03 = (SRC_DIR / "css" / "03-multi-exam.css").read_text(encoding="utf-8")
    assert_domain(
        "Responsive DOM hooks, 44px/16px/tabular-nums CSS & core offline utilities intact",
        all(hook in html_text for hook in ("data-mobile-clock", "data-mode-switch", "data-xat-mode-switch", "data-responsive-table"))
        and "min-height:44px" in css_02
        and "font-size:16px" in css_02
        and "font-variant-numeric:tabular-nums" in css_02
        and "#profile-modal button{min-height:44px}" in css_03
        and "#btn-close-profile-modal,#btn-cancel-custom-form{flex-shrink:0;white-space:nowrap}" in css_03
        and "#profile-modal > div:first-child > div,#custom-form-heading,.profile-card > div:first-child > div{min-width:0}" in css_03
        and 'id="btn-import-profile-json"' in html_text
        and "#toast{z-index:70}" in css_03
        and all(util in css_01 for util in (".hidden{display:none}", ".bg-varc{", ".bg-dilr{", ".bg-qa{", ".z-40{", ".z-50{")),
    )

    # Multi-exam v3 visual suite parity & syntax sanity (P0 #1)
    vis_dir = TESTS_DIR / "visual"
    vis_files = sorted(vis_dir.glob("*.cjs")) if vis_dir.is_dir() else []
    vis_texts = {p: p.read_text(encoding="utf-8") for p in vis_files}
    vis_syntax_ok = True
    for p, txt in vis_texts.items():
        rel = str(p.relative_to(ROOT))
        str_errs = pb_build.check_js_string_literals(txt, rel)
        del_errs = pb_build.check_delimiters(pb_build.strip_js_comments_and_strings(txt), rel)
        if str_errs or del_errs:
            vis_syntax_ok = False
            errors.extend(str_errs + del_errs)
    vis_all = "\n".join(vis_texts.values())
    assert_domain(
        "Visual Playwright specs ported to v3 multi-exam (no v2 keys/IDs, clean JS syntax)",
        len(vis_files) == 8
        and vis_syntax_ok
        and "cat99_emergency_v2:" not in vis_all
        and "schemaVersion,2" not in vis_all
        and "schemaVersion,3" in vis_all
        and "exam_playbook_emergency_v3:" in vis_all
        and "#btn-close-revision" not in vis_all
        and "#btn-reset-checklist" not in vis_all
        and "#quick-revision-title" not in vis_all
        and "data-xat-mode-switch" in vis_all
        and "Shift+Tab" in vis_all
        and "#profile-modal" in vis_all,
    )

    err_txt = (TS_DIR / "11-error-log.ts").read_text(encoding="utf-8")
    assert_domain(
        "Error-log select preservation, renamed-section edit & modal delete/draft-switch guards present",
        "populateSelectOptions(" in err_txt
        and "(renamed)" in err_txt
        and "discardProfileState" in err_txt
        and "confirmDiscardCustomDraft(" in modal_txt
        and "clearCustomForm()" in modal_txt
        and "onProfileDeleted?.(" in modal_txt,
    )

    return errors, passed_checks, total_checks


def _slugify_heading(text: str) -> str:
    s = text.strip().lower()
    s = re.sub(r"[^a-z0-9\s-]", "", s)
    s = re.sub(r"\s+", "-", s)
    return s


def check_docs_integrity() -> tuple[list[str], int]:
    errors: list[str] = []
    checked = 0
    for rel in REQUIRED_DOCS:
        p = ROOT / rel
        if not p.is_file():
            errors.append(f"Missing required documentation file: {rel}")
            continue
        checked += 1
        txt = p.read_text(encoding="utf-8")
        if "[cite:" in txt:
            errors.append(f"{rel}: stray citation marker found in file")
        for m in re.finditer(r"\[[^\]]+\]\(([^)]+)\)", txt):
            href = m.group(1)
            if href.startswith(("http://", "https://", "mailto:")):
                continue
            path_part, _, anchor = href.partition("#")
            target = (p.parent / path_part).resolve() if path_part else p.resolve()
            if not target.exists():
                errors.append(f"{rel}: broken relative link '{href}'")
            elif anchor and target.is_file():
                target_txt = target.read_text(encoding="utf-8")
                slugs = {
                    _slugify_heading(line.lstrip("#").strip())
                    for line in target_txt.splitlines()
                    if line.startswith("#")
                }
                if anchor not in slugs:
                    errors.append(f"{rel}: broken anchor '#{anchor}' in '{path_part or rel}'")

    arch_path = ROOT / "docs" / "ARCHITECTURE.md"
    if arch_path.is_file():
        arch_txt = arch_path.read_text(encoding="utf-8")
        for css_file in sorted((SRC_DIR / "css").glob("*.css")):
            if css_file.name not in arch_txt:
                errors.append(f"docs/ARCHITECTURE.md missing CSS module '{css_file.name}'")
        for ts_file in sorted(TS_DIR.glob("*.ts")):
            if ts_file.name not in arch_txt:
                errors.append(f"docs/ARCHITECTURE.md missing TS module '{ts_file.name}'")
        if "How to Add a New Exam Pack" not in arch_txt:
            errors.append("docs/ARCHITECTURE.md missing 'How to Add a New Exam Pack' guide")

    claude_path = ROOT / "CLAUDE.md"
    if claude_path.is_file() and claude_path.read_text(encoding="utf-8").strip() != "@AGENTS.md":
        errors.append("CLAUDE.md must reference @AGENTS.md")

    return errors, checked


def run_node_behavioral_if_available() -> tuple[list[str], str]:
    if not shutil.which("node"):
        return [], "skipped (node not on PATH; run `node tests/behavioral.ts` locally)"
    if not DIST_HTML.is_file():
        return [], "skipped (dist/exam-playbook.html not built yet; run `python3 build.py` first)"
    if not (ROOT / "node_modules" / "esbuild").is_dir():
        return [], "skipped (node_modules/esbuild missing; run `npm ci` first)"
    res = subprocess.run(
        ["node", str(TESTS_DIR / "behavioral.ts")],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        out = (res.stdout + "\n" + res.stderr).strip()
        return [f"tests/behavioral.ts failed:\n{out}"], "FAILED"
    return [], res.stdout.strip() or "PASSED"


def run_full_qa(
    html_text: str | None = None,
    include_runtime_checks: bool = True,
) -> tuple[list[str], dict[str, object]]:
    errors: list[str] = []
    if html_text is None:
        if DIST_HTML.is_file():
            html_text = DIST_HTML.read_text(encoding="utf-8")
        else:
            html_text, _, _ = pb_build.stitch_html_and_css("/* qa_full static shell */")

    ts_errs, ts_stats = check_all_ts_strict_and_dag(include_runtime_checks=include_runtime_checks)
    errors.extend(ts_errs)

    dom_errs, dom_passed, dom_total = check_exam_packs_and_domain_invariants(html_text)
    errors.extend(dom_errs)

    doc_errs, doc_count = check_docs_integrity()
    errors.extend(doc_errs)

    node_errs, node_status = run_node_behavioral_if_available()
    errors.extend(node_errs)

    stats: dict[str, object] = {
        "all_ts_files": ts_stats["all_ts_files"],
        "cycles": ts_stats["cycles"],
        "domain_passed": dom_passed,
        "domain_total": dom_total,
        "docs_checked": doc_count,
        "node_status": node_status,
    }
    return errors, stats


def main() -> int:
    errors, stats = run_full_qa()
    print(
        f"Full QA Stats: TS files {stats['all_ts_files']} (cycles={stats['cycles']}) | "
        f"Domain QA {stats['domain_passed']}/{stats['domain_total']} | "
        f"Docs {stats['docs_checked']}/{len(REQUIRED_DOCS)} | Node: {stats['node_status']}"
    )
    if errors:
        print(f"\nFULL QA FAILED: {len(errors)} error(s):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1
    print("FULL QA PASSED: 0 errors.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
