import type { FinishResult } from './api/steps';

// Алхалтын дараах мессеж. 0 кредитийг тайлбарлахгүй бол хэрэглэгч «эвдэрсэн» гэж ойлгоно.
export function describeFinish(r: FinishResult): string {
  if (r.status === 'REJECTED') return `Кредит олгогдсонгүй: ${r.message}`;
  if (r.creditsAwarded > 0) return `+${r.creditsAwarded} кредит авлаа!`;
  return 'Энэ удаа кредит нэмэгдсэнгүй: 1000 алхам = 1 кредит, эсвэл өнөөдрийн хязгаар дүүрсэн.';
}
