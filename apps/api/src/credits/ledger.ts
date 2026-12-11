import type { CreditSource, Prisma, PrismaClient } from '../generated/prisma/client';
import { startOfUbDay } from './day';
import { Economy, TodayTotals, economyFromRows } from './economy';

// Энгийн холболт эсвэл транзакц доторх холболт
type Db = PrismaClient | Prisma.TransactionClient;

// Кредит олгодог эх сурвалжууд (зарцуулалт, буцаалт «олсон» дүнд орохгүй)
const EARNING_SOURCES: CreditSource[] = ['STEP_SESSION', 'LESSON_ATTEMPT', 'EVENT_REGISTRATION'];

// Хэрэглэгчийн өнөөдөр (Улаанбаатарын цагаар) олсон дүн — өдрийн хязгаарыг тооцоход (#21)
export async function getTodayTotals(db: Db, userId: number, now: Date = new Date()): Promise<TodayTotals> {
  const groups = await db.creditTransaction.groupBy({
    by: ['sourceType'],
    where: { userId, createdAt: { gte: startOfUbDay(now) }, sourceType: { in: EARNING_SOURCES }, amount: { gt: 0 } },
    _sum: { amount: true },
    _count: { _all: true },
  });
  const totals: TodayTotals = { stepCredits: 0, lessonsCredited: 0, totalCredits: 0 };
  for (const g of groups) {
    const sum = g._sum.amount ?? 0;
    totals.totalCredits += sum;
    if (g.sourceType === 'STEP_SESSION') totals.stepCredits = sum;
    if (g.sourceType === 'LESSON_ATTEMPT') totals.lessonsCredited = g._count._all;
  }
  return totals;
}

// Үлдэгдэл = бүх гүйлгээний нийлбэр (тусдаа баганад хадгалахгүй тул зөрөх боломжгүй)
export async function getBalance(db: Db, userId: number): Promise<number> {
  const r = await db.creditTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
  return r._sum.amount ?? 0;
}

// Кредитийн дүрмийн тохиргоог economy_settings-ээс уншина (#22)
export async function loadEconomy(db: Db): Promise<Economy> {
  return economyFromRows(await db.economySetting.findMany());
}

// Хэрэглэгч тус бүрийн түгжээтэй транзакц: нэг хэрэглэгчийн кредитийн үйлдлүүд ээлжлэн явна,
// тиймээс зэрэг ирсэн хүсэлтүүд өдрийн хязгаарыг давж чадахгүй.
export async function withUserLock<T>(
  prisma: PrismaClient,
  userId: number,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${userId}::bigint)`;
    return fn(tx);
  });
}
