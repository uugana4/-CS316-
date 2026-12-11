import { messageOf, NETWORK_ERROR, type Opts, postJson, send } from './http';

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
  { fetchFn = fetch }: Opts = {},
): Promise<RegisterResult> {
  const r = await send(fetchFn, `${baseUrl}/auth/register`, postJson(input));
  if (!r) return { ok: false, message: NETWORK_ERROR };
  if (r.ok) return { ok: true, user: r.body as User };
  return { ok: false, message: messageOf(r.body) };
}

export async function login(baseUrl: string, input: LoginInput, { fetchFn = fetch }: Opts = {}): Promise<LoginResult> {
  const r = await send(fetchFn, `${baseUrl}/auth/login`, postJson(input));
  if (!r) return { ok: false, message: NETWORK_ERROR };
  if (r.ok) {
    const body = r.body as { token: string; user: User };
    return { ok: true, token: body.token, user: body.user };
  }
  return { ok: false, message: messageOf(r.body) };
}

// Хадгалсан токеныг шалгана. unauthorized: true үед л токеныг устгана (сүлжээгүй үед устгахгүй).
export async function me(baseUrl: string, token: string, { fetchFn = fetch }: Opts = {}): Promise<MeResult> {
  const r = await send(fetchFn, `${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r) return { ok: false, unauthorized: false, message: NETWORK_ERROR };
  if (r.ok) return { ok: true, user: r.body as User };
  return { ok: false, unauthorized: r.status === 401, message: messageOf(r.body) };
}
