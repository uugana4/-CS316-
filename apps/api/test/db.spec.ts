import { testPrisma, resetDb } from './helpers/db';

const prisma = testPrisma();
afterAll(() => prisma.$disconnect());

describe('тестийн өгөгдлийн сан', () => {
  it('resetDb дараа хүснэгтүүд хоосон', async () => {
    await resetDb(prisma);
    expect(await prisma.user.count()).toBe(0);
  });
});
