#!/usr/bin/env python3
"""
Dependency-free offline utility CSS compiler for the Exam Playbook workspace.
Scans src/index.template.html, src/exams/**/partials/*.html, and src/ts/**/*.ts
(plus src/exams/**/*.ts) and compiles the exact utility subset into
src/css/01-utilities.css. Unknown utility classes fail compilation.

Usage:
  python3 tools/offline_css.py          # Regenerate src/css/01-utilities.css
  python3 tools/offline_css.py --check  # Verify src/css/01-utilities.css is up to date
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "src"
OUT_CSS = SRC_DIR / "css" / "01-utilities.css"

SEMANTIC_CLASSES: frozenset[str] = frozenset({
    "dark",
    "group",
    "no-print",
    "notes-drawer",
    "print-card",
    "print-show-heading",
    "reset-chk",
    "tab-btn",
    "tab-panel",
    "timeline-seg",
    "varc-mode-label",
    "varc-order-btn",
    "xat-chk",
    "cat-chk",
    "custom-chk",
    "xat-order-btn",
    "xat-mode-label",
    "profile-card",
    "custom-bar-seg",
})

PALETTE: dict[str, str] = {
    "canvas": "#FAF9F6",
    "surface": "#FFFFFF",
    "hairline": "#E5E4DF",
    "ink": "#1A1A19",
    "muted": "#5F5F5A",
    "darkCanvas": "#131312",
    "darkSurface": "#1C1C1A",
    "darkHairline": "#2D2D29",
    "darkInk": "#F3F2EE",
    "darkMuted": "#A1A09A",
    "varc": "#3B5BDB",
    "dilr": "#0F766E",
    "qa": "#B45309",
    "alert": "#BE123C",
    "white": "#FFFFFF",
    "amber-300": "#FCD34D",
    "emerald-300": "#6EE7B7",
    "indigo-300": "#A5B4FC",
    "transparent": "transparent",
}

# Explicit dynamic classes used in TS renderers, mode-segment maps & DOM transitions
DYNAMIC_CLASSES: tuple[str, ...] = tuple(
    (
        "opacity-100 translate-y-0 shadow-sm border-transparent border-ink dark:border-darkInk "
        "border-varc border-dilr border-qa border-dilr/40 lg:grid-cols-5 bg-varc bg-dilr bg-qa "
        "bg-ink dark:bg-darkInk hover:bg-ink/80 hover:bg-varc/90 hover:bg-varc/65 hover:bg-varc/60 "
        "hover:bg-varc/50 hover:bg-varc/30 hover:bg-dilr/90 hover:bg-qa/90 "
        "bg-varc/75 bg-varc/70 bg-varc/40 bg-varc/20 bg-dilr/80 bg-dilr/40 bg-dilr/20 "
        "bg-qa/75 bg-qa/40 bg-qa/20 bg-ink/40 dark:bg-darkInk/40 bg-ink/10 dark:bg-darkInk/15 "
        "bg-alert/8 dark:bg-alert/15 border-alert/25 "
        "text-ink dark:text-darkInk text-canvas dark:text-darkCanvas text-varc text-dilr text-qa "
        "text-alert text-muted dark:text-darkMuted hover:text-ink dark:hover:text-darkInk text-white "
        "dark:text-indigo-300 dark:text-emerald-300 dark:text-amber-300 "
        "border-l-varc border-l-dilr border-l-qa border-t-varc border-t-dilr border-t-qa "
        "border-varc/30 border-dilr/30 border-qa/30 border-b border-t border-t-4 border-l-4 "
        "border-hairline dark:border-darkHairline bg-surface dark:bg-darkSurface "
        "bg-canvas dark:bg-darkCanvas bg-canvas/60 dark:bg-darkCanvas/50 "
        "accent-ink dark:accent-darkInk "
        "hidden whitespace-pre-wrap break-words underline font-medium font-semibold font-bold font-mono "
        "flex flex-col flex-wrap inline-block grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 "
        "items-start items-center justify-between justify-center shrink-0 "
        "gap-2 gap-2.5 gap-4 gap-px space-y-2 "
        "w-2 h-2 w-full h-10 h-12 max-w-full "
        "p-2.5 p-3 p-4 p-5 sm:p-6 px-1 px-2 px-2.5 py-0.5 py-1 py-2 pb-2 "
        "mt-0.5 mt-1 mt-2 mt-3 mt-4 mb-1.5 mb-4 mr-1.5 "
        "rounded rounded-md rounded-lg rounded-xl rounded-full "
        "text-xs text-sm text-lg text-xl sm:text-2xl text-[9px] text-[10px] text-[11px] "
        "text-center uppercase tracking-wider tracking-tight leading-relaxed "
        "opacity-85 truncate align-middle align-top cursor-pointer transition-colors "
        "overflow-hidden break-inside-avoid"
    ).split()
)

SANS_STACK = 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif'
MONO_STACK = 'ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono",monospace'

BASE_RULES: str = "\n".join([
    "*,::before,::after{box-sizing:border-box;border-width:0;border-style:solid;border-color:#E5E4DF}",
    f"html{{line-height:1.5;-webkit-text-size-adjust:100%;tab-size:4;font-family:{SANS_STACK}}}",
    "body,h1,h2,h3,h4,h5,h6,p,dl,dd,figure,blockquote,pre,fieldset{margin:0}",
    "h1,h2,h3,h4,h5,h6{font-size:inherit;font-weight:inherit}",
    "b,strong{font-weight:bolder}ol,ul,menu{list-style:none;margin:0;padding:0}",
    "a{color:inherit;text-decoration:inherit}table{text-indent:0;border-color:inherit;border-collapse:collapse}",
    "button,input,optgroup,select,textarea{font:inherit;letter-spacing:inherit;color:inherit;margin:0;padding:0}",
    "button{background:transparent;cursor:pointer}button:disabled{cursor:default;opacity:.65}textarea{resize:vertical}",
    "input,textarea,select{background:transparent}::placeholder{opacity:1;color:#9CA3AF}",
    "img,svg,video,canvas,audio,iframe,embed,object{display:block;vertical-align:middle}img,video{max-width:100%;height:auto}",
    "summary{display:list-item;cursor:pointer}summary.list-none::-webkit-details-marker{display:none}",
    "[hidden]{display:none!important}button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid #3B5BDB;outline-offset:2px}",
    "input[type=checkbox]{flex-shrink:0}",
])

STATIC_MAP: dict[str, str] = {
    "block": "display:block",
    "inline": "display:inline",
    "inline-block": "display:inline-block",
    "flex": "display:flex",
    "inline-flex": "display:inline-flex",
    "grid": "display:grid",
    "hidden": "display:none",
    "flex-1": "flex:1 1 0%",
    "flex-col": "flex-direction:column",
    "flex-row": "flex-direction:row",
    "flex-wrap": "flex-wrap:wrap",
    "shrink-0": "flex-shrink:0",
    "items-start": "align-items:flex-start",
    "items-center": "align-items:center",
    "items-baseline": "align-items:baseline",
    "items-end": "align-items:flex-end",
    "justify-between": "justify-content:space-between",
    "justify-center": "justify-content:center",
    "self-start": "align-self:flex-start",
    "self-auto": "align-self:auto",
    "max-w-6xl": "max-width:72rem",
    "max-w-full": "max-width:100%",
    "w-full": "width:100%",
    "min-h-screen": "min-height:100vh",
    "relative": "position:relative",
    "sticky": "position:sticky",
    "fixed": "position:fixed",
    "overflow-hidden": "overflow:hidden",
    "overflow-x-auto": "overflow-x:auto",
    "truncate": "overflow:hidden;text-overflow:ellipsis;white-space:nowrap",
    "whitespace-nowrap": "white-space:nowrap",
    "whitespace-pre-wrap": "white-space:pre-wrap",
    "break-words": "overflow-wrap:break-word",
    "align-middle": "vertical-align:middle",
    "align-top": "vertical-align:top",
    "border-collapse": "border-collapse:collapse",
    "rounded": "border-radius:.25rem",
    "rounded-md": "border-radius:.375rem",
    "rounded-lg": "border-radius:.5rem",
    "rounded-xl": "border-radius:.75rem",
    "rounded-full": "border-radius:9999px",
    "font-sans": f"font-family:{SANS_STACK}",
    "font-mono": f"font-family:{MONO_STACK}",
    "font-normal": "font-weight:400",
    "font-medium": "font-weight:500",
    "font-semibold": "font-weight:600",
    "font-bold": "font-weight:700",
    "text-xs": "font-size:.75rem;line-height:1rem",
    "text-sm": "font-size:.875rem;line-height:1.25rem",
    "text-base": "font-size:1rem;line-height:1.5rem",
    "text-lg": "font-size:1.125rem;line-height:1.75rem",
    "text-xl": "font-size:1.25rem;line-height:1.75rem",
    "text-2xl": "font-size:1.5rem;line-height:2rem",
    "text-3xl": "font-size:1.875rem;line-height:2.25rem",
    "text-left": "text-align:left",
    "text-center": "text-align:center",
    "uppercase": "text-transform:uppercase",
    "italic": "font-style:italic",
    "underline": "text-decoration-line:underline",
    "tracking-tight": "letter-spacing:-.025em",
    "tracking-tighter": "letter-spacing:-.05em",
    "tracking-wider": "letter-spacing:.05em",
    "leading-none": "line-height:1",
    "leading-snug": "line-height:1.375",
    "leading-relaxed": "line-height:1.625",
    "list-disc": "list-style-type:disc",
    "list-none": "list-style-type:none",
    "list-inside": "list-style-position:inside",
    "cursor-pointer": "cursor:pointer",
    "pointer-events-none": "pointer-events:none",
    "select-none": "user-select:none",
    "resize-y": "resize:vertical",
    "antialiased": "-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale",
    "scroll-smooth": "scroll-behavior:smooth",
    "shadow-sm": "box-shadow:0 1px 2px 0 rgb(0 0 0 / .05)",
    "shadow-lg": "box-shadow:0 10px 15px -3px rgb(0 0 0 / .1),0 4px 6px -4px rgb(0 0 0 / .1)",
    "backdrop-blur-md": "-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)",
    "transition-all": "transition:all .15s cubic-bezier(.4,0,.2,1)",
    "transition-colors": "transition:color,background-color,border-color,fill,stroke,text-decoration-color;transition-duration:.15s;transition-timing-function:cubic-bezier(.4,0,.2,1)",
    "transition-transform": "transition:transform .15s cubic-bezier(.4,0,.2,1)",
    "outline-none": "outline:2px solid transparent;outline-offset:2px",
    "break-inside-avoid": "break-inside:avoid",
    "translate-y-0": "transform:translateY(0)",
    "translate-y-2": "transform:translateY(.5rem)",
    "rotate-90": "transform:rotate(90deg)",
}

BREAKPOINTS: dict[str, int] = {"sm": 640, "md": 768, "lg": 1024, "xl": 1280}


def _fmt_num(val: float) -> str:
    if val == int(val):
        return str(int(val))
    return f"{val:g}"


def _size(v: str) -> str:
    if v == "px":
        return "1px"
    if v == "auto":
        return "auto"
    if re.fullmatch(r"\d+(?:\.\d+)?", v):
        return f"{_fmt_num(float(v) / 4.0)}rem"
    if re.fullmatch(r"\[\d+(?:\.\d+)?px\]", v):
        return v[1:-1]
    raise ValueError(f"Unknown spacing: {v}")


def _color(token: str) -> str | None:
    parts = token.split("/", 1)
    key = parts[0]
    if key not in PALETTE:
        return None
    v = PALETTE[key]
    if len(parts) == 1 or v == "transparent":
        return v
    raw_a = parts[1]
    alpha = float(raw_a[1:-1]) if raw_a.startswith("[") and raw_a.endswith("]") else float(raw_a) / 100.0
    if not (0.0 <= alpha <= 1.0):
        raise ValueError(f"Invalid alpha: {token}")
    r, g, b = int(v[1:3], 16), int(v[3:5], 16), int(v[5:7], 16)
    return f"rgb({r} {g} {b} / {_fmt_num(alpha)})"


def _utility(u: str) -> tuple[str, int, str]:
    if u in STATIC_MAP:
        prio = 20 if u == "hidden" else (15 if u.startswith("leading-") else 10)
        return STATIC_MAP[u], prio, ""
    m = re.fullmatch(r"(-?)(p|m)([xytblr]?)-(.+)", u)
    if m:
        prop = "padding" if m.group(2) == "p" else "margin"
        v = ("-" if m.group(1) else "") + _size(m.group(4))
        sides = {
            "x": ("left", "right"),
            "y": ("top", "bottom"),
            "t": ("top",),
            "b": ("bottom",),
            "l": ("left",),
            "r": ("right",),
            "": ("",),
        }[m.group(3)]
        decl = ";".join(f"{prop}{('-' + s) if s else ''}:{v}" for s in sides)
        prio = (13 if len(m.group(3)) == 1 and m.group(3) in "tblr" else 12) if m.group(3) else 10
        return decl, prio, ""
    m = re.fullmatch(r"(w|h|gap|top|right|bottom|left)-(.+)", u)
    if m:
        prop = {"w": "width", "h": "height"}.get(m.group(1), m.group(1))
        return f"{prop}:{_size(m.group(2))}", 10, ""
    m = re.fullmatch(r"space-y-(.+)", u)
    if m:
        return f"margin-top:{_size(m.group(1))}", 10, " > :not([hidden]) ~ :not([hidden])"
    m = re.fullmatch(r"grid-cols-(\d+)", u)
    if m:
        return f"grid-template-columns:repeat({m.group(1)},minmax(0,1fr))", 10, ""
    m = re.fullmatch(r"col-span-(\d+)", u)
    if m:
        return f"grid-column:span {m.group(1)} / span {m.group(1)}", 10, ""
    m = re.fullmatch(r"z-(\d+)", u)
    if m:
        return f"z-index:{m.group(1)}", 10, ""
    m = re.fullmatch(r"opacity-(\d+)", u)
    if m:
        return f"opacity:{_fmt_num(int(m.group(1)) / 100.0)}", 10, ""
    m = re.fullmatch(r"duration-(\d+)", u)
    if m:
        return f"transition-duration:{m.group(1)}ms", 20, ""
    m = re.fullmatch(r"text-\[(\d+(?:\.\d+)?)px\]", u)
    if m:
        return f"font-size:{m.group(1)}px", 10, ""
    m = re.fullmatch(r"border(?:-([tblr]))?(?:-(\d+))?", u)
    if m:
        side = {"t": "-top", "b": "-bottom", "l": "-left", "r": "-right"}.get(m.group(1) or "", "")
        return f"border{side}-width:{m.group(2) or '1'}px", (12 if m.group(1) else 10), ""
    if u == "divide-y":
        return "border-top-width:1px", 10, " > :not([hidden]) ~ :not([hidden])"
    m = re.fullmatch(r"(bg|text|border(?:-[tblr])?|accent|divide)-(.+)", u)
    if m:
        c = _color(m.group(2))
        if c is not None:
            prop_map = {
                "bg": "background-color",
                "text": "color",
                "border": "border-color",
                "border-t": "border-top-color",
                "border-b": "border-bottom-color",
                "border-l": "border-left-color",
                "border-r": "border-right-color",
                "accent": "accent-color",
                "divide": "border-color",
            }
            prop = prop_map[m.group(1)]
            prio = 14 if m.group(1).startswith("border-") else 11
            suffix = " > :not([hidden]) ~ :not([hidden])" if m.group(1) == "divide" else ""
            return f"{prop}:{c}", prio, suffix
    raise ValueError(f"Unsupported utility class: {u}")


def _escape_class(token: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_-]", lambda m: "\\" + m.group(0), token)


def compile_rule(token: str) -> tuple[int, int, int, str, str]:
    parts = token.split(":")
    u = parts.pop()
    declarations, priority, suffix = _utility(u)
    selector = "." + _escape_class(token)
    bp = 0
    variant = 0
    for p in parts:
        if p in BREAKPOINTS:
            bp = BREAKPOINTS[p]
            continue
        if p == "dark":
            selector = ".dark " + selector
            variant += 10
        elif p == "group-open":
            selector = ".group[open] " + selector
            variant += 1
        elif p == "selection":
            selector = f"{selector}::selection,{selector} *::selection"
            variant += 1
        elif p == "placeholder":
            selector = f"{selector}::placeholder"
            variant += 1
        elif p in ("hover", "focus", "first", "last"):
            pseudo = {"first": "first-child", "last": "last-child"}.get(p, p)
            selector = f"{selector}:{pseudo}"
            variant += 1
        else:
            raise ValueError(f"Unsupported variant: {p} in {token}")
    return bp, variant, priority, token, f"{selector}{suffix}{{{declarations}}}"


def collect_tokens_from_texts(texts: list[str]) -> list[str]:
    tokens: set[str] = set(DYNAMIC_CLASSES)
    for text in texts:
        for m in re.finditer(r'class(?:Name)?\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|`([^`]*)`)', text):
            raw = m.group(1) if m.group(1) is not None else (m.group(2) if m.group(2) is not None else m.group(3))
            cleaned = re.sub(r"\$\{[^}]*\}", "", raw)
            for t in cleaned.split():
                tokens.add(t)
        for m in re.finditer(r'(?:"classes"|classes)\s*:\s*["\']([^"\']+)["\']', text):
            for t in m.group(1).split():
                tokens.add(t)
        for m in re.finditer(r"classList\.(add|remove|toggle|contains)\(([^)\n]*)\)", text):
            args = m.group(2).split(",")[0] if m.group(1) in ("toggle", "contains") else m.group(2)
            for q in re.finditer(r"['\"]([^'\"]+)['\"]", args):
                for t in q.group(1).split():
                    tokens.add(t)
    return sorted(t for t in tokens if t not in SEMANTIC_CLASSES)


def collect_source_texts(root: Path = ROOT) -> list[str]:
    src = root / "src"
    files: list[Path] = []
    tpl = src / "index.template.html"
    if tpl.is_file():
        files.append(tpl)
    exams_dir = src / "exams"
    if exams_dir.is_dir():
        files.extend(sorted(exams_dir.rglob("*.html")))
        files.extend(sorted(exams_dir.rglob("*.ts")))
    ts_dir = src / "ts"
    if ts_dir.is_dir():
        files.extend(sorted(ts_dir.rglob("*.ts")))
    return [p.read_text(encoding="utf-8") for p in files]


def generate_css(root: Path = ROOT) -> tuple[str, int]:
    tokens = collect_tokens_from_texts(collect_source_texts(root))
    compiled = sorted((compile_rule(t) for t in tokens), key=lambda r: (r[0], r[1], r[2], r[3]))
    groups: dict[int, list[str]] = {}
    for bp, _var, _prio, _tok, css in compiled:
        groups.setdefault(bp, []).append(css)
    chunks = [BASE_RULES]
    for bp, rules in groups.items():
        if bp:
            chunks.append(f"@media (min-width:{bp}px){{\n" + "\n".join(rules) + "\n}")
        else:
            chunks.append("\n".join(rules))
    header = "/* Generated by tools/offline_css.py. Edit the generator, not this block. */\n"
    return header + "\n".join(chunks) + "\n", len(compiled)


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    css, count = generate_css(ROOT)
    if "--check" in args:
        if not OUT_CSS.is_file() or OUT_CSS.read_text(encoding="utf-8") != css:
            print("ERROR: src/css/01-utilities.css is out of date. Run `python3 tools/offline_css.py`.", file=sys.stderr)
            return 1
        print(f"Offline CSS up to date ({count} utilities).")
        return 0
    OUT_CSS.parent.mkdir(parents=True, exist_ok=True)
    OUT_CSS.write_text(css, encoding="utf-8", newline="\n")
    print(f"Generated {OUT_CSS.relative_to(ROOT)} ({count} utilities, {len(css):,} bytes).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
