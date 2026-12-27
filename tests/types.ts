/* =========================================================================
 * SHARED STRICT TYPES & MOCK CONTRACTS FOR BEHAVIORAL TEST SUITES
 * ========================================================================= */
import type { PlaybookTestBridge } from './harness-entry.ts';

export interface MockStyleLike {
  readonly _props: Map<string, string>;
  width: string;
  setProperty(name: string, value: string): void;
  getPropertyValue(name: string): string;
  removeProperty(name: string): string;
}

export interface MockClassListLike {
  readonly _set: Set<string>;
  add(...tokens: string[]): void;
  remove(...tokens: string[]): void;
  toggle(token: string, force?: boolean): boolean;
  contains(token: string): boolean;
}

export interface MockEventInit {
  type: string;
  bubbles?: boolean;
  key?: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  persisted?: boolean;
  target?: unknown;
}

export interface MockEventObject {
  readonly type: string;
  readonly bubbles: boolean;
  readonly key: string;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly persisted: boolean;
  target: unknown;
  currentTarget: unknown;
  defaultPrevented: boolean;
  returnValue: string;
  preventDefault(): void;
  stopPropagation(): void;
}

export type MockEventListener = (event: MockEventObject) => void | Promise<void>;

export interface MockFileLike {
  readonly name: string;
  text(): Promise<string>;
}

export interface MockNodeLike {
  readonly nodeType: number;
  parentElement: MockElementLike | null;
  textContent: string;
  cloneNode(deep?: boolean): MockNodeLike;
}

export interface MockElementLike extends MockNodeLike {
  readonly tagName: string;
  id: string;
  className: string;
  hidden: boolean;
  inert: boolean;
  title: string;
  type: string;
  name: string;
  value: string;
  checked: boolean;
  disabled: boolean;
  open: boolean;
  href: string;
  download: string;
  placeholder: string;
  selectionStart: number;
  selectionEnd: number;
  offsetHeight: number;
  files: MockFileLike[];
  readonly style: MockStyleLike;
  readonly classList: MockClassListLike;
  readonly dataset: Record<string, string | undefined>;
  readonly children: MockElementLike[];
  readonly childNodes: MockNodeLike[];
  readonly elements: {
    namedItem(name: string): MockElementLike | null;
    [index: number]: MockElementLike | undefined;
    readonly length: number;
  };
  onclick: MockEventListener | null;
  readonly outerHTML: string;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  hasAttribute(name: string): boolean;
  append(...nodes: Array<MockNodeLike | string>): void;
  replaceChildren(...nodes: Array<MockNodeLike | string>): void;
  querySelector(selector: string): MockElementLike | null;
  querySelectorAll(selector: string): MockElementLike[];
  addEventListener(type: string, fn: MockEventListener): void;
  removeEventListener(type: string, fn: MockEventListener): void;
  dispatchEvent(ev: string | MockEventInit): boolean;
  click(): void;
  focus(): void;
  reset(): void;
  scrollIntoView(opts?: unknown): void;
  setSelectionRange(start: number, end: number): void;
  cloneNode(deep?: boolean): MockElementLike;
}

export interface MockIdbController {
  enabled: boolean;
  failNextWrite: boolean;
  abortNextWrite: boolean;
  readonly stores: Map<string, Map<string, unknown>>;
  seedRecord(record: unknown): void;
  getAllRecords(): unknown[];
  deleteKey(key: string): void;
}

export interface MockStorageController {
  enabled: boolean;
  failNextSet: boolean;
  readonly store: Map<string, string>;
}

export interface SandboxOptions {
  readonly idbEnabled?: boolean;
  readonly lsEnabled?: boolean;
  readonly embeddedSnapshot?: string;
  readonly sharedIdb?: MockIdbController;
  readonly sharedStorage?: MockStorageController;
}

export interface SandboxHandle {
  readonly PB: PlaybookTestBridge;
  readonly idb: MockIdbController;
  readonly ls: MockStorageController;
  readonly document: {
    title: string;
    visibilityState: 'visible' | 'hidden';
    activeElement: MockElementLike | null;
    readonly documentElement: MockElementLike;
    readonly body: MockElementLike;
    getElementById(id: string): MockElementLike | null;
    querySelector(selector: string): MockElementLike | null;
    querySelectorAll(selector: string): MockElementLike[];
    dispatchEvent(ev: string | MockEventInit): boolean;
  };
  readonly window: {
    confirmResult: boolean;
    confirmCalls: string[];
    printCalls: number;
    dispatchEvent(ev: string | MockEventInit): boolean;
  };
  readonly blobs: Map<string, { readonly text: string; readonly type: string }>;
  readonly revokedUrls: string[];
  getEl(id: string): MockElementLike;
  qsa(selector: string): MockElementLike[];
  qs(selector: string): MockElementLike | null;
  flushTimers(maxSteps?: number): Promise<void>;
  tick(): Promise<void>;
}

export interface TestAssert {
  equal<T>(actual: unknown, expected: T, message?: string | Error): void;
  notEqual(actual: unknown, expected: unknown, message?: string | Error): void;
  ok(value: unknown, message?: string | Error): void;
  deepEqual<T>(actual: unknown, expected: T, message?: string | Error): void;
  match(value: string, regExp: RegExp, message?: string | Error): void;
  throws(fn: () => unknown, message?: string | Error): void;
  throws(
    fn: () => unknown,
    error: RegExp | ((err: unknown) => boolean) | Error,
    message?: string | Error
  ): void;
  fail(message?: string | Error): never;
}

export interface SuiteContext {
  readonly test: (name: string, fn: () => void | Promise<void>) => void;
  readonly assert: TestAssert;
  readonly distHtml: string;
  readonly createSandbox: (opts?: SandboxOptions) => SandboxHandle;
}

export type RegisterSuiteFn = (ctx: SuiteContext) => void;

export function must<T>(value: T | null | undefined, label = 'Expected non-null value'): T {
  if (value === null || value === undefined) {
    throw new Error(label);
  }
  return value;
}
