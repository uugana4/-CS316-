import type { Request, Response } from 'express';
import { z } from 'zod';
import type { LoginOutcome, PrismaClient } from '../generated/prisma/client';
import { parseBody } from '../validation';
import { hashPassword, verifyPassword } from './password';
import { signToken } from './token';

const LOGIN_MSG = 'И-мэйл, нууц үгээ оруулна уу';
const loginSchema = z.object({
  email: z.string({ error: LOGIN_MSG }).trim().toLowerCase().min(1, LOGIN_MSG),
  password: z.string({ error: LOGIN_MSG }).min(1, LOGIN_MSG),
});

const BAD_CREDENTIALS = { error: 'invalid_credentials', message: 'И-мэйл эсвэл нууц үг буруу' };
// Бүртгэлгүй и-мэйлд ч hash шалгаж, хариуны хугацааг ижил байлгана (и-мэйл таах боломжгүй).
const DUMMY_HASH = hashPassword('timing-equalizer');
const MAX_USER_AGENT = 200;

export function loginHandler(prisma: PrismaClient, secret: string, now: () => Date = () => new Date()) {
  return async (req: Request, res: Response): Promise<void> => {
    const { email, password } = parseBody(loginSchema, req.body);

    // Оролдлого бүрийг бүртгэнэ (US-16). Нууц үгийг (буруу оруулсныг ч) хэзээ ч хадгалахгүй.
    const record = (outcome: LoginOutcome, userId: number | null) =>
      prisma.loginAttempt.create({
        data: {
          email,
          userId,
          outcome,
          ip: req.ip ?? null,
          userAgent: req.get('user-agent')?.slice(0, MAX_USER_AGENT) ?? null,
          createdAt: now(),
        },
      });

    const user = await prisma.user.findUnique({
      where: { email },
      include: { club: { select: { status: true } }, store: { select: { status: true } } },
    });
    const passwordOk = verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordOk) {
      await record(user ? 'WRONG_PASSWORD' : 'UNKNOWN_EMAIL', user?.id ?? null);
      res.status(401).json(BAD_CREDENTIALS);
      return;
    }

    // Клуб, дэлгүүр зөвхөн админ зөвшөөрсний дараа нэвтэрнэ (US-14)
    if (user.role === 'CLUB' || user.role === 'STORE') {
      const org = user.role === 'CLUB' ? user.club : user.store;
      if (org?.status !== 'APPROVED') {
        await record('NOT_APPROVED', user.id);
        res.status(403).json({
          error: 'not_approved',
          message: 'Таны байгууллагын бүртгэлийг админ хараахан зөвшөөрөөгүй байна',
        });
        return;
      }
    }

    await record('SUCCESS', user.id);
    const { id, displayName, role } = user;
    res.json({ token: signToken(user, secret), user: { id, email: user.email, displayName, role } });
  };
}
