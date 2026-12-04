import { fetchHealth } from '../src/api/health';

const okBody = { status: 'ok', service: 'uram-api', time: '2026-12-04T00:00:00.000Z' };

function fakeFetch(status: number, body?: unknown): typeof fetch {
  return (async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

describe('fetchHealth', () => {
  it('baseUrl + /health хаяг руу хандана', async () => {
    const spy = jest.fn(fakeFetch(200, okBody));
    await fetchHealth('http://192.168.1.5:4000', { fetchFn: spy as unknown as typeof fetch });
    expect(spy.mock.calls[0][0]).toBe('http://192.168.1.5:4000/health');
  });

  it('сервер 200, status ok буцаавал online', async () => {
    const r = await fetchHealth('http://x', { fetchFn: fakeFetch(200, okBody) });
    expect(r).toEqual({ online: true });
  });

  it('сервер 500 буцаавал offline, HTTP кодыг шалтгаанд бичнэ', async () => {
    const r = await fetchHealth('http://x', { fetchFn: fakeFetch(500) });
    expect(r).toEqual({ online: false, reason: 'HTTP 500' });
  });

  it('сүлжээний алдаа гарвал throw хийхгүй, offline буцаана', async () => {
    const failing = (async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    const r = await fetchHealth('http://x', { fetchFn: failing });
    expect(r).toEqual({ online: false, reason: 'Сервертэй холбогдож чадсангүй' });
  });

  it('хариу удвал (timeout) offline буцаана', async () => {
    const hanging = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      })) as unknown as typeof fetch;
    const r = await fetchHealth('http://x', { fetchFn: hanging, timeoutMs: 20 });
    expect(r).toEqual({ online: false, reason: 'Хугацаа хэтэрсэн' });
  });
});
