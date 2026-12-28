/* =========================================================================
 * 15. COMPOSITION ROOT & APPLICATION STARTUP
 * ========================================================================= */
import { createRegisteredPackViews } from '../exams/_views';
import { APP_VERSION } from './01-constants';
import { byButton, byId } from './02b-dom';
import { createPersistence } from './06-persistence';
import { createFeedback } from './07-feedback';
import { createShell } from './08-shell';
import { createChecklistView } from './09-checklist';
import { createNotesView } from './10-notes';
import { createErrorLogView } from './11-error-log';
import { createCustomProfileView } from './12-custom-view';
import { createProfileModal } from './13-profile-modal';
import { createExportView } from './14-export';
import type { AppApi } from './types/index';

export function createApp(): AppApi {
  const feedback = createFeedback();
  const storage = createPersistence({
    onStatus: feedback.reportStorage,
    onReconcile(message) {
      refreshAll();
      if (message) feedback.showToast(message);
    },
    readEmbedded: () => byId('embedded-user-state').textContent ?? ''
  });

  const checklist = createChecklistView(storage, feedback.showToast);
  const notes = createNotesView(storage, feedback.showToast);
  const errors = createErrorLogView(storage, feedback.showToast);
  const shell = createShell(storage);
  const packViews = createRegisteredPackViews({
    storage,
    checklist,
    showToast: feedback.showToast
  });
  const customView = createCustomProfileView(storage, checklist);
  const exporter = createExportView(storage, feedback.showToast);
  const profileModal = createProfileModal(storage, {
    onProfileChanged: () => {
      shell.activateTab('overview');
      refreshAll();
    },
    onProfileDeleted: errors.discardProfileState,
    onShareCleanTemplate: exporter.exportCleanTemplate,
    showToast: feedback.showToast,
    hasUnsavedErrorDraft: errors.hasUnsavedDraft
  });

  function refreshAll(): void {
    const state = storage.view();
    shell.applyTheme(state.theme);
    shell.syncProfileChrome();
    for (const view of packViews) view.render(state);
    customView.render();
    checklist.render();
    notes.render();
    errors.render();
  }

  async function start(): Promise<void> {
    document.documentElement.dataset.appVersion = APP_VERSION;
    storage.bindLifecycle();
    document.body.inert = true;
    try {
      await storage.loadState();
    } catch (err: unknown) {
      console.error('Storage startup failed:', err);
      feedback.reportStorage('Saving unavailable — download HTML now', storage.isOpen());
    } finally {
      document.body.inert = false;
    }

    shell.activateTab('overview');
    refreshAll();
    errors.bind();
    shell.toggleRevision(false, false);

    shell.bind();
    for (const view of packViews) view.bind();
    checklist.bind();
    notes.bind();
    exporter.bind();
    profileModal.bind();

    const retryButton = byButton('btn-retry-storage');
    retryButton.addEventListener('click', async () => {
      if (storage.isOpen() || storage.isSaving()) return;
      retryButton.disabled = true;
      feedback.reportStorage('Retrying…', false);
      try {
        await storage.loadState();
        refreshAll();
      } finally {
        retryButton.disabled = false;
      }
    });

    window.addEventListener('focus', () => {
      if (storage.isOpen()) void storage.reconcileDatabase();
    });
  }

  return Object.freeze({ start });
}

document.addEventListener('DOMContentLoaded', () => {
  void createApp().start();
});
