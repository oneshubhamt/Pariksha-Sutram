/* =========================================================================
 * XAT 2027 · 170m SECTION-ORDER SWITCHER & INTERACTIVE CLOCK VIEW
 * ========================================================================= */
import { ACCENT_DOT_CLASS } from '../../../ts/01-constants';
import { isOneOf } from '../../../ts/02a-utils-pure';
import { byIdOrNull, el, queryAllAs } from '../../../ts/02b-dom';
import type {
  ExamPackViewContext,
  ExamPackViewController,
  PlaybookState,
  XatOrderMode,
  XatPlanBindingKey
} from '../../../ts/types/index';
import { isXatOrderMode, XAT_ORDERS } from './strategy';

const XAT_PLAN_KEYS: readonly XatPlanBindingKey[] = Object.freeze([
  'modeShort',
  'label',
  'orderSummary',
  'winValr',
  'winDm',
  'winQadi'
]);

export function createXatPackView({
  storage,
  checklist,
  showToast
}: ExamPackViewContext): ExamPackViewController {
  function renderOrder(orderKey: unknown): void {
    const key: XatOrderMode = isXatOrderMode(orderKey) ? orderKey : 'default';
    const cfg = XAT_ORDERS[key];

    queryAllAs(document, '.xat-order-btn', HTMLButtonElement).forEach((btn) => {
      const isSelected = btn.dataset.xatOrder === key;
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.classList.toggle('bg-ink', isSelected);
      btn.classList.toggle('dark:bg-darkInk', isSelected);
      btn.classList.toggle('text-canvas', isSelected);
      btn.classList.toggle('dark:text-darkCanvas', isSelected);
      btn.classList.toggle('shadow-sm', isSelected);
      btn.classList.toggle('text-muted', !isSelected);
      btn.classList.toggle('dark:text-darkMuted', !isSelected);
    });

    document.querySelectorAll('.xat-mode-label').forEach((node) => {
      node.textContent = cfg.label;
    });

    queryAllAs(document, '[data-xat-plan]', HTMLElement).forEach((node) => {
      const planKey = node.dataset.xatPlan;
      if (isOneOf(XAT_PLAN_KEYS, planKey)) {
        node.textContent = cfg[planKey];
      }
    });

    const bar = byIdOrNull('xat-master-bar');
    const readout = byIdOrNull('xat-timeline-readout');
    if (bar) {
      bar.replaceChildren();
      for (const seg of cfg.segments) {
        const btn = el(
          'button',
          {
            type: 'button',
            dataset: { accent: seg.accent },
            className: `timeline-seg ${seg.classes} font-mono text-[11px] font-semibold flex flex-col items-center justify-center px-1 transition-colors cursor-pointer truncate`,
            onClick: () => {
              if (!readout) return;
              readout.replaceChildren(
                el('span', {
                  className: `w-2 h-2 rounded-full ${ACCENT_DOT_CLASS[seg.accent]} shrink-0`
                }),
                el('span', {
                  className: 'text-ink dark:text-darkInk',
                  text: seg.detail
                })
              );
            }
          },
          el('span', { className: 'truncate max-w-full', text: seg.label }),
          el('span', { className: 'text-[9px] opacity-85', text: `${seg.start}–${seg.end}m` })
        );
        btn.style.width = `${(((seg.end - seg.start) / 170) * 100).toFixed(2)}%`;
        bar.append(btn);
      }
    }

    if (readout) {
      readout.replaceChildren(
        el('span', { className: 'w-2 h-2 rounded-full bg-ink/40 dark:bg-darkInk/40 shrink-0' }),
        el('span', {
          text: 'Tap a phase on the 170-minute bar to inspect its checkpoint and move-on rule.'
        })
      );
    }
  }

  function render(state: PlaybookState): void {
    renderOrder(state.xatOrder);
  }

  function bind(): void {
    queryAllAs(document, '.xat-order-btn', HTMLButtonElement).forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.xatOrder;
        if (!isXatOrderMode(next)) return;
        storage.setRecord('pref:xatOrder', next);
        renderOrder(next);
        checklist.render();
        showToast(XAT_ORDERS[next].toast);
      });
    });
  }

  return Object.freeze({ render, bind });
}
