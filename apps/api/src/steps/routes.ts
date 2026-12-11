import { z } from 'zod';
import { parseBody } from '../validation';
import { Router } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { requireAuth } from '../auth/session';
import { getTodayTotals, loadEconomy, withUserLock } from '../credits/ledger';
import { calcStepCredits, checkStepSession } from '../credits/steps';

const REJECT_MESSAGE = {
  TOO_FAST: 'Алхмын хурд хүний боломжоос хэтэрсэн тул кредит олгосонгүй',
  TOO_MANY_STEPS: 'Нэг сесст хэт олон алхам бүртгэгдсэн тул кредит олгосонгүй',
} as const;

type Result = { status: number; body: unknown };

// Алхалтын сесс (US-03). Сессийн хугацааг сервер өөрөө хэмжинэ — апп зөвхөн алхмын тоо илгээнэ.
const STEPS_MSG = 'Алхмын тоо сөрөг бус бүхэл тоо байх ёстой';
const finishSchema = z.object({
  steps: z.number({ error: STEPS_MSG }).int(STEPS_MSG).min(0, STEPS_MSG),
});

export function stepRoutes(prisma: PrismaClient, secret: string, now: () => Date): Router {
  const router = Router();
  router.use(requireAuth(secret, prisma));

  router.post('/sessions', async (_req, res) => {
    const userId: number = res.locals.userId;
    const active = await prisma.stepSession.findFirst({
      where: { userId, status: 'ACTIVE' },
      orderBy: { startedAt: 'desc' },
    });
    if (active) {
      res.status(200).json({ id: active.id, startedAt: active.startedAt.toISOString() });
      return;
    }
    const session = await prisma.stepSession.create({ data: { userId, startedAt: now() } });
    res.status(201).json({ id: session.id, startedAt: session.startedAt.toISOString() });
  });

  router.post('/sessions/:id/finish', async (req, res) => {
    const userId: number = res.locals.userId;
    const id = Number(req.params.id);
    const { steps } = parseBody(finishSchema, req.body);

    const result = await withUserLock(prisma, userId, async (tx): Promise<Result> => {
      const session = Number.isInteger(id) ? await tx.stepSession.findFirst({ where: { id, userId } }) : null;
      if (!session) return { status: 404, body: { error: 'not_found', message: 'Сесс олдсонгүй' } };
      if (session.status !== 'ACTIVE') {
        return { status: 409, body: { error: 'already_finished', message: 'Энэ сесс аль хэдийн дууссан' } };
      }

      const endedAt = now();
      const eco = await loadEconomy(tx);
      const check = checkStepSession(steps, endedAt.getTime() - session.startedAt.getTime(), eco);
      if (!check.ok) {
        await tx.stepSession.update({ where: { id }, data: { status: 'REJECTED', steps, endedAt } });
        await tx.fraudFlag.create({ data: { userId, reason: check.reason, sourceType: 'STEP_SESSION', sourceId: id } });
        return {
          status: 200,
          body: { status: 'REJECTED', creditsAwarded: 0, reason: check.reason, message: REJECT_MESSAGE[check.reason] },
        };
      }

      const credits = calcStepCredits(steps, await getTodayTotals(tx, userId, endedAt), eco);
      await tx.stepSession.update({
        where: { id },
        data: { status: 'COMPLETED', steps, endedAt, creditsAwarded: credits },
      });
      if (credits > 0) {
        // createdAt = серверийн хэмжсэн цаг: өдрийн хязгаар нэг цагаар тооцогдоно
        await tx.creditTransaction.create({
          data: { userId, amount: credits, sourceType: 'STEP_SESSION', sourceId: id, createdAt: endedAt },
        });
      }
      return { status: 200, body: { status: 'COMPLETED', creditsAwarded: credits } };
    });

    res.status(result.status).json(result.body);
  });

  return router;
}
