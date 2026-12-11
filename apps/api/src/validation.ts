import type { z } from 'zod';
import { ValidationError } from './errors';

// zod схемээр шалгана. Буруу бол ValidationError: message = эхний алдаа (апп харуулдаг), details = талбар бүрийнх.
export function parseBody<T extends z.ZodType>(schema: T, data: unknown): z.output<T> {
  const r = schema.safeParse(data ?? {});
  if (r.success) return r.data;
  const details: Record<string, string> = {};
  for (const issue of r.error.issues) {
    details[issue.path.join('.') || '_'] ??= issue.message;
  }
  throw new ValidationError(r.error.issues[0].message, details);
}
