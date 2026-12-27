#!/usr/bin/env python3
"""
Exam Playbook — Modular Single-File Offline Builder (Strict TypeScript Pipeline)
--------------------------------------------------------------------------------
Stitches src/index.template.html + ordered built-in exam pack partials
(src/exams/<family>/<pack>/partials/*.html) + src/css/01..04 + esbuild-bundled
src/ts/15-bootstrap.ts (standalone classic IIFE) into a single 100% offline
HTML artifact:
  dist/exam-playbook.html

Usage:
  python3 build.py                   # Build dist/exam-playbook.html
  python3 build.py --check           # Build + offline CSS + tsc + static/bundle CLEER QA
  python3 build.py --out path.html   # Custom output HTML path
"""

from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import re
import shutil
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parent
SRC_DIR = ROOT / "src"
TEMPLATE_PATH = SRC_DIR / "index.template.html"
CSS_DIR = SRC_DIR / "css"
TS_DIR = SRC_DIR / "ts"
EXAMS_DIR = SRC_DIR / "exams"
TS_BOOT_ENTRY = TS_DIR / "15-bootstrap.ts"
TSCONFIG_PATH = ROOT / "tsconfig.json"
TSCONFIG_TESTS_PATH = ROOT / "tsconfig.tests.json"
DEFAULT_OUT_HTML = ROOT / "dist" / "exam-playbook.html"

# Deterministic built-in exam pack order (mirrors src/exams/_catalog.ts)
EXAM_PACK_PATHS: tuple[str, ...] = (
    "mba-india/xat-2027",
    "mba-india/cat-99",
)

CSS_SLOTS: tuple[tuple[str, str], ...] = (
    ("{{CSS_UTILITIES}}", "01-utilities.css"),
    ("{{CSS_MOBILE_LAYOUT}}", "02-mobile-layout.css"),
    ("{{CSS_MULTI_EXAM}}", "03-multi-exam.css"),
    ("{{CSS_PRINT}}", "04-print.css"),
)

PARTIAL_SLOTS: tuple[tuple[str, str], ...] = (
    ("{{PACKS_OVERVIEW}}", "overview.html"),
    ("{{PACKS_SEC_0}}", "sec-0.html"),
    ("{{PACKS_SEC_1}}", "sec-1.html"),
    ("{{PACKS_SEC_2}}", "sec-2.html"),
)

VOID_TAGS: frozenset[str] = frozenset({
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
})

EXAM_AGNOSTIC_CORE_MODULES: frozenset[str] = frozenset({
    "03-profiles.ts",
    "08-shell.ts",
    "09-checklist.ts",
    "10-notes.ts",
    "11-error-log.ts",
    "12-custom-view.ts",
    "13-profile-modal.ts",
    "14-export.ts",
})

ESBUILD_BUNDLE_ARGS: tuple[str, ...] = (
    "--bundle",
    "--format=iife",
    "--target=es2023",
    "--platform=browser",
    "--charset=utf8",
    "--legal-comments=none",
)


def indent_block(text: str, prefix: str = "    ") -> str:
    return "\n".join((prefix + line) if line else "" for line in text.rstrip("\n").splitlines())


def write_utf8_lf(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


def find_local_bin(name: str) -> list[str] | None:
    bin_dir = ROOT / "node_modules" / ".bin"
    for candidate in (bin_dir / name, bin_dir / f"{name}.cmd"):
        if candidate.is_file():
            return [str(candidate)]
    npx = shutil.which("npx")
    if npx and (ROOT / "node_modules").is_dir():
        return [npx, "--no-install", name]
    return None


def bundle_ts_entry(entry: Path) -> str:
    esbuild_cmd = find_local_bin("esbuild")
    if not esbuild_cmd:
        raise RuntimeError(
            "esbuild not found in node_modules. Run `npm ci` (or `npm install`) before bundling TypeScript."
        )
    res = subprocess.run([*esbuild_cmd, str(entry), *ESBUILD_BUNDLE_ARGS], cwd=ROOT, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"esbuild failed on {entry.relative_to(ROOT)}:\n{res.stderr or res.stdout}")
    return res.stdout


def extract_app_version(js_text: str) -> str | None:
    m = re.search(r"\b(?:const|var|let)\s+APP_VERSION\s*=\s*['\"]([^'\"]+)['\"]", js_text)
    if m:
        return m.group(1)
    m2 = re.search(r"\.appVersion\s*=\s*['\"]([^'\"]+)['\"]", js_text)
    return m2.group(1) if m2 else None


def run_tsc_check() -> tuple[list[str], str]:
    if not TSCONFIG_PATH.is_file():
        return [], "skipped (no tsconfig.json)"
    if not shutil.which("node"):
        return [], "skipped (node not on PATH; run `npm ci && npm run typecheck` locally)"
    tsc_cmd = find_local_bin("tsc")
    if not tsc_cmd:
        return [
            "TypeScript toolchain not installed (node_modules/.bin/tsc missing). Run `npm ci` first."
        ], "MISSING node_modules"
    configs = [p for p in (TSCONFIG_PATH, TSCONFIG_TESTS_PATH) if p.is_file()]
    errors: list[str] = []
    for cfg in configs:
        res = subprocess.run([*tsc_cmd, "--noEmit", "-p", str(cfg)], cwd=ROOT, capture_output=True, text=True)
        if res.returncode != 0:
            out = (res.stdout + "\n" + res.stderr).strip()
            errors.append(f"tsc --noEmit -p {cfg.name} failed:\n{out}")
    if errors:
        return errors, "FAILED"
    return [], f"0 errors ({', '.join(c.name for c in configs)})"


def run_offline_css_check() -> tuple[list[str], str]:
    tool = ROOT / "tools" / "offline_css.py"
    if not tool.is_file():
        return ["Missing tools/offline_css.py"], "MISSING"
    res = subprocess.run([sys.executable, str(tool), "--check"], cwd=ROOT, capture_output=True, text=True)
    if res.returncode != 0:
        return [(res.stderr or res.stdout).strip() or "Offline CSS check failed"], "OUT OF DATE"
    return [], res.stdout.strip()


def stitch_html_and_css(js_body: str) -> tuple[str, list[Path], list[Path]]:
    if not TEMPLATE_PATH.is_file():
        raise FileNotFoundError(f"Missing template: {TEMPLATE_PATH}")
    html = TEMPLATE_PATH.read_text(encoding="utf-8")

    css_files: list[Path] = []
    for marker, filename in CSS_SLOTS:
        if html.count(marker) != 1:
            raise ValueError(f"Template must contain exactly one {marker} marker")
        css_path = CSS_DIR / filename
        if not css_path.is_file():
            raise FileNotFoundError(f"Missing stylesheet: {css_path}")
        css_files.append(css_path)
        raw_css = css_path.read_text(encoding="utf-8").rstrip("\n")
        payload = raw_css if filename == "01-utilities.css" else indent_block(raw_css, "    ")
        html = html.replace(marker, payload, 1)

    partial_files: list[Path] = []
    for marker, part_name in PARTIAL_SLOTS:
        if html.count(marker) != 1:
            raise ValueError(f"Template must contain exactly one {marker} marker")
        chunks: list[str] = []
        for rel_pack in EXAM_PACK_PATHS:
            p = EXAMS_DIR / rel_pack / "partials" / part_name
            if not p.is_file():
                raise FileNotFoundError(f"Missing exam partial: {p}")
            partial_files.append(p)
            chunks.append(p.read_text(encoding="utf-8").rstrip("\n"))
        html = html.replace(marker, "\n".join(chunks), 1)

    if html.count("{{JS}}") != 1:
        raise ValueError("Template must contain exactly one {{JS}} marker")
    html = html.replace("{{JS}}", js_body.rstrip("\n"), 1)
    return html, css_files, partial_files


class AuditHTMLParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=False)
        self.stack: list[tuple[str, int]] = []
        self.errors: list[str] = []
        self.ids: list[str] = []
        self.id_set: set[str] = set()
        self.dup_ids: list[str] = []
        self.ref_attrs: list[tuple[str, str, int]] = []
        self.inline_events: list[tuple[str, int]] = []
        self.external_tags: list[tuple[str, str, int]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        line, _ = self.getpos()
        t = tag.lower()
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        if "id" in attr_map and attr_map["id"]:
            val = attr_map["id"]
            if val in self.id_set:
                self.dup_ids.append(val)
            self.id_set.add(val)
            self.ids.append(val)
        for k, v in attr_map.items():
            if k.startswith("on"):
                self.inline_events.append((f"<{t} {k}=...>", line))
            if k in ("for", "aria-controls", "aria-labelledby"):
                for ref in v.split():
                    self.ref_attrs.append((k, ref, line))
        if t in ("script", "link", "img", "iframe", "source", "video", "audio"):
            for k in ("src", "href"):
                if k in attr_map and attr_map[k]:
                    self.external_tags.append((f"<{t} {k}={attr_map[k]}>", k, line))
        if t not in VOID_TAGS:
            self.stack.append((t, line))

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)
        t = tag.lower()
        if t not in VOID_TAGS and self.stack and self.stack[-1][0] == t:
            self.stack.pop()

    def handle_endtag(self, tag: str) -> None:
        line, _ = self.getpos()
        t = tag.lower()
        if t in VOID_TAGS:
            return
        if not self.stack:
            self.errors.append(f"Unexpected closing </{t}> at line {line}")
            return
        top, open_line = self.stack[-1]
        if top != t:
            self.errors.append(f"Mismatched closing </{t}> at line {line} (expected </{top}> opened at line {open_line})")
            return
        self.stack.pop()


def strip_js_comments_and_strings(code: str) -> str:
    out: list[str] = []
    i = 0
    n = len(code)
    prev_sig = ""
    # Stack of brace depths for active template literal `${...}` interpolations
    tpl_expr_depths: list[int] = []

    def consume_template_body(pos: int) -> int:
        out.append(" ")
        while pos < n:
            if code[pos] == "\\":
                pos += 2
                continue
            if code[pos] == "`":
                return pos + 1
            if code[pos] == "$" and pos + 1 < n and code[pos + 1] == "{":
                out.append("(")
                tpl_expr_depths.append(0)
                return pos + 2
            if code[pos] == "\n":
                out.append("\n")
            pos += 1
        return pos

    while i < n:
        ch = code[i]
        nxt = code[i + 1] if i + 1 < n else ""
        if ch == "/" and nxt == "/":
            while i < n and code[i] != "\n":
                i += 1
            continue
        if ch == "/" and nxt == "*":
            i += 2
            while i + 1 < n and not (code[i] == "*" and code[i + 1] == "/"):
                if code[i] == "\n":
                    out.append("\n")
                i += 1
            i += 2
            continue
        if ch == "/" and prev_sig in ("", "(", "[", "{", ",", ";", "=", ":", "!", "?", "&", "|", "\n"):
            out.append(" ")
            i += 1
            in_class = False
            while i < n and code[i] != "\n":
                if code[i] == "\\":
                    i += 2
                    continue
                if code[i] == "[":
                    in_class = True
                elif code[i] == "]":
                    in_class = False
                elif code[i] == "/" and not in_class:
                    i += 1
                    while i < n and code[i].isalpha():
                        i += 1
                    break
                i += 1
            prev_sig = ")"
            continue
        if ch in ("'", '"'):
            q = ch
            out.append(" ")
            i += 1
            while i < n:
                if code[i] == "\\":
                    i += 2
                    continue
                if code[i] == q:
                    i += 1
                    break
                if code[i] == "\n":
                    out.append("\n")
                i += 1
            prev_sig = ")"
            continue
        if ch == "`":
            i = consume_template_body(i + 1)
            prev_sig = ")" if not tpl_expr_depths else "("
            continue
        if tpl_expr_depths:
            if ch == "{":
                tpl_expr_depths[-1] += 1
            elif ch == "}":
                if tpl_expr_depths[-1] == 0:
                    tpl_expr_depths.pop()
                    out.append(")")
                    i = consume_template_body(i + 1)
                    prev_sig = ")" if not tpl_expr_depths else "("
                    continue
                tpl_expr_depths[-1] -= 1
        out.append(ch)
        if not ch.isspace():
            prev_sig = ch
        i += 1
    return "".join(out)



def check_js_string_literals(code: str, label: str) -> list[str]:
    """Fail on illegal raw newlines inside '...' or \"...\" literals or unterminated template/regex literals."""
    errors: list[str] = []
    i = 0
    n = len(code)
    line = 1
    prev_sig = ""
    tpl_depths: list[int] = []

    def consume_tpl(pos: int, ln: int) -> tuple[int, int]:
        while pos < n:
            if code[pos] == "\\":
                if pos + 1 < n and code[pos + 1] == "\n":
                    ln += 1
                pos += 2
                continue
            if code[pos] == "`":
                return pos + 1, ln
            if code[pos] == "$" and pos + 1 < n and code[pos + 1] == "{":
                tpl_depths.append(0)
                return pos + 2, ln
            if code[pos] == "\n":
                ln += 1
            pos += 1
        errors.append(f"{label}:{ln}: unterminated template literal")
        return pos, ln

    while i < n:
        ch = code[i]
        nxt = code[i + 1] if i + 1 < n else ""
        if ch == "\n":
            line += 1
            i += 1
            continue
        if ch == "/" and nxt == "/":
            while i < n and code[i] != "\n":
                i += 1
            continue
        if ch == "/" and nxt == "*":
            i += 2
            while i + 1 < n and not (code[i] == "*" and code[i + 1] == "/"):
                if code[i] == "\n":
                    line += 1
                i += 1
            i += 2
            continue
        if ch == "/" and prev_sig in ("", "(", "[", "{", ",", ";", "=", ":", "!", "?", "&", "|", "\n"):
            i += 1
            in_class = False
            start_ln = line
            closed = False
            while i < n and code[i] != "\n":
                if code[i] == "\\":
                    i += 2
                    continue
                if code[i] == "[":
                    in_class = True
                elif code[i] == "]":
                    in_class = False
                elif code[i] == "/" and not in_class:
                    i += 1
                    while i < n and code[i].isalpha():
                        i += 1
                    closed = True
                    break
                i += 1
            if not closed:
                errors.append(f"{label}:{start_ln}: unterminated regex literal")
            prev_sig = ")"
            continue
        if ch in ("'", '"'):
            q = ch
            start_ln = line
            i += 1
            closed = False
            while i < n:
                if code[i] == "\\":
                    if i + 1 < n and code[i + 1] == "\n":
                        line += 1
                    i += 2
                    continue
                if code[i] == "\n":
                    errors.append(f"{label}:{start_ln}: illegal raw newline inside {q}...{q} string literal")
                    line += 1
                    i += 1
                    break
                if code[i] == q:
                    i += 1
                    closed = True
                    break
                i += 1
            if not closed and i >= n:
                errors.append(f"{label}:{start_ln}: unterminated {q}...{q} string literal")
            prev_sig = ")"
            continue
        if ch == "`":
            i, line = consume_tpl(i + 1, line)
            prev_sig = ")" if not tpl_depths else "("
            continue
        if tpl_depths:
            if ch == "{":
                tpl_depths[-1] += 1
            elif ch == "}":
                if tpl_depths[-1] == 0:
                    tpl_depths.pop()
                    i, line = consume_tpl(i + 1, line)
                    prev_sig = ")" if not tpl_depths else "("
                    continue
                tpl_depths[-1] -= 1
        if not ch.isspace():
            prev_sig = ch
        i += 1
    return errors


def check_delimiters(stripped_code: str, label: str) -> list[str]:
    pairs = {")": "(", "]": "[", "}": "{"}
    stack: list[str] = []
    for ch in stripped_code:
        if ch in "([{":
            stack.append(ch)
        elif ch in ")]}":
            if not stack or stack[-1] != pairs[ch]:
                return [f"{label}: unbalanced closing delimiter '{ch}'"]
            stack.pop()
    if stack:
        return [f"{label}: unclosed delimiter(s) {stack}"]
    return []


def check_compiled_bundle_js(js_code: str) -> list[str]:
    errors: list[str] = []
    errors.extend(check_js_string_literals(js_code, "compiled bundle"))
    stripped = strip_js_comments_and_strings(js_code)
    errors.extend(check_delimiters(stripped, "compiled bundle"))
    if re.search(r"^\s*(?:import|export)\s+(?:\{|default|from|\*)", stripped, re.M):
        errors.append("Compiled bundle contains ES module import/export syntax (must be classic IIFE)")
    if re.search(r"\.(?:innerHTML|insertAdjacentHTML)\b|\b(?:eval|document\.write)\s*\(|\bnew\s+Function\s*\(", stripped):
        errors.append("Compiled bundle contains forbidden unsafe DOM/eval API")
    if re.search(r"\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b", stripped):
        errors.append("Compiled bundle contains forbidden runtime network API")
    ls_sets = len(re.findall(r"localStorage\.setItem\s*\(", stripped))
    if ls_sets != 1:
        errors.append(f"Compiled bundle expected 1 localStorage.setItem( call, found {ls_sets}")
    outer_hits = len(re.findall(r"\.outerHTML\b", stripped))
    if outer_hits != 1:
        errors.append(f"Compiled bundle expected 1 .outerHTML call (portable export), found {outer_hits}")
    if "__PLAYBOOK__" in js_code:
        errors.append("Compiled bundle leaked __PLAYBOOK__ test hook")
    if not extract_app_version(js_code):
        errors.append("Compiled bundle missing APP_VERSION constant")
    return errors


def check_ts_sources() -> tuple[list[str], dict[str, int]]:
    errors: list[str] = []
    ts_files = sorted(
        list(TS_DIR.rglob("*.ts")) + (list(EXAMS_DIR.rglob("*.ts")) if EXAMS_DIR.is_dir() else [])
    )
    import_edges: dict[Path, list[Path]] = {}
    ls_set_sites: list[str] = []
    outer_html_sites: list[str] = []
    views_importers: list[str] = []
    pack_view_importers: list[tuple[str, str]] = []

    for p in ts_files:
        rel = str(p.relative_to(ROOT))
        raw = p.read_text(encoding="utf-8")
        if re.search(r"@ts-(?:ignore|expect-error|nocheck)\b", raw):
            errors.append(f"{rel}: forbidden @ts-* directive")
        errors.extend(check_js_string_literals(raw, rel))
        stripped = strip_js_comments_and_strings(raw)
        errors.extend(check_delimiters(stripped, rel))
        if re.search(r"(?::\s*any\b|\bas\s+any\b|<\s*any\s*>)", stripped):
            errors.append(f"{rel}: forbidden `any` type")
        if re.search(r"(?:[A-Za-z0-9_)\]]!(?![=])|\b!\.)", stripped):
            errors.append(f"{rel}: forbidden non-null assertion `!`")
        if re.search(r"\.(?:innerHTML|insertAdjacentHTML)\b|\b(?:eval|document\.write)\s*\(|\bnew\s+Function\s*\(", stripped):
            errors.append(f"{rel}: forbidden unsafe DOM/eval API")
        if re.search(r"\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b", stripped):
            errors.append(f"{rel}: forbidden runtime network API")
        if re.search(r"\b(?:enum|namespace)\b", stripped):
            errors.append(f"{rel}: non-erasable enum/namespace syntax forbidden under erasableSyntaxOnly")
        if re.search(r"^\s*export\s+let\b", stripped, re.M):
            errors.append(f"{rel}: cross-file mutable `export let` binding forbidden")
        if p.parent.name == "types":
            if re.search(r"^\s*import\s+(?!type\b)", raw, re.M):
                errors.append(f"{rel}: types/ modules may only use `import type`")
            if re.search(r"^\s*export\s+\*", raw, re.M):
                errors.append(f"{rel}: types/ modules may only use `export type *`")

        for _m in re.finditer(r"localStorage\.setItem\s*\(", stripped):
            ls_set_sites.append(rel)
        for _m in re.finditer(r"\.outerHTML\b", stripped):
            outer_html_sites.append(rel)

        # DOM-free core guarantee: 01..05, types/*, and exam strategy/meta/_catalog
        is_dom_free = (
            p.parent.name == "types"
            or re.match(r"^(01|02a|03|04|05)-", p.name) is not None
            or p.name in ("strategy.ts", "meta.ts", "_catalog.ts")
        )
        if is_dom_free and re.search(r"\b(?:document|window|HTMLElement|Element)\b", stripped):
            errors.append(f"{rel}: DOM reference inside DOM-free core/catalog module")

        # Exam-agnostic core guarantee: core modules never hardcode 'xat' or 'cat'
        if p.parent == TS_DIR and p.name in EXAM_AGNOSTIC_CORE_MODULES:
            if re.search(r"['\"](?:xat|cat)['\"]", raw):
                errors.append(f"{rel}: hardcoded exam ID ('xat'/'cat') inside exam-agnostic core module")

        # Resolve relative ESM imports & check strict top-down numeric order in src/ts/
        deps: list[Path] = []
        src_num_m = re.match(r"^(\d+)", p.name) if p.parent == TS_DIR else None
        for m in re.finditer(r"^\s*(?:import|export)\s+(type\s+)?[\s\S]*?\bfrom\s+['\"](\.[^'\"]+)['\"]", raw, re.M):
            is_type_only = bool(m.group(1))
            spec = m.group(2)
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
                res_rel = str(resolved.relative_to(ROOT))
                if res_rel == "src/exams/_views.ts":
                    views_importers.append(rel)
                if resolved.name == "view.ts" and EXAMS_DIR in resolved.parents:
                    pack_view_importers.append((rel, res_rel))
                if not is_type_only and src_num_m and resolved.parent == TS_DIR:
                    dst_num_m = re.match(r"^(\d+)", resolved.name)
                    if dst_num_m and int(dst_num_m.group(1)) > int(src_num_m.group(1)):
                        errors.append(f"{rel}: upward filename-order import -> {res_rel}")
        import_edges[p.resolve()] = deps

    # Tarjan SCC cycle check across all TS modules
    index_counter = 0
    stack: list[Path] = []
    on_stack: set[Path] = set()
    indices: dict[Path, int] = {}
    lowlink: dict[Path, int] = {}
    cycles = 0

    def strongconnect(v: Path) -> None:
        nonlocal index_counter, cycles
        indices[v] = lowlink[v] = index_counter
        index_counter += 1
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
                names = ", ".join(str(x.relative_to(ROOT)) for x in scc)
                errors.append(f"Circular ESM import SCC detected: {names}")

    for node in sorted(import_edges):
        if node not in indices:
            strongconnect(node)

    # Boundary invariants
    if (TS_DIR / "06-persistence.ts").is_file() and ls_set_sites != ["src/ts/06-persistence.ts"]:
        errors.append(f"Expected 1 localStorage.setItem( in src/ts/06-persistence.ts, found {ls_set_sites}")
    if (TS_DIR / "14-export.ts").is_file() and outer_html_sites != ["src/ts/14-export.ts"]:
        errors.append(f"Expected 1 .outerHTML in src/ts/14-export.ts, found {outer_html_sites}")
    if (EXAMS_DIR / "_views.ts").is_file() and views_importers != ["src/ts/15-bootstrap.ts"]:
        errors.append(f"src/exams/_views.ts must be imported only by src/ts/15-bootstrap.ts, found {views_importers}")
    for importer, target in pack_view_importers:
        if importer != "src/exams/_views.ts":
            errors.append(f"{importer}: must not import pack view '{target}' directly (use src/exams/_views.ts)")

    catalog_path = EXAMS_DIR / "_catalog.ts"
    if catalog_path.is_file():
        cat_txt = catalog_path.read_text(encoding="utf-8")
        for rel_pack in EXAM_PACK_PATHS:
            if f"./{rel_pack}/meta" not in cat_txt:
                errors.append(f"src/exams/_catalog.ts missing import for registered pack '{rel_pack}'")

    views_path = EXAMS_DIR / "_views.ts"
    if views_path.is_file():
        views_txt = views_path.read_text(encoding="utf-8")
        for rel_pack in EXAM_PACK_PATHS:
            if (EXAMS_DIR / rel_pack / "view.ts").is_file() and f"./{rel_pack}/view" not in views_txt:
                errors.append(f"src/exams/_views.ts missing import for pack view '{rel_pack}/view'")

    return errors, {"ts_files": len(ts_files), "cycles": cycles}


def run_html_qa(html_text: str) -> tuple[list[str], dict[str, int]]:
    errors: list[str] = []
    parser = AuditHTMLParser()
    parser.feed(html_text)
    parser.close()
    errors.extend(parser.errors)
    for tag, line in parser.stack:
        errors.append(f"Unclosed <{tag}> opened at line {line}")
    if parser.dup_ids:
        errors.append(f"Duplicate HTML IDs: {sorted(set(parser.dup_ids))}")
    for attr, ref, line in parser.ref_attrs:
        if ref not in parser.id_set:
            errors.append(f"Broken {attr}='{ref}' reference at line {line}")
    for hit, line in parser.inline_events:
        errors.append(f"Forbidden inline event handler {hit} at line {line}")
    for hit, _k, line in parser.external_tags:
        errors.append(f"Forbidden external runtime resource tag {hit} at line {line}")

    styles = re.findall(r"<style(?:\s[^>]*)?>([\s\S]*?)</style>", html_text, re.I)
    if len(styles) != 4:
        errors.append(f"Expected 4 <style> blocks, found {len(styles)}")
    for idx, css in enumerate(styles, 1):
        if re.search(r"@import\b|url\s*\(", css, re.I):
            errors.append(f"Style block #{idx} contains forbidden @import or url()")

    m_state = re.search(
        r'<script id="embedded-user-state" type="application/json">([\s\S]*?)</script>',
        html_text,
    )
    if not m_state:
        errors.append("Missing #embedded-user-state JSON script")
    else:
        try:
            snap = json.loads(m_state.group(1))
            if snap != {"schemaVersion": 3, "records": []}:
                errors.append(f"Baseline #embedded-user-state must be empty v3 snapshot, got {snap}")
        except json.JSONDecodeError as exc:
            errors.append(f"Invalid #embedded-user-state JSON: {exc}")

    if "__PLAYBOOK__" in html_text:
        errors.append("Test hook __PLAYBOOK__ leaked into compiled HTML")

    return errors, {
        "raw_bytes": len(html_text.encode("utf-8")),
        "gzip_bytes": len(gzip.compress(html_text.encode("utf-8"), compresslevel=9)),
        "ids": len(parser.ids),
        "styles": len(styles),
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Build single-file offline Exam Playbook HTML.")
    ap.add_argument("--check", action="store_true", help="Run full static, CSS, bundle & TypeScript checks")
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT_HTML, help="Output HTML file path")
    args = ap.parse_args(argv)

    if not TS_BOOT_ENTRY.is_file():
        print(f"ERROR: Missing TypeScript bootstrap entry: {TS_BOOT_ENTRY}", file=sys.stderr)
        return 1

    has_node = shutil.which("node") is not None
    esbuild_cmd = find_local_bin("esbuild")
    errors: list[str] = []
    js_bundle: str | None = None
    esbuild_status: str

    if esbuild_cmd is not None:
        js_bundle = bundle_ts_entry(TS_BOOT_ENTRY)
        html_out, css_files, partial_files = stitch_html_and_css(js_bundle)
        write_utf8_lf(args.out, html_out)
        sha = hashlib.sha256(html_out.encode("utf-8")).hexdigest()[:12]
        app_ver = extract_app_version(js_bundle) or "unknown"
        esbuild_status = f"bundled dist IIFE ({len(js_bundle.encode('utf-8')):,} B, v{app_ver})"
        print(
            f"Built {args.out} ({len(html_out.encode('utf-8')):,} bytes, "
            f"{len(html_out.splitlines()):,} lines, sha256={sha})"
        )
        print(f"  CSS modules ({len(css_files)}): {', '.join(p.name for p in css_files)}")
        print(f"  Exam packs  ({len(EXAM_PACK_PATHS)}): {', '.join(EXAM_PACK_PATHS)} ({len(partial_files)} partials)")
    elif has_node:
        print(
            "ERROR: esbuild not found in node_modules. Run `npm ci` (or `npm install`) first.",
            file=sys.stderr,
        )
        return 1
    else:
        if not args.check:
            print(
                "ERROR: Node.js & esbuild are required to emit dist/exam-playbook.html. "
                "Install Node 24+, run `npm ci`, then `python3 build.py`.",
                file=sys.stderr,
            )
            return 1
        html_out, css_files, partial_files = stitch_html_and_css(
            "    /* Node/esbuild unavailable on PATH — static shell/TS QA mode. */"
        )
        esbuild_status = "skipped (node not on PATH; run `npm ci && python3 build.py --check` locally)"
        print(
            f"Assembled shell + {len(EXAM_PACK_PATHS)} exam packs "
            f"({len(partial_files)} partials, {len(css_files)} CSS modules) for static QA"
        )

    if not args.check:
        return 0

    css_errs, css_msg = run_offline_css_check()
    errors.extend(css_errs)

    html_errs, html_stats = run_html_qa(html_out)
    errors.extend(html_errs)

    if js_bundle is not None:
        errors.extend(check_compiled_bundle_js(js_bundle))

    ts_errs, ts_stats = check_ts_sources()
    errors.extend(ts_errs)

    tsc_errs, tsc_msg = run_tsc_check()
    errors.extend(tsc_errs)

    qa_summary = "skipped (tests/qa_full.py missing)"
    qa_script = ROOT / "tests" / "qa_full.py"
    if qa_script.is_file():
        import importlib.util
        spec = importlib.util.spec_from_file_location("exam_playbook_qa_full", qa_script)
        if spec and spec.loader:
            qa_mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(qa_mod)
            full_errs, full_stats = qa_mod.run_full_qa(html_out, include_runtime_checks=False)
            errors.extend(full_errs)
            qa_summary = (
                f"All TS {full_stats['all_ts_files']} (cycles={full_stats['cycles']}) | "
                f"Domain QA {full_stats['domain_passed']}/{full_stats['domain_total']} | "
                f"Docs {full_stats['docs_checked']}/{len(qa_mod.REQUIRED_DOCS)} | Node: {full_stats['node_status']}"
            )

    print(
        f"QA Stats: {html_stats['raw_bytes']:,} B raw | {html_stats['gzip_bytes']:,} B gzip | "
        f"IDs {html_stats['ids']} | Styles {html_stats['styles']} | "
        f"TS files {ts_stats['ts_files']} (cycles={ts_stats['cycles']})"
    )
    print(f"Offline CSS: {css_msg}")
    print(f"esbuild:     {esbuild_status}")
    print(f"TypeScript:  {tsc_msg}")
    print(f"Full QA:     {qa_summary}")

    if errors:
        print(f"\nQA FAILED: {len(errors)} error(s):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print("QA PASSED: 0 errors.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
