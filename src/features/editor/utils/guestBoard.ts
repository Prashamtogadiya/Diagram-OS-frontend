/**
 * Guest (logged-out) board persistence. A visitor can work on a local
 * scratch board with no account; the scene and name live in localStorage
 * so a refresh never loses their work. When they sign in, the pending
 * scene is migrated to a real cloud board (see useGuestMigration).
 */
import type { CanvasElement } from '@/types/element';

const SCENE_KEY = 'diagramos-guest-scene';
const NAME_KEY = 'diagramos-guest-name';
const MIGRATE_KEY = 'diagramos-guest-migrate';

export const LOCAL_BOARD_ID = 'local';

export const loadGuestScene = (): CanvasElement[] => {
  try {
    const raw = localStorage.getItem(SCENE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CanvasElement[]) : [];
  } catch {
    return [];
  }
};

export const saveGuestScene = (elements: CanvasElement[]): void => {
  try {
    localStorage.setItem(SCENE_KEY, JSON.stringify(elements));
  } catch {
    // Quota or serialization failure — nothing actionable, keep editing.
  }
};

export const loadGuestName = (): string => localStorage.getItem(NAME_KEY) || 'Untitled board';

export const saveGuestName = (name: string): void => {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* ignore */
  }
};

/** Marks that the visitor asked to save/share — migrate once they log in. */
export const setPendingMigrate = (pending: boolean): void => {
  if (pending) localStorage.setItem(MIGRATE_KEY, '1');
  else localStorage.removeItem(MIGRATE_KEY);
};

export const isPendingMigrate = (): boolean => localStorage.getItem(MIGRATE_KEY) === '1';

/** Wipe all guest state after a successful migration. */
export const clearGuest = (): void => {
  localStorage.removeItem(SCENE_KEY);
  localStorage.removeItem(NAME_KEY);
  localStorage.removeItem(MIGRATE_KEY);
};
