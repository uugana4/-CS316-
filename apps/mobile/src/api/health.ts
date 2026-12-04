export type HealthResult = { online: true } | { online: false; reason: string };

export interface FetchHealthOptions {
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export async function fetchHealth(
  baseUrl: string,
  { timeoutMs = 5000, fetchFn = fetch }: FetchHealthOptions = {},
): Promise<HealthResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(`${baseUrl}/health`, { signal: controller.signal });
    if (!res.ok) return { online: false, reason: `HTTP ${res.status}` };
    return { online: true };
  } catch {
    return {
      online: false,
      reason: controller.signal.aborted ? 'Хугацаа хэтэрсэн' : 'Сервертэй холбогдож чадсангүй',
    };
  } finally {
    clearTimeout(timer);
  }
}
