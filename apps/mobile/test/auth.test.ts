import { register } from '../src/api/auth';

const input = { email: 'bat@uram.mn', password: 'Uram1234!', displayName: 'Бат' };

function fakeFetch(status: number, body?: unknown): typeof fetch {
  return (async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

describe('register (апп)', () => {
  it('/auth/register руу JSON POST илгээнэ', async () => {
    const spy = jest.fn(fakeFetch(201, { id: 1 }));
    await register('http://x', input, { fetchFn: spy as unknown as typeof fetch });
    const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://x/auth/register');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual(input);
  });

  it('201 → ok, хэрэглэгч', async () => {
    const user = { id: 1, email: 'bat@uram.mn', displayName: 'Бат', role: 'USER' };
    expect(await register('http://x', input, { fetchFn: fakeFetch(201, user) })).toEqual({ ok: true, user });
  });

  it('409 → серверийн монгол мессеж', async () => {
    const r = await register('http://x', input, {
      fetchFn: fakeFetch(409, { error: 'email_taken', message: 'Энэ и-мэйл бүртгэлтэй байна' }),
    });
    expect(r).toEqual({ ok: false, message: 'Энэ и-мэйл бүртгэлтэй байна' });
  });

  it('мессежгүй 500 → ерөнхий мессеж', async () => {
    expect(await register('http://x', input, { fetchFn: fakeFetch(500) })).toEqual({
      ok: false,
      message: 'Серверт алдаа гарлаа',
    });
  });

  it('сүлжээний алдаа → throw хийхгүй', async () => {
    const failing = (async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    expect(await register('http://x', input, { fetchFn: failing })).toEqual({
      ok: false,
      message: 'Сервертэй холбогдож чадсангүй',
    });
  });
});
