/* =========================================================================
 * 12. DYNAMIC RENDERER FOR USER-CREATED / CLONED CUSTOM EXAM PROFILES
 * ========================================================================= */
import { CUSTOM_SECTION_ACCENTS } from './01-constants';
import { parsePhases } from './02a-utils-pure';
import { byId, byIdOrNull, el, setTextById } from './02b-dom';
import { resolveActiveProfile } from './03-profiles';
import type {
  ChecklistApi,
  CustomSection,
  CustomSectionAccentPalette,
  CustomViewApi,
  ParsedPhase,
  PersistenceApi
} from './types/index';

const SECTION_INDICES = [0, 1, 2] as const;

function buildPacingBar(
  sec: CustomSection,
  accent: CustomSectionAccentPalette,
  phases: readonly ParsedPhase[],
  totalMin: number,
  className: string,
  readout: HTMLElement | null
): HTMLElement {
  const bar = el('div', {
    attrs: { 'data-mobile-clock': '' },
    className
  });
  phases.forEach((ph, pi) => {
    const bgClass = accent.bg[pi % accent.bg.length] ?? accent.bg[0];
    const b = el(
      'button',
      {
        type: 'button',
        className: `custom-bar-seg ${bgClass}`,
        onClick: () => {
          if (!readout) return;
          const moveonSuffix = sec.moveon ? ` · Move-on: ${sec.moveon}` : '';
          readout.textContent = `${sec.short} | ${ph.start}–${ph.end}m: ${ph.label}${moveonSuffix}`;
        }
      },
      el('span', { text: ph.label }),
      el('span', { className: 'text-[9px] opacity-85', text: `${ph.start}–${ph.end}m` })
    );
    b.style.width = `${(((ph.end - ph.start) / totalMin) * 100).toFixed(2)}%`;
    bar.append(b);
  });
  return bar;
}

export function createCustomProfileView(
  storage: PersistenceApi,
  checklist: ChecklistApi
): CustomViewApi {
  function render(): void {
    const active = resolveActiveProfile(storage.view());
    if (active.kind !== 'custom') return;
    const cp = active.custom;

    setTextById('custom-print-ov-title', `01. Overview & Clocks — ${cp.name}`);
    setTextById('custom-ov-meta', cp.subtitle || 'CUSTOM EXAM PLAN');
    setTextById('custom-ov-goal', `Goal: ${cp.goal}`);
    setTextById('custom-qr-subtitle', `${cp.name} · ${cp.subtitle || ''}`);
    setTextById('custom-qr-footer', cp.priorityRule || cp.scoringRule || '');
    setTextById(
      'custom-scoring-text',
      cp.scoringRule || 'Add your exam scoring and guessing rules via Edit this profile.'
    );
    setTextById('custom-priority-text', cp.priorityRule || '');

    const kpiWrap = byId('custom-kpi-cards');
    const qrWrap = byId('custom-qr-cards');
    const clocksWrap = byId('custom-clocks-wrap');
    const readout = byIdOrNull('custom-timeline-readout');
    kpiWrap.replaceChildren();
    qrWrap.replaceChildren();
    clocksWrap.replaceChildren();

    for (const idx of SECTION_INDICES) {
      const sec = cp.sections[idx];
      const a = CUSTOM_SECTION_ACCENTS[idx];
      const phases = parsePhases(sec.phases);
      const totalMin = Math.max(...phases.map((p) => p.end), 1);

      // Overview KPI card
      const card = el(
        'article',
        {
          className: `bg-surface dark:bg-darkSurface border border-hairline dark:border-darkHairline border-l-4 ${a.borderL} rounded-xl p-4`
        },
        el('h3', {
          className: `text-xs font-bold uppercase tracking-wider ${a.text}`,
          text: sec.short
        }),
        el('p', {
          className: 'text-lg font-semibold tracking-tight',
          text: sec.target || sec.title
        }),
        el('p', { className: 'text-xs', text: sec.title })
      );
      if (sec.moveon) {
        card.append(
          el(
            'p',
            { className: 'text-xs' },
            el('strong', { text: 'Move on · ' }),
            document.createTextNode(sec.moveon)
          )
        );
      }
      kpiWrap.append(card);

      // 60s Revision Card
      const qcard = el(
        'article',
        {
          className: `border border-hairline dark:border-darkHairline border-t-4 ${a.borderT} rounded-lg p-3 text-sm leading-relaxed`
        },
        el('h3', { className: `font-semibold ${a.text}`, text: `${sec.short} · ${totalMin}m` }),
        el('p', { className: 'mt-1 font-medium text-xs', text: sec.target }),
        el('p', {
          className: 'mt-1 text-xs font-mono',
          text: phases.map((p) => `${p.start}–${p.end}m ${p.label}`).join(' · ')
        })
      );
      if (sec.moveon) {
        qcard.append(el('p', { className: 'mt-2 text-xs', text: sec.moveon }));
      }
      qrWrap.append(qcard);

      // Overview Clock Bar Row
      const top = el(
        'div',
        { className: 'flex items-center justify-between text-xs mb-1.5' },
        el('span', { className: `font-semibold ${a.text}`, text: `${sec.short} — ${sec.title}` }),
        el('span', {
          className: 'font-mono text-[11px] text-muted dark:text-darkMuted',
          text: `0 → ${totalMin}m`
        })
      );
      const bar = buildPacingBar(
        sec,
        a,
        phases,
        totalMin,
        'flex w-full h-10 rounded-lg overflow-hidden border border-hairline dark:border-darkHairline gap-px bg-hairline dark:bg-darkHairline',
        readout
      );
      clocksWrap.append(el('div', undefined, top, bar));

      // Section Tab Panel (varc / dilr / qa)
      const panelHost = byIdOrNull(`custom-sec-${idx}`);
      if (panelHost) {
        panelHost.replaceChildren();
        const printH = el(
          'div',
          { className: 'hidden print-show-heading pb-2 border-b border-hairline mb-4' },
          el('h2', {
            className: `text-xl font-bold ${a.text}`,
            text: `0${idx + 2}. ${sec.short} — ${sec.title}`
          })
        );

        const headerCard = el(
          'div',
          {
            className: `print-card bg-surface dark:bg-darkSurface border border-hairline dark:border-darkHairline border-t-4 ${a.borderT} rounded-xl p-5 sm:p-6`
          },
          el('span', {
            className: `font-mono text-[11px] uppercase tracking-wider font-semibold ${a.text}`,
            text: `${sec.short} · ${sec.target || `${totalMin}m`}`
          }),
          el('h2', {
            className: 'text-xl sm:text-2xl font-bold tracking-tight mt-0.5',
            text: sec.title
          })
        );
        const sectionReadout = el('p', {
          className: 'mt-2 text-xs font-mono text-muted dark:text-darkMuted',
          attrs: { role: 'status', 'aria-live': 'polite' },
          text: 'Tap a phase to see its focus.'
        });
        const sectionBar = buildPacingBar(
          sec,
          a,
          phases,
          totalMin,
          'mt-4 flex w-full h-12 rounded-lg overflow-hidden border border-hairline dark:border-darkHairline gap-px bg-hairline dark:bg-darkHairline',
          sectionReadout
        );
        headerCard.append(sectionBar, sectionReadout);
        if (sec.moveon) {
          headerCard.append(
            el(
              'p',
              {
                className:
                  'mt-3 p-3 rounded-lg bg-alert/8 dark:bg-alert/15 border border-alert/25 text-xs'
              },
              el('strong', { className: 'text-alert', text: 'Move-on checkpoint: ' }),
              document.createTextNode(sec.moveon)
            )
          );
        }

        const lines = (sec.rules || '')
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean);
        if (!lines.length) {
          lines.push('Use "Edit this profile" in Overview or Exam Profiles to add section rules.');
        }
        const ul = el(
          'ul',
          {
            className: 'mt-3 text-xs leading-relaxed text-muted dark:text-darkMuted',
            attrs: { 'data-read-steps': '' }
          },
          ...lines.map((line) => el('li', { text: line }))
        );
        const rulesCard = el(
          'div',
          {
            className:
              'print-card bg-surface dark:bg-darkSurface border border-hairline dark:border-darkHairline rounded-xl p-5 sm:p-6'
          },
          el('h3', { className: `text-sm font-bold ${a.text}`, text: 'Exam-Day Execution Rules' }),
          ul
        );

        panelHost.append(printH, headerCard, rulesCard);
      }
    }

    // Custom Checklist
    const chkGrid = byId('custom-checklist-grid');
    chkGrid.replaceChildren();
    const checklistState = storage.view().checklist;
    cp.checklist.forEach((item, i) => {
      const chkId = `c${i}`;
      const input = el('input', {
        type: 'checkbox',
        className: 'custom-chk mt-0.5 rounded accent-ink dark:accent-darkInk cursor-pointer',
        attrs: { 'data-custom-chk': chkId },
        checked: Boolean(checklistState[`${active.id}:${chkId}`])
      });
      input.addEventListener('change', () => {
        storage.setRecord(`check:${active.id}:${chkId}`, input.checked);
        checklist.render();
      });
      chkGrid.append(
        el(
          'label',
          {
            className:
              'flex items-start gap-3 p-3 rounded-lg bg-canvas/60 dark:bg-darkCanvas/50 border border-hairline dark:border-darkHairline cursor-pointer'
          },
          input,
          el('span', {
            className: 'text-xs leading-relaxed font-medium text-ink dark:text-darkInk',
            text: item
          })
        )
      );
    });
    checklist.render();
  }

  return Object.freeze({ render });
}
