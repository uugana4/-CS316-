import { signToken } from '../../src/auth/token';
import type { PrismaClient } from '../../src/generated/prisma/client';

export const SECRET = 'test-secret';
const bearer = (user: { id: number; role: string; tokenVersion: number }) => `Bearer ${signToken(user, SECRET)}`;

export async function makeUser(prisma: PrismaClient, email = 'bat@uram.mn') {
  const user = await prisma.user.create({ data: { email, passwordHash: 'x', displayName: 'Бат' } });
  return { user, auth: bearer(user) };
}

// Дэлгүүрийн эзэн + дэлгүүр (анхдагч: зөвшөөрөгдсөн)
export async function makeStore(
  prisma: PrismaClient,
  email = 'store@uram.mn',
  status: 'APPROVED' | 'PENDING' = 'APPROVED',
) {
  const user = await prisma.user.create({ data: { email, passwordHash: 'x', displayName: 'Дэлгүүр', role: 'STORE' } });
  const store = await prisma.store.create({ data: { ownerId: user.id, name: `Ном ${email}`, address: 'УБ', status } });
  return { user, store, auth: bearer(user) };
}
