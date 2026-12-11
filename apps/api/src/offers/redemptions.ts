import { randomInt } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client';

type Tx = Prisma.TransactionClient;

// 6 оронтой код. crypto.randomInt — таамаглах боломжгүй (Math.random биш).
export function randomCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

// Хүлээгдэж буй (PENDING) кодуудтай давхцахгүй код. Магадлал 1/1 000 000 тул 10 оролдлого хангалттай.
export async function uniqueCode(tx: Tx, gen: () => string): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const code = gen();
    const taken = await tx.redemption.findFirst({ where: { code, status: 'PENDING' }, select: { id: true } });
    if (!taken) return code;
  }
  throw new Error('Давхардалгүй код үүсгэж чадсангүй');
}

// Хугацаа дууссан кодуудыг EXPIRED болгож кредит, тоог буцаана (US-11). Cron-гүй: хүсэлт бүрийн эхэнд.
// updateMany-ийн status нөхцөл нь зэрэг ирсэн хүсэлтэд нэг л удаа буцаана.
export async function expireRedemptions(tx: Tx, now: Date): Promise<void> {
  const expired = await tx.redemption.findMany({
    where: { status: 'PENDING', expiresAt: { lte: now } },
    select: { id: true, userId: true, offerId: true, offer: { select: { creditCost: true } } },
    take: 100,
  });
  for (const r of expired) {
    const { count } = await tx.redemption.updateMany({
      where: { id: r.id, status: 'PENDING' },
      data: { status: 'EXPIRED' },
    });
    if (count === 0) continue; // өөр хүсэлт аль хэдийн буцаасан
    await tx.creditTransaction.create({
      data: {
        userId: r.userId,
        sourceType: 'REDEMPTION_REFUND',
        sourceId: r.id,
        amount: r.offer.creditCost,
        createdAt: now,
      },
    });
    await tx.offer.update({ where: { id: r.offerId }, data: { quantityLeft: { increment: 1 } } });
  }
}
