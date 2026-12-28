#!/usr/bin/env node
/**
 * Exam Playbook — Typed Behavioral Test Harness (Node 24+)
 * -------------------------------------------------------------------------
 * Bundles tests/harness-entry.ts in memory via esbuild and runs it inside
 * isolated vm sandboxes backed by a parsed DOM tree of dist/exam-playbook.html,
 * a transactional IndexedDB simulator, localStorage mock, and deterministic
 * timer queue across 6 strictly typed test suites:
 *   - 01-strategy-profiles       : XAT/CAT strategies, EXAM_CATALOG, profile resolution, clone seeds, phase parser
 *   - 02-schema-model            : Schema v3 validators, extensible pref:mode:*, strict v3-only snapshots, LWW ordering, RecordModel
 *   - 03-persistence-recovery    : IndexedDB CRUD, cross-tab reconciliation, tombstones, emergency journal & failure recovery
 *   - 04-ui-shell-notes-checklist: App boot, profile switching, XAT/CAT interactive views, revision, theme, keys, notes, checklists
 *   - 05-error-log-custom-modal  : Error-log CRUD/filtering, Profile Modal, Custom Mode rendering/editing/deleting, JSON import/export
 *   - 06-portable-export         : Self-cloning HTML backup, clean shareable template, clone sanitization & offline round-trip
 *
 * Usage:
 *   node tests/behavioral.ts                    # Run all suites
 *   node tests/behavioral.ts --filter <pattern> # Run matching tests only (case-insensitive substring)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import type { PlaybookTestBridge } from './harness-entry.ts';
import type {
  MockClassListLike,
  MockElementLike,
  MockEventInit,
  MockEventListener,
  MockEventObject,
  MockFileLike,
  MockIdbController,
  MockNodeLike,
  MockStorageController,
  MockStyleLike,
  RegisterSuiteFn,
  SandboxHandle,
  SandboxOptions
} from './types.ts';
import { must } from './types.ts';
import { registerSuite as registerSuite1 } from './suites/01-strategy-profiles.ts';
import { registerSuite as registerSuite2 } from './suites/02-schema-model.ts';
import { registerSuite as registerSuite3 } from './suites/03-persistence-recovery.ts';
import { registerSuite as registerSuite4 } from './suites/04-ui-shell-notes-checklist.ts';
import { registerSuite as registerSuite5 } from './suites/05-error-log-custom-modal.ts';
import { registerSuite as registerSuite6 } from './suites/06-portable-export.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distHtmlPath = path.resolve(__dirname, '..', 'dist', 'exam-playbook.html');

if (!fs.existsSync(distHtmlPath)) {
  console.error('Missing dist/exam-playbook.html. Run `python3 build.py` before running `node tests/behavioral.ts`.');
  process.exit(1);
}

const distHtml = fs.readFileSync(distHtmlPath, 'utf8');

const appScriptMatch = /<script id="cat-app">([\s\S]*?)<\/script>/.exec(distHtml);
const prodScript = must(appScriptMatch?.[1], 'Expected <script id="cat-app"> in dist/exam-playbook.html');
assert.equal(prodScript.includes('__PLAYBOOK__'), false, 'Production dist/exam-playbook.html must not leak __PLAYBOOK__');
new vm.Script(prodScript, { filename: 'dist/exam-playbook.html' });

const embeddedMatch = /<script id="embedded-user-state" type="application\/json">([\s\S]*?)<\/script>/.exec(distHtml);
const embeddedBaselineRaw = must(embeddedMatch?.[1], 'Expected #embedded-user-state in dist/exam-playbook.html');
assert.deepEqual(JSON.parse(embeddedBaselineRaw), { schemaVersion: 3, records: [] });

const harnessEntryPath = path.resolve(__dirname, 'harness-entry.ts');
const bundledHarness = buildSync({
  entryPoints: [harnessEntryPath],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2023',
  platform: 'browser',
  charset: 'utf8',
  legalComments: 'none'
});
const harnessCode = bundledHarness.outputFiles?.[0]?.text ?? '';
assert.ok(harnessCode.length > 0, 'esbuild failed to bundle tests/harness-entry.ts');
const compiledHarness = new vm.Script(harnessCode, { filename: 'tests/harness-entry.ts' });

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr', 'path'
]);

function decodeEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function escapeAttr(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function escapeText(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function kebabToCamel(s: string): string {
  return s.replace(/-([a-z0-9])/g, (_m, c: string) => c.toUpperCase());
}

function camelToKebab(s: string): string {
  return s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}

function createEventObject(ev: string | MockEventInit, target: unknown): MockEventObject {
  const init: MockEventInit = typeof ev === 'string' ? { type: ev, bubbles: true } : ev;
  let defaultPrevented = false;
  return {
    type: init.type,
    bubbles: init.bubbles ?? true,
    key: init.key ?? '',
    metaKey: init.metaKey ?? false,
    ctrlKey: init.ctrlKey ?? false,
    altKey: init.altKey ?? false,
    shiftKey: init.shiftKey ?? false,
    persisted: init.persisted ?? false,
    target: init.target !== undefined ? init.target : target,
    currentTarget: target,
    get defaultPrevented(): boolean {
      return defaultPrevented;
    },
    returnValue: '',
    preventDefault(): void {
      defaultPrevented = true;
    },
    stopPropagation(): void {
      /* no-op */
    }
  };
}

interface DomEnvironmentCallbacks {
  setActiveElement(el: MockElementLike | null): void;
  getDocumentListeners(): Map<string, MockEventListener[]>;
}

class MockNode implements MockNodeLike {
  readonly nodeType: number;
  parentElement: MockElementLike | null = null;
  protected _text = '';

  constructor(nodeType: number, text = '') {
    this.nodeType = nodeType;
    this._text = text;
  }

  get textContent(): string {
    return this._text;
  }

  set textContent(val: string) {
    this._text = String(val);
  }

  cloneNode(_deep = false): MockNodeLike {
    return new MockNode(this.nodeType, this._text);
  }
}

class MockTextNode extends MockNode {
  constructor(text: string) {
    super(3, text);
  }

  override cloneNode(_deep = false): MockTextNode {
    return new MockTextNode(this._text);
  }
}

class MockStyle implements MockStyleLike {
  readonly _props = new Map<string, string>();
  width = '';

  setProperty(name: string, value: string): void {
    this._props.set(name, String(value));
    if (name === 'width') this.width = String(value);
  }

  getPropertyValue(name: string): string {
    if (name === 'width') return this.width;
    return this._props.get(name) ?? '';
  }

  removeProperty(name: string): string {
    const prev = this._props.get(name) ?? '';
    this._props.delete(name);
    if (name === 'width') this.width = '';
    return prev;
  }
}

class MockClassList implements MockClassListLike {
  readonly _set = new Set<string>();
  private readonly _sync: () => void;

  constructor(sync: () => void) {
    this._sync = sync;
  }

  add(...tokens: string[]): void {
    for (const t of tokens) {
      if (t) this._set.add(t);
    }
    this._sync();
  }

  remove(...tokens: string[]): void {
    for (const t of tokens) {
      this._set.delete(t);
    }
    this._sync();
  }

  toggle(token: string, force?: boolean): boolean {
    if (force === true) {
      this._set.add(token);
      this._sync();
      return true;
    }
    if (force === false) {
      this._set.delete(token);
      this._sync();
      return false;
    }
    if (this._set.has(token)) {
      this._set.delete(token);
      this._sync();
      return false;
    }
    this._set.add(token);
    this._sync();
    return true;
  }

  contains(token: string): boolean {
    return this._set.has(token);
  }

  replaceAll(className: string): void {
    this._set.clear();
    for (const tok of className.split(/\s+/)) {
      if (tok) this._set.add(tok);
    }
  }

  toString(): string {
    return Array.from(this._set).join(' ');
  }
}

class MockElement extends MockNode implements MockElementLike {
  readonly tagName: string;
  readonly _attrs = new Map<string, string>();
  readonly _listeners = new Map<string, MockEventListener[]>();
  readonly style: MockStyle = new MockStyle();
  readonly classList: MockClassList;
  readonly dataset: Record<string, string | undefined>;
  readonly childNodes: MockNodeLike[] = [];
  inert = false;
  selectionStart = 0;
  selectionEnd = 0;
  offsetHeight = 44;
  files: MockFileLike[] = [];
  onclick: MockEventListener | null = null;
  protected readonly _env: DomEnvironmentCallbacks;
  protected _value = '';
  protected _checked = false;
  protected _disabled = false;
  protected _open = false;

  constructor(tag: string, env: DomEnvironmentCallbacks) {
    super(1, '');
    this.tagName = tag.toUpperCase();
    this._env = env;
    this.classList = new MockClassList(() => {
      const cls = this.classList.toString();
      if (cls) this._attrs.set('class', cls);
      else this._attrs.delete('class');
    });
    const attrsRef = this._attrs;
    this.dataset = new Proxy<Record<string, string | undefined>>(
      {},
      {
        get(_target, prop): string | undefined {
          if (typeof prop !== 'string') return undefined;
          return attrsRef.get(`data-${camelToKebab(prop)}`);
        },
        set(_target, prop, val: unknown): boolean {
          if (typeof prop !== 'string') return false;
          if (val === undefined) attrsRef.delete(`data-${camelToKebab(prop)}`);
          else attrsRef.set(`data-${camelToKebab(prop)}`, String(val));
          return true;
        },
        deleteProperty(_target, prop): boolean {
          if (typeof prop !== 'string') return false;
          attrsRef.delete(`data-${camelToKebab(prop)}`);
          return true;
        },
        ownKeys(): string[] {
          const out: string[] = [];
          for (const k of attrsRef.keys()) {
            if (k.startsWith('data-')) out.push(kebabToCamel(k.slice(5)));
          }
          return out;
        },
        getOwnPropertyDescriptor(_target, prop): PropertyDescriptor | undefined {
          if (typeof prop !== 'string') return undefined;
          const v = attrsRef.get(`data-${camelToKebab(prop)}`);
          if (v === undefined) return undefined;
          return { configurable: true, enumerable: true, value: v, writable: true };
        }
      }
    );
  }

  get id(): string {
    return this._attrs.get('id') ?? '';
  }

  set id(v: string) {
    if (v) this._attrs.set('id', v);
    else this._attrs.delete('id');
  }

  get className(): string {
    return this._attrs.get('class') ?? '';
  }

  set className(v: string) {
    const str = String(v);
    this.classList.replaceAll(str);
    if (str) this._attrs.set('class', str);
    else this._attrs.delete('class');
  }

  get hidden(): boolean {
    return this._attrs.has('hidden');
  }

  set hidden(v: boolean) {
    if (v) this._attrs.set('hidden', '');
    else this._attrs.delete('hidden');
  }

  get title(): string {
    return this._attrs.get('title') ?? '';
  }

  set title(v: string) {
    this._attrs.set('title', String(v));
  }

  get type(): string {
    return this._attrs.get('type') ?? '';
  }

  set type(v: string) {
    this._attrs.set('type', String(v));
  }

  get name(): string {
    return this._attrs.get('name') ?? '';
  }

  set name(v: string) {
    this._attrs.set('name', String(v));
  }

  get value(): string {
    return this._value;
  }

  set value(v: string) {
    this._value = String(v);
  }

  get checked(): boolean {
    return this._checked;
  }

  set checked(v: boolean) {
    this._checked = Boolean(v);
  }

  get disabled(): boolean {
    return this._disabled;
  }

  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    if (this._disabled) this._attrs.set('disabled', '');
    else this._attrs.delete('disabled');
  }

  get open(): boolean {
    return this._open;
  }

  set open(v: boolean) {
    this._open = Boolean(v);
    if (this._open) this._attrs.set('open', '');
    else this._attrs.delete('open');
  }

  get href(): string {
    return this._attrs.get('href') ?? '';
  }

  set href(v: string) {
    this._attrs.set('href', String(v));
  }

  get download(): string {
    return this._attrs.get('download') ?? '';
  }

  set download(v: string) {
    this._attrs.set('download', String(v));
  }

  get placeholder(): string {
    return this._attrs.get('placeholder') ?? '';
  }

  set placeholder(v: string) {
    this._attrs.set('placeholder', String(v));
  }

  get children(): MockElementLike[] {
    const out: MockElementLike[] = [];
    for (const child of this.childNodes) {
      if (child instanceof MockElement) out.push(child);
    }
    return out;
  }

  get elements(): MockElementLike['elements'] {
    const controls = this.querySelectorAll('input, select, textarea, button');
    const col: MockElementLike['elements'] = {
      length: controls.length,
      namedItem(name: string): MockElementLike | null {
        for (const c of controls) {
          if (c.name === name) return c;
        }
        return null;
      }
    };
    controls.forEach((c, idx) => {
      col[idx] = c;
    });
    return col;
  }

  override get textContent(): string {
    if (this.childNodes.length === 0) return this._text;
    return this.childNodes.map((n) => n.textContent).join('');
  }

  override set textContent(val: string) {
    const str = String(val);
    this.childNodes.length = 0;
    this._text = str;
    if (str) {
      const tn = new MockTextNode(str);
      tn.parentElement = this;
      this.childNodes.push(tn);
    }
  }

  getAttribute(name: string): string | null {
    const lower = name.toLowerCase();
    return this._attrs.has(lower) ? (this._attrs.get(lower) ?? '') : null;
  }

  setAttribute(name: string, value: string): void {
    const lower = name.toLowerCase();
    const str = String(value);
    this._attrs.set(lower, str);
    if (lower === 'class') this.classList.replaceAll(str);
    else if (lower === 'value') this._value = str;
    else if (lower === 'checked') this._checked = true;
    else if (lower === 'disabled') this._disabled = true;
    else if (lower === 'open') this._open = true;
  }

  removeAttribute(name: string): void {
    const lower = name.toLowerCase();
    this._attrs.delete(lower);
    if (lower === 'class') this.classList.replaceAll('');
    else if (lower === 'checked') this._checked = false;
    else if (lower === 'disabled') this._disabled = false;
    else if (lower === 'open') this._open = false;
  }

  hasAttribute(name: string): boolean {
    return this._attrs.has(name.toLowerCase());
  }

  append(...nodes: Array<MockNodeLike | string>): void {
    for (const item of nodes) {
      const node: MockNodeLike = typeof item === 'string' ? new MockTextNode(item) : item;
      node.parentElement = this;
      this.childNodes.push(node);
    }
  }

  replaceChildren(...nodes: Array<MockNodeLike | string>): void {
    for (const child of this.childNodes) {
      child.parentElement = null;
    }
    this.childNodes.length = 0;
    this._text = '';
    this.append(...nodes);
  }

  addEventListener(type: string, fn: MockEventListener): void {
    const list = this._listeners.get(type) ?? [];
    list.push(fn);
    this._listeners.set(type, list);
  }

  removeEventListener(type: string, fn: MockEventListener): void {
    const list = this._listeners.get(type);
    if (!list) return;
    const idx = list.indexOf(fn);
    if (idx >= 0) list.splice(idx, 1);
  }

  dispatchEvent(ev: string | MockEventInit): boolean {
    const eventObj = createEventObject(ev, this);
    let cur: MockElementLike | null = this;
    while (cur) {
      eventObj.currentTarget = cur;
      if (eventObj.type === 'click' && cur.onclick) {
        cur.onclick(eventObj);
      }
      if (cur instanceof MockElement) {
        const listeners = cur._listeners.get(eventObj.type);
        if (listeners) {
          for (const fn of [...listeners]) {
            fn(eventObj);
          }
        }
      }
      if (!eventObj.bubbles) break;
      cur = cur.parentElement;
    }
    if (eventObj.bubbles) {
      const docList = this._env.getDocumentListeners().get(eventObj.type);
      if (docList) {
        for (const fn of [...docList]) {
          fn(eventObj);
        }
      }
    }
    return !eventObj.defaultPrevented;
  }

  click(): void {
    if (this._disabled) return;
    if (this.tagName === 'INPUT' && this.type === 'checkbox') {
      this._checked = !this._checked;
      this.dispatchEvent({ type: 'change', bubbles: true });
    }
    this.dispatchEvent({ type: 'click', bubbles: true });
  }

  focus(): void {
    this._env.setActiveElement(this);
  }

  reset(): void {
    for (const field of this.querySelectorAll('input, textarea, select')) {
      if (field instanceof MockInputElement) {
        field.value = field.getAttribute('value') ?? '';
        field.checked = field.hasAttribute('checked');
      } else if (field instanceof MockTextAreaElement) {
        field.value = '';
      } else if (field instanceof MockSelectElement) {
        const firstOpt = field.querySelector('option');
        field.value = firstOpt ? firstOpt.value : '';
      }
    }
  }

  scrollIntoView(_opts?: unknown): void {
    /* no-op */
  }

  setSelectionRange(start: number, end: number): void {
    this.selectionStart = start;
    this.selectionEnd = end;
  }

  querySelector(selector: string): MockElementLike | null {
    const all = this.querySelectorAll(selector);
    return all[0] ?? null;
  }

  querySelectorAll(selector: string): MockElementLike[] {
    const out: MockElementLike[] = [];
    const walk = (parent: MockElement): void => {
      for (const child of parent.childNodes) {
        if (child instanceof MockElement) {
          if (matchesSelector(child, selector)) out.push(child);
          walk(child);
        }
      }
    };
    walk(this);
    return out;
  }

  protected _makeSameType(): MockElement {
    return createTypedElement(this.tagName.toLowerCase(), this._env);
  }

  override cloneNode(deep = false): MockElement {
    const copy = this._makeSameType();
    for (const [k, v] of this._attrs.entries()) {
      copy.setAttribute(k, v);
    }
    copy._value = this._value;
    copy._checked = this._checked;
    copy._disabled = this._disabled;
    copy._open = this._open;
    if (this.style.width) copy.style.width = this.style.width;
    if (deep) {
      for (const child of this.childNodes) {
        const c = child.cloneNode(true);
        c.parentElement = copy;
        copy.childNodes.push(c);
      }
    }
    return copy;
  }

  get outerHTML(): string {
    const tag = this.tagName.toLowerCase();
    const attrs: string[] = [];
    for (const [k, v] of this._attrs.entries()) {
      if (v === '') attrs.push(k);
      else attrs.push(`${k}="${escapeAttr(v)}"`);
    }
    if (this.style.width && !this._attrs.has('style')) {
      attrs.push(`style="width:${escapeAttr(this.style.width)}"`);
    }
    const openTag = attrs.length ? `<${tag} ${attrs.join(' ')}>` : `<${tag}>`;
    if (VOID_TAGS.has(tag)) return openTag;
    const rawBody =
      tag === 'script' || tag === 'style'
        ? this.textContent
        : this.childNodes
            .map((child) =>
              child instanceof MockElement ? child.outerHTML : escapeText(child.textContent)
            )
            .join('');
    return `${openTag}${rawBody}</${tag}>`;
  }
}

class MockButtonElement extends MockElement {
  constructor(env: DomEnvironmentCallbacks) { super('button', env); }
}
class MockInputElement extends MockElement {
  constructor(env: DomEnvironmentCallbacks) { super('input', env); }
}
class MockSelectElement extends MockElement {
  private _unmatched = false;
  constructor(env: DomEnvironmentCallbacks) { super('select', env); }
  override get value(): string {
    if (this._unmatched) return '';
    if (this._value) return this._value;
    const firstOpt = this.querySelector('option');
    return firstOpt ? firstOpt.value : '';
  }
  override set value(v: string) {
    const next = String(v);
    const opts = this.querySelectorAll('option');
    if (opts.length > 0 && !opts.some((o) => o.value === next)) {
      this._value = '';
      this._unmatched = true;
    } else {
      this._value = next;
      this._unmatched = false;
    }
  }
  override replaceChildren(...nodes: Array<MockNodeLike | string>): void {
    super.replaceChildren(...nodes);
    const firstOpt = this.querySelector('option');
    this._value = firstOpt ? firstOpt.value : '';
    this._unmatched = false;
  }
}
class MockTextAreaElement extends MockElement {
  constructor(env: DomEnvironmentCallbacks) { super('textarea', env); }
}
class MockFormElement extends MockElement {
  constructor(env: DomEnvironmentCallbacks) { super('form', env); }
}
class MockAnchorElement extends MockElement {
  constructor(env: DomEnvironmentCallbacks) { super('a', env); }
}
class MockDetailsElement extends MockElement {
  constructor(env: DomEnvironmentCallbacks) { super('details', env); }
}
class MockOptionElement extends MockElement {
  constructor(env: DomEnvironmentCallbacks) { super('option', env); }
  override get value(): string { return this._value || this.textContent; }
  override set value(v: string) { this._value = String(v); }
}

function createTypedElement(tag: string, env: DomEnvironmentCallbacks): MockElement {
  switch (tag.toLowerCase()) {
    case 'button': return new MockButtonElement(env);
    case 'input': return new MockInputElement(env);
    case 'select': return new MockSelectElement(env);
    case 'textarea': return new MockTextAreaElement(env);
    case 'form': return new MockFormElement(env);
    case 'a': return new MockAnchorElement(env);
    case 'details': return new MockDetailsElement(env);
    case 'option': return new MockOptionElement(env);
    default: return new MockElement(tag, env);
  }
}

function matchesSimpleSelector(node: MockElement, rawSel: string): boolean {
  const sel = rawSel.trim();
  if (!sel) return false;
  if (sel === '*') return true;
  const parts = sel.match(/^[a-zA-Z0-9_-]+|#[a-zA-Z0-9_-]+|\.[a-zA-Z0-9_-]+|:not\(\[[^\]]+\]\)|\[[^\]]+\]/g);
  if (!parts || parts.join('') !== sel) return false;
  for (const part of parts) {
    if (part.startsWith('#')) {
      if (node.id !== part.slice(1)) return false;
    } else if (part.startsWith('.')) {
      if (!node.classList.contains(part.slice(1))) return false;
    } else if (part.startsWith(':not([')) {
      if (matchesSimpleSelector(node, part.slice(5, -1))) return false;
    } else if (part.startsWith('[')) {
      const m = /^\[([a-zA-Z0-9_:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]$/.exec(part);
      if (!m || !m[1]) return false;
      const val = node.getAttribute(m[1]);
      if (val === null) return false;
      const expected = m[2] ?? m[3] ?? m[4];
      if (expected !== undefined && val !== expected) return false;
    } else {
      if (node.tagName.toLowerCase() !== part.toLowerCase()) return false;
    }
  }
  return true;
}

function matchesSelector(node: MockElement, selector: string): boolean {
  for (const branch of selector.split(',')) {
    const trimmed = branch.trim();
    if (!trimmed) continue;
    const tokens = trimmed.split(/\s+/);
    const last = tokens[tokens.length - 1];
    if (!last || !matchesSimpleSelector(node, last)) continue;
    if (tokens.length === 1) return true;
    let cur = node.parentElement;
    let idx = tokens.length - 2;
    while (cur && idx >= 0) {
      const tok = tokens[idx];
      if (tok && cur instanceof MockElement && matchesSimpleSelector(cur, tok)) idx -= 1;
      cur = cur.parentElement;
    }
    if (idx < 0) return true;
  }
  return false;
}

function parseHtmlToTree(html: string, env: DomEnvironmentCallbacks): {
  root: MockElement;
  body: MockElement;
} {
  const root = createTypedElement('html', env);
  const stack: MockElement[] = [];
  let body: MockElement | null = null;
  let i = 0;
  const n = html.length;

  const parseAttrs = (raw: string, el: MockElement): void => {
    const re = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(raw)) !== null) {
      const attrName = m[1];
      if (!attrName) continue;
      el.setAttribute(attrName, decodeEntities(m[2] ?? m[3] ?? m[4] ?? ''));
    }
  };

  while (i < n) {
    const lt = html.indexOf('<', i);
    if (lt < 0) {
      const top = stack[stack.length - 1];
      if (top && i < n) top.append(decodeEntities(html.slice(i)));
      break;
    }
    if (lt > i) {
      const top = stack[stack.length - 1];
      if (top) top.append(decodeEntities(html.slice(i, lt)));
    }
    if (html.startsWith('<!--', lt)) {
      const endComment = html.indexOf('-->', lt + 4);
      i = endComment < 0 ? n : endComment + 3;
      continue;
    }
    if (html.startsWith('<!', lt)) {
      const gt = html.indexOf('>', lt + 2);
      i = gt < 0 ? n : gt + 1;
      continue;
    }
    const gt = html.indexOf('>', lt + 1);
    if (gt < 0) break;
    const inner = html.slice(lt + 1, gt).trim();
    i = gt + 1;

    if (inner.startsWith('/')) {
      const closeTag = inner.slice(1).trim().toLowerCase();
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k]?.tagName.toLowerCase() === closeTag) {
          stack.length = k;
          break;
        }
      }
      continue;
    }

    const selfClosing = inner.endsWith('/');
    const cleaned = selfClosing ? inner.slice(0, -1).trim() : inner;
    const sp = cleaned.search(/\s/);
    const tag = (sp < 0 ? cleaned : cleaned.slice(0, sp)).toLowerCase();
    const attrStr = sp < 0 ? '' : cleaned.slice(sp + 1);

    if (tag === 'html') {
      parseAttrs(attrStr, root);
      stack.push(root);
      continue;
    }

    const node = createTypedElement(tag, env);
    parseAttrs(attrStr, node);
    (stack[stack.length - 1] ?? root).append(node);
    if (tag === 'body') body = node;

    if (tag === 'script' || tag === 'style') {
      const endTag = `</${tag}>`;
      const endIdx = html.toLowerCase().indexOf(endTag, i);
      if (endIdx >= 0) {
        if (tag === 'script' && node.id === 'embedded-user-state') {
          node.textContent = html.slice(i, endIdx);
        }
        i = endIdx + endTag.length;
      }
      continue;
    }

    if (!selfClosing && !VOID_TAGS.has(tag)) stack.push(node);
  }

  return { root, body: body ?? createTypedElement('body', env) };
}

function createMockIdbController(enabled: boolean): MockIdbController {
  const stores = new Map<string, Map<string, unknown>>();
  return {
    enabled,
    failNextWrite: false,
    abortNextWrite: false,
    stores,
    seedRecord(record: unknown): void {
      let map = stores.get('records');
      if (!map) {
        map = new Map<string, unknown>();
        stores.set('records', map);
      }
      if (record && typeof record === 'object' && 'key' in record) {
        map.set(String((record as { key: unknown }).key), structuredClone(record));
      }
    },
    getAllRecords(): unknown[] {
      const map = stores.get('records');
      return map ? Array.from(map.values()).map((v) => structuredClone(v)) : [];
    },
    deleteKey(key: string): void {
      stores.get('records')?.delete(key);
    }
  };
}

function createMockStorageController(enabled: boolean): MockStorageController {
  return { enabled, failNextSet: false, store: new Map<string, string>() };
}

function buildIdbFactory(ctrl: MockIdbController): unknown {
  return {
    open(_name: string, _version?: number): unknown {
      const req: {
        result: unknown;
        error: Error | null;
        onupgradeneeded: (() => void) | null;
        onsuccess: (() => void) | null;
        onerror: (() => void) | null;
        onblocked: (() => void) | null;
      } = { result: null, error: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null };

      queueMicrotask(() => {
        if (!ctrl.enabled) {
          req.error = new Error('IndexedDB disabled');
          req.onerror?.();
          return;
        }
        const dbObj = {
          onversionchange: null as (() => void) | null,
          onclose: null as (() => void) | null,
          objectStoreNames: { contains: (storeName: string) => ctrl.stores.has(storeName) },
          createObjectStore(storeName: string): void {
            if (!ctrl.stores.has(storeName)) ctrl.stores.set(storeName, new Map<string, unknown>());
          },
          close(): void { /* no-op */ },
          transaction(storeName: string, mode: string): unknown {
            const backing = ctrl.stores.get(storeName) ?? new Map<string, unknown>();
            ctrl.stores.set(storeName, backing);
            const staged = new Map<string, unknown>(backing);
            let aborted = false;
            const pendingOps: Array<() => void> = [];

            const tx: {
              error: Error | null;
              oncomplete: (() => void) | null;
              onabort: (() => void) | null;
              onerror: (() => void) | null;
              abort(): void;
              objectStore(name: string): unknown;
            } = {
              error: null,
              oncomplete: null,
              onabort: null,
              onerror: null,
              abort(): void { aborted = true; },
              objectStore(_name: string): unknown {
                return {
                  getAll(): unknown {
                    const opReq: { result: unknown; error: Error | null; onsuccess: (() => void) | null } = {
                      result: null, error: null, onsuccess: null
                    };
                    pendingOps.push(() => {
                      opReq.result = Array.from(backing.values()).map((v) => structuredClone(v));
                      opReq.onsuccess?.();
                    });
                    return opReq;
                  },
                  get(key: string): unknown {
                    const opReq: { result: unknown; error: Error | null; onsuccess: (() => void) | null } = {
                      result: undefined, error: null, onsuccess: null
                    };
                    pendingOps.push(() => {
                      const val = staged.get(key);
                      opReq.result = val === undefined ? undefined : structuredClone(val);
                      opReq.onsuccess?.();
                    });
                    return opReq;
                  },
                  put(val: unknown): void {
                    if (val && typeof val === 'object' && 'key' in val) {
                      staged.set(String((val as { key: unknown }).key), structuredClone(val));
                    }
                  }
                };
              }
            };

            queueMicrotask(() => {
              if (!ctrl.enabled) {
                tx.error = new Error('IndexedDB unavailable');
                tx.onerror?.();
                return;
              }
              if (mode === 'readwrite' && (ctrl.failNextWrite || ctrl.abortNextWrite)) {
                const wasAbort = ctrl.abortNextWrite;
                ctrl.failNextWrite = false;
                ctrl.abortNextWrite = false;
                tx.error = new Error(wasAbort ? 'Transaction aborted' : 'Write failed');
                if (wasAbort) tx.onabort?.();
                else tx.onerror?.();
                return;
              }
              for (const op of pendingOps) {
                if (aborted) break;
                op();
              }
              if (aborted) {
                tx.error = new Error('Transaction aborted');
                tx.onabort?.();
                return;
              }
              if (mode === 'readwrite') {
                backing.clear();
                for (const [k, v] of staged.entries()) backing.set(k, v);
              }
              tx.oncomplete?.();
            });

            return tx;
          }
        };

        req.result = dbObj;
        if (!ctrl.stores.has('records')) req.onupgradeneeded?.();
        req.onsuccess?.();
      });

      return req;
    }
  };
}

function buildLocalStorageProxy(ctrl: MockStorageController): Storage {
  return {
    get length(): number {
      if (!ctrl.enabled) throw new Error('localStorage unavailable');
      return ctrl.store.size;
    },
    clear(): void {
      if (!ctrl.enabled) throw new Error('localStorage unavailable');
      ctrl.store.clear();
    },
    getItem(key: string): string | null {
      if (!ctrl.enabled) throw new Error('localStorage unavailable');
      return ctrl.store.get(key) ?? null;
    },
    key(index: number): string | null {
      if (!ctrl.enabled) throw new Error('localStorage unavailable');
      return Array.from(ctrl.store.keys())[index] ?? null;
    },
    removeItem(key: string): void {
      if (!ctrl.enabled) throw new Error('localStorage unavailable');
      ctrl.store.delete(key);
    },
    setItem(key: string, value: string): void {
      if (!ctrl.enabled || ctrl.failNextSet) {
        ctrl.failNextSet = false;
        throw new Error('localStorage quota/unavailable');
      }
      ctrl.store.set(key, String(value));
    }
  };
}

function createSandbox(opts: SandboxOptions = {}): SandboxHandle {
  const idb = opts.sharedIdb ?? createMockIdbController(opts.idbEnabled ?? true);
  const ls = opts.sharedStorage ?? createMockStorageController(opts.lsEnabled ?? true);
  const docListeners = new Map<string, MockEventListener[]>();
  const winListeners = new Map<string, MockEventListener[]>();
  const blobs = new Map<string, { readonly text: string; readonly type: string }>();
  const revokedUrls: string[] = [];
  let blobSeq = 0;

  let activeEl: MockElementLike | null = null;
  const envCallbacks: DomEnvironmentCallbacks = {
    setActiveElement(el: MockElementLike | null): void { activeEl = el; },
    getDocumentListeners(): Map<string, MockEventListener[]> { return docListeners; }
  };

  const { root, body } = parseHtmlToTree(distHtml, envCallbacks);
  if (opts.embeddedSnapshot !== undefined) {
    const emb = root.querySelector('#embedded-user-state');
    if (emb) emb.textContent = opts.embeddedSnapshot;
  }

  interface TimerTask { readonly id: number; readonly fn: () => void; readonly delay: number; }
  let nextTimerId = 1;
  const timers = new Map<number, TimerTask>();
  const mockSetTimeout = (fn: () => void, delay = 0): number => {
    const id = nextTimerId++;
    timers.set(id, { id, fn, delay });
    return id;
  };
  const mockClearTimeout = (id: number | undefined): void => {
    if (id !== undefined) timers.delete(id);
  };

  const mockDoc = {
    title: 'XAT 2027 · XLRI BM Playbook',
    visibilityState: 'visible' as 'visible' | 'hidden',
    get activeElement(): MockElementLike | null { return activeEl; },
    documentElement: root,
    body,
    getElementById: (id: string): MockElementLike | null => root.querySelector(`#${id}`),
    querySelector: (selector: string): MockElementLike | null => root.querySelector(selector),
    querySelectorAll: (selector: string): MockElementLike[] => root.querySelectorAll(selector),
    createElement: (tag: string): MockElement => createTypedElement(tag, envCallbacks),
    createTextNode: (text: string): MockTextNode => new MockTextNode(text),
    addEventListener(type: string, fn: MockEventListener): void {
      const list = docListeners.get(type) ?? [];
      list.push(fn);
      docListeners.set(type, list);
    },
    removeEventListener(type: string, fn: MockEventListener): void {
      const list = docListeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatchEvent(ev: string | MockEventInit): boolean {
      const eventObj = createEventObject(ev, mockDoc);
      for (const fn of [...(docListeners.get(eventObj.type) ?? [])]) fn(eventObj);
      return !eventObj.defaultPrevented;
    }
  };

  const mockWin = {
    confirmResult: true,
    confirmCalls: [] as string[],
    printCalls: 0,
    confirm(message: string): boolean {
      mockWin.confirmCalls.push(message);
      return mockWin.confirmResult;
    },
    print(): void { mockWin.printCalls += 1; },
    scrollTo(_opts?: unknown): void { /* no-op */ },
    addEventListener(type: string, fn: MockEventListener): void {
      const list = winListeners.get(type) ?? [];
      list.push(fn);
      winListeners.set(type, list);
    },
    removeEventListener(type: string, fn: MockEventListener): void {
      const list = winListeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatchEvent(ev: string | MockEventInit): boolean {
      const eventObj = createEventObject(ev, mockWin);
      for (const fn of [...(winListeners.get(eventObj.type) ?? [])]) fn(eventObj);
      return !eventObj.defaultPrevented;
    }
  };

  class MockFormData {
    private readonly _entries = new Map<string, string>();
    constructor(form: MockFormElement) {
      for (const ctrl of form.querySelectorAll('input, textarea, select')) {
        if (ctrl.name) this._entries.set(ctrl.name, ctrl.value);
      }
    }
    get(name: string): string | null { return this._entries.get(name) ?? null; }
  }

  class MockBlob {
    readonly _text: string;
    readonly type: string;
    constructor(parts: string[], options?: { type?: string }) {
      this._text = parts.join('');
      this.type = options?.type ?? '';
    }
  }

  const MockURL = {
    createObjectURL(blob: MockBlob): string {
      const url = `blob:mock/${++blobSeq}`;
      blobs.set(url, { text: blob._text, type: blob.type });
      return url;
    },
    revokeObjectURL(url: string): void { revokedUrls.push(url); }
  };

  const sandboxGlobals: Record<string, unknown> = {
    console: { log: () => undefined, warn: () => undefined, error: () => undefined },
    setTimeout: mockSetTimeout,
    clearTimeout: mockClearTimeout,
    queueMicrotask,
    structuredClone,
    crypto: globalThis.crypto,
    document: mockDoc,
    window: mockWin,
    localStorage: buildLocalStorageProxy(ls),
    indexedDB: buildIdbFactory(idb),
    Element: MockElement,
    HTMLElement: MockElement,
    HTMLButtonElement: MockButtonElement,
    HTMLInputElement: MockInputElement,
    HTMLSelectElement: MockSelectElement,
    HTMLTextAreaElement: MockTextAreaElement,
    HTMLFormElement: MockFormElement,
    HTMLAnchorElement: MockAnchorElement,
    HTMLDetailsElement: MockDetailsElement,
    HTMLOptionElement: MockOptionElement,
    FormData: MockFormData,
    Blob: MockBlob,
    URL: MockURL
  };
  sandboxGlobals.globalThis = sandboxGlobals;
  sandboxGlobals.self = sandboxGlobals;

  const ctx = vm.createContext(sandboxGlobals);
  compiledHarness.runInContext(ctx);

  const bridge = sandboxGlobals.__PLAYBOOK__ as PlaybookTestBridge | undefined;
  if (!bridge) throw new Error('Harness failed to mount globalThis.__PLAYBOOK__');

  const tick = async (): Promise<void> => {
    for (let k = 0; k < 6; k++) await Promise.resolve();
  };

  const flushTimers = async (maxSteps = 40): Promise<void> => {
    for (let step = 0; step < maxSteps; step++) {
      await tick();
      if (timers.size === 0) break;
      const all = Array.from(timers.values()).sort((a, b) => a.delay - b.delay || a.id - b.id);
      const next = all[0];
      if (!next) break;
      timers.delete(next.id);
      next.fn();
      await tick();
    }
  };

  return {
    PB: bridge,
    idb,
    ls,
    document: mockDoc,
    window: mockWin,
    blobs,
    revokedUrls,
    getEl(id: string): MockElementLike {
      const node = mockDoc.getElementById(id);
      if (!node) throw new Error(`Mock DOM element not found: #${id}`);
      return node;
    },
    qsa: (selector: string): MockElementLike[] => mockDoc.querySelectorAll(selector),
    qs: (selector: string): MockElementLike | null => mockDoc.querySelector(selector),
    flushTimers,
    tick
  };
}

interface TestEntry { readonly name: string; readonly fn: () => void | Promise<void>; }
const suite: TestEntry[] = [];
const register: RegisterSuiteFn[] = [
  registerSuite1,
  registerSuite2,
  registerSuite3,
  registerSuite4,
  registerSuite5,
  registerSuite6
];
for (const reg of register) {
  reg({
    test(name, fn) { suite.push({ name, fn }); },
    assert,
    distHtml,
    createSandbox
  });
}

let filterStr = '';
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i];
  if (!arg) continue;
  if (arg === '--filter' && i + 1 < argv.length) filterStr = argv[++i] ?? '';
  else if (arg.startsWith('--filter=')) filterStr = arg.slice(9);
  else if (!arg.startsWith('-')) filterStr = arg;
}

const filterNeedle = filterStr.trim().toLowerCase();
const selected = filterNeedle
  ? suite.filter((item) => item.name.toLowerCase().includes(filterNeedle))
  : suite;

if (selected.length === 0) {
  console.error(`No behavioral tests matched filter: ${filterStr}`);
  process.exit(1);
}

let passed = 0;
const failures: Array<{ name: string; err: unknown; ms: number }> = [];
const tStartAll = performance.now();
for (const { name, fn } of selected) {
  const t0 = performance.now();
  try {
    await fn();
    passed += 1;
  } catch (err: unknown) {
    failures.push({ name, err, ms: performance.now() - t0 });
  }
}
const totalMs = Math.round(performance.now() - tStartAll);

if (failures.length > 0) {
  for (const { name, err, ms } of failures) {
    const stack = err && typeof err === 'object' && 'stack' in err ? String(err.stack) : String(err);
    console.error(`\nFAIL [${Math.round(ms)}ms]: ${name}\n${stack}`);
  }
  console.error(`\nBehavioral TS tests failed: ${passed}/${selected.length} passed (${failures.length} failed, ${totalMs}ms)`);
  process.exit(1);
}

console.log(`Behavioral TS tests passed: ${passed}/${selected.length}${filterNeedle ? ` (filter: "${filterStr}")` : ''} (${totalMs}ms)`);
