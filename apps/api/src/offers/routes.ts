import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../auth/roles';
import { requireAuth } from '../auth/session';
import { getBalance, loadEconomy, withUserLock } from '../credits/ledger';
import { AppError, ConflictError, NotFoundError, ValidationError } from '../errors';
import type { PrismaClient } from '../generated/prisma/client';
import { parseBody } from '../validation';
import { expireRedemptions, uniqueCode } from './redemptions';

const TITLE = 'Гарчиг оруулна уу (80 хүртэл тэмдэгт)';
const DESC = 'Хөнгөлөлтийн тайлбар оруулна уу (200 хүртэл тэмдэгт)';
const COST = 'Кредитийн үнэ 1–10000 бүхэл тоо байна';
const QTY = 'Тоо хязгаар 1–1000 бүхэл тоо байна';
const DATE = 'Дуусах огноо буруу байна';
const FUTURE = 'Дуусах огноо ирээдүйд байх ёстой';
const OFFER_NOT_FOUND = 'Урамшуулал олдсонгүй эсвэл хугацаа нь дууссан';
const CODE = 'Код 6 оронтой тоо байна';
const CODE_NOT_FOUND = 'Код олдсонгүй';
const CODE_USED = 'Энэ код аль хэдийн ашиглагдсан';
const CODE_EXPIRED = 'Кодын хугацаа дууссан — хэрэглэгчийн кредит буцсан';
const MIN = 60_000;
const MAX_INT = 2_147_483_647;

const offerSchema = z.object({
  title: z.string({ error: TITLE }).trim().min(1, TITLE).max(80, TITLE),
  description: z.string({ error: DESC }).trim().min(1, DESC).max(200, DESC),
  creditCost: z.number({ error: COST }).int(COST).min(1, COST).max(10_000, COST),
  quantity: z.number({ error: QTY }).int(QTY).min(1, QTY).max(1_000, QTY),
  validUntil: z.iso.datetime({ error: DATE }).transform((s) => new Date(s)),
});

const confirmSchema = z.object({ code: z.string({ error: CODE }).regex(/^\d{6}$/, CODE) });

const OFFER_FIELDS = {
  id: true,
  title: true,
  description: true,
  creditCost: true,
  quantityLeft: true,
  validUntil: true,
} as const;

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 && id <= MAX_INT ? id : null;
}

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

  // Кодыг баталгаажуулах (US-12): зөвхөн өөрийн урамшууллын код. Өөр дэлгүүрийнх 404 — байгааг ч хэлэхгүй.
  router.post('/redemptions/confirm', async (req, res) => {
    const { code } = parseBody(confirmSchema, req.body);
    const storeId = res.locals.storeId as number;
    const t = now();
    // Тусдаа транзакц: доорх алдаа (409, 410 г.м.) хугацаа дууссаны буцаалтыг устгахгүй
    await prisma.$transaction((tx) => expireRedemptions(tx, t));
    const result = await prisma.$transaction(async (tx) => {
      const where = { code, offer: { storeId } };
      // Нэг атом үйлдэл: зөвхөн хүлээгдэж буй кодыг. Зэрэг ирсэн хоёр дахь хүсэлт мөрийн түгжээг хүлээгээд count 0 авна.
      const { count } = await tx.redemption.updateMany({
        where: { ...where, status: 'PENDING' },
        data: { status: 'CONFIRMED', confirmedAt: t },
      });
      // Хамгийн сүүлийнх: PENDING код нэг л байдаг тул баталгаажсан нь энэ
      const latest = await tx.redemption.findFirst({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true, status: true, offer: { select: { title: true } } },
      });
      if (!latest) throw new NotFoundError(CODE_NOT_FOUND);
      if (count === 1) return { id: latest.id, offerTitle: latest.offer.title, confirmedAt: t };
      if (latest.status === 'EXPIRED') throw new AppError(410, 'code_expired', CODE_EXPIRED);
      throw new ConflictError('already_used', CODE_USED);
    });
    res.json(result);
  });

  return router;
}

// Хэрэглэгчид харагдах урамшуулал (US-10) ба авах (US-11)
export function offerRoutes(prisma: PrismaClient, secret: string, now: () => Date, codeGen: () => string) {
  const router = Router();
  router.use(requireAuth(secret, prisma));

  // Дууссан, хугацаа өнгөрсөн, идэвхгүй, зөвшөөрөгдөөгүй дэлгүүрийнх автоматаар алга
  router.get('/', async (_req, res) => {
    const offers = await prisma.offer.findMany({
      where: { active: true, quantityLeft: { gt: 0 }, validUntil: { gt: now() }, store: { status: 'APPROVED' } },
      orderBy: [{ validUntil: 'asc' }, { id: 'asc' }],
      select: { ...OFFER_FIELDS, store: { select: { name: true } } },
    });
    res.json(offers.map(({ store, ...o }) => ({ ...o, storeName: store.name })));
  });

  // Урамшуулал авах (US-11): хэрэглэгчийн түгжээтэй нэг транзакц — алдаа гарвал бүгд буцна
  router.post('/:id/redeem', requireRole('USER'), async (req, res) => {
    const id = parseId(String(req.params.id));
    if (!id) throw new NotFoundError(OFFER_NOT_FOUND);
    const userId = res.locals.userId as number;
    const t = now();
    // Тусдаа транзакц: доорх алдаа (409, 410 г.м.) хугацаа дууссаны буцаалтыг устгахгүй
    await prisma.$transaction((tx) => expireRedemptions(tx, t));
    const result = await withUserLock(prisma, userId, async (tx) => {
      const offer = await tx.offer.findFirst({
        where: { id, active: true, validUntil: { gt: t }, store: { status: 'APPROVED' } },
        select: { title: true, creditCost: true },
      });
      if (!offer) throw new NotFoundError(OFFER_NOT_FOUND);
      const balance = await getBalance(tx, userId);
      if (balance < offer.creditCost) {
        throw new ConflictError(
          'insufficient_credits',
          `Кредит хүрэлцэхгүй байна: ${offer.creditCost} хэрэгтэй, танд ${balance} байна`,
        );
      }
      // Атомаар хасна: өөр хэрэглэгчид сүүлийн ширхгийг зэрэг авахад зөвхөн нэг нь амжина
      const { count } = await tx.offer.updateMany({
        where: { id, quantityLeft: { gt: 0 } },
        data: { quantityLeft: { decrement: 1 } },
      });
      if (count === 0) throw new ConflictError('sold_out', 'Урамшуулал дууссан байна');
      const eco = await loadEconomy(tx);
      const code = await uniqueCode(tx, codeGen);
      const expiresAt = new Date(t.getTime() + eco.redemptionCodeTtlMinutes * MIN);
      const r = await tx.redemption.create({
        data: { offerId: id, userId, code, expiresAt, createdAt: t },
        select: { id: true },
      });
      await tx.creditTransaction.create({
        data: { userId, sourceType: 'REDEMPTION', sourceId: r.id, amount: -offer.creditCost, createdAt: t },
      });
      return { id: r.id, code, expiresAt, offerTitle: offer.title };
    });
    res.status(201).json(result);
  });

  return router;
}
