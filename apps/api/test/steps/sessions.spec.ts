import request from 'supertest';
import { createApp } from '../../src/app';
import { signToken } from '../../src/auth/token';
import { resetDb, testPrisma } from '../helpers/db';

const SECRET = 'test-secret';
const prisma = testPrisma();
const T0 = new Date('2026-12-11T02:00:00Z'); // Улаанбаатарын 10:00
const MIN = 60_000;
let clock = T0;
const app = createApp({ prisma, jwtSecret: SECRET, now: () => clock });

beforeEach(async () => {
  await resetDb(prisma);
  clock = T0;
});
afterAll(() => prisma.$disconnect());

async function makeUser(email = 'bat@uram.mn') {
  const user = await prisma.user.create({ data: { email, passwordHash: 'x', displayName: 'Бат' } });
  return { user, auth: `Bearer ${signToken(user, SECRET)}` };
}
const start = (auth: string) => request(app).post('/steps/sessions').set('Authorization', auth);
const finish = (auth: string, id: number, body: object) =>
  request(app).post(`/steps/sessions/${id}/finish`).set('Authorization', auth).send(body);

describe('POST /steps/sessions — эхлүүлэх (US-03)', () => {
  it('201, id ба серверийн эхэлсэн цаг', async () => {
    const { auth } = await makeUser();
    const res = await start(auth);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: expect.any(Number), startedAt: T0.toISOString() });
  });

  it('идэвхтэй сесс байвал шинийг үүсгэхгүй, түүнийгээ буцаана (200)', async () => {
    const { auth } = await makeUser();
    const first = await start(auth);
    const second = await start(auth);
    expect(second.status).toBe(200);
    expect(second.body.id).toBe(first.body.id);
  });

  it('токенгүй → 401', async () => {
    expect((await request(app).post('/steps/sessions')).status).toBe(401);
  });
});

describe('POST /steps/sessions/:id/finish — дуусгах (US-03)', () => {
  it('30 минут, 5000 алхам (минутад ~167) → 5 кредит, гүйлгээ 1, сесс COMPLETED', async () => {
    const { user, auth } = await makeUser();
    const { body } = await start(auth);
    clock = new Date(T0.getTime() + 30 * MIN);
    const res = await finish(auth, body.id, { steps: 5000 });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'COMPLETED', creditsAwarded: 5 });
    const txs = await prisma.creditTransaction.findMany({ where: { userId: user.id } });
    expect(txs).toHaveLength(1);
    expect(txs[0]).toMatchObject({ amount: 5, sourceType: 'STEP_SESSION', sourceId: body.id });
    expect(await prisma.stepSession.findUnique({ where: { id: body.id } })).toMatchObject({
      status: 'COMPLETED',
      steps: 5000,
      creditsAwarded: 5,
    });
  });

  it('1 минутад 5000 алхам → REJECTED, кредит 0, сэжигтэй гэж тэмдэглэнэ', async () => {
    const { user, auth } = await makeUser();
    const { body } = await start(auth);
    clock = new Date(T0.getTime() + 1 * MIN);
    const res = await finish(auth, body.id, { steps: 5000 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'REJECTED', creditsAwarded: 0, reason: 'TOO_FAST' });
    expect(typeof res.body.message).toBe('string');
    expect(await prisma.creditTransaction.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.fraudFlag.count({ where: { userId: user.id, sourceId: body.id } })).toBe(1);
  });

  it('өнөөдөр алхмаас 8 авсан → 5000 алхмаас зөвхөн 2', async () => {
    const { user, auth } = await makeUser();
    await prisma.creditTransaction.create({
      data: { userId: user.id, amount: 8, sourceType: 'STEP_SESSION', sourceId: 999, createdAt: T0 },
    });
    const { body } = await start(auth);
    clock = new Date(T0.getTime() + 30 * MIN);
    expect((await finish(auth, body.id, { steps: 5000 })).body.creditsAwarded).toBe(2);
  });

  it('хоёр удаа дуусгах → 409, кредит давхардахгүй', async () => {
    const { user, auth } = await makeUser();
    const { body } = await start(auth);
    clock = new Date(T0.getTime() + 30 * MIN);
    await finish(auth, body.id, { steps: 5000 });
    const again = await finish(auth, body.id, { steps: 5000 });
    expect(again.status).toBe(409);
    expect(await prisma.creditTransaction.count({ where: { userId: user.id } })).toBe(1);
  });

  it('өөр хэрэглэгчийн сесс → 404', async () => {
    const a = await makeUser('a@uram.mn');
    const b = await makeUser('b@uram.mn');
    const { body } = await start(a.auth);
    clock = new Date(T0.getTime() + 30 * MIN);
    expect((await finish(b.auth, body.id, { steps: 5000 })).status).toBe(404);
  });

  it.each([[{ steps: -1 }], [{ steps: 1.5 }], [{}]])('буруу алхам %p → 400', async (bad) => {
    const { auth } = await makeUser();
    const { body } = await start(auth);
    expect((await finish(auth, body.id, bad)).status).toBe(400);
  });

  it('хоёр сессийг зэрэг дуусгавал өдрийн 10-аас хэтрэхгүй (түгжээ)', async () => {
    const { user, auth } = await makeUser();
    const [s1, s2] = await Promise.all(
      [1, 2].map(() => prisma.stepSession.create({ data: { userId: user.id, startedAt: T0 } })),
    );
    clock = new Date(T0.getTime() + 60 * MIN);
    await Promise.all([finish(auth, s1.id, { steps: 8000 }), finish(auth, s2.id, { steps: 8000 })]);
    const sum = await prisma.creditTransaction.aggregate({ where: { userId: user.id }, _sum: { amount: true } });
    expect(sum._sum.amount).toBe(10);
  });
});
