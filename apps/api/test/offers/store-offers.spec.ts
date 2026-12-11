import request from 'supertest';
import { createApp } from '../../src/app';
import { resetDb, testPrisma } from '../helpers/db';
import { makeStore, makeUser, SECRET } from '../helpers/users';

const prisma = testPrisma();
const T0 = new Date('2026-12-11T02:00:00Z');
const DAY = 24 * 60 * 60_000;
const app = createApp({ prisma, jwtSecret: SECRET, now: () => T0 });

beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

const valid = () => ({
  title: 'Номын 15% хөнгөлөлт',
  description: 'Бүх номонд 15%',
  creditCost: 30,
  quantity: 20,
  validUntil: new Date(T0.getTime() + 30 * DAY).toISOString(),
});
const create = (auth: string, body: object) => request(app).post('/store/offers').set('Authorization', auth).send(body);

describe('POST /store/offers — урамшуулал байршуулах (US-10)', () => {
  it('зөвшөөрөгдсөн дэлгүүр → 201', async () => {
    const { auth } = await makeStore(prisma);
    const res = await create(auth, valid());
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(Number),
      title: 'Номын 15% хөнгөлөлт',
      description: 'Бүх номонд 15%',
      creditCost: 30,
      quantityLeft: 20,
      validUntil: valid().validUntil,
      active: true,
    });
  });

  it('заавал бөглөх талбарууд → 400, талбар бүрийн алдаа', async () => {
    const { auth } = await makeStore(prisma);
    const res = await create(auth, { title: ' ', creditCost: 0, quantity: 0 });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.details).sort()).toEqual([
      'creditCost',
      'description',
      'quantity',
      'title',
      'validUntil',
    ]);
  });

  it('өнгөрсөн огноо → 400', async () => {
    const { auth } = await makeStore(prisma);
    const res = await create(auth, { ...valid(), validUntil: new Date(T0.getTime() - 1000).toISOString() });
    expect(res.status).toBe(400);
    expect(res.body.details).toEqual({ validUntil: 'Дуусах огноо ирээдүйд байх ёстой' });
  });

  it('энгийн хэрэглэгч → 403 (эрхгүй)', async () => {
    const { auth } = await makeUser(prisma);
    const res = await create(auth, valid());
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'forbidden', message: 'Энэ үйлдлийг хийх эрх танд алга' });
  });

  it('зөвшөөрөгдөөгүй дэлгүүр → 403', async () => {
    const { auth } = await makeStore(prisma, 'new@uram.mn', 'PENDING');
    const res = await create(auth, valid());
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('store_not_approved');
  });

  it('токенгүй → 401', async () => {
    expect((await request(app).post('/store/offers').send(valid())).status).toBe(401);
  });
});

describe('GET /store/offers — өөрийн урамшуулал', () => {
  it('зөвхөн өөрийн дэлгүүрийнх (хугацаа дууссан ч)', async () => {
    const a = await makeStore(prisma);
    const b = await makeStore(prisma, 'other@uram.mn');
    await create(a.auth, valid());
    await create(b.auth, { ...valid(), title: 'Бусдын' });
    const res = await request(app).get('/store/offers').set('Authorization', a.auth);
    expect(res.status).toBe(200);
    expect(res.body.map((o: { title: string }) => o.title)).toEqual(['Номын 15% хөнгөлөлт']);
  });
});

describe('GET /offers — хэрэглэгчид харагдах (US-10)', () => {
  it('зөвхөн идэвхтэй, тоо үлдсэн, хугацаа дуусаагүй, зөвшөөрөгдсөн дэлгүүрийнх', async () => {
    const { store } = await makeStore(prisma);
    const pending = await makeStore(prisma, 'pending@uram.mn', 'PENDING');
    const future = new Date(T0.getTime() + DAY);
    const base = { storeId: store.id, description: 'т', creditCost: 10, quantityLeft: 5, validUntil: future };
    await prisma.offer.createMany({
      data: [
        { ...base, title: 'Харагдах' },
        { ...base, title: 'Хугацаа дууссан', validUntil: new Date(T0.getTime() - 1000) },
        { ...base, title: 'Дууссан', quantityLeft: 0 },
        { ...base, title: 'Идэвхгүй', active: false },
        { ...base, title: 'Зөвшөөрөгдөөгүй дэлгүүр', storeId: pending.store.id },
      ],
    });
    const { auth } = await makeUser(prisma);
    const res = await request(app).get('/offers').set('Authorization', auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      {
        id: expect.any(Number),
        title: 'Харагдах',
        description: 'т',
        creditCost: 10,
        quantityLeft: 5,
        validUntil: future.toISOString(),
        storeName: store.name,
      },
    ]);
  });
});
