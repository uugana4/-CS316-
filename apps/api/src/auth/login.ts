import type { Request, Response } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { hashPassword, verifyPassword } from './password';
import { signToken } from './token';
import { z } from 'zod';
import { parseBody } from '../validation';

const LOGIN_MSG = 'И-мэйл, нууц үгээ оруулна уу';
const loginSchema = z.object({
  email: z.string({ error: LOGIN_MSG }).trim().toLowerCase().min(1, LOGIN_MSG),
  password: z.string({ error: LOGIN_MSG }).min(1, LOGIN_MSG),
});

const BAD_CREDENTIALS = { error: 'invalid_credentials', message: 'И-мэйл эсвэл нууц үг буруу' };
// Бүртгэлгүй и-мэйлд ч hash шалгаж, хариуны хугацааг ижил байлгана (и-мэйл таах боломжгүй).
const DUMMY_HASH = hashPassword('timing-equalizer');

export function loginHandler(prisma: PrismaClient, secret: string) {
  return async (req: Request, res: Response): Promise<void> => {
    const { email, password } = parseBody(loginSchema, req.body);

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
