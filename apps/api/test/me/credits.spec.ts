import request from 'supertest';
import { createApp } from '../../src/app';
import { signToken } from '../../src/auth/token';
import type { CreditSource } from '../../src/generated/prisma/client';
import { resetDb, testPrisma } from '../helpers/db';

const SECRET = 'test-secret';
const prisma = testPrisma();
const T0 = new Date('2026-12-11T02:00:00Z'); // Улаанбаатарын 10:00
const DAY = 24 * 60 * 60_000;
const app = createApp({ prisma, jwtSecret: SECRET, now: () => T0 });

beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

async function makeUser(email = 'bat@uram.mn') {
  const user = await prisma.user.create({ data: { email, passwordHash: 'x', displayName: 'Бат' } });
  return { user, auth: `Bearer ${signToken(user, SECRET)}` };
}
let nextSourceId = 1;
const tx = (userId: number, sourceType: CreditSource, amount: number, createdAt = T0) =>
  prisma.creditTransaction.create({ data: { userId, sourceType, sourceId: nextSourceId++, amount, createdAt } });
const credits = (auth: string) => request(app).get('/me/credits').set('Authorization', auth);

describe('GET /me/credits — үлдэгдэл ба өнөөдрийн хязгаар (US-04)', () => {
  it('шинэ хэрэглэгч: 0 үлдэгдэл, өдрийн хязгаар бүтэн', async () => {
    const { auth } = await makeUser();
    const res = await credits(auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ balance: 0, today: { earned: 0, remaining: 50, stepCredits: 0, stepRemaining: 10 } });
  });

  it('өчигдрийнх үлдэгдэлд орно, өнөөдрийн олсонд орохгүй; зарцуулалт олсонд орохгүй', async () => {
    const { user, auth } = await makeUser();
    await tx(user.id, 'STEP_SESSION', 8, new Date(T0.getTime() - DAY));
    await tx(user.id, 'STEP_SESSION', 4);
    await tx(user.id, 'LESSON_ATTEMPT', 5);
    await tx(user.id, 'REDEMPTION', -10);
    const res = await credits(auth);
    expect(res.body).toEqual({ balance: 7, today: { earned: 9, remaining: 41, stepCredits: 4, stepRemaining: 6 } });
  });

  it('бусдын гүйлгээ орохгүй', async () => {
    const { auth } = await makeUser();
    const { user: other } = await makeUser('dorj@uram.mn');
    await tx(other.id, 'STEP_SESSION', 10);
    expect((await credits(auth)).body.balance).toBe(0);
  });

  it('хязгаарыг economy_settings-ээс уншина', async () => {
    const { auth } = await makeUser();
    await prisma.economySetting.create({ data: { key: 'DAILY_TOTAL_MAX_CREDITS', value: 30 } });
    expect((await credits(auth)).body.today.remaining).toBe(30);
  });

  it('токенгүй → 401', async () => {
    expect((await request(app).get('/me/credits')).status).toBe(401);
  });
});

describe('GET /me/credits — алхмын үлдсэн хэмжээ', () => {
  it('нийт хязгаар түрүүлж дүүрвэл алхмын үлдсэн нь түүнээс хэтрэхгүй', async () => {
    const { user, auth } = await makeUser();
    await tx(user.id, 'LESSON_ATTEMPT', 45);
    expect((await credits(auth)).body.today).toEqual({ earned: 45, remaining: 5, stepCredits: 0, stepRemaining: 5 });
  });
});

describe('GET /me/transactions — гүйлгээний түүх (US-05)', () => {
  const list = (auth: string) => request(app).get('/me/transactions').set('Authorization', auth);
  const HOUR = 60 * 60_000;

  it('гүйлгээгүй → хоосон жагсаалт', async () => {
    const { auth } = await makeUser();
    const res = await list(auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('шинэ нь эхэндээ, id/дүн/эх сурвалж/огноотой', async () => {
    const { user, auth } = await makeUser();
    const old = await tx(user.id, 'STEP_SESSION', 3, new Date(T0.getTime() - 2 * HOUR));
    await tx(user.id, 'REDEMPTION', -10, T0);
    await tx(user.id, 'LESSON_ATTEMPT', 5, new Date(T0.getTime() - HOUR));
    const res = await list(auth);
    expect(res.body.map((t: { amount: number }) => t.amount)).toEqual([-10, 5, 3]);
    expect(res.body[2]).toEqual({
      id: old.id,
      amount: 3,
      sourceType: 'STEP_SESSION',
      createdAt: new Date(T0.getTime() - 2 * HOUR).toISOString(),
    });
  });

  it('бусдын гүйлгээ орохгүй', async () => {
    const { auth } = await makeUser();
    const { user: other } = await makeUser('dorj@uram.mn');
    await tx(other.id, 'STEP_SESSION', 4);
    expect((await list(auth)).body).toEqual([]);
  });

  it('хамгийн ихдээ 50, хамгийн шинэ нь эхэндээ', async () => {
    const { user, auth } = await makeUser();
    await prisma.creditTransaction.createMany({
      data: Array.from({ length: 55 }, (_, i) => ({
        userId: user.id,
        sourceType: 'STEP_SESSION' as const,
        sourceId: 1000 + i,
        amount: i + 1,
        createdAt: new Date(T0.getTime() - i * 60_000),
      })),
    });
    const res = await list(auth);
    expect(res.body).toHaveLength(50);
    expect(res.body[0].amount).toBe(1);
  });

  it('токенгүй → 401', async () => {
    expect((await request(app).get('/me/transactions')).status).toBe(401);
  });
});
