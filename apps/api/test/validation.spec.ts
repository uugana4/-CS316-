import request from 'supertest';
import { createApp } from '../src/app';
import { signToken } from '../src/auth/token';
import { resetDb, testPrisma } from './helpers/db';

// Оролтын алдааны хариуны хэлбэр: message = эхний алдаа (апп харуулдаг), details = талбар бүрийн алдаа
const SECRET = 'test-secret';
const prisma = testPrisma();
const app = createApp({ prisma, jwtSecret: SECRET });

beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

async function auth() {
  const user = await prisma.user.create({ data: { email: 'bat@uram.mn', passwordHash: 'x', displayName: 'Бат' } });
  return `Bearer ${signToken(user, SECRET)}`;
}
const v = (message: string, details: Record<string, string>) => ({ error: 'validation_error', message, details });

const EMAIL = 'И-мэйл хаяг буруу байна';
const PASSWORD = 'Нууц үг дор хаяж 8 тэмдэгт байх ёстой';
const NAME = 'Нэрээ оруулна уу';
const NAME_LONG = 'Нэр 50 тэмдэгтээс урт байж болохгүй';

describe('POST /auth/register — оролтын алдаа', () => {
  const reg = (body: object) => request(app).post('/auth/register').send(body);
  const ok = { email: 'new@uram.mn', password: 'Uram1234!', displayName: 'Шинэ' };

  it('буруу и-мэйл', async () => {
    const res = await reg({ ...ok, email: 'abc' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual(v(EMAIL, { email: EMAIL }));
  });

  it('богино нууц үг', async () => {
    expect((await reg({ ...ok, password: '1234567' })).body).toEqual(v(PASSWORD, { password: PASSWORD }));
  });

  it('хоосон ба хэт урт нэр', async () => {
    expect((await reg({ ...ok, displayName: '   ' })).body).toEqual(v(NAME, { displayName: NAME }));
    expect((await reg({ ...ok, displayName: 'а'.repeat(51) })).body).toEqual(v(NAME_LONG, { displayName: NAME_LONG }));
  });

  it('олон алдаа → message нь эхнийх, details-д бүгд', async () => {
    const res = await reg({ email: 'abc', password: '1' });
    expect(res.body).toEqual(v(EMAIL, { email: EMAIL, password: PASSWORD, displayName: NAME }));
  });

  it('body байхгүй', async () => {
    const res = await request(app).post('/auth/register');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe(EMAIL);
  });
});

describe('POST /auth/login — оролтын алдаа', () => {
  it('и-мэйл, нууц үг хоосон', async () => {
    const msg = 'И-мэйл, нууц үгээ оруулна уу';
    const res = await request(app).post('/auth/login').send({ email: '  ' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual(v(msg, { email: msg, password: msg }));
  });
});

describe('POST /steps/sessions/:id/finish — оролтын алдаа', () => {
  const msg = 'Алхмын тоо сөрөг бус бүхэл тоо байх ёстой';
  it.each([['abc'], [-1], [1.5], [undefined]])('steps = %p → 400', async (steps) => {
    const a = await auth();
    const { body } = await request(app).post('/steps/sessions').set('Authorization', a);
    const res = await request(app).post(`/steps/sessions/${body.id}/finish`).set('Authorization', a).send({ steps });
    expect(res.status).toBe(400);
    expect(res.body).toEqual(v(msg, { steps: msg }));
  });
});

describe('POST /lessons/:id/attempts — оролтын алдаа', () => {
  it('хариултын тоо таарахгүй', async () => {
    const msg = 'Бүх асуултад нэг нэг хариулт сонгоно уу';
    const a = await auth();
    const lesson = await prisma.lesson.create({
      data: {
        title: 'Х',
        body: 'А',
        published: true,
        questions: { create: [{ question: 'А?', options: ['1', '2'], correctIndex: 0 }] },
      },
    });
    const res = await request(app)
      .post(`/lessons/${lesson.id}/attempts`)
      .set('Authorization', a)
      .send({ answers: [0, 1] });
    expect(res.status).toBe(400);
    expect(res.body).toEqual(v(msg, { answers: msg }));
  });
});
