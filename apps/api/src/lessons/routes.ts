import { z } from 'zod';
import { parseBody } from '../validation';
import { Router } from 'express';
import type { Prisma, PrismaClient } from '../generated/prisma/client';
import { requireAuth } from '../auth/session';
import { getTodayTotals, loadEconomy, withUserLock } from '../credits/ledger';
import { calcLessonCredits, scoreQuiz } from '../credits/lessons';

type Db = PrismaClient | Prisma.TransactionClient;

const ANSWERS_MSG = 'Бүх асуултад нэг нэг хариулт сонгоно уу';
// Хариултын тоо хичээлийн асуултын тоотой яг таарах ёстой
const attemptSchema = (count: number) =>
  z.object({
    answers: z
      .array(z.number({ error: ANSWERS_MSG }).int(ANSWERS_MSG), { error: ANSWERS_MSG })
      .length(count, ANSWERS_MSG),
  });

const NOT_FOUND = { error: 'not_found', message: 'Хичээл олдсонгүй' };
const MAX_INT = 2_147_483_647;

// URL-ын id → эерэг Int, эс бөгөөс null (буруу id-д Prisma 500 өгөхгүй, 404 болно)
function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 && id <= MAX_INT ? id : null;
}

// Кредит авсан хичээлүүд. «Тэнцсэн» биш бодит гүйлгээгээр: хязгаар дүүрснээс 0 авсан бол дараа дахин авах эрхтэй.
async function creditedLessonIds(db: Db, userId: number): Promise<Set<number>> {
  const txs = await db.creditTransaction.findMany({
    where: { userId, sourceType: 'LESSON_ATTEMPT' },
    select: { sourceId: true },
  });
  if (txs.length === 0) return new Set();
  const attempts = await db.lessonAttempt.findMany({
    where: { id: { in: txs.map((t) => t.sourceId) } },
    select: { lessonId: true },
  });
  return new Set(attempts.map((a) => a.lessonId));
}

export function lessonRoutes(prisma: PrismaClient, secret: string, now: () => Date) {
  const router = Router();
  router.use(requireAuth(secret, prisma));

  // Нийтлэгдсэн хичээлүүд (US-06)
  router.get('/', async (_req, res) => {
    const userId = res.locals.userId as number;
    const lessons = await prisma.lesson.findMany({
      where: { published: true },
      orderBy: { id: 'asc' },
      select: { id: true, title: true, creditReward: true, _count: { select: { questions: true } } },
    });
    const credited = await creditedLessonIds(prisma, userId);
    res.json(
      lessons.map((l) => ({
        id: l.id,
        title: l.title,
        creditReward: l.creditReward,
        questionCount: l._count.questions,
        credited: credited.has(l.id),
      })),
    );
  });

  // Хичээл унших: зөв хариултыг буцаахгүй (US-06)
  router.get('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json(NOT_FOUND);
    const lesson = await prisma.lesson.findFirst({
      where: { id, published: true },
      select: {
        id: true,
        title: true,
        body: true,
        creditReward: true,
        // Харуулах ба шалгах дараалал ижил байх ёстой
        questions: { orderBy: { id: 'asc' }, select: { id: true, question: true, options: true } },
      },
    });
    if (!lesson) return res.status(404).json(NOT_FOUND);
    const credited = await creditedLessonIds(prisma, res.locals.userId as number);
    res.json({ ...lesson, credited: credited.has(id) });
  });

  // Тест өгөх: ≥ 80% → кредит, хичээлээр нэг удаа, өдөрт ≤ 3 (US-07)
  router.post('/:id/attempts', async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json(NOT_FOUND);
    const lesson = await prisma.lesson.findFirst({
      where: { id, published: true },
      select: { creditReward: true, questions: { orderBy: { id: 'asc' }, select: { correctIndex: true } } },
    });
    if (!lesson) return res.status(404).json(NOT_FOUND);
    if (lesson.questions.length === 0) {
      return res.status(400).json({ error: 'no_questions', message: 'Энэ хичээлд асуулт алга' });
    }
    const { answers } = parseBody(attemptSchema(lesson.questions.length), req.body);

    const userId = res.locals.userId as number;
    const at = now();
    const result = await withUserLock(prisma, userId, async (tx) => {
      const eco = await loadEconomy(tx);
      const score = scoreQuiz(
        answers as number[],
        lesson.questions.map((q) => q.correctIndex),
        eco,
      );
      // Транзакц нэг холболттой тул query-нүүдийг дараалан ажиллуулна
      const credited = await creditedLessonIds(tx, userId);
      const today = await getTodayTotals(tx, userId, at);
      const creditsAwarded = calcLessonCredits(score.passed, credited.has(id), today, {
        ...eco,
        lessonCredit: lesson.creditReward, // хичээл бүр өөрийн шагналтай
      });
      const att = await tx.lessonAttempt.create({
        data: { userId, lessonId: id, scorePercent: score.scorePercent, passed: score.passed, createdAt: at },
      });
      if (creditsAwarded > 0) {
        await tx.creditTransaction.create({
          data: { userId, sourceType: 'LESSON_ATTEMPT', sourceId: att.id, amount: creditsAwarded, createdAt: at },
        });
      }
      return { ...score, creditsAwarded };
    });
    res.status(201).json(result);
  });

  return router;
}
