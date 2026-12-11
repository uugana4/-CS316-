// Серверийн хүсэлтүүдийн нийтлэг хэсэг (auth, credits, steps)
export const NETWORK_ERROR = 'Сервертэй холбогдож чадсангүй';
export const SERVER_ERROR = 'Серверт алдаа гарлаа';

export interface Opts {
  fetchFn?: typeof fetch;
}

export type AuthedResult<T> = { ok: true; data: T } | { ok: false; unauthorized: boolean; message: string };

// Хүсэлт илгээнэ. Сүлжээний алдаанд null (throw хийхгүй), JSON биш хариунд body = undefined.
export async function send(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
): Promise<{ status: number; ok: boolean; body: unknown } | null> {
  try {
    const res = await fetchFn(url, init);
    const body: unknown = await res.json().catch(() => undefined);
    return { status: res.status, ok: res.ok, body };
  } catch {
    return null;
  }
}

export function messageOf(body: unknown): string {
  const m = (body as { message?: unknown } | undefined)?.message;
  return typeof m === 'string' ? m : SERVER_ERROR;
}

export function postJson(data: unknown): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) };
}

// Нэвтэрсэн хэрэглэгчийн хүсэлт. 401 → unauthorized: true (апп токеныг устгаж дахин нэвтрүүлнэ).
export async function authed<T>(
  fetchFn: typeof fetch,
  url: string,
  token: string,
  init: RequestInit = {},
): Promise<AuthedResult<T>> {
  const headers = { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` };
  const r = await send(fetchFn, url, { ...init, headers });
  if (!r) return { ok: false, unauthorized: false, message: NETWORK_ERROR };
  if (r.ok) return { ok: true, data: r.body as T };
  return { ok: false, unauthorized: r.status === 401, message: messageOf(r.body) };
}
