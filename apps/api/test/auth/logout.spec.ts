import request from 'supertest';
import { createApp } from '../../src/app';
import { hashPassword } from '../../src/auth/password';
import { signToken } from '../../src/auth/token';
import { resetDb, testPrisma } from '../helpers/db';

const SECRET = 'test-secret';
const prisma = testPrisma();
const app = createApp({ prisma, jwtSecret: SECRET });
const PW = 'Uram1234!';
const PW_HASH = hashPassword(PW);

beforeEach(async () => {
  await resetDb(prisma);
  await prisma.user.create({ data: { email: 'bat@uram.mn', passwordHash: PW_HASH, displayName: 'Бат' } });
});
afterAll(() => prisma.$disconnect());

async function loginToken() {
  const res = await request(app).post('/auth/login').send({ email: 'bat@uram.mn', password: PW });
  return res.body.token as string;
}
const me = (token: string) => request(app).get('/auth/me').set('Authorization', `Bearer ${token}`);
const logout = (token: string) => request(app).post('/auth/logout').set('Authorization', `Bearer ${token}`);

describe('POST /auth/logout — токеныг сервер дээр хүчингүй болгох (US-17)', () => {
  it('гарсны дараа хуучин токен 401', async () => {
    const token = await loginToken();
    expect((await me(token)).status).toBe(200);
    expect((await logout(token)).status).toBe(204);
    expect((await me(token)).status).toBe(401);
  });

  it('бүх төхөөрөмжийн токен хүчингүй болно', async () => {
    const phone = await loginToken();
    const tablet = await loginToken();
    await logout(phone);
    expect((await me(tablet)).status).toBe(401);
  });

  it('бусад хамгаалагдсан маршрутад ч хүчингүй (/me/credits)', async () => {
    const token = await loginToken();
    await logout(token);
    expect((await request(app).get('/me/credits').set('Authorization', `Bearer ${token}`)).status).toBe(401);
  });

  it('дахин нэвтэрвэл шинэ токен ажиллана', async () => {
    await logout(await loginToken());
    expect((await me(await loginToken())).status).toBe(200);
  });

  it('токенгүй → 401', async () => {
    expect((await request(app).post('/auth/logout')).status).toBe(401);
  });

  it('устгагдсан хэрэглэгчийн токен 401 (өмнө нь 7 хоног ажилладаг байсан)', async () => {
    const ghost = await prisma.user.create({ data: { email: 'ghost@uram.mn', passwordHash: 'x', displayName: 'Г' } });
    const token = signToken(ghost, SECRET);
    await prisma.user.delete({ where: { id: ghost.id } });
    expect((await request(app).get('/me/credits').set('Authorization', `Bearer ${token}`)).status).toBe(401);
  });
});
