import type { Request, Response } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { hashPassword, verifyPassword } from './password';
import { signToken } from './token';

const BAD_CREDENTIALS = { error: 'invalid_credentials', message: 'И-мэйл эсвэл нууц үг буруу' };
// Бүртгэлгүй и-мэйлд ч hash шалгаж, хариуны хугацааг ижил байлгана (и-мэйл таах боломжгүй).
const DUMMY_HASH = hashPassword('timing-equalizer');

export function loginHandler(prisma: PrismaClient, secret: string) {
  return async (req: Request, res: Response): Promise<void> => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
    const password = typeof b.password === 'string' ? b.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'validation_error', message: 'И-мэйл, нууц үгээ оруулна уу' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { club: { select: { status: true } }, store: { select: { status: true } } },
    });
    const passwordOk = verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordOk) {
      res.status(401).json(BAD_CREDENTIALS);
      return;
    }

    // Клуб, дэлгүүр зөвхөн админ зөвшөөрсний дараа нэвтэрнэ (US-14)
    if (user.role === 'CLUB' || user.role === 'STORE') {
      const org = user.role === 'CLUB' ? user.club : user.store;
      if (org?.status !== 'APPROVED') {
        res.status(403).json({
          error: 'not_approved',
          message: 'Таны байгууллагын бүртгэлийг админ хараахан зөвшөөрөөгүй байна',
        });
        return;
      }
    }

    const { id, displayName, role } = user;
    res.json({ token: signToken(user, secret), user: { id, email: user.email, displayName, role } });
  };
}
