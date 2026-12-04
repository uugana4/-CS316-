import express from 'express';
import { getHealth } from './health';

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json(getHealth());
  });

  // Бүртгэлгүй бүх замд JSON 404 буцаана
  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found', message: 'Хуудас олдсонгүй' });
  });

  return app;
}
