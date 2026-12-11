import { authed, type Opts, postJson } from './http';

export interface StepSession {
  id: number;
  startedAt: string;
}

// REJECTED нь алдаа биш: сервер шалтгааныг монголоор буцаана, апп түүнийг харуулна
export type FinishResult =
  | { status: 'COMPLETED'; creditsAwarded: number }
  | { status: 'REJECTED'; creditsAwarded: 0; reason: string; message: string };

export function startSession(baseUrl: string, token: string, { fetchFn = fetch }: Opts = {}) {
  return authed<StepSession>(fetchFn, `${baseUrl}/steps/sessions`, token, { method: 'POST' });
}

// Хугацааг сервер хэмждэг тул зөвхөн алхмын тоог илгээнэ
export function finishSession(
  baseUrl: string,
  token: string,
  id: number,
  steps: number,
  { fetchFn = fetch }: Opts = {},
) {
  return authed<FinishResult>(fetchFn, `${baseUrl}/steps/sessions/${id}/finish`, token, postJson({ steps }));
}
