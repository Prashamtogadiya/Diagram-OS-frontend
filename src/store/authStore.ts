/**
 * Auth session store. The access token is kept in memory only —
 * page reloads recover the session via the refresh-cookie flow.
 */
import { create } from 'zustand';
import type { User } from '@/types/api';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  /** True until the initial silent-refresh attempt completes. */
  isBootstrapping: boolean;
  setAuth: (user: User, accessToken: string) => void;
  setUser: (user: User) => void;
  setBootstrapped: () => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isBootstrapping: true,
  setAuth: (user, accessToken) => set({ user, accessToken, isBootstrapping: false }),
  setUser: (user) => set({ user }),
  setBootstrapped: () => set({ isBootstrapping: false }),
  clear: () => set({ user: null, accessToken: null, isBootstrapping: false }),
}));
