/* =========================================================================
 * 02B. RUNTIME-CHECKED DOM & FORM HELPERS
 * ========================================================================= */
import type { DomChild, ElProps } from './types/index';

export function byIdOrNull<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = byIdOrNull<T>(id);
  if (!node) throw new Error(`Missing required DOM element: #${id}`);
  return node;
}

function byIdAs<T extends HTMLElement>(
  id: string,
  ctor: abstract new () => T,
  expectedTag: string
): T {
  const node = byId(id);
  if (!(node instanceof ctor)) {
    throw new TypeError(`DOM element #${id} expected <${expectedTag}>, got <${node.tagName.toLowerCase()}>`);
  }
  return node;
}

export const bySelect = (id: string): HTMLSelectElement =>
  byIdAs(id, HTMLSelectElement, 'select');

export const byButton = (id: string): HTMLButtonElement =>
  byIdAs(id, HTMLButtonElement, 'button');

export const byForm = (id: string): HTMLFormElement =>
  byIdAs(id, HTMLFormElement, 'form');

export const byAnchor = (id: string): HTMLAnchorElement =>
  byIdAs(id, HTMLAnchorElement, 'a');

export function queryAllAs<T extends Element>(
  root: ParentNode,
  selector: string,
  ctor: abstract new () => T
): T[] {
  const out: T[] = [];
  root.querySelectorAll(selector).forEach((node) => {
    if (node instanceof ctor) out.push(node);
  });
  return out;
}

export function queryOneAs<T extends Element>(
  root: ParentNode,
  selector: string,
  ctor: abstract new () => T
): T | null {
  const node = root.querySelector(selector);
  return node instanceof ctor ? node : null;
}

export function setTextById(id: string, text: string): void {
  const node = byIdOrNull(id);
  if (node) node.textContent = text;
}

export type FormFieldElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export function getFormField(form: HTMLFormElement, name: string): FormFieldElement | null {
  const item = form.elements.namedItem(name);
  if (
    item instanceof HTMLInputElement ||
    item instanceof HTMLTextAreaElement ||
    item instanceof HTMLSelectElement
  ) {
    return item;
  }
  return null;
}

export function setFormFieldValue(form: HTMLFormElement, name: string, value: string): void {
  const field = getFormField(form, name);
  if (field) field.value = value;
}

export function readFormString(formData: FormData, name: string): string {
  const raw = formData.get(name);
  return typeof raw === 'string' ? raw : '';
}

export function createOption(value: string, label: string): HTMLOptionElement {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = label;
  return option;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: ElProps,
  ...children: DomChild[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props) {
    if (props.className !== undefined) node.className = props.className;
    if (props.id !== undefined) node.id = props.id;
    if (props.text !== undefined) node.textContent = props.text;
    if (props.title !== undefined) node.title = props.title;
    if (props.hidden !== undefined) node.hidden = props.hidden;
    if (props.type !== undefined) {
      if (node instanceof HTMLInputElement) {
        node.type = props.type;
      } else if (
        node instanceof HTMLButtonElement &&
        (props.type === 'button' || props.type === 'submit' || props.type === 'reset')
      ) {
        node.type = props.type;
      }
    }
    if (props.disabled !== undefined && (node instanceof HTMLButtonElement || node instanceof HTMLInputElement)) {
      node.disabled = props.disabled;
    }
    if (props.checked !== undefined && node instanceof HTMLInputElement) {
      node.checked = props.checked;
    }
    if (
      props.value !== undefined &&
      (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement)
    ) {
      node.value = props.value;
    }
    if (props.attrs) {
      for (const [k, v] of Object.entries(props.attrs)) {
        node.setAttribute(k, v);
      }
    }
    if (props.dataset) {
      for (const [k, v] of Object.entries(props.dataset)) {
        node.dataset[k] = v;
      }
    }
    const host: HTMLElement = node;
    if (props.onClick) host.addEventListener('click', props.onClick);
    if (props.onChange) host.addEventListener('change', props.onChange);
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === 'number' ? String(child) : child);
  }
  return node;
}
