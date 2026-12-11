import type { NextFunction, Request, Response } from 'express';

// Эрхийн хяналт (Лаб 10): requireAuth-ийн дараа. Дүрийг DB-ээс уншсан тул өөрчлөлт шууд хүчинтэй.
export function requireRole(...roles: string[]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    if (!roles.includes(res.locals.role as string)) {
      res.status(403).json({ error: 'forbidden', message: 'Энэ үйлдлийг хийх эрх танд алга' });
      return;
    }
    next();
  };
}
