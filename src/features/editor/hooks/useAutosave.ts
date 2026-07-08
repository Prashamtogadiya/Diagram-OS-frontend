/**
 * Debounced scene persistence: whenever the scene is dirty, push the
 * full element list after a quiet period. One write regardless of how
 * many elements changed. Logged-in boards sync to the API; guest boards
 * save to localStorage so a refresh never loses local work.
 */
import { useEffect, useRef } from 'react';
import { boardsApi } from '@/services/api/boards.api';
import { useCanvasStore } from '../store/canvasStore';
import { saveGuestScene } from '../utils/guestBoard';

const SAVE_DELAY_MS = 1500;

export const useAutosave = (
  boardId: string | undefined,
  enabled: boolean,
  guest = false,
): void => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (!guest && !boardId) return;

    const persist = async (): Promise<void> => {
      const { elements, markSaved } = useCanvasStore.getState();
      if (guest) {
        saveGuestScene(Object.values(elements));
        markSaved();
        return;
      }
      try {
        await boardsApi.syncScene(boardId as string, Object.values(elements));
        markSaved();
      } catch {
        // Retry on the next change; autosave failures must never crash the editor.
      }
    };

    // Re-arm the debounce only when the scene itself changes. The bare
    // subscribe fires on *every* store update — collaborator cursor moves
    // stream in many times a second during a live session, and resetting
    // the timer on each of those would postpone the save indefinitely.
    let lastElements = useCanvasStore.getState().elements;
    const unsubscribe = useCanvasStore.subscribe((state) => {
      if (state.elements === lastElements) return;
      lastElements = state.elements;
      if (!state.isDirty) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void persist(), SAVE_DELAY_MS);
    });

    return () => {
      unsubscribe();
      if (timerRef.current) clearTimeout(timerRef.current);
      // Flush pending changes on unmount.
      if (useCanvasStore.getState().isDirty) void persist();
    };
  }, [boardId, enabled, guest]);
};
