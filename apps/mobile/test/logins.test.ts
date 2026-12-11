import { getLogins } from '../src/api/logins';
import { deviceLabel, outcomeLabel } from '../src/logins';

describe('getLogins (US-16)', () => {
  it('токентой GET /me/logins', async () => {
    const f = jest.fn(async (_url: string, _init?: RequestInit) => ({ status: 200, ok: true, json: async () => [] }));
    expect(await getLogins('http://api', 'tok', { fetchFn: f as unknown as typeof fetch })).toEqual({
      ok: true,
      data: [],
    });
    expect(f.mock.calls[0][0]).toBe('http://api/me/logins');
    expect((f.mock.calls[0][1] as { headers: Record<string, string> }).headers.Authorization).toBe('Bearer tok');
  });
});

describe('нэвтрэх түүхийн харагдах байдал', () => {
  it('үр дүнгийн монгол нэр', () => {
    expect(outcomeLabel('SUCCESS')).toBe('✓ Амжилттай');
    expect(outcomeLabel('WRONG_PASSWORD')).toBe('✗ Буруу нууц үг');
    expect(outcomeLabel('NOT_APPROVED')).toBe('✗ Зөвшөөрөгдөөгүй');
    expect(outcomeLabel('RATE_LIMITED')).toBe('⛔ Түр хаагдсан (олон буруу оролдлого)');
    expect(outcomeLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW');
  });

  it('төхөөрөмжийг ойлгомжтой нэрлэнэ', () => {
    expect(deviceLabel('Expo/1017898 CFNetwork/3896.200.61 Darwin/27.2.0')).toBe('iPhone (iOS)');
    expect(deviceLabel('okhttp/4.12.0 Android 15')).toBe('Android');
    expect(deviceLabel('curl/8.7.1')).toBe('curl (терминал)');
    expect(deviceLabel(null)).toBe('Тодорхойгүй төхөөрөмж');
    expect(deviceLabel('X'.repeat(80))).toBe('X'.repeat(40) + '…');
  });
});
