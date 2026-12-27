/* =========================================================================
 * 07. TOAST NOTIFICATIONS & STORAGE STATUS FEEDBACK
 * ========================================================================= */
import { TOAST_DURATION_MS } from './01-constants';
import { byIdOrNull } from './02b-dom';
import type { FeedbackApi } from './types/index';

export function createFeedback(): FeedbackApi {
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function showToast(message: string): void {
    const toast = byIdOrNull('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('opacity-0', 'translate-y-2');
    toast.classList.add('opacity-100', 'translate-y-0');
    if (toastTimer !== null) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastTimer = null;
      toast.classList.add('opacity-0', 'translate-y-2');
      toast.classList.remove('opacity-100', 'translate-y-0');
    }, TOAST_DURATION_MS);
  }

  function reportStorage(message: string, available: boolean): void {
    const statusEl = byIdOrNull('storage-status');
    if (statusEl) {
      statusEl.textContent = message;
      statusEl.hidden = available && (message === 'Saved' || message === 'Saving…');
    }
    const retry = byIdOrNull('btn-retry-storage');
    if (retry) retry.hidden = available;
    document.querySelectorAll('[data-note-status]').forEach((node) => {
      node.textContent = message;
    });
  }

  return Object.freeze({ showToast, reportStorage });
}
