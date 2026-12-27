/* =========================================================================
 * 08. SHELL: THEME, TABS, KEYBOARD SHORTCUTS, CHROME SYNC, REVISION & PRINT
 * ========================================================================= */
import { EXAM_CATALOG } from '../exams/_catalog';
import {
  ACCENT_DOT_CLASS,
  NOTE_SLOTS,
  TAB_ACTIVE_CLASS,
  TAB_BASE_CLASS,
  TAB_INACTIVE_CLASS,
  TAB_KEYS
} from './01-constants';
import { isOneOf, slugifyFilename } from './02a-utils-pure';
import { byId, byIdOrNull, el, queryAllAs, queryOneAs, setTextById } from './02b-dom';
import { resolveActiveProfile } from './03-profiles';
import type {
  ExamPackRevisionSpec,
  PersistenceApi,
  ShellApi,
  TabKey,
  ThemeMode
} from './types/index';

const CUSTOM_REVISION_SPEC: ExamPackRevisionSpec = Object.freeze({
  quickRevisionId: 'custom-quick-revision',
  fullOverviewId: 'custom-overview-full',
  titleId: 'custom-quick-revision-title',
  closeButtonId: 'custom-btn-close-revision'
});

function buildRevisionRegistry(): ReadonlyMap<string, ExamPackRevisionSpec> {
  const map = new Map<string, ExamPackRevisionSpec>();
  for (const pack of EXAM_CATALOG) {
    map.set(pack.id, pack.revision);
  }
  map.set('custom', CUSTOM_REVISION_SPEC);
  return map;
}

export function createShell(storage: PersistenceApi): ShellApi {
  const revisionSpecs = buildRevisionRegistry();
  let revisionOpen = false;
  let currentTab: TabKey = 'overview';

  function applyTheme(theme: ThemeMode): void {
    const html = document.documentElement;
    const iconSun = byIdOrNull('icon-sun');
    const iconMoon = byIdOrNull('icon-moon');
    byIdOrNull('btn-theme')?.setAttribute('aria-pressed', String(theme === 'dark'));
    if (theme === 'dark') {
      html.classList.add('dark');
      if (iconSun) iconSun.classList.remove('hidden');
      if (iconMoon) iconMoon.classList.add('hidden');
    } else {
      html.classList.remove('dark');
      if (iconSun) iconSun.classList.add('hidden');
      if (iconMoon) iconMoon.classList.remove('hidden');
    }
  }

  function applyRevisionVisibility(focus: boolean): void {
    const active = resolveActiveProfile(storage.view());
    for (const [viewKey, spec] of revisionSpecs) {
      const qr = byIdOrNull(spec.quickRevisionId);
      const full = byIdOrNull(spec.fullOverviewId);
      if (!qr || !full) continue;
      const showQr = revisionOpen && active.viewKey === viewKey;
      qr.hidden = !showQr;
      full.hidden = showQr;
    }
    const sharedTools = byIdOrNull('shared-overview-tools');
    if (sharedTools) sharedTools.hidden = revisionOpen;
    byIdOrNull('btn-quick-revision')?.setAttribute('aria-pressed', String(revisionOpen));
    if (focus) {
      const activeSpec = revisionSpecs.get(active.viewKey);
      if (revisionOpen && activeSpec) {
        byIdOrNull(activeSpec.titleId)?.focus();
      } else {
        byIdOrNull('btn-quick-revision')?.focus();
      }
    }
  }

  function syncProfileChrome(): void {
    const active = resolveActiveProfile(storage.view());
    const m = active.meta;
    document.title = m.title;
    setTextById('brand-badge', m.badge);
    setTextById('brand-title', m.title);
    setTextById('brand-subtitle', m.subtitle);
    setTextById('exam-pill-label', m.shortPill);
    setTextById('footer-brand', m.footer);
    const fallback = byIdOrNull('export-fallback');
    if (fallback instanceof HTMLAnchorElement) {
      fallback.download = `${slugifyFilename(m.shortPill)}_exam_day_playbook.html`;
    }

    for (const t of m.tabs) {
      const btn = byIdOrNull(`tab-${t.key}`);
      if (!btn) continue;
      btn.setAttribute('aria-label', t.full);
      btn.replaceChildren(
        el('span', {
          className: `inline-block w-2 h-2 rounded-full ${ACCENT_DOT_CLASS[t.key]} mr-1.5 align-middle`
        }),
        document.createTextNode(t.short)
      );
    }

    queryAllAs(document, '[data-profile-view]', HTMLElement).forEach((viewEl) => {
      viewEl.hidden = viewEl.dataset.profileView !== active.viewKey;
    });

    const labels: Readonly<Record<TabKey, string>> = {
      overview: 'Overview',
      varc: m.tabs[0].short,
      dilr: m.tabs[1].short,
      qa: m.tabs[2].short
    };
    for (const slot of NOTE_SLOTS) {
      const heading = document.querySelector(`[data-note-heading="${slot}"]`);
      if (heading) {
        heading.textContent = `Personal notes — ${labels[slot]} (${m.shortPill})`;
      }
      const ta = queryOneAs(document, `textarea[data-note-key="${slot}"]`, HTMLTextAreaElement);
      if (ta) ta.placeholder = m.notePlaceholders[slot] || '';
    }

    applyRevisionVisibility(false);
  }

  function activateTab(tabName: TabKey, keepRevision = false): void {
    currentTab = tabName;
    if (revisionOpen && !keepRevision) {
      revisionOpen = false;
      applyRevisionVisibility(false);
    }

    queryAllAs(document, '.tab-panel', HTMLElement).forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `panel-${tabName}`);
    });

    queryAllAs(document, '.tab-btn', HTMLButtonElement).forEach((btn) => {
      const isTarget = btn.dataset.tab === tabName;
      btn.className = TAB_BASE_CLASS + (isTarget ? TAB_ACTIVE_CLASS[tabName] : TAB_INACTIVE_CLASS);
      btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
      btn.setAttribute('tabindex', isTarget ? '0' : '-1');
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function toggleRevision(open: boolean, focus = true): void {
    revisionOpen = open;
    if (open) activateTab('overview', true);
    applyRevisionVisibility(focus);
  }

  function bind(): void {
    byId('btn-quick-revision').addEventListener('click', () => toggleRevision(!revisionOpen));
    for (const spec of revisionSpecs.values()) {
      byIdOrNull(spec.closeButtonId)?.addEventListener('click', () => toggleRevision(false));
    }

    const tabs = queryAllAs(document, '.tab-btn', HTMLButtonElement);
    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.tab;
        if (isOneOf(TAB_KEYS, key)) activateTab(key);
      });
    });

    const header = byIdOrNull('playbook-header');
    const toolbarMain = byIdOrNull('toolbar-main');
    const measureToolbar = (): void => {
      if (header?.style && toolbarMain) {
        header.style.setProperty('--toolbar-main-height', `${toolbarMain.offsetHeight}px`);
        document.documentElement.style?.setProperty(
          '--toolbar-pinned-height',
          `${Math.max(0, header.offsetHeight - toolbarMain.offsetHeight)}px`
        );
      }
    };
    measureToolbar();
    window.addEventListener('resize', measureToolbar);
    if (typeof globalThis.ResizeObserver === 'function' && toolbarMain) {
      const observer = new globalThis.ResizeObserver(measureToolbar);
      observer.observe(toolbarMain);
      if (header) observer.observe(header);
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('keydown', (event) => {
        const keyMap: Readonly<Record<string, number>> = {
          ArrowRight: (index + 1) % tabs.length,
          ArrowLeft: (index + tabs.length - 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1
        };
        const nextIdx = keyMap[event.key];
        if (nextIdx === undefined) return;
        const nextTab = tabs[nextIdx];
        if (!nextTab) return;
        const tabKey = nextTab.dataset.tab;
        if (!isOneOf(TAB_KEYS, tabKey)) return;
        event.preventDefault();
        activateTab(tabKey);
        nextTab.focus();
      });
    });

    document.addEventListener('keydown', (event) => {
      if (
        !(event.target instanceof HTMLButtonElement) ||
        !tabs.includes(event.target) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }
      if (!/^[1-4]$/.test(event.key)) return;
      const tab = tabs[Number(event.key) - 1];
      if (!tab) return;
      const tabKey = tab.dataset.tab;
      if (!isOneOf(TAB_KEYS, tabKey)) return;
      event.preventDefault();
      activateTab(tabKey);
      tab.focus();
    });

    byIdOrNull('btn-theme')?.addEventListener('click', () => {
      storage.setRecord('pref:theme', storage.view().theme === 'dark' ? 'light' : 'dark');
      applyTheme(storage.view().theme);
    });

    let foldedReferences: HTMLDetailsElement[] = [];
    window.addEventListener('beforeprint', () => {
      foldedReferences = queryAllAs(
        document,
        '[data-profile-view]:not([hidden]) [data-overview-detail]:not([open]), #shared-overview-tools [data-overview-detail]:not([open])',
        HTMLDetailsElement
      );
      foldedReferences.forEach((details) => {
        details.open = true;
      });
    });
    window.addEventListener('afterprint', () => {
      foldedReferences.forEach((details) => {
        details.open = false;
      });
    });

    byIdOrNull('btn-print')?.addEventListener('click', () => {
      queryAllAs(document, '.notes-drawer', HTMLDetailsElement).forEach((drawer) => {
        const ta = queryOneAs(drawer, 'textarea[data-note-key]', HTMLTextAreaElement);
        if (ta && ta.value.trim()) drawer.setAttribute('open', 'open');
      });
      const wasRevision = revisionOpen;
      if (wasRevision) toggleRevision(false, false);
      try {
        window.print();
      } finally {
        if (wasRevision) toggleRevision(true, false);
      }
    });
  }

  return Object.freeze({
    applyTheme,
    syncProfileChrome,
    activateTab,
    toggleRevision,
    bind,
    getTab: () => currentTab
  });
}
