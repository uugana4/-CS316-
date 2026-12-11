import type { Request, Response } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { hashPassword } from './password';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const MAX_NAME = 50;

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
}

type Validation = { ok: true; value: RegisterInput } | { ok: false; message: string };

// Оролтыг шалгаж цэвэрлэнэ. И-мэйлийг жижиг үсгээр, зайгүй хадгална.
export function validateRegister(body: unknown): Validation {
  const b = (body ?? {}) as Record<string, unknown>;
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  const password = typeof b.password === 'string' ? b.password : '';
  const displayName = typeof b.displayName === 'string' ? b.displayName.trim() : '';
  if (!EMAIL_RE.test(email)) return { ok: false, message: 'И-мэйл хаяг буруу байна' };
  if (password.length < MIN_PASSWORD) return { ok: false, message: 'Нууц үг дор хаяж 8 тэмдэгт байх ёстой' };
  if (!displayName) return { ok: false, message: 'Нэрээ оруулна уу' };
  if (displayName.length > MAX_NAME) return { ok: false, message: 'Нэр 50 тэмдэгтээс урт байж болохгүй' };
  return { ok: true, value: { email, password, displayName } };
}

export function registerHandler(prisma: PrismaClient) {
  return async (req: Request, res: Response): Promise<void> => {
    const v = validateRegister(req.body);
    if (!v.ok) {
      res.status(400).json({ error: 'validation_error', message: v.message });
      return;
    }
    try {
      // Эхлээд хайхгүй, шууд үүсгэнэ: зэрэг ирсэн хүсэлтийг DB-ийн @unique барина.
      const user = await prisma.user.create({
        data: { email: v.value.email, passwordHash: hashPassword(v.value.password), displayName: v.value.displayName },
        select: { id: true, email: true, displayName: true, role: true },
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
