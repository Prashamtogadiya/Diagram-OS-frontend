/**
 * Remembers which board invitation a visitor was trying to accept while
 * they authenticate. Needed because OAuth is a full-page redirect away
 * to the provider and back to a fixed /oauth/callback/:provider route —
 * anything held only in memory or component state is gone by the time
 * they return, so the invitation id has to survive in localStorage.
 */
const KEY = 'diagramos-pending-invite';

export const setPendingInvite = (invitationId: string): void => {
  localStorage.setItem(KEY, invitationId);
};

export const getPendingInvite = (): string | null => localStorage.getItem(KEY);

export const clearPendingInvite = (): void => localStorage.removeItem(KEY);
