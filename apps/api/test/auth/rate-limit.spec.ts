import request from 'supertest';
import { createApp } from '../../src/app';
import { hashPassword } from '../../src/auth/password';
import { resetDb, testPrisma } from '../helpers/db';

const SECRET = 'test-secret';
const prisma = testPrisma();
const T0 = new Date('2026-12-11T02:00:00Z');
const MIN = 60_000;
let clock = T0;
const app = createApp({ prisma, jwtSecret: SECRET, now: () => clock });
const PW = 'Uram1234!';
const PW_HASH = hashPassword(PW);

beforeEach(async () => {
  await resetDb(prisma);
  clock = T0;
  await prisma.user.create({ data: { email: 'bat@uram.mn', passwordHash: PW_HASH, displayName: 'Бат' } });
});
afterAll(() => prisma.$disconnect());

const login = (password: string, email = 'bat@uram.mn') => request(app).post('/auth/login').send({ email, password });
async function failTimes(n: number, email = 'bat@uram.mn') {
  for (let i = 0; i < n; i++) expect((await login('wrong-pass', email)).status).toBe(401);
}

describe('Нэвтрэх оролдлогын хязгаар (US-18)', () => {
  it('4 удаа буруу → зөв нууц үг нэвтэрнэ (хязгаараас доош)', async () => {
    await failTimes(4);
    expect((await login(PW)).status).toBe(200);
  });

  it('5 удаа буруу → зөв нууц үг ч 429, Retry-After, хэдэн минут гэдэг нь', async () => {
    await failTimes(5);
    const res = await login(PW);
    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBe('900');
    expect(res.body).toEqual({
      error: 'too_many_attempts',
      message: 'Хэт олон буруу оролдлого. 15 минутын дараа дахин оролдоно уу.',
    });
  });

  it('үлдсэн хугацааг тооцно (10 минутын дараа → 5 минут)', async () => {
    await failTimes(5);
    clock = new Date(T0.getTime() + 10 * MIN);
    expect((await login(PW)).body.message).toContain('5 минутын дараа');
  });

  it('хугацаа өнгөрөхөд дахин нээгдэнэ', async () => {
    await failTimes(5);
    clock = new Date(T0.getTime() + 15 * MIN + 1000);
    expect((await login(PW)).status).toBe(200);
  });

  it('хаагдсан оролдлогыг RATE_LIMITED гэж бүртгэх ба тэр нь хаалтыг сунгахгүй', async () => {
    await failTimes(5);
    clock = new Date(T0.getTime() + 14 * MIN);
    expect((await login(PW)).status).toBe(429);
    const last = await prisma.loginAttempt.findFirst({ orderBy: { id: 'desc' } });
    expect(last).toMatchObject({ outcome: 'RATE_LIMITED', email: 'bat@uram.mn' });
    expect(last?.userId).toEqual(expect.any(Number));
    clock = new Date(T0.getTime() + 15 * MIN + 1000);
    expect((await login(PW)).status).toBe(200);
  });

  it('амжилттай нэвтэрсний өмнөх алдаа тоологдохгүй', async () => {
    for (let i = 0; i < 4; i++) {
      clock = new Date(T0.getTime() + i * 1000);
      await login('wrong-pass');
    }
    clock = new Date(T0.getTime() + 5000);
    expect((await login(PW)).status).toBe(200);
    clock = new Date(T0.getTime() + 6000);
    await login('wrong-pass');
    clock = new Date(T0.getTime() + 7000);
    expect((await login(PW)).status).toBe(200);
  });

  it('и-мэйл тус бүрээр тоолно (өөр хэрэглэгчид нөлөөлөхгүй)', async () => {
    await prisma.user.create({ data: { email: 'dorj@uram.mn', passwordHash: PW_HASH, displayName: 'Дорж' } });
    await failTimes(5);
    expect((await login(PW, 'dorj@uram.mn')).status).toBe(200);
  });

  it('бүртгэлгүй и-мэйл ч хязгаарлагдана (и-мэйл таах боломжгүй)', async () => {
    await failTimes(5, 'ghost@uram.mn');
    expect((await login('anything', 'ghost@uram.mn')).status).toBe(429);
  });

  it('хязгаарыг economy_settings-ээс уншина', async () => {
    await prisma.economySetting.create({ data: { key: 'LOGIN_MAX_FAILURES', value: 2 } });
    await failTimes(2);
    expect((await login(PW)).status).toBe(429);
  });
});
