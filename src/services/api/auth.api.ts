/**
 * Auth API calls.
 */
import { api } from './client';
import type { User } from '@/types/api';

interface AuthPayload {
  user: User;
  accessToken: string;
}

const unwrap = <T>(res: { data: { data: T } }): T => res.data.data;

export const authApi = {
  signup: (input: { name: string; email: string; password: string }) =>
    api.post<{ data: AuthPayload }>('/auth/signup', input).then(unwrap),

  login: (input: { email: string; password: string }) =>
    api.post<{ data: AuthPayload }>('/auth/login', input).then(unwrap),

  refresh: () => api.post<{ data: AuthPayload }>('/auth/refresh').then(unwrap),

  logout: () => api.post('/auth/logout'),

  verifyEmail: (token: string) => api.get('/auth/verify-email', { params: { token } }),

  resendVerification: () => api.post('/auth/resend-verification'),

  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),

  resetPassword: (token: string, password: string) =>
    api.post('/auth/reset-password', { token, password }),

  oauthGoogle: (code: string, redirectUri: string) =>
    api.post<{ data: AuthPayload }>('/auth/oauth/google', { code, redirectUri }).then(unwrap),

  oauthGithub: (code: string) =>
    api.post<{ data: AuthPayload }>('/auth/oauth/github', { code }).then(unwrap),

  me: () => api.get<{ data: User }>('/users/me').then(unwrap),

  updateProfile: (input: { name: string }) =>
    api.patch<{ data: User }>('/users/me', input).then(unwrap),

  uploadAvatar: (file: File) => {
    const form = new FormData();
    form.append('avatar', file);
    return api.post<{ data: User }>('/users/me/avatar', form).then(unwrap);
  },
};
