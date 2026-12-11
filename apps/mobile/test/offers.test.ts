import { createOffer, getOffers, getStoreOffers } from '../src/api/offers';
import { offerStatus, toOfferPayload } from '../src/offers';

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
