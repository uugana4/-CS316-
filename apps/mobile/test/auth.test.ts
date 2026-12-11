import { register, logout } from '../src/api/auth';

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

import { login, me } from '../src/api/auth';

describe('login (апп)', () => {
  const creds = { email: 'bat@uram.mn', password: 'Uram1234!' };
  const user = { id: 2, email: 'bat@uram.mn', displayName: 'Бат', role: 'USER' };

  it('/auth/login руу JSON POST', async () => {
    const spy = jest.fn(fakeFetch(200, { token: 't', user }));
    await login('http://x', creds, { fetchFn: spy as unknown as typeof fetch });
    const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://x/auth/login');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual(creds);
  });

  it('200 → токен, хэрэглэгч', async () => {
    expect(await login('http://x', creds, { fetchFn: fakeFetch(200, { token: 't', user }) })).toEqual({
      ok: true,
      token: 't',
      user,
    });
  });

  it('401 → серверийн мессеж', async () => {
    const r = await login('http://x', creds, {
      fetchFn: fakeFetch(401, { error: 'invalid_credentials', message: 'И-мэйл эсвэл нууц үг буруу' }),
    });
    expect(r).toEqual({ ok: false, message: 'И-мэйл эсвэл нууц үг буруу' });
  });
});

describe('me (апп) — хадгалсан токеныг шалгах', () => {
  const user = { id: 2, email: 'bat@uram.mn', displayName: 'Бат', role: 'USER' };

  it('Authorization толгойтой GET /auth/me', async () => {
    const spy = jest.fn(fakeFetch(200, user));
    await me('http://x', 'tok', { fetchFn: spy as unknown as typeof fetch });
    const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://x/auth/me');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  it('200 → хэрэглэгч', async () => {
    expect(await me('http://x', 'tok', { fetchFn: fakeFetch(200, user) })).toEqual({ ok: true, user });
  });

  it('401 → unauthorized: true (токеныг устгах ёстой)', async () => {
    const r = await me('http://x', 'tok', { fetchFn: fakeFetch(401, { message: 'Нэвтэрнэ үү' }) });
    expect(r).toEqual({ ok: false, unauthorized: true, message: 'Нэвтэрнэ үү' });
  });

  it('сүлжээгүй → unauthorized: false (токеныг устгахгүй)', async () => {
    const failing = (async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    expect(await me('http://x', 'tok', { fetchFn: failing })).toEqual({
      ok: false,
      unauthorized: false,
      message: 'Сервертэй холбогдож чадсангүй',
    });
  });
});

describe('logout (US-17)', () => {
  it('токентой POST /auth/logout → true', async () => {
    const f = jest.fn(async (_url: string, _init?: RequestInit) => ({
      status: 204,
      ok: true,
      json: async () => Promise.reject(new Error('no body')),
    }));
    expect(await logout('http://api', 'tok', { fetchFn: f as unknown as typeof fetch })).toBe(true);
    expect(f.mock.calls[0][0]).toBe('http://api/auth/logout');
    const init = f.mock.calls[0][1] as RequestInit & { headers: Record<string, string> };
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer tok');
  });

  it('сүлжээгүй → false (апп локалаар гарсаар)', async () => {
    const f = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    expect(await logout('http://api', 'tok', { fetchFn: f as unknown as typeof fetch })).toBe(false);
  });
});
