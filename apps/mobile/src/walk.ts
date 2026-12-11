import type { FinishResult } from './api/steps';

// Алхалтын дараах мессеж. 0 кредитийг тайлбарлахгүй бол хэрэглэгч «эвдэрсэн» гэж ойлгоно.
export function describeFinish(r: FinishResult): string {
  if (r.status === 'REJECTED') return `Кредит олгогдсонгүй: ${r.message}`;
  if (r.creditsAwarded > 0) return `+${r.creditsAwarded} кредит авлаа!`;
  return 'Энэ удаа кредит нэмэгдсэнгүй: 1000 алхам = 1 кредит, эсвэл өнөөдрийн хязгаар дүүрсэн.';
}

export interface StepHistory {
  getStepCountAsync(start: Date, end: Date): Promise<{ steps: number }>;
}

// iOS дээр дэлгэц түгжигдэх / апп ар талд байхад watchStepCount шинэчлэгддэггүй (#33).
// Дуусгахдаа системийн бүртгэлээс асууж, ихийг нь авна. Android-д энэ API байхгүй.
export async function finalSteps(
  platform: string,
  watched: number,
  start: Date,
  end: Date,
  history: StepHistory,
): Promise<number> {
  if (platform !== 'ios') return watched;
  try {
    const { steps } = await history.getStepCountAsync(start, end);
    return Math.max(watched, steps);
  } catch {
    return watched; // зөвшөөрөлгүй гэх мэт — тоолсон утгаараа
  }
}
