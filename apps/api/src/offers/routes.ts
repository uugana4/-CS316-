import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../auth/roles';
import { requireAuth } from '../auth/session';
import { ValidationError } from '../errors';
import type { PrismaClient } from '../generated/prisma/client';
import { parseBody } from '../validation';

const TITLE = 'Гарчиг оруулна уу (80 хүртэл тэмдэгт)';
const DESC = 'Хөнгөлөлтийн тайлбар оруулна уу (200 хүртэл тэмдэгт)';
const COST = 'Кредитийн үнэ 1–10000 бүхэл тоо байна';
const QTY = 'Тоо хязгаар 1–1000 бүхэл тоо байна';
const DATE = 'Дуусах огноо буруу байна';
const FUTURE = 'Дуусах огноо ирээдүйд байх ёстой';

const offerSchema = z.object({
  title: z.string({ error: TITLE }).trim().min(1, TITLE).max(80, TITLE),
  description: z.string({ error: DESC }).trim().min(1, DESC).max(200, DESC),
  creditCost: z.number({ error: COST }).int(COST).min(1, COST).max(10_000, COST),
  quantity: z.number({ error: QTY }).int(QTY).min(1, QTY).max(1_000, QTY),
  validUntil: z.iso.datetime({ error: DATE }).transform((s) => new Date(s)),
});

const OFFER_FIELDS = {
  id: true,
  title: true,
  description: true,
  creditCost: true,
  quantityLeft: true,
  validUntil: true,
} as const;

// Дэлгүүрийн эзний маршрут (US-10, US-12): STORE дүр + админ зөвшөөрсөн дэлгүүр
export function storeRoutes(prisma: PrismaClient, secret: string, now: () => Date) {
  const router = Router();
  router.use(requireAuth(secret, prisma), requireRole('STORE'));
  router.use(async (_req, res, next) => {
    const store = await prisma.store.findUnique({
      where: { ownerId: res.locals.userId as number },
      select: { id: true, status: true },
    });
    if (store?.status !== 'APPROVED') {
      res
        .status(403)
        .json({ error: 'store_not_approved', message: 'Таны дэлгүүрийг админ хараахан зөвшөөрөөгүй байна' });
      return;
    }
    res.locals.storeId = store.id;
    next();
  });

  router.post('/offers', async (req, res) => {
    const input = parseBody(offerSchema, req.body);
    if (input.validUntil <= now()) throw new ValidationError(FUTURE, { validUntil: FUTURE });
    const offer = await prisma.offer.create({
      data: {
        storeId: res.locals.storeId as number,
        title: input.title,
        description: input.description,
        creditCost: input.creditCost,
        quantityLeft: input.quantity,
        validUntil: input.validUntil,
      },
      select: { ...OFFER_FIELDS, active: true },
    });
    res.status(201).json(offer);
  });

  router.get('/offers', async (_req, res) => {
    const offers = await prisma.offer.findMany({
      where: { storeId: res.locals.storeId as number },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { ...OFFER_FIELDS, active: true },
    });
    res.json(offers);
  });

  return router;
}

// Хэрэглэгчид харагдах урамшуулал (US-10): дууссан, хугацаа өнгөрсөн, идэвхгүй, зөвшөөрөгдөөгүй дэлгүүрийнх автоматаар алга
export function offerRoutes(prisma: PrismaClient, secret: string, now: () => Date) {
  const router = Router();
  router.use(requireAuth(secret, prisma));

  router.get('/', async (_req, res) => {
    const offers = await prisma.offer.findMany({
      where: { active: true, quantityLeft: { gt: 0 }, validUntil: { gt: now() }, store: { status: 'APPROVED' } },
      orderBy: [{ validUntil: 'asc' }, { id: 'asc' }],
      select: { ...OFFER_FIELDS, store: { select: { name: true } } },
    });
    res.json(offers.map(({ store, ...o }) => ({ ...o, storeName: store.name })));
  });

  return router;
}
