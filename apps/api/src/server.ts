import { createApp } from './app';
import { createPrisma } from './db';

const PORT = Number(process.env.PORT ?? 4000);
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('JWT_SECRET тохируулаагүй байна (.env файлыг шалгана уу)');

createApp({ prisma: createPrisma(), jwtSecret: JWT_SECRET }).listen(PORT, '0.0.0.0', () => {
  console.log(`Урам API http://localhost:${PORT} дээр ажиллаж байна`);
});
