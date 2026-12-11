import request from 'supertest';
import { createApp } from '../../src/app';
import { verifyPassword } from '../../src/auth/password';
import { resetDb, testPrisma } from '../helpers/db';

const prisma = testPrisma();
const app = createApp({ prisma });

beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

const valid = { email: 'bat@uram.mn', password: 'Uram1234!', displayName: 'Бат' };
const post = (body?: object) => request(app).post('/auth/register').send(body);

describe('POST /auth/register (US-01)', () => {
  it('амжилттай → 201, USER дүр, passwordHash буцахгүй', async () => {
    const res = await post(valid);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: expect.any(Number), email: 'bat@uram.mn', displayName: 'Бат', role: 'USER' });
  });

  it('нууц үг DB-д hash хэлбэрээр, кредит 0', async () => {
    const res = await post(valid);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(user.passwordHash).not.toBe(valid.password);
    expect(verifyPassword(valid.password, user.passwordHash)).toBe(true);
    expect(await prisma.creditTransaction.count({ where: { userId: user.id } })).toBe(0);
  });

  it('бүртгэлтэй и-мэйл → 409', async () => {
    await post(valid);
    const res = await post(valid);
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'email_taken', message: 'Энэ и-мэйл бүртгэлтэй байна' });
  });

  it('том үсэг, зайтай ижил и-мэйлийг нэг гэж үзнэ', async () => {
    const first = await post({ ...valid, email: ' Bat@Uram.MN ' });
    expect(first.body.email).toBe('bat@uram.mn');
    expect((await post(valid)).status).toBe(409);
  });

  it('ижил и-мэйлээр зэрэг 2 хүсэлт → 201 ба 409 (500 биш)', async () => {
    const [a, b] = await Promise.all([post(valid), post(valid)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
  });

  it('нууц үг яг 8 тэмдэгт → 201 (хил)', async () => {
    expect((await post({ ...valid, password: 'Uram123!' })).status).toBe(201);
  });

  it.each([
    ['буруу и-мэйл', { ...valid, email: 'bat-uram.mn' }],
    ['7 тэмдэгт нууц үг', { ...valid, password: 'Uram12!' }],
    ['хоосон нэр', { ...valid, displayName: '   ' }],
    ['51 тэмдэгт нэр', { ...valid, displayName: 'а'.repeat(51) }],
    ['body байхгүй', undefined],
  ])('%s → 400', async (_name, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('validation_error');
    expect(typeof res.body.message).toBe('string');
  });
});
