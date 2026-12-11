import request from 'supertest';
import { createApp } from '../../src/app';
import { signToken } from '../../src/auth/token';
import { resetDb, testPrisma } from '../helpers/db';

const SECRET = 'test-secret';
const prisma = testPrisma();
const T0 = new Date('2026-12-11T02:00:00Z'); // Улаанбаатарын 10:00
const app = createApp({ prisma, jwtSecret: SECRET, now: () => T0 });

beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

async function makeUser(email = 'bat@uram.mn') {
  const user = await prisma.user.create({ data: { email, passwordHash: 'x', displayName: 'Бат' } });
  return { user, auth: `Bearer ${signToken(user, SECRET)}` };
}
// i-р асуултын зөв хариулт = i % 3
function makeLesson({ published = true, questions = 5, title = 'Хичээл' } = {}) {
  return prisma.lesson.create({
    data: {
      title,
      body: 'Агуулга',
      published,
      questions: {
        create: Array.from({ length: questions }, (_, i) => ({
          question: `Асуулт ${i + 1}`,
          options: ['А', 'Б', 'В'],
          correctIndex: i % 3,
        })),
      },
    },
  });
}
const ALL_RIGHT = [0, 1, 2, 0, 1];
const FOUR_RIGHT = [0, 1, 2, 0, 0]; // 80%
const THREE_RIGHT = [0, 1, 2, 1, 0]; // 60%

const get = (auth: string, path: string) => request(app).get(path).set('Authorization', auth);
const attempt = (auth: string, id: number, answers: unknown) =>
  request(app).post(`/lessons/${id}/attempts`).set('Authorization', auth).send({ answers });

describe('GET /lessons — хичээлийн жагсаалт (US-06)', () => {
  it('зөвхөн нийтлэгдсэн, асуултын тоо, кредит авсан эсэх', async () => {
    const { auth } = await makeUser();
    const l = await makeLesson({ title: 'Хөдөлгөөн' });
    await makeLesson({ published: false });
    const res = await get(auth, '/lessons');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: l.id, title: 'Хөдөлгөөн', creditReward: 5, questionCount: 5, credited: false }]);
  });

  it('тэнцэж кредит авсны дараа credited: true', async () => {
    const { auth } = await makeUser();
    const l = await makeLesson();
    await attempt(auth, l.id, ALL_RIGHT);
    expect((await get(auth, '/lessons')).body[0].credited).toBe(true);
  });
});

describe('GET /lessons/:id — хичээл унших (US-06)', () => {
  it('агуулга ба асуултууд дарааллаар, зөв хариултгүй', async () => {
    const { auth } = await makeUser();
    const l = await makeLesson();
    const res = await get(auth, `/lessons/${l.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: l.id, title: 'Хичээл', body: 'Агуулга', creditReward: 5, credited: false });
    expect(res.body.questions).toHaveLength(5);
    expect(res.body.questions[0]).toEqual({ id: expect.any(Number), question: 'Асуулт 1', options: ['А', 'Б', 'В'] });
    expect(JSON.stringify(res.body)).not.toContain('correctIndex');
  });

  it('нийтлэгдээгүй, байхгүй, тоо биш id → 404', async () => {
    const { auth } = await makeUser();
    const hidden = await makeLesson({ published: false });
    expect((await get(auth, `/lessons/${hidden.id}`)).status).toBe(404);
    expect((await get(auth, '/lessons/99999')).status).toBe(404);
    expect((await get(auth, '/lessons/abc')).status).toBe(404);
  });
});

describe('POST /lessons/:id/attempts — тест өгөх (US-07)', () => {
  it('80% → тэнцсэн, 5 кредит, гүйлгээ бичигдэнэ', async () => {
    const { user, auth } = await makeUser();
    const l = await makeLesson();
    const res = await attempt(auth, l.id, FOUR_RIGHT);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ scorePercent: 80, passed: true, creditsAwarded: 5 });
    const txs = await prisma.creditTransaction.findMany({ where: { userId: user.id } });
    expect(txs).toMatchObject([{ sourceType: 'LESSON_ATTEMPT', amount: 5 }]);
  });

  it('60% → тэнцээгүй, кредитгүй', async () => {
    const { user, auth } = await makeUser();
    const l = await makeLesson();
    expect((await attempt(auth, l.id, THREE_RIGHT)).body).toEqual({
      scorePercent: 60,
      passed: false,
      creditsAwarded: 0,
    });
    expect(await prisma.creditTransaction.count({ where: { userId: user.id } })).toBe(0);
  });

  it('нэг хичээлээр дахин тэнцвэл кредитгүй', async () => {
    const { auth } = await makeUser();
    const l = await makeLesson();
    await attempt(auth, l.id, ALL_RIGHT);
    expect((await attempt(auth, l.id, ALL_RIGHT)).body).toEqual({ scorePercent: 100, passed: true, creditsAwarded: 0 });
  });

  it('эхлээд унаад дараа нь тэнцвэл кредит авна', async () => {
    const { auth } = await makeUser();
    const l = await makeLesson();
    await attempt(auth, l.id, THREE_RIGHT);
    expect((await attempt(auth, l.id, FOUR_RIGHT)).body.creditsAwarded).toBe(5);
  });

  it('өдөрт 3 хичээлээс илүүд кредитгүй', async () => {
    const { auth } = await makeUser();
    const awarded: number[] = [];
    for (let i = 0; i < 4; i++) {
      const l = await makeLesson({ title: `Хичээл ${i}` });
      awarded.push((await attempt(auth, l.id, ALL_RIGHT)).body.creditsAwarded);
    }
    expect(awarded).toEqual([5, 5, 5, 0]);
  });

  it('өдрийн нийт хязгаарын үлдэгдлээр хязгаарлана', async () => {
    const { user, auth } = await makeUser();
    await prisma.creditTransaction.create({
      data: { userId: user.id, sourceType: 'EVENT_REGISTRATION', sourceId: 999, amount: 48, createdAt: T0 },
    });
    const l = await makeLesson();
    expect((await attempt(auth, l.id, ALL_RIGHT)).body.creditsAwarded).toBe(2);
  });

  it('хариултын тоо таарахгүй, массив биш, бүхэл тоо биш → 400', async () => {
    const { auth } = await makeUser();
    const l = await makeLesson();
    for (const bad of [[0, 1], 'abc', [0, 1, 2, 0, 'x'], [0, 1, 2, 0, 1.5]]) {
      const res = await attempt(auth, l.id, bad);
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('validation_error');
    }
  });

  it('асуултгүй хичээл → 400', async () => {
    const { auth } = await makeUser();
    const l = await makeLesson({ questions: 0 });
    const res = await attempt(auth, l.id, []);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('no_questions');
  });

  it('нийтлэгдээгүй хичээл → 404', async () => {
    const { auth } = await makeUser();
    const l = await makeLesson({ published: false });
    expect((await attempt(auth, l.id, ALL_RIGHT)).status).toBe(404);
  });

  it('зэрэг ирсэн хоёр оролдлого нийт 5-аас хэтрэхгүй (түгжээ)', async () => {
    const { auth } = await makeUser();
    const l = await makeLesson();
    const [a, b] = await Promise.all([attempt(auth, l.id, ALL_RIGHT), attempt(auth, l.id, ALL_RIGHT)]);
    expect(a.body.creditsAwarded + b.body.creditsAwarded).toBe(5);
  });

  it('токенгүй → 401', async () => {
    expect((await request(app).get('/lessons')).status).toBe(401);
  });
});
