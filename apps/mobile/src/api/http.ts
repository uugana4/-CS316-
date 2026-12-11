// Серверийн хүсэлтүүдийн нийтлэг хэсэг (auth, credits, steps, lessons)
export const NETWORK_ERROR = 'Сервертэй холбогдож чадсангүй';
export const SERVER_ERROR = 'Серверт алдаа гарлаа';
export const TIMEOUT_ERROR = 'Сервер хариу өгөхгүй байна. Дахин оролдоно уу.';
export const DEFAULT_TIMEOUT_MS = 10_000;

export interface Opts {
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export type AuthedResult<T> = { ok: true; data: T } | { ok: false; unauthorized: boolean; message: string };

// failed = хэрэглэгчид харуулах мессеж (сүлжээгүй эсвэл хугацаа хэтэрсэн)
export type SendResult = { status: number; ok: boolean; body: unknown } | { failed: string };

// Хүсэлт илгээнэ. Хариу timeoutMs дотор ирэхгүй бол тасална (#20) — апп мөнхөд эргэлдэхгүй.
export async function send(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<SendResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, { ...init, signal: controller.signal });
    const body: unknown = await res.json().catch(() => undefined);
    return { status: res.status, ok: res.ok, body };
  } catch {
    return { failed: controller.signal.aborted ? TIMEOUT_ERROR : NETWORK_ERROR };
  } finally {
    clearTimeout(timer);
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
  timeoutMs?: number,
): Promise<AuthedResult<T>> {
  const headers = { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` };
  const r = await send(fetchFn, url, { ...init, headers }, timeoutMs);
  if ('failed' in r) return { ok: false, unauthorized: false, message: r.failed };
  if (r.ok) return { ok: true, data: r.body as T };
  return { ok: false, unauthorized: r.status === 401, message: messageOf(r.body) };
}
