import { randomUUID } from 'node:crypto';
import express from 'express';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import type { PrismaClient } from './generated/prisma/client';
import { loginHandler } from './auth/login';
import { registerHandler } from './auth/register';
import { logoutHandler, meHandler, requireAuth } from './auth/session';
import { getHealth } from './health';
import { lessonRoutes } from './lessons/routes';
import { createLogger } from './logger';
import { meRoutes } from './me/routes';
import { randomCode } from './offers/redemptions';
import { offerRoutes, storeRoutes } from './offers/routes';
import { errorHandler } from './middleware/errors';
import { stepRoutes } from './steps/routes';

export interface AppDeps {
  prisma?: PrismaClient;
  jwtSecret?: string;
  now?: () => Date; // тестэд хуурамч цаг тарих
  logger?: Logger; // тестэд логийг барих
  codeGen?: () => string; // тестэд урамшууллын кодыг тогтоох
}

export function createApp(deps: AppDeps = {}) {
  const app = express();
  app.disable('x-powered-by'); // серверийн технологийг дэлгэхгүй
  const logger = deps.logger ?? createLogger();
  const now = deps.now ?? (() => new Date());

  // Хүсэлт бүрт id: логийн мөрүүдийг холбож, хэрэглэгч алдааг мэдээлэхэд ашиглана
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
    }),
  );
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json(getHealth());
  });
  if (deps.prisma) {
    app.post('/auth/register', registerHandler(deps.prisma));
  }
  if (deps.prisma && deps.jwtSecret) {
    app.post('/auth/login', loginHandler(deps.prisma, deps.jwtSecret, now));
    const auth = requireAuth(deps.jwtSecret, deps.prisma);
    app.get('/auth/me', auth, meHandler(deps.prisma));
    app.post('/auth/logout', auth, logoutHandler(deps.prisma));
    app.use('/steps', stepRoutes(deps.prisma, deps.jwtSecret, now));
    app.use('/me', meRoutes(deps.prisma, deps.jwtSecret, now));
    app.use('/lessons', lessonRoutes(deps.prisma, deps.jwtSecret, now));
    app.use('/store', storeRoutes(deps.prisma, deps.jwtSecret, now));
    app.use('/offers', offerRoutes(deps.prisma, deps.jwtSecret, now, deps.codeGen ?? randomCode));
  }
  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found', message: 'Хуудас олдсонгүй' });
  });
  app.use(errorHandler(logger));
  return app;
}
