import request from 'supertest';
import { createApp } from '../../src/app';
import { hashPassword } from '../../src/auth/password';
import { resetDb, testPrisma } from '../helpers/db';

const SECRET = 'test-secret';
const prisma = testPrisma();
const T0 = new Date('2026-12-11T02:00:00Z');
const app = createApp({ prisma, jwtSecret: SECRET, now: () => T0 });
const PW = 'Uram1234!';
const PW_HASH = hashPassword(PW);

beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

const makeUser = (email = 'bat@uram.mn', role: 'USER' | 'STORE' = 'USER') =>
  prisma.user.create({ data: { email, passwordHash: PW_HASH, displayName: 'Бат', role } });
const login = (email: string, password: string) =>
  request(app).post('/auth/login').set('User-Agent', 'UramTest/1.0').send({ email, password });
const attempts = () => prisma.loginAttempt.findMany({ orderBy: { id: 'asc' } });

describe('Нэвтрэх оролдлого бүрийг бүртгэх (US-16)', () => {
  it('амжилттай → SUCCESS, IP, төхөөрөмж, серверийн цаг; нууц үг хадгалагдахгүй', async () => {
    const u = await makeUser();
    expect((await login('bat@uram.mn', PW)).status).toBe(200);
    const rows = await attempts();
    expect(rows).toMatchObject([
      { userId: u.id, email: 'bat@uram.mn', outcome: 'SUCCESS', userAgent: 'UramTest/1.0', createdAt: T0 },
    ]);
    expect(rows[0].ip).toEqual(expect.any(String));
    expect(JSON.stringify(rows)).not.toContain(PW);
  });

  it('буруу нууц үг → WRONG_PASSWORD (хэрэглэгчтэй холбоотой), оруулсан нууц үг хадгалагдахгүй', async () => {
    const u = await makeUser();
    expect((await login('bat@uram.mn', 'wrong-pass-123')).status).toBe(401);
    const rows = await attempts();
    expect(rows).toMatchObject([{ userId: u.id, outcome: 'WRONG_PASSWORD' }]);
    expect(JSON.stringify(rows)).not.toContain('wrong-pass-123');
  });

  it('бүртгэлгүй и-мэйл → UNKNOWN_EMAIL, userId null, и-мэйл жижиг үсгээр', async () => {
    expect((await login('  Ghost@Uram.MN ', PW)).status).toBe(401);
    expect(await attempts()).toMatchObject([{ userId: null, email: 'ghost@uram.mn', outcome: 'UNKNOWN_EMAIL' }]);
  });

  it('зөвшөөрөгдөөгүй дэлгүүр → NOT_APPROVED', async () => {
    const u = await makeUser('store@uram.mn', 'STORE');
    expect((await login('store@uram.mn', PW)).status).toBe(403);
    expect(await attempts()).toMatchObject([{ userId: u.id, outcome: 'NOT_APPROVED' }]);
  });

  it('оролт буруу (хоосон) → бүртгэхгүй', async () => {
    expect((await login('', '')).status).toBe(400);
    expect(await attempts()).toHaveLength(0);
  });
});

describe('GET /me/logins — нэвтрэх түүх (US-16)', () => {
  it('зөвхөн өөрийнх, шинэ нь эхэндээ, нууц мэдээлэлгүй талбарууд', async () => {
    await makeUser();
    await makeUser('dorj@uram.mn');
    await login('bat@uram.mn', 'wrong-pass-123');
    await login('dorj@uram.mn', PW);
    const { body } = await login('bat@uram.mn', PW);
    const res = await request(app).get('/me/logins').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.map((a: { outcome: string }) => a.outcome)).toEqual(['SUCCESS', 'WRONG_PASSWORD']);
    expect(res.body[0]).toEqual({
      id: expect.any(Number),
      outcome: 'SUCCESS',
      ip: expect.any(String),
      userAgent: 'UramTest/1.0',
      createdAt: T0.toISOString(),
    });
  });

  it('хамгийн ихдээ 20, хамгийн шинэ нь эхэндээ', async () => {
    const u = await makeUser();
    await prisma.loginAttempt.createMany({
      data: Array.from({ length: 25 }, (_, i) => ({
        userId: u.id,
        email: u.email,
        outcome: 'WRONG_PASSWORD' as const,
        createdAt: new Date(T0.getTime() - (i + 16) * 60_000), // US-18-ийн 15 минутын цонхноос гадна
      })),
    });
    const { body } = await login('bat@uram.mn', PW);
    const res = await request(app).get('/me/logins').set('Authorization', `Bearer ${body.token}`);
    expect(res.body).toHaveLength(20);
    expect(res.body[0].outcome).toBe('SUCCESS');
  });

  it('токенгүй → 401', async () => {
    expect((await request(app).get('/me/logins')).status).toBe(401);
  });
});
