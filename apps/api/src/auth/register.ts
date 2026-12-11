import type { Request, Response } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '../generated/prisma/client';
import { parseBody } from '../validation';
import { hashPassword } from './password';
import { PUBLIC_USER } from './session';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const MAX_NAME = 50;

const EMAIL_MSG = 'И-мэйл хаяг буруу байна';
const PASSWORD_MSG = 'Нууц үг дор хаяж 8 тэмдэгт байх ёстой';
const NAME_MSG = 'Нэрээ оруулна уу';

// И-мэйлийг жижиг үсгээр, зайгүй хадгална. Талбаруудын дараалал = алдааны мессежийн дараалал.
export const registerSchema = z.object({
  email: z.string({ error: EMAIL_MSG }).trim().toLowerCase().regex(EMAIL_RE, EMAIL_MSG),
  password: z.string({ error: PASSWORD_MSG }).min(MIN_PASSWORD, PASSWORD_MSG),
  displayName: z
    .string({ error: NAME_MSG })
    .trim()
    .min(1, NAME_MSG)
    .max(MAX_NAME, 'Нэр 50 тэмдэгтээс урт байж болохгүй'),
});

export type RegisterInput = z.output<typeof registerSchema>;

type Validation = { ok: true; value: RegisterInput } | { ok: false; message: string };

export function validateRegister(body: unknown): Validation {
  const r = registerSchema.safeParse(body ?? {});
  return r.success ? { ok: true, value: r.data } : { ok: false, message: r.error.issues[0].message };
}

export function registerHandler(prisma: PrismaClient) {
  return async (req: Request, res: Response): Promise<void> => {
    const input = parseBody(registerSchema, req.body);
    try {
      // Эхлээд хайхгүй, шууд үүсгэнэ: зэрэг ирсэн хүсэлтийг DB-ийн @unique барина.
      const user = await prisma.user.create({
        data: { email: input.email, passwordHash: hashPassword(input.password), displayName: input.displayName },
        select: PUBLIC_USER,
      });
      res.status(201).json(user);
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        res.status(409).json({ error: 'email_taken', message: 'Энэ и-мэйл бүртгэлтэй байна' });
        return;
      }
      throw e;
    }
  };
}
