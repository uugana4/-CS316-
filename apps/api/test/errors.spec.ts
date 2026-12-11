import express from 'express';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import { z } from 'zod';
import { createApp } from '../src/app';
import { NotFoundError, ValidationError } from '../src/errors';
import { errorHandler } from '../src/middleware/errors';

// Логийг санах ойд барьж шалгана
function captureLogger() {
  const lines: string[] = [];
  const logger = pino({ level: 'info' }, { write: (s: string) => void lines.push(s) });
  return { logger, lines };
}

// Алдаа шиддэг route-тай жижиг апп: middleware-ийг тусад нь шалгана
function appThatThrows(err: unknown) {
  const { logger, lines } = captureLogger();
  const app = express();
  app.use(pinoHttp({ logger }));
  app.get('/boom', () => {
    throw err;
  });
  app.use(errorHandler(logger));
  return { app, lines };
}

describe('Буруу хүсэлт — бодит апп', () => {
  const app = createApp();

  it('буруу JSON → 400 JSON (HTML биш)', async () => {
    const res = await request(app).post('/auth/register').set('Content-Type', 'application/json').send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: 'invalid_json', message: 'Хүсэлтийн JSON буруу бичигдсэн байна' });
  });

  it('хэт том хүсэлт → 413', async () => {
    const res = await request(app)
      .post('/auth/register')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ big: 'x'.repeat(200_000) }));
    expect(res.status).toBe(413);
    expect(res.body.error).toBe('payload_too_large');
  });
});

describe('errorHandler — алдааг хариу болгох', () => {
  it('тооцоогүй алдаа → 500, дотоод мэдээлэл задрахгүй, requestId-тай, логт бичигдэнэ', async () => {
    const { app, lines } = appThatThrows(new Error('DB connection refused: postgres://secret@host'));
    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: 'internal_error',
      message: 'Серверт алдаа гарлаа. Дараа дахин оролдоно уу.',
      requestId: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toContain('secret');
    expect(lines.some((l) => l.includes('DB connection refused') && l.includes(res.body.requestId))).toBe(true);
  });

  it('ValidationError → 400, өөрийн мессеж ба талбарын тайлбартай', async () => {
    const { app } = appThatThrows(new ValidationError('Алхмын тоо буруу', { steps: 'Сөрөг бус бүхэл тоо' }));
    const res = await request(app).get('/boom');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: 'validation_error',
      message: 'Алхмын тоо буруу',
      details: { steps: 'Сөрөг бус бүхэл тоо' },
    });
  });

  it('NotFoundError → 404', async () => {
    const { app } = appThatThrows(new NotFoundError('Хичээл олдсонгүй'));
    const res = await request(app).get('/boom');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not_found', message: 'Хичээл олдсонгүй' });
  });

  it('zod-ийн алдаа → 400, талбар тус бүрийн мессеж', async () => {
    const schema = z.object({ steps: z.number({ message: 'Тоо байх ёстой' }) });
    const { app } = appThatThrows(schema.safeParse({ steps: 'abc' }).error);
    const res = await request(app).get('/boom');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: 'validation_error',
      message: 'Оруулсан мэдээлэл буруу байна',
      details: { steps: 'Тоо байх ёстой' },
    });
  });

  it('4xx алдааг error түвшинд логлохгүй (зөвхөн 5xx)', async () => {
    const { app, lines } = appThatThrows(new NotFoundError('Хичээл олдсонгүй'));
    await request(app).get('/boom');
    expect(lines.some((l) => l.includes('"level":50'))).toBe(false);
  });
});

describe('Хариуны толгой', () => {
  it('X-Powered-By-гаар технологийг дэлгэхгүй, X-Request-Id өгнө', async () => {
    const res = await request(createApp()).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});
