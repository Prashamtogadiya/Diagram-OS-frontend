/**
 * Axios instance with JWT injection and transparent refresh.
 * Access token lives in memory (auth store); the refresh token is an
 * httpOnly cookie handled by the browser. A 401 triggers one silent
 * refresh + retry before logging the user out.
 */
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/store/authStore';

export const api = axios.create({ baseURL: '/api', withCredentials: true });

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

/** Single-flight refresh so parallel 401s don't stampede the endpoint. */
const refreshAccessToken = (): Promise<string | null> => {
  refreshPromise ??= axios
    .post('/api/auth/refresh', null, { withCredentials: true })
    .then((res) => {
      const { user, accessToken } = res.data.data;
      useAuthStore.getState().setAuth(user, accessToken);
      return accessToken as string;
    })
    .catch(() => {
      useAuthStore.getState().clear();
      return null;
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
};

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
  const isAuthRoute = original?.url?.startsWith('/auth/');

  if (error.response?.status === 401 && original && !original._retried && !isAuthRoute) {
    original._retried = true;
    const token = await refreshAccessToken();
    if (token) {
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    }
  }
  return Promise.reject(error);
});

/** Extract a readable message from an API error. */
export const apiErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    return data?.message ?? error.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong';
};
