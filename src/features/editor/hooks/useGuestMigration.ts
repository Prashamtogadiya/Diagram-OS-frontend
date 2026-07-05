/**
 * After a guest signs in (via the auth gate), turn their local scratch
 * board into a real cloud board: create it, upload the saved scene, wipe
 * the guest state, and route them to the persisted board. Works for both
 * modal (email/password) and redirect (OAuth) logins because the scene is
 * read from localStorage, which survives a full page reload.
 */
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { boardsApi } from '@/services/api/boards.api';
import { useAuthStore } from '@/store/authStore';
import { clearGuest, isPendingMigrate, loadGuestName, loadGuestScene } from '../utils/guestBoard';

export const useGuestMigration = (): void => {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const running = useRef(false);

  useEffect(() => {
    if (!user || !isPendingMigrate() || running.current) return;
    running.current = true;

    void (async () => {
      try {
        const scene = loadGuestScene();
        const board = await boardsApi.create({ name: loadGuestName() });
        if (scene.length > 0) await boardsApi.syncScene(board.id, scene);
        clearGuest();
        toast.success('Board saved to your workspace');
        navigate(`/board/${board.id}`, { replace: true });
      } catch {
        // Keep the guest data so they can retry; surface the failure.
        running.current = false;
        toast.error('Could not save your board. Please try again.');
      }
    })();
  }, [user, navigate]);
};
