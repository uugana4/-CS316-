import type { AttemptResult } from './api/lessons';

// Тестийн үр дүнгийн текст. Тэнцсэн ч 0 кредит бол шалтгааныг хичээлийн өмнөх төлвөөр (credited) ялгана.
export function describeAttempt(r: AttemptResult, wasCredited: boolean): string {
  if (!r.passed) return `Тэнцсэнгүй (${r.scorePercent}%). Хичээлээ дахин уншаад оролдоорой.`;
  if (r.creditsAwarded > 0) return `Тэнцлээ! ${r.scorePercent}% · +${r.creditsAwarded} кредит`;
  if (wasCredited) return `Тэнцлээ! ${r.scorePercent}% · Энэ хичээлээр кредит аль хэдийн авсан`;
  return `Тэнцлээ! ${r.scorePercent}% · Өнөөдрийн хязгаар дүүрсэн тул кредит нэмэгдсэнгүй`;
}
