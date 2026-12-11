import { expireRedemptions } from '../offers/redemptions';
import { Router } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { requireAuth } from '../auth/session';
import { remaining } from '../credits/economy';
import { getBalance, getTodayTotals, loadEconomy } from '../credits/ledger';

const HISTORY_LIMIT = 50;
const LOGIN_HISTORY_LIMIT = 20; // US-16: сүүлийн 20 оролдлого

export function meRoutes(prisma: PrismaClient, secret: string, now: () => Date) {
  const router = Router();
  router.use(requireAuth(secret, prisma));

  // Нүүр дэлгэцийн үлдэгдэл ба өнөөдрийн хязгаар (US-04)
  router.get('/credits', async (_req, res) => {
    const userId = res.locals.userId as number;
    const [balance, totals, eco] = await Promise.all([
      getBalance(prisma, userId),
      getTodayTotals(prisma, userId, now()),
      loadEconomy(prisma),
    ]);
    const totalLeft = remaining(eco.dailyTotalMaxCredits, totals.totalCredits);
    res.json({
      balance,
      today: {
        earned: totals.totalCredits,
        remaining: totalLeft,
        stepCredits: totals.stepCredits,
        // Нийт хязгаар түрүүлж дүүрч болох тул алхмаар бодитоор авч болох дээд хэмжээ
        stepRemaining: Math.min(remaining(eco.stepDailyMaxCredits, totals.stepCredits), totalLeft),
      },
    });
  });

  // Гүйлгээний түүх (US-05). Ижил цагтай гүйлгээний дараалал тогтвортой байхаар id-гаар нэмж эрэмбэлнэ.
  router.get('/transactions', async (_req, res) => {
    const userId = res.locals.userId as number;
    const items = await prisma.creditTransaction.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: HISTORY_LIMIT,
      select: { id: true, amount: true, sourceType: true, createdAt: true },
    });
    res.json(items);
  });

  // Нэвтрэх түүх (US-16): зөвхөн өөрийнх, сүүлийн 20, и-мэйлийг давтахгүй
  router.get('/logins', async (_req, res) => {
    const items = await prisma.loginAttempt.findMany({
      where: { userId: res.locals.userId as number },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: LOGIN_HISTORY_LIMIT,
      select: { id: true, outcome: true, ip: true, userAgent: true, createdAt: true },
    });
    res.json(items);
  });

  // Авсан урамшууллууд (US-11): эхлээд хугацаа дууссаныг буцаана; кодыг зөвхөн хүлээгдэж буй үед харуулна
  router.get('/redemptions', async (_req, res) => {
    const userId = res.locals.userId as number;
    const t = now();
    await prisma.$transaction((tx) => expireRedemptions(tx, t));
    const items = await prisma.redemption.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: LOGIN_HISTORY_LIMIT,
      select: {
        id: true,
        code: true,
        status: true,
        expiresAt: true,
        confirmedAt: true,
        offer: { select: { title: true, store: { select: { name: true } } } },
      },
    });
    res.json(
      items.map((r) => ({
        id: r.id,
        offerTitle: r.offer.title,
        storeName: r.offer.store.name,
        code: r.status === 'PENDING' ? r.code : null,
        status: r.status,
        expiresAt: r.expiresAt,
        confirmedAt: r.confirmedAt,
      })),
    );
  });

  return router;
}
