import { createOffer, getOffers, getRedemptions, getStoreOffers, redeemOffer } from '../src/api/offers';
import { countdown, offerStatus, redeemBlock, redemptionLabel, toOfferPayload } from '../src/offers';

const ok = (body: unknown, status = 200) =>
  jest.fn(async (_url: string, _init?: RequestInit) => ({ status, ok: true, json: async () => body }));
const asFetch = (f: unknown) => f as typeof fetch;
const initOf = (f: jest.Mock) => f.mock.calls[0][1] as RequestInit & { headers: Record<string, string> };
const NOW = new Date('2026-12-11T02:00:00Z');
const DAY = 24 * 60 * 60_000;

describe('урамшууллын клиент (US-10)', () => {
  it('getOffers: GET /offers', async () => {
    const f = ok([]);
    expect(await getOffers('http://api', 'tok', { fetchFn: asFetch(f) })).toEqual({ ok: true, data: [] });
    expect(f.mock.calls[0][0]).toBe('http://api/offers');
    expect(initOf(f).headers.Authorization).toBe('Bearer tok');
  });

  it('getStoreOffers: GET /store/offers', async () => {
    const f = ok([]);
    await getStoreOffers('http://api', 'tok', { fetchFn: asFetch(f) });
    expect(f.mock.calls[0][0]).toBe('http://api/store/offers');
  });

  it('createOffer: POST /store/offers JSON', async () => {
    const f = ok({ id: 1 }, 201);
    const payload = { title: 'Т', description: 'Д', creditCost: 30, quantity: 20, validUntil: NOW.toISOString() };
    await createOffer('http://api', 'tok', payload, { fetchFn: asFetch(f) });
    expect(f.mock.calls[0][0]).toBe('http://api/store/offers');
    expect(initOf(f).method).toBe('POST');
    expect(JSON.parse(initOf(f).body as string)).toEqual(payload);
  });
});

describe('toOfferPayload — формыг серверийн хэлбэрт', () => {
  it('тоо болгож, хоногоор дуусах огноо', () => {
    expect(
      toOfferPayload({ title: ' Ном ', description: ' 15% ', creditCost: '30', quantity: '20', days: '7' }, NOW),
    ).toEqual({
      title: 'Ном',
      description: '15%',
      creditCost: 30,
      quantity: 20,
      validUntil: new Date(NOW.getTime() + 7 * DAY).toISOString(),
    });
  });

  it('хоног буруу → хоосон огноо (апп унахгүй, сервер мессеж буцаана)', () => {
    expect(
      toOfferPayload({ title: 'Т', description: 'Д', creditCost: '1', quantity: '1', days: 'abc' }, NOW).validUntil,
    ).toBe('');
  });
});

describe('offerStatus — дэлгүүрийн жагсаалтын төлөв', () => {
  const base = { active: true, quantityLeft: 5, validUntil: new Date(NOW.getTime() + DAY).toISOString() };
  it('төлөвүүд', () => {
    expect(offerStatus(base, NOW)).toBe('Идэвхтэй');
    expect(offerStatus({ ...base, validUntil: new Date(NOW.getTime() - 1).toISOString() }, NOW)).toBe(
      'Хугацаа дууссан',
    );
    expect(offerStatus({ ...base, quantityLeft: 0 }, NOW)).toBe('Дууссан');
    expect(offerStatus({ ...base, active: false }, NOW)).toBe('Идэвхгүй');
  });
});

describe('урамшуулал авах клиент (US-11)', () => {
  it('redeemOffer: POST /offers/:id/redeem', async () => {
    const body = { id: 3, code: '123456', expiresAt: NOW.toISOString(), offerTitle: 'Ном' };
    const f = ok(body, 201);
    expect(await redeemOffer('http://api', 'tok', 7, { fetchFn: asFetch(f) })).toEqual({ ok: true, data: body });
    expect(f.mock.calls[0][0]).toBe('http://api/offers/7/redeem');
    expect(initOf(f).method).toBe('POST');
    expect(initOf(f).headers.Authorization).toBe('Bearer tok');
  });

  it('redeemOffer: 409 → серверийн мессеж', async () => {
    const f = jest.fn(async () => ({
      status: 409,
      ok: false,
      json: async () => ({ error: 'sold_out', message: 'Урамшуулал дууссан байна' }),
    }));
    expect(await redeemOffer('http://api', 'tok', 7, { fetchFn: asFetch(f) })).toEqual({
      ok: false,
      unauthorized: false,
      message: 'Урамшуулал дууссан байна',
    });
  });

  it('getRedemptions: GET /me/redemptions', async () => {
    const f = ok([]);
    expect(await getRedemptions('http://api', 'tok', { fetchFn: asFetch(f) })).toEqual({ ok: true, data: [] });
    expect(f.mock.calls[0][0]).toBe('http://api/me/redemptions');
  });
});

describe('redeemBlock — «Авах» товч идэвхгүй байх шалтгаан', () => {
  it('хүрэлцэхэд null, дутуу бол хэд дутууг', () => {
    expect(redeemBlock({ creditCost: 30 }, 30)).toBeNull();
    expect(redeemBlock({ creditCost: 30 }, 10)).toBe('20 кредит дутуу');
  });
  it('үлдэгдэл ачаалагдаагүй → null (сервер шийднэ)', () => {
    expect(redeemBlock({ creditCost: 30 }, null)).toBeNull();
  });
});

describe('countdown — кодын үлдсэн хугацаа', () => {
  const at = (ms: number) => new Date(NOW.getTime() + ms).toISOString();
  it('мин:сек, секундийг дээш бүхэлдэнэ', () => {
    expect(countdown(at(10 * 60_000), NOW)).toBe('10:00');
    expect(countdown(at(61_500), NOW)).toBe('1:02');
    expect(countdown(at(500), NOW)).toBe('0:01');
  });
  it('дууссан → null', () => {
    expect(countdown(at(0), NOW)).toBeNull();
    expect(countdown(at(-1000), NOW)).toBeNull();
  });
});

describe('redemptionLabel — авсан урамшууллын төлөв', () => {
  it('төлөвүүд', () => {
    expect(redemptionLabel('PENDING')).toBe('⏳ Хүлээгдэж буй');
    expect(redemptionLabel('CONFIRMED')).toBe('✅ Ашигласан');
    expect(redemptionLabel('EXPIRED')).toBe('⌛ Хугацаа дууссан (кредит буцсан)');
  });
});
