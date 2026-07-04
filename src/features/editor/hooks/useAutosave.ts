/**
 * Debounced scene persistence: whenever the scene is dirty, push the
 * full element list to the API after a quiet period. One bulk request
 * regardless of how many elements changed.
 */
import { useEffect, useRef } from 'react';
import { boardsApi } from '@/services/api/boards.api';
import { useCanvasStore } from '../store/canvasStore';

const SAVE_DELAY_MS = 1500;

export const useAutosave = (boardId: string | undefined, enabled: boolean): void => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!boardId || !enabled) return;

    const unsubscribe = useCanvasStore.subscribe((state) => {
      if (!state.isDirty) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(async () => {
        const { elements, markSaved } = useCanvasStore.getState();
        try {
          await boardsApi.syncScene(boardId, Object.values(elements));
          markSaved();
        } catch {
          // Retry on the next change; autosave failures must never crash the editor.
        }
      }, SAVE_DELAY_MS);
    });

    return () => {
      unsubscribe();
      if (timerRef.current) clearTimeout(timerRef.current);
      // Flush pending changes on unmount.
      const { elements, isDirty } = useCanvasStore.getState();
      if (isDirty) void boardsApi.syncScene(boardId, Object.values(elements)).catch(() => {});
    };
  }, [boardId, enabled]);
};
