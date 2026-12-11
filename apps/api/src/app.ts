import express from 'express';
import type { PrismaClient } from './generated/prisma/client';
import { loginHandler } from './auth/login';
import { registerHandler } from './auth/register';
import { meHandler, requireAuth } from './auth/session';
import { getHealth } from './health';
import { lessonRoutes } from './lessons/routes';
import { stepRoutes } from './steps/routes';
import { meRoutes } from './me/routes';

export interface AppDeps {
  prisma?: PrismaClient;
  jwtSecret?: string;
  now?: () => Date; // тестэд хуурамч цаг тарих
}

export function createApp(deps: AppDeps = {}) {
  const app = express();
  app.use(express.json());
  app.get('/health', (_req, res) => {
    res.json(getHealth());
  });
  if (deps.prisma) {
    app.post('/auth/register', registerHandler(deps.prisma));
  }
  if (deps.prisma && deps.jwtSecret) {
    app.post('/auth/login', loginHandler(deps.prisma, deps.jwtSecret));
    app.get('/auth/me', requireAuth(deps.jwtSecret), meHandler(deps.prisma));
    app.use('/steps', stepRoutes(deps.prisma, deps.jwtSecret, deps.now ?? (() => new Date())));
    app.use('/me', meRoutes(deps.prisma, deps.jwtSecret, deps.now ?? (() => new Date())));
    app.use('/lessons', lessonRoutes(deps.prisma, deps.jwtSecret, deps.now ?? (() => new Date())));
  }
  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found', message: 'Хуудас олдсонгүй' });
  });
  return app;
}
