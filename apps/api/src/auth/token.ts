import jwt from 'jsonwebtoken';

export interface TokenPayload {
  sub: string;
  role: string;
  tv: number; // токены хувилбар (US-17): users.token_version-тэй таарах ёстой
}

const TOKEN_TTL = '7d';

export function signToken(user: { id: number; role: string; tokenVersion?: number }, secret: string): string {
  return jwt.sign({ role: user.role, tv: user.tokenVersion ?? 0 }, secret, {
    subject: String(user.id),
    expiresIn: TOKEN_TTL,
    algorithm: 'HS256',
  });
}

// Зөвхөн HS256-г зөвшөөрнө (алгоритм солих халдлагаас хамгаална). Буруу/хугацаа дууссан → null.
export function verifyToken(token: string, secret: string): TokenPayload | null {
  try {
    const p = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (typeof p === 'string' || !p.sub) return null;
    // tv-гүй хуучин токен = 0 (бүх хэрэглэгчийн анхны хувилбар)
    return { sub: p.sub, role: String(p.role), tv: typeof p.tv === 'number' ? p.tv : 0 };
  } catch {
    return null;
  }
}
