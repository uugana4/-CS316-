import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

// Prisma 7-д PostgreSQL-ийн холбогч (adapter) заавал хэрэгтэй.
export function createPrisma(url: string | undefined = process.env.DATABASE_URL): PrismaClient {
  if (!url) throw new Error('DATABASE_URL тохируулаагүй байна (.env файлыг шалгана уу)');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}
