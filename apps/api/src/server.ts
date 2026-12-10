import { createApp } from './app';
import { createPrisma } from './db';

const PORT = Number(process.env.PORT ?? 4000);
createApp({ prisma: createPrisma() }).listen(PORT, '0.0.0.0', () => {
  console.log(`Урам API http://localhost:${PORT} дээр ажиллаж байна`);
});
