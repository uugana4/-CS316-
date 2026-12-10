import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

// Prisma 7-ийн тохиргоо: схем, migration-ийн байршил, холболтын хаяг, seed команд
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
