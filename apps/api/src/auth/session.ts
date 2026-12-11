import type { NextFunction, Request, Response } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { verifyToken } from './token';

// Хариунд буцаах хэрэглэгчийн талбарууд (passwordHash хэзээ ч орохгүй)
export const PUBLIC_USER = { id: true, email: true, displayName: true, role: true } as const;

// Authorization: Bearer <токен> шалгаж, res.locals.userId-г тохируулна.
export function requireAuth(secret: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const payload = token ? verifyToken(token, secret) : null;
    if (!payload) {
      res.status(401).json({ error: 'unauthorized', message: 'Нэвтэрнэ үү' });
      return;
    }
    res.locals.userId = Number(payload.sub);
    next();
  };
}

export function meHandler(prisma: PrismaClient) {
  return async (_req: Request, res: Response): Promise<void> => {
    const user = await prisma.user.findUnique({ where: { id: res.locals.userId }, select: PUBLIC_USER });
    if (!user) {
      res.status(401).json({ error: 'unauthorized', message: 'Нэвтэрнэ үү' });
      return;
    }
    res.json(user);
  };
}
