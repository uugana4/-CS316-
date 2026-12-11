import request from 'supertest';
import { createApp } from '../../src/app';
import { getBalance } from '../../src/credits/ledger';
import { resetDb, testPrisma } from '../helpers/db';
import { makeStore, makeUser, SECRET } from '../helpers/users';

const prisma = testPrisma();
const T0 = new Date('2026-12-11T02:00:00Z');
const MIN = 60_000;
let clock = T0;
let codes: string[] = [];
const codeGen = () => codes.shift() ?? '999999';
const app = createApp({ prisma, jwtSecret: SECRET, now: () => clock, codeGen });

// Дэлгүүр + урамшуулал + 50 кредиттэй хэрэглэгч, 123456 кодоор авсан
async function setup() {
  const shop = await makeStore(prisma);
  const offer = await prisma.offer.create({
    data: {
      storeId: shop.store.id,
      title: 'Номын 15%',
      description: 'т',
      creditCost: 30,
      quantityLeft: 5,
      validUntil: new Date(T0.getTime() + 24 * 60 * MIN),
    },
  });
  const u = await makeUser(prisma);
  await prisma.creditTransaction.create({
    data: { userId: u.user.id, sourceType: 'EVENT_REGISTRATION', sourceId: 1, amount: 50, createdAt: T0 },
  });
  codes = ['123456'];
  const r = await request(app).post(`/offers/${offer.id}/redeem`).set('Authorization', u.auth);
  expect(r.status).toBe(201);
  return { shop, offer, user: u.user, userAuth: u.auth, redemptionId: r.body.id as number };
}
const confirm = (auth: string, code: unknown) =>
  request(app).post('/store/redemptions/confirm').set('Authorization', auth).send({ code });
const statusOf = async (id: number) => (await prisma.redemption.findUniqueOrThrow({ where: { id } })).status;

beforeEach(async () => {
  await resetDb(prisma);
  clock = T0;
  codes = [];
});
afterAll(() => prisma.$disconnect());

describe('POST /store/redemptions/confirm — дэлгүүр кодыг баталгаажуулах (US-12)', () => {
  it('зөв код → 200, CONFIRMED, баталгаажсан цаг', async () => {
    const { shop, redemptionId } = await setup();
    clock = new Date(T0.getTime() + MIN);
    const res = await confirm(shop.auth, '123456');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: redemptionId, offerTitle: 'Номын 15%', confirmedAt: clock.toISOString() });
    expect(await statusOf(redemptionId)).toBe('CONFIRMED');
  });

  it('дахин оруулахад → 409 already_used', async () => {
    const { shop } = await setup();
    expect((await confirm(shop.auth, '123456')).status).toBe(200);
    const res = await confirm(shop.auth, '123456');
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('already_used');
  });

  it('хугацаа дууссан → 410 code_expired, хэрэглэгчийн кредит буцсан', async () => {
    const { shop, user, redemptionId } = await setup();
    clock = new Date(T0.getTime() + 11 * MIN);
    const res = await confirm(shop.auth, '123456');
    expect(res.status).toBe(410);
    expect(res.body.error).toBe('code_expired');
    expect(await statusOf(redemptionId)).toBe('EXPIRED');
    expect(await getBalance(prisma, user.id)).toBe(50);
  });

  it('байхгүй код → 404', async () => {
    const { shop } = await setup();
    const res = await confirm(shop.auth, '654321');
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Код олдсонгүй');
  });

  it('өөр дэлгүүрийн код → 404, төлөв өөрчлөгдөхгүй', async () => {
    const { redemptionId } = await setup();
    const other = await makeStore(prisma, 'store2@uram.mn');
    expect((await confirm(other.auth, '123456')).status).toBe(404);
    expect(await statusOf(redemptionId)).toBe('PENDING');
  });

  it('6 оронтой тоо биш → 400', async () => {
    const { shop } = await setup();
    expect((await confirm(shop.auth, '12ab')).status).toBe(400);
    expect((await confirm(shop.auth, undefined)).status).toBe(400);
  });

  it('зэрэг хоёр удаа оруулахад нэг нь л амжина', async () => {
    const { shop, redemptionId } = await setup();
    const results = await Promise.all([confirm(shop.auth, '123456'), confirm(shop.auth, '123456')]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await statusOf(redemptionId)).toBe('CONFIRMED');
  });

  it('хэрэглэгч → 403, зөвшөөрөгдөөгүй дэлгүүр → 403', async () => {
    const { userAuth } = await setup();
    expect((await confirm(userAuth, '123456')).status).toBe(403);
    const pending = await makeStore(prisma, 'store3@uram.mn', 'PENDING');
    expect((await confirm(pending.auth, '123456')).status).toBe(403);
  });

  it('хэрэглэгчийн жагсаалтад Ашигласан, код нуугдана', async () => {
    const { shop, userAuth } = await setup();
    clock = new Date(T0.getTime() + MIN);
    await confirm(shop.auth, '123456');
    const res = await request(app).get('/me/redemptions').set('Authorization', userAuth);
    expect(res.body[0]).toMatchObject({ status: 'CONFIRMED', code: null, confirmedAt: clock.toISOString() });
  });
});
