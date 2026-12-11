import type { NextFunction, Request, Response } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { verifyToken } from './token';

// Хариунд буцаах хэрэглэгчийн талбарууд (passwordHash хэзээ ч орохгүй)
export const PUBLIC_USER = { id: true, email: true, displayName: true, role: true } as const;

const UNAUTHORIZED = { error: 'unauthorized', message: 'Нэвтэрнэ үү' };

// Authorization: Bearer <токен> шалгаж, res.locals.userId-г тохируулна.
// Гарсан (хувилбар өөрчлөгдсөн) эсвэл устгагдсан хэрэглэгчийн токен хүчингүй (US-17) — хүсэлт бүрт нэг PK query.
export function requireAuth(secret: string, prisma: PrismaClient) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const payload = token ? verifyToken(token, secret) : null;
    const userId = Number(payload?.sub);
    if (!payload || !Number.isInteger(userId)) {
      res.status(401).json(UNAUTHORIZED);
      return;
    }
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { tokenVersion: true, role: true } });
    if (!user || user.tokenVersion !== payload.tv) {
      res.status(401).json(UNAUTHORIZED);
      return;
    }
    res.locals.userId = userId;
    res.locals.role = user.role; // эрхийн хяналтад DB-ийн одоогийн дүр (Лаб 10)
    next();
  };
}

export function meHandler(prisma: PrismaClient) {
  return async (_req: Request, res: Response): Promise<void> => {
    const user = await prisma.user.findUnique({ where: { id: res.locals.userId }, select: PUBLIC_USER });
    if (!user) {
      res.status(401).json(UNAUTHORIZED);
      return;
    }
    res.json(user);
  };
}

// Гарах (US-17): хувилбарыг нэмснээр энэ хэрэглэгчийн өмнө олгосон бүх токен хүчингүй болно
export function logoutHandler(prisma: PrismaClient) {
  return async (_req: Request, res: Response): Promise<void> => {
    await prisma.user.update({ where: { id: res.locals.userId }, data: { tokenVersion: { increment: 1 } } });
    res.status(204).end();
  };
}
