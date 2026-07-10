/**
 * Debounced scene persistence: whenever the scene is dirty, push the
 * full element list after a quiet period. One write regardless of how
 * many elements changed. Logged-in boards sync to the API; guest boards
 * save to localStorage so a refresh never loses local work.
 */
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { boardsApi } from '@/services/api/boards.api';
import type { CanvasElement } from '@/types/element';
import { useCanvasStore } from '../store/canvasStore';
import { saveGuestScene } from '../utils/guestBoard';

const SAVE_DELAY_MS = 1500;
// Warn at most once per window — an offline stretch shouldn't stack toasts.
const FAILURE_TOAST_INTERVAL_MS = 30_000;
let lastFailureToast = 0;

export const useAutosave = (
  boardId: string | undefined,
  enabled: boolean,
  guest = false,
): void => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (!guest && !boardId) return;

    const persist = async (elements: CanvasElement[]): Promise<void> => {
      if (guest) {
        saveGuestScene(elements);
        useCanvasStore.getState().markSaved();
        return;
      }
      try {
        await boardsApi.syncScene(boardId as string, elements);
        useCanvasStore.getState().markSaved();
      } catch {
        // Retry on the next change; autosave failures must never crash the
        // editor — but the user needs to know their work isn't reaching the
        // server (offline, session expired, board locked…).
        if (Date.now() - lastFailureToast > FAILURE_TOAST_INTERVAL_MS) {
          lastFailureToast = Date.now();
          toast.warning('Autosave failed — your latest changes are not saved yet', {
            description: 'We will retry automatically on your next change.',
          });
        }
      }
    };

    // Latest dirty scene, captured in the subscription. The unmount flush
    // reads THIS, not the store: EditorPage's scene effect is declared
    // earlier, so its cleanup (`reset()`, which clears elements + isDirty)
    // runs before ours — reading the store at that point would silently
    // drop the last unsaved edits.
    let unsaved: CanvasElement[] | null = null;

    // Re-arm the debounce only when the scene itself changes. The bare
    // subscribe fires on *every* store update — collaborator cursor moves
    // stream in many times a second during a live session, and resetting
    // the timer on each of those would postpone the save indefinitely.
    let lastElements = useCanvasStore.getState().elements;
    const unsubscribe = useCanvasStore.subscribe((state) => {
      if (state.elements === lastElements) return;
      lastElements = state.elements;
      if (!state.isDirty) {
        unsaved = null; // scene replaced by load/reset — nothing of ours pending
        return;
      }
      unsaved = Object.values(state.elements);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        const pending = unsaved;
        unsaved = null;
        if (pending) void persist(pending);
      }, SAVE_DELAY_MS);
    });

    return () => {
      unsubscribe();
      if (timerRef.current) clearTimeout(timerRef.current);
      // Flush changes still waiting on the debounce timer.
      if (unsaved) void persist(unsaved);
    };
  }, [boardId, enabled, guest]);
};
