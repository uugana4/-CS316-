import { messageOf, type Opts, postJson, send } from './http';

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface User {
  id: number;
  email: string;
  displayName: string;
  role: string;
}

export type RegisterResult = { ok: true; user: User } | { ok: false; message: string };
export type LoginResult = { ok: true; token: string; user: User } | { ok: false; message: string };
export type MeResult = { ok: true; user: User } | { ok: false; unauthorized: boolean; message: string };

export async function register(
  baseUrl: string,
  input: RegisterInput,
  { fetchFn = fetch, timeoutMs }: Opts = {},
): Promise<RegisterResult> {
  const r = await send(fetchFn, `${baseUrl}/auth/register`, postJson(input), timeoutMs);
  if ('failed' in r) return { ok: false, message: r.failed };
  if (r.ok) return { ok: true, user: r.body as User };
  return { ok: false, message: messageOf(r.body) };
}

export async function login(
  baseUrl: string,
  input: LoginInput,
  { fetchFn = fetch, timeoutMs }: Opts = {},
): Promise<LoginResult> {
  const r = await send(fetchFn, `${baseUrl}/auth/login`, postJson(input), timeoutMs);
  if ('failed' in r) return { ok: false, message: r.failed };
  if (r.ok) {
    const body = r.body as { token: string; user: User };
    return { ok: true, token: body.token, user: body.user };
  }
  return { ok: false, message: messageOf(r.body) };
}

// Хадгалсан токеныг шалгана. unauthorized: true үед л токеныг устгана (сүлжээгүй, timeout үед устгахгүй).
export async function me(baseUrl: string, token: string, { fetchFn = fetch, timeoutMs }: Opts = {}): Promise<MeResult> {
  const r = await send(fetchFn, `${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${token}` } }, timeoutMs);
  if ('failed' in r) return { ok: false, unauthorized: false, message: r.failed };
  if (r.ok) return { ok: true, user: r.body as User };
  return { ok: false, unauthorized: r.status === 401, message: messageOf(r.body) };
}

// Гарах (US-17): сервер дээр бүх токеныг хүчингүй болгоно. Амжилтгүй (сүлжээгүй) байсан ч апп локал токеноо устгана.
export async function logout(
  baseUrl: string,
  token: string,
  { fetchFn = fetch, timeoutMs = 5_000 }: Opts = {},
): Promise<boolean> {
  const r = await send(
    fetchFn,
    `${baseUrl}/auth/logout`,
    { method: 'POST', headers: { Authorization: `Bearer ${token}` } },
    timeoutMs,
  );
  return !('failed' in r) && r.ok;
}
