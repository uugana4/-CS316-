import type { CreditSource } from '../../src/generated/prisma/client';
import { getBalance, getTodayTotals, loadEconomy } from '../../src/credits/ledger';
import { DEFAULT_ECONOMY } from '../../src/credits/economy';
import { resetDb, testPrisma } from '../helpers/db';

const prisma = testPrisma();
beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

const NOW = new Date('2026-12-11T04:00:00Z'); // Улаанбаатарын 12-11 12:00

async function makeUser(email: string) {
  return prisma.user.create({ data: { email, passwordHash: 'x', displayName: 'Тест' } });
}
async function tx(userId: number, amount: number, sourceType: CreditSource, sourceId: number, at: string) {
  await prisma.creditTransaction.create({ data: { userId, amount, sourceType, sourceId, createdAt: new Date(at) } });
}

describe('getTodayTotals — Улаанбаатарын өдрөөр (#21)', () => {
  it('UB 00:01 тооцогдоно, өчигдрийн 23:59 тооцогдохгүй, зарцуулалт олсонд орохгүй', async () => {
    const u = await makeUser('a@uram.mn');
    await tx(u.id, 3, 'STEP_SESSION', 1, '2026-12-10T15:59:00Z');
    await tx(u.id, 4, 'STEP_SESSION', 2, '2026-12-10T16:01:00Z');
    await tx(u.id, 5, 'LESSON_ATTEMPT', 1, '2026-12-11T02:00:00Z');
    await tx(u.id, -5, 'REDEMPTION', 1, '2026-12-11T03:00:00Z');
    expect(await getTodayTotals(prisma, u.id, NOW)).toEqual({ stepCredits: 4, lessonsCredited: 1, totalCredits: 9 });
  });

  it('өөр хэрэглэгчийн гүйлгээг тооцохгүй', async () => {
    const a = await makeUser('a@uram.mn');
    const b = await makeUser('b@uram.mn');
    await tx(b.id, 6, 'STEP_SESSION', 1, '2026-12-11T02:00:00Z');
    expect(await getTodayTotals(prisma, a.id, NOW)).toEqual({ stepCredits: 0, lessonsCredited: 0, totalCredits: 0 });
  });
});

describe('getBalance — үлдэгдэл = бүх гүйлгээний нийлбэр', () => {
  it('3 + 4 + 5 − 5 = 7', async () => {
    const u = await makeUser('a@uram.mn');
    await tx(u.id, 3, 'STEP_SESSION', 1, '2026-12-10T15:59:00Z');
    await tx(u.id, 4, 'STEP_SESSION', 2, '2026-12-10T16:01:00Z');
    await tx(u.id, 5, 'LESSON_ATTEMPT', 1, '2026-12-11T02:00:00Z');
    await tx(u.id, -5, 'REDEMPTION', 1, '2026-12-11T03:00:00Z');
    expect(await getBalance(prisma, u.id)).toBe(7);
  });

  it('шинэ хэрэглэгч → 0', async () => {
    const u = await makeUser('a@uram.mn');
    expect(await getBalance(prisma, u.id)).toBe(0);
  });
});

describe('loadEconomy — economy_settings-ээс (#22)', () => {
  it('DB-ийн утгыг уншиж, дутууг анхдагчаар', async () => {
    await prisma.economySetting.create({ data: { key: 'LESSON_CREDIT', value: 7 } });
    expect(await loadEconomy(prisma)).toEqual({ ...DEFAULT_ECONOMY, lessonCredit: 7 });
  });
});
