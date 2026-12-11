import jwt from 'jsonwebtoken';

export interface TokenPayload {
  sub: string;
  role: string;
}

const TOKEN_TTL = '7d';

export function signToken(user: { id: number; role: string }, secret: string): string {
  return jwt.sign({ role: user.role }, secret, { subject: String(user.id), expiresIn: TOKEN_TTL, algorithm: 'HS256' });
}

// Зөвхөн HS256-г зөвшөөрнө (алгоритм солих халдлагаас хамгаална). Буруу/хугацаа дууссан → null.
export function verifyToken(token: string, secret: string): TokenPayload | null {
  try {
    const p = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (typeof p === 'string' || !p.sub) return null;
    return { sub: p.sub, role: String(p.role) };
  } catch {
    return null;
  }
}
