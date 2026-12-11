import { authed, type Opts } from './http';

export interface LoginAttempt {
  id: number;
  outcome: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

// Нэвтрэх түүх: сүүлийн 20, шинэ нь эхэндээ (US-16)
export function getLogins(baseUrl: string, token: string, { fetchFn = fetch, timeoutMs }: Opts = {}) {
  return authed<LoginAttempt[]>(fetchFn, `${baseUrl}/me/logins`, token, {}, timeoutMs);
}
