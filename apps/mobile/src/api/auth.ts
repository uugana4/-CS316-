export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
}

export interface User {
  id: number;
  email: string;
  displayName: string;
  role: string;
}

export type RegisterResult = { ok: true; user: User } | { ok: false; message: string };

// Бүртгүүлэх хүсэлт. Хэзээ ч throw хийхгүй — апп унахгүй, монгол мессеж буцаана.
export async function register(
  baseUrl: string,
  input: RegisterInput,
  { fetchFn = fetch }: { fetchFn?: typeof fetch } = {},
): Promise<RegisterResult> {
  let res: Response;
  try {
    res = await fetchFn(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    return { ok: false, message: 'Сервертэй холбогдож чадсангүй' };
  }
  const body = (await res.json().catch(() => undefined)) as { message?: unknown } | undefined;
  if (res.ok) return { ok: true, user: body as unknown as User };
  return { ok: false, message: typeof body?.message === 'string' ? body.message : 'Серверт алдаа гарлаа' };
}
