import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 32;

// Формат: scrypt$<salt hex>$<hash hex>
export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(plain, salt, KEY_LENGTH).toString('hex')}`;
}

// Хугацааны халдлагаас сэргийлж timingSafeEqual ашиглана. Эвдэрсэн hash → false.
export function verifyPassword(plain: string, stored: string): boolean {
  const [algo, salt, hashHex] = stored.split('$');
  if (algo !== 'scrypt' || !salt || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  if (expected.length !== KEY_LENGTH) return false;
  return timingSafeEqual(scryptSync(plain, salt, KEY_LENGTH), expected);
}
