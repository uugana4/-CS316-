import 'dotenv/config';
import { createPrisma } from '../../src/db';
import type { PrismaClient } from '../../src/generated/prisma/client';

// Тест зөвхөн *_test санд ажиллана — хөгжүүлэлтийн өгөгдлийг устгахаас хамгаална.
export function testPrisma(): PrismaClient {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !/_test(\?|$)/.test(url)) {
    throw new Error('TEST_DATABASE_URL нь *_test өгөгдлийн сан байх ёстой (.env-ийг шалгана уу)');
  }
  return createPrisma(url);
}

// Бүх хүснэгтийг цэвэрлэж, дугаарлалтыг 1-ээс эхлүүлнэ (migration-ийн хүснэгтээс бусад).
export async function resetDb(prisma: PrismaClient): Promise<void> {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length === 0) return;
  const list = rows.map((r) => `"${r.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}
