/* =========================================================================
 * CAT 99+ STRATEGY RENDERING & 3-MODE VARC CLOCK TOGGLE VIEW
 * ========================================================================= */
import { ACCENT_DOT_CLASS } from '../../../ts/01-constants';
import { isOneOf } from '../../../ts/02a-utils-pure';
import { byIdOrNull, el, queryAllAs } from '../../../ts/02b-dom';
import type {
  AccentKey,
  CatBarDetailSegment,
  CatBarSegment,
  CatFixedBarSection,
  CatPlanBindingKey,
  CatPlanValues,
  CatVarcMode,
  ExamPackViewContext,
  ExamPackViewController,
  PlaybookState
} from '../../../ts/types/index';
import {
  CAT_FIXED_BARS,
  CAT_ORDERS,
  catPlanValues,
  catScenarioValues,
  isCatVarcMode
} from './strategy';

const FIXED_SECTIONS: readonly CatFixedBarSection[] = Object.freeze([
  'dilr',
  'qa',
  'first',
  'second'
]);

const QUICK_KEYS: readonly string[] = Object.freeze(['quick', 'dilrQuick', 'qaQuick']);
const CAT_ACCENTS: readonly AccentKey[] = Object.freeze(['varc', 'dilr', 'qa', 'ink']);

function hasCaptionAndRule(seg: CatBarSegment): seg is CatBarDetailSegment {
  return 'caption' in seg && 'rule' in seg;
}

function isCatPlanBindingKey(
  key: string | undefined,
  values: CatPlanValues
): key is CatPlanBindingKey {
  return typeof key === 'string' && Object.hasOwn(values, key);
}

export function createCatPackView({
  storage,
  checklist,
  showToast
}: ExamPackViewContext): ExamPackViewController {
  function renderPlan(mode: CatVarcMode): void {
    const values = catPlanValues(mode);

    queryAllAs(document, '[data-fixed-segment]', HTMLElement).forEach((node) => {
      const spec = node.dataset.fixedSegment;
      if (!spec) return;
      const [section, indexStr] = spec.split(':');
      if (!isOneOf(FIXED_SECTIONS, section) || indexStr === undefined) return;
      const seg = CAT_FIXED_BARS[section][Number(indexStr)];
      if (!seg) return;
      const time = `${seg.start}–${seg.end}m`;
      node.style.width = `${(seg.end - seg.start) * 2.5}%`;
      const label = node.querySelector('[data-clock-label]');
      const clock = node.querySelector('[data-clock-time]');
      if (label) label.textContent = seg.label;
      if (clock) clock.textContent = time;
      if (node.dataset.accent && hasCaptionAndRule(seg)) {
        node.setAttribute(
          'data-timeline-detail',
          `${section.toUpperCase()} | ${time}: ${seg.caption} ${seg.rule}`
        );
      }
    });

    queryAllAs(document, '[data-plan]', HTMLElement).forEach((node) => {
      const key = node.dataset.plan;
      if (!isCatPlanBindingKey(key, values)) return;
      const value = values[key];
      if (!QUICK_KEYS.includes(key)) {
        node.textContent = value;
        return;
      }
      const parts =
        key === 'quick'
          ? CAT_ORDERS[mode].segments.map((seg) => `${seg.time} ${seg.label}`)
          : value.split(' · ');
      node.replaceChildren(
        ...parts.map((part, i) => {
          const space = part.indexOf(' ');
          const phase = el(
            'span',
            { attrs: { 'data-quick-phase': '' } },
            el('span', {
              attrs: { 'data-quick-time': '' },
              text: space >= 0 ? part.slice(0, space) : part
            }),
            space >= 0 ? part.slice(space) : ''
          );
          if (i < parts.length - 1) {
            phase.append(
              el('span', {
                attrs: { 'data-quick-separator': '', 'aria-hidden': 'true' },
                text: ' · '
              })
            );
          }
          return phase;
        })
      );
    });

    const table = byIdOrNull('cat-scenario-rows');
    if (table) {
      table.replaceChildren();
      const labels = ['Scenario', 'VARC', 'DILR', 'QA', 'Total', 'Response'] as const;
      for (const item of catScenarioValues(mode)) {
        const cells = [
          item.label,
          String(item.varc),
          String(item.dilr),
          String(item.qa),
          String(item.total),
          item.action
        ] as const;
        const tr = el(
          'tr',
          {
            className: 'border-t border-hairline dark:border-darkHairline',
            attrs: { role: 'row' }
          },
          ...cells.map((cell, idx) =>
            el(
              'td',
              {
                className: 'px-2.5 py-2 align-top',
                attrs: { role: 'cell', 'data-cell-label': labels[idx] ?? '' }
              },
              el('div', { attrs: { 'data-cell-value': '' }, text: cell })
            )
          )
        );
        table.append(tr);
      }
    }
  }

  function renderOrder(orderKey: unknown): void {
    const key: CatVarcMode = isCatVarcMode(orderKey) ? orderKey : 'standard';
    const config = CAT_ORDERS[key];
    renderPlan(key);

    queryAllAs(document, '.varc-order-btn', HTMLButtonElement).forEach((btn) => {
      const isSelected = btn.dataset.varcOrder === key;
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.classList.toggle('bg-varc', isSelected);
      btn.classList.toggle('text-white', isSelected);
      btn.classList.toggle('shadow-sm', isSelected);
      btn.classList.toggle('text-muted', !isSelected);
      btn.classList.toggle('dark:text-darkMuted', !isSelected);
    });

    document.querySelectorAll('.varc-mode-label').forEach((node) => {
      node.textContent = config.label;
    });

    const overviewBar = byIdOrNull('overview-varc-bar');
    if (overviewBar) {
      overviewBar.replaceChildren(
        ...config.segments.map((seg) => {
          const btn = el(
            'button',
            {
              type: 'button',
              dataset: { accent: 'varc' },
              attrs: { 'data-timeline-detail': seg.detail },
              className: `timeline-seg ${seg.classes} font-mono text-[11px] font-semibold flex flex-col items-center justify-center px-1 transition-colors cursor-pointer truncate`
            },
            el('span', { className: 'truncate max-w-full', text: seg.label }),
            el('span', { className: 'text-[9px] opacity-85', text: seg.time })
          );
          btn.style.width = `${seg.width}%`;
          return btn;
        })
      );
    }

    const varcTitle = byIdOrNull('varc-order-title');
    if (varcTitle) varcTitle.textContent = config.title;

    const varcTabBar = byIdOrNull('varc-tab-bar');
    if (varcTabBar) {
      varcTabBar.replaceChildren(
        ...config.segments.map((seg) => {
          const div = el(
            'div',
            {
              title: seg.detail,
              className: `${seg.classes} font-mono text-xs font-semibold flex flex-col items-center justify-center px-1 text-center truncate`
            },
            el('span', { className: 'truncate max-w-full', text: seg.label }),
            el('span', { className: 'text-[10px] opacity-85', text: seg.time })
          );
          div.style.width = `${seg.width}%`;
          return div;
        })
      );
    }

    const varcCaption = byIdOrNull('varc-order-caption');
    if (varcCaption) {
      varcCaption.className = `mt-3 grid grid-cols-1 sm:grid-cols-2 ${
        config.segments.length === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
      } gap-2.5 text-xs`;
      varcCaption.replaceChildren(
        ...config.segments.map((seg) =>
          el(
            'div',
            {
              className:
                'p-2.5 rounded-lg bg-canvas dark:bg-darkCanvas border border-hairline dark:border-darkHairline'
            },
            el('span', { className: 'font-mono font-bold text-varc', text: `${seg.time}:` }),
            el('span', { className: 'text-muted dark:text-darkMuted', text: ` ${seg.caption}` })
          )
        )
      );
    }

    const readout = byIdOrNull('cat-timeline-readout');
    if (readout) readout.textContent = 'Tap a phase to see what to do.';

    queryAllAs(document, '[data-profile-view="cat"] .timeline-seg', HTMLElement).forEach((seg) => {
      seg.onclick = () => {
        const detail = seg.getAttribute('data-timeline-detail');
        if (!detail || !readout) return;
        const accent: AccentKey = isOneOf(CAT_ACCENTS, seg.dataset.accent)
          ? seg.dataset.accent
          : 'varc';
        readout.replaceChildren(
          el('span', { className: `w-2 h-2 rounded-full ${ACCENT_DOT_CLASS[accent]} shrink-0` }),
          el('span', { className: 'text-ink dark:text-darkInk', text: detail })
        );
      };
    });
  }

  function render(state: PlaybookState): void {
    renderOrder(state.varcOrder);
  }

  function bind(): void {
    queryAllAs(document, '.varc-order-btn', HTMLButtonElement).forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextOrder = btn.dataset.varcOrder;
        if (!isCatVarcMode(nextOrder)) return;
        if (nextOrder !== storage.view().varcOrder) {
          storage.setRecord('check:cat:chk-varc-gate', false);
        }
        storage.setRecord('pref:varcOrder', nextOrder);
        checklist.render();
        renderOrder(nextOrder);
        showToast(CAT_ORDERS[nextOrder].toast);
      });
    });
  }

  return Object.freeze({ render, bind });
}
