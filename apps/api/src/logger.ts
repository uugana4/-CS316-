import pino, { type Logger } from 'pino';

// Бүтэцтэй (JSON) лог. Тест дээр чимээгүй. Токен, cookie логт гарахгүй.
export function createLogger(
  level = process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
): Logger {
  return pino({
    level,
    redact: { paths: ['req.headers.authorization', 'req.headers.cookie'], censor: '[нуусан]' },
  });
}
