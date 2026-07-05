/**
 * Auth actions hook: login/signup/logout/OAuth + session bootstrap.
 */
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { authApi } from '@/services/api/auth.api';
import { apiErrorMessage } from '@/services/api/client';
import { disconnectSocket } from '@/services/socket';
import { useAuthStore } from '@/store/authStore';

export const useAuth = () => {
  const navigate = useNavigate();
  const { setAuth, clear } = useAuthStore.getState();

  const login = async (
    email: string,
    password: string,
    opts: { redirect?: boolean } = {},
  ): Promise<void> => {
    const { user, accessToken } = await authApi.login({ email, password });
    setAuth(user, accessToken);
    // Modal (guest gate) logins skip navigation — migration handles it.
    if (opts.redirect !== false) navigate('/');
  };

  const signup = async (
    name: string,
    email: string,
    password: string,
    opts: { redirect?: boolean } = {},
  ): Promise<void> => {
    const { user, accessToken } = await authApi.signup({ name, email, password });
    setAuth(user, accessToken);
    toast.success('Welcome! Check your inbox to verify your email.');
    if (opts.redirect !== false) navigate('/');
  };

  const logout = async (): Promise<void> => {
    try {
      await authApi.logout();
    } finally {
      disconnectSocket();
      clear();
      navigate('/');
    }
  };

  return { login, signup, logout };
};

/**
 * On app start, try to recover the session from the refresh cookie.
 */
export const useSessionBootstrap = (): void => {
  useEffect(() => {
    const { accessToken, setAuth, setBootstrapped } = useAuthStore.getState();
    if (accessToken) {
      setBootstrapped();
      return;
    }
    authApi
      .refresh()
      .then(({ user, accessToken: token }) => setAuth(user, token))
      .catch(() => setBootstrapped());
  }, []);
};

export { apiErrorMessage };
