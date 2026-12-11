import type { Request, Response } from 'express';
import { z } from 'zod';
import { loadEconomy } from '../credits/ledger';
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
const MIN = 60_000;
// RATE_LIMITED нь тоонд орохгүй — эс бөгөөс хаалт өөрийгөө сунгана
const FAILURES: LoginOutcome[] = ['WRONG_PASSWORD', 'UNKNOWN_EMAIL'];

// US-18: тухайн и-мэйлээр сүүлийн N минутад (тэр хугацааны сүүлийн амжилттай нэвтрэлтээс хойш)
// хэтэрхий олон удаа буруу оролдсон бол хаалт нээгдэх хүртэлх секундийг буцаана, эс бөгөөс null.
async function lockedForSeconds(prisma: PrismaClient, email: string, t: Date): Promise<number | null> {
  const eco = await loadEconomy(prisma);
  const lockMs = eco.loginLockMinutes * MIN;
  const windowStart = new Date(t.getTime() - lockMs);
  const lastSuccess = await prisma.loginAttempt.findFirst({
    where: { email, outcome: 'SUCCESS', createdAt: { gte: windowStart } },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });
  const failures = await prisma.loginAttempt.findMany({
    where: {
      email,
      outcome: { in: FAILURES },
      createdAt: lastSuccess ? { gt: lastSuccess.createdAt } : { gte: windowStart },
    },
    orderBy: { createdAt: 'desc' },
    take: eco.loginMaxFailures,
    select: { createdAt: true },
  });
  if (failures.length < eco.loginMaxFailures) return null;
  const until = failures[failures.length - 1].createdAt.getTime() + lockMs;
  return Math.max(1, Math.ceil((until - t.getTime()) / 1000));
}

export function loginHandler(prisma: PrismaClient, secret: string, now: () => Date = () => new Date()) {
  return async (req: Request, res: Response): Promise<void> => {
    const { email, password } = parseBody(loginSchema, req.body);
    const t = now();

    // Оролдлого бүрийг бүртгэнэ (US-16). Нууц үгийг (буруу оруулсныг ч) хэзээ ч хадгалахгүй.
    const record = (outcome: LoginOutcome, userId: number | null) =>
      prisma.loginAttempt.create({
        data: {
          email,
          userId,
          outcome,
          ip: req.ip ?? null,
          userAgent: req.get('user-agent')?.slice(0, MAX_USER_AGENT) ?? null,
          createdAt: t,
        },
      });

    const user = await prisma.user.findUnique({
      where: { email },
      include: { club: { select: { status: true } }, store: { select: { status: true } } },
    });

    // Нууц үгийг шалгахаас өмнө: хаагдсан үед зөв нууц үг ч нэвтрэхгүй (US-18)
    const wait = await lockedForSeconds(prisma, email, t);
    if (wait !== null) {
      await record('RATE_LIMITED', user?.id ?? null);
      res.set('Retry-After', String(wait));
      res.status(429).json({
        error: 'too_many_attempts',
        message: `Хэт олон буруу оролдлого. ${Math.ceil(wait / 60)} минутын дараа дахин оролдоно уу.`,
      });
      return;
    }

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
