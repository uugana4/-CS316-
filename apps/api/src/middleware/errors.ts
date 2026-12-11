import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler } from 'express';
import type { Logger } from 'pino';
import { ZodError } from 'zod';
import { AppError } from '../errors';

interface ErrorBody {
  error: string;
  message: string;
  details?: Record<string, string>;
  requestId?: string;
}

const INTERNAL_MESSAGE = 'Серверт алдаа гарлаа. Дараа дахин оролдоно уу.';

// Алдааг HTTP хариу болгоно. Мэдэгдэхгүй алдаанд дотоод мэдээллийг (stack, DB хаяг) хэрэглэгчид өгөхгүй.
export function toErrorResponse(err: unknown): { status: number; body: ErrorBody } {
  if (err instanceof AppError) {
    return {
      status: err.status,
      body: { error: err.code, message: err.message, ...(err.details && { details: err.details }) },
    };
  }
  if (err instanceof ZodError) {
    const details: Record<string, string> = {};
    for (const issue of err.issues) {
      const field = issue.path.join('.') || '_';
      details[field] ??= issue.message; // талбар бүрийн эхний мессеж
    }
    return { status: 400, body: { error: 'validation_error', message: 'Оруулсан мэдээлэл буруу байна', details } };
  }
  // express.json()-ийн алдаанууд
  const type = (err as { type?: unknown } | null)?.type;
  if (type === 'entity.parse.failed') {
    return { status: 400, body: { error: 'invalid_json', message: 'Хүсэлтийн JSON буруу бичигдсэн байна' } };
  }
  if (type === 'entity.too.large') {
    return { status: 413, body: { error: 'payload_too_large', message: 'Хүсэлт хэт том байна' } };
  }
  return { status: 500, body: { error: 'internal_error', message: INTERNAL_MESSAGE } };
}

// Төвлөрсөн алдааны боловсруулагч: бүх route-ийн дараа хамгийн сүүлд залгана.
export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err, req, res, next) => {
    if (res.headersSent) return next(err);
    const { status, body } = toErrorResponse(err);
    if (status >= 500) {
      // 4xx нь хэрэглэгчийн алдаа тул error түвшинд логлохгүй; 5xx-ийг requestId-тай нь бүрэн бичнэ
      const r = req as unknown as { id?: unknown; log?: Logger };
      const requestId = r.id !== undefined ? String(r.id) : randomUUID();
      (r.log ?? logger).error({ err, requestId }, 'Тооцоогүй алдаа');
      body.requestId = requestId;
    }
    res.status(status).json(body);
  };
}
