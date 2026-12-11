import { Router } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { requireAuth } from '../auth/session';
import { remaining } from '../credits/economy';
import { getBalance, getTodayTotals, loadEconomy } from '../credits/ledger';

export function meRoutes(prisma: PrismaClient, secret: string, now: () => Date) {
  const router = Router();
  router.use(requireAuth(secret));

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

  return router;
}
