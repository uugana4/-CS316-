import express from 'express';
import type { PrismaClient } from './generated/prisma/client';
import { registerHandler } from './auth/register';
import { getHealth } from './health';

export interface AppDeps {
  prisma?: PrismaClient;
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
  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found', message: 'Хуудас олдсонгүй' });
  });
  return app;
}
