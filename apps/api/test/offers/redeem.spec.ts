import request from 'supertest';
import { createApp } from '../../src/app';
import { getBalance } from '../../src/credits/ledger';
import { resetDb, testPrisma } from '../helpers/db';
import { makeStore, makeUser, SECRET } from '../helpers/users';

const prisma = testPrisma();
const T0 = new Date('2026-12-11T02:00:00Z');
const MIN = 60_000;
let clock = T0;
let codes: string[] = []; // тестэд кодыг урьдчилан тогтооно
const codeGen = () => codes.shift() ?? String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
const app = createApp({ prisma, jwtSecret: SECRET, now: () => clock, codeGen });

let sourceId = 1;
const give = (userId: number, amount: number) =>
  prisma.creditTransaction.create({
    data: { userId, sourceType: 'EVENT_REGISTRATION', sourceId: sourceId++, amount, createdAt: T0 },
  });

async function setup({ cost = 30, qty = 2, balance = 50 } = {}) {
  const { store } = await makeStore(prisma);
  const offer = await prisma.offer.create({
    data: {
      storeId: store.id,
      title: 'Номын 15%',
      description: 'т',
      creditCost: cost,
      quantityLeft: qty,
      validUntil: new Date(T0.getTime() + 24 * 60 * MIN),
    },
  });
  const u = await makeUser(prisma);
  if (balance > 0) await give(u.user.id, balance);
  return { store, offer, ...u };
}
const redeem = (auth: string, offerId: number) =>
  request(app).post(`/offers/${offerId}/redeem`).set('Authorization', auth);
const qtyOf = async (id: number) => (await prisma.offer.findUniqueOrThrow({ where: { id } })).quantityLeft;

beforeEach(async () => {
  await resetDb(prisma);
  clock = T0;
  codes = [];
});
afterAll(() => prisma.$disconnect());

describe('POST /offers/:id/redeem — урамшуулал авах (US-11)', () => {
  it('кредит хасагдаж, 10 минут хүчинтэй 6 оронтой код', async () => {
    const { offer, user, auth } = await setup();
    const res = await redeem(auth, offer.id);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(Number),
      code: expect.stringMatching(/^\d{6}$/),
      expiresAt: new Date(T0.getTime() + 10 * MIN).toISOString(),
      offerTitle: 'Номын 15%',
    });
    expect(await getBalance(prisma, user.id)).toBe(20);
    expect(await qtyOf(offer.id)).toBe(1);
  });

  it('кредит хүрэлцэхгүй → 409, юу ч өөрчлөгдөхгүй', async () => {
    const { offer, user, auth } = await setup({ balance: 20 });
    const res = await redeem(auth, offer.id);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('insufficient_credits');
    expect(await getBalance(prisma, user.id)).toBe(20);
    expect(await qtyOf(offer.id)).toBe(2);
    expect(await prisma.redemption.count()).toBe(0);
  });

  it('тоо дууссан → 409 sold_out, кредит хасагдахгүй', async () => {
    const { offer, user, auth } = await setup({ qty: 0 });
    const res = await redeem(auth, offer.id);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('sold_out');
    expect(await getBalance(prisma, user.id)).toBe(50);
  });

  it('хугацаа дууссан, идэвхгүй, байхгүй урамшуулал → 404', async () => {
    const { offer, auth } = await setup();
    await prisma.offer.update({ where: { id: offer.id }, data: { active: false } });
    expect((await redeem(auth, offer.id)).status).toBe(404);
    expect((await redeem(auth, 99999)).status).toBe(404);
    await prisma.offer.update({
      where: { id: offer.id },
      data: { active: true, validUntil: new Date(T0.getTime() - 1) },
    });
    expect((await redeem(auth, offer.id)).status).toBe(404);
  });

  it('дэлгүүрийн эзэн авч чадахгүй → 403', async () => {
    const { offer } = await setup();
    const other = await makeStore(prisma, 'other@uram.mn');
    expect((await redeem(other.auth, offer.id)).status).toBe(403);
  });

  it('нэг хэрэглэгч зэрэг 2 удаа (50 кредит, үнэ 30) → зөвхөн нэг нь', async () => {
    const { offer, user, auth } = await setup();
    const results = await Promise.all([redeem(auth, offer.id), redeem(auth, offer.id)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await getBalance(prisma, user.id)).toBe(20);
  });

  it('сүүлийн ширхгийг 2 өөр хэрэглэгч зэрэг → зөвхөн нэг нь', async () => {
    const { offer, auth } = await setup({ qty: 1 });
    const b = await makeUser(prisma, 'dorj@uram.mn');
    await give(b.user.id, 50);
    const results = await Promise.all([redeem(auth, offer.id), redeem(b.auth, offer.id)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await qtyOf(offer.id)).toBe(0);
  });

  it('хүлээгдэж буй кодтой давхцахгүй', async () => {
    const { offer, auth } = await setup({ balance: 100 });
    codes = ['111111', '111111', '222222'];
    expect((await redeem(auth, offer.id)).body.code).toBe('111111');
    expect((await redeem(auth, offer.id)).body.code).toBe('222222');
  });

  it('хүчинтэй хугацааг economy_settings-ээс уншина', async () => {
    const { offer, auth } = await setup();
    await prisma.economySetting.create({ data: { key: 'REDEMPTION_CODE_TTL_MINUTES', value: 5 } });
    expect((await redeem(auth, offer.id)).body.expiresAt).toBe(new Date(T0.getTime() + 5 * MIN).toISOString());
  });

  it('токенгүй → 401', async () => {
    expect((await request(app).post('/offers/1/redeem')).status).toBe(401);
  });
});

describe('Хугацаа дуусахад буцаалт ба GET /me/redemptions (US-11)', () => {
  const mine = (auth: string) => request(app).get('/me/redemptions').set('Authorization', auth);

  it('хүлээгдэж буй код харагдана, шинэ нь эхэндээ, зөвхөн өөрийнх', async () => {
    const { offer, auth } = await setup({ balance: 100 });
    codes = ['111111', '222222'];
    await redeem(auth, offer.id);
    clock = new Date(T0.getTime() + MIN);
    await redeem(auth, offer.id);
    const other = await makeUser(prisma, 'dorj@uram.mn');
    const res = await mine(auth);
    expect(res.status).toBe(200);
    expect(res.body.map((r: { code: string }) => r.code)).toEqual(['222222', '111111']);
    expect(res.body[0]).toEqual({
      id: expect.any(Number),
      offerTitle: 'Номын 15%',
      storeName: expect.any(String),
      code: '222222',
      status: 'PENDING',
      expiresAt: new Date(T0.getTime() + 11 * MIN).toISOString(),
      confirmedAt: null,
    });
    expect((await mine(other.auth)).body).toEqual([]);
  });

  it('10 минут өнгөрөхөд EXPIRED, кредит ба тоо буцна, код нуугдана, нэг л удаа', async () => {
    const { offer, user, auth } = await setup();
    await redeem(auth, offer.id);
    clock = new Date(T0.getTime() + 11 * MIN);
    const res = await mine(auth);
    expect(res.body[0]).toMatchObject({ status: 'EXPIRED', code: null });
    expect(await getBalance(prisma, user.id)).toBe(50);
    expect(await qtyOf(offer.id)).toBe(2);
    await mine(auth);
    expect(await prisma.creditTransaction.count({ where: { sourceType: 'REDEMPTION_REFUND' } })).toBe(1);
  });

  it('хугацаа дууссан код буцаагдсаны дараа дахин авч болно', async () => {
    const { offer, auth } = await setup({ cost: 30, balance: 30 });
    await redeem(auth, offer.id);
    clock = new Date(T0.getTime() + 11 * MIN);
    expect((await redeem(auth, offer.id)).status).toBe(201);
  });
});

describe('Хугацаа дууссан кодыг зэрэг буцаах (US-11)', () => {
  // expireRedemptions нь бүх хэрэглэгчийнхийг буцаадаг, харин түгжээ нь хэрэглэгч тус бүрийнх.
  // Өөр хэрэглэгчдийн хүсэлт нэг мөрийг зэрэг буцаах гэж оролдоход 500 гарч, давхар буцаалт үүсэх ёсгүй.
  it('6 хэрэглэгч зэрэг /me/redemptions дуудахад бүгд 200, кредит нэг л удаа буцна', async () => {
    const { offer, user, auth } = await setup();
    expect((await redeem(auth, offer.id)).status).toBe(201);
    const others = await Promise.all([1, 2, 3, 4, 5].map((i) => makeUser(prisma, `race${i}@uram.mn`)));
    clock = new Date(T0.getTime() + 11 * MIN);

    const results = await Promise.all(
      [auth, ...others.map((o) => o.auth)].map((a) => request(app).get('/me/redemptions').set('Authorization', a)),
    );

    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200, 200]);
    expect(await prisma.creditTransaction.count({ where: { sourceType: 'REDEMPTION_REFUND' } })).toBe(1);
    expect(await getBalance(prisma, user.id)).toBe(50);
    expect(await qtyOf(offer.id)).toBe(2);
  });
});

describe('Алдаа гарсан ч хугацаа дууссан код буцна (US-11)', () => {
  it('өөр урамшуулал авахад 409 гарсан ч өмнөх дууссан код EXPIRED, кредит буцсан', async () => {
    const { store, offer, user, auth } = await setup({ cost: 30, balance: 50 });
    expect((await redeem(auth, offer.id)).status).toBe(201);
    const pricey = await prisma.offer.create({
      data: {
        storeId: store.id,
        title: 'Үнэтэй',
        description: 'т',
        creditCost: 60,
        quantityLeft: 1,
        validUntil: new Date(T0.getTime() + 24 * 60 * MIN),
      },
    });
    clock = new Date(T0.getTime() + 11 * MIN);
    const res = await redeem(auth, pricey.id);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('insufficient_credits');
    expect(await prisma.redemption.count({ where: { status: 'EXPIRED' } })).toBe(1);
    expect(await getBalance(prisma, user.id)).toBe(50);
  });
});
