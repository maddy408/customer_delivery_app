import axios, { type InternalAxiosRequestConfig } from 'axios';
import { env } from '../config/env';
import { authStorage, getOrCreateSessionId } from '../utils/storage';
import type { ApiErrorBody } from '../types/auth';

type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

function emitSessionExpired(): void {
  sessionExpiredListeners.forEach(listener => listener());
}

export const api = axios.create({
  baseURL: env.API_BASE_URL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await authStorage.getToken();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  } else {
    // Guest identity — mirrors the storefront's X-Session-ID header so cart/wishlist persist across app restarts until login.
    const sessionId = await getOrCreateSessionId();
    config.headers.set('X-Session-ID', sessionId);
  }
  return config;
});

api.interceptors.response.use(
  response => response,
  async error => {
    if (axios.isAxiosError(error) && error.response?.status === 401 && !error.config?.url?.includes('/customers/')) {
      // Customer JWTs are long-lived (1 year) and there is no customer
      // refresh endpoint — a 401 here means the token was revoked/invalid,
      // so just clear the session and let the UI fall back to guest mode.
      await authStorage.clear();
      emitSessionExpired();
    }
    return Promise.reject(error);
  },
);

/** Resolves relative upload paths against the API origin, matching storefront's resolveImageUrl. */
export function resolveImageUrl(path?: string | null): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  const origin = env.API_BASE_URL.replace(/\/api\/?$/, '');
  return `${origin}/${path.replace(/^\//, '')}`;
}

/** Parses this backend's error shape ({error: "message"}) into a plain string, with a sane fallback. */
export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data as ApiErrorBody | undefined;
    if (body?.error) return body.error;
    if (err.message === 'Network Error') return 'Cannot reach the server. Check your internet connection.';
    if (err.code === 'ECONNABORTED') return 'Request timed out. Please try again.';
  }
  return fallback;
}
