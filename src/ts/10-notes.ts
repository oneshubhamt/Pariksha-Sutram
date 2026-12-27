/* =========================================================================
 * 10. PROFILE-SCOPED PERSONAL NOTES DRAWERS & AUTOSAVE
 * ========================================================================= */
import { MAX_NOTE_LEN, NOTE_AUTOSAVE_DELAY_MS, NOTE_SLOTS } from './01-constants';
import { isOneOf } from './02a-utils-pure';
import { queryAllAs } from './02b-dom';
import { resolveActiveProfile } from './03-profiles';
import type { NoteSlot, NotesApi, PersistenceApi } from './types/index';

export function createNotesView(
  storage: PersistenceApi,
  showToast: (message: string) => void
): NotesApi {
  function updateNoteBadge(slot: NoteSlot, value: string): void {
    const badge = document.querySelector(`[data-note-badge="${slot}"]`);
    if (badge) badge.classList.toggle('hidden', !value.trim());
  }

  function render(): void {
    const state = storage.view();
    const active = resolveActiveProfile(state);
    queryAllAs(document, 'textarea[data-note-key]', HTMLTextAreaElement).forEach((ta) => {
      const slot = ta.dataset.noteKey;
      if (!isOneOf(NOTE_SLOTS, slot)) return;
      const val = state.notes[`${active.id}:${slot}`] ?? '';
      if (ta.value !== val) {
        const focused = document.activeElement === ta;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        ta.value = val;
        if (focused) {
          ta.setSelectionRange(Math.min(start, val.length), Math.min(end, val.length));
          showToast('Note updated');
        }
      }
      updateNoteBadge(slot, val);
    });
  }

  function bind(): void {
    queryAllAs(document, 'textarea[data-note-key]', HTMLTextAreaElement).forEach((ta) => {
      ta.addEventListener('input', () => {
        const slot = ta.dataset.noteKey;
        if (!isOneOf(NOTE_SLOTS, slot)) return;
        if (ta.value.length > MAX_NOTE_LEN) {
          ta.value = ta.value.slice(0, MAX_NOTE_LEN);
          showToast(`Note trimmed to ${MAX_NOTE_LEN.toLocaleString()} characters`);
        }
        const active = resolveActiveProfile(storage.view());
        try {
          storage.setRecord(`note:${active.id}:${slot}`, ta.value, NOTE_AUTOSAVE_DELAY_MS);
        } catch {
          showToast('Could not save note — check length limit');
          return;
        }
        updateNoteBadge(slot, ta.value);
      });
    });
  }

  return Object.freeze({ render, bind });
}
