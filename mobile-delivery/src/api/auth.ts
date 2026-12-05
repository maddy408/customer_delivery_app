import { api } from './client';
import type { LoginResponse } from '../types/auth';

export async function login(email: string, password: string): Promise<LoginResponse> {
  const res = await api.post<LoginResponse>('/auth/login', { email, password });
  return res.data;
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout').catch(() => {
    // best-effort — local session is cleared by the caller regardless
  });
}
