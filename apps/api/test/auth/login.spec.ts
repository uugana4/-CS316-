import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { hashPassword } from '../../src/auth/password';
import { resetDb, testPrisma } from '../helpers/db';

const SECRET = 'test-secret';
const prisma = testPrisma();
const app = createApp({ prisma, jwtSecret: SECRET });
const PW = 'Uram1234!';

beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

async function makeUser(email: string, role: 'USER' | 'CLUB' | 'STORE' | 'ADMIN' = 'USER') {
  return prisma.user.create({ data: { email, passwordHash: hashPassword(PW), displayName: 'Тест', role } });
}
const login = (body?: object) => request(app).post('/auth/login').send(body);
const BAD = { error: 'invalid_credentials', message: 'И-мэйл эсвэл нууц үг буруу' };

describe('POST /auth/login (US-02)', () => {
  it('зөв → 200, токен ба хэрэглэгч (hash-гүй)', async () => {
    const u = await makeUser('bat@uram.mn');
    const res = await login({ email: 'bat@uram.mn', password: PW });
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: u.id, email: 'bat@uram.mn', displayName: 'Тест', role: 'USER' });
    expect(jwt.verify(res.body.token, SECRET)).toMatchObject({ sub: String(u.id), role: 'USER' });
  });

  it('и-мэйлийн том жижиг үсэг, зай хамаарахгүй', async () => {
    await makeUser('bat@uram.mn');
    expect((await login({ email: ' BAT@uram.mn ', password: PW })).status).toBe(200);
  });

  it('буруу нууц үг → 401, нэг ижил мессеж', async () => {
    await makeUser('bat@uram.mn');
    const res = await login({ email: 'bat@uram.mn', password: 'буруу123' });
    expect(res.status).toBe(401);
    expect(res.body).toEqual(BAD);
  });

  it('бүртгэлгүй и-мэйл → 401, яг ижил мессеж', async () => {
    const res = await login({ email: 'none@uram.mn', password: PW });
    expect(res.status).toBe(401);
    expect(res.body).toEqual(BAD);
  });

  it('зөвшөөрөгдөөгүй клуб → 403', async () => {
    const owner = await makeUser('club@uram.mn', 'CLUB');
    await prisma.club.create({ data: { ownerId: owner.id, name: 'Клуб', status: 'PENDING' } });
    const res = await login({ email: 'club@uram.mn', password: PW });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('not_approved');
  });

  it('зөвшөөрөгдсөн клуб → 200', async () => {
    const owner = await makeUser('club@uram.mn', 'CLUB');
    await prisma.club.create({ data: { ownerId: owner.id, name: 'Клуб', status: 'APPROVED' } });
    expect((await login({ email: 'club@uram.mn', password: PW })).status).toBe(200);
  });

  it('зөвшөөрөгдөөгүй дэлгүүр → 403', async () => {
    const owner = await makeUser('store@uram.mn', 'STORE');
    await prisma.store.create({ data: { ownerId: owner.id, name: 'Дэлгүүр', address: 'УБ', status: 'PENDING' } });
    expect((await login({ email: 'store@uram.mn', password: PW })).status).toBe(403);
  });

  it('body байхгүй → 400', async () => {
    const res = await login();
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('validation_error');
  });
});

describe('GET /auth/me — токеноор хэрэглэгчээ авах', () => {
  it('хүчинтэй токен → 200, хэрэглэгч', async () => {
    const u = await makeUser('bat@uram.mn');
    const { body } = await login({ email: 'bat@uram.mn', password: PW });
    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: u.id, email: 'bat@uram.mn', displayName: 'Тест', role: 'USER' });
  });

  it('токенгүй → 401', async () => {
    expect((await request(app).get('/auth/me')).status).toBe(401);
  });

  it('хуурамч түлхүүрээр гарын үсэг зурсан токен → 401', async () => {
    const fake = jwt.sign({ sub: '1', role: 'ADMIN' }, 'өөр-түлхүүр');
    expect((await request(app).get('/auth/me').set('Authorization', `Bearer ${fake}`)).status).toBe(401);
  });
});
