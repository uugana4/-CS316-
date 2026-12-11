// Гүйлгээний түүхийн харагдах байдал (US-05)
const LABELS: Record<string, string> = {
  STEP_SESSION: 'Алхалт',
  LESSON_ATTEMPT: 'Хичээл',
  EVENT_REGISTRATION: 'Арга хэмжээ',
  REDEMPTION: 'Дэлгүүрт зарцуулсан',
  REDEMPTION_REFUND: 'Буцаалт',
  REVERSAL: 'Залруулга',
};

// Шинэ төрлийн гүйлгээ нэмэгдэхэд апп унахгүй, кодоороо харуулна
export function transactionLabel(code: string): string {
  return Object.prototype.hasOwnProperty.call(LABELS, code) ? LABELS[code] : code;
}

export function formatAmount(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

// Утасны цагийн бүсээс үл хамааран серверийн «өнөөдөр»-тэй ижил UB цаг (+8, зуны цаггүй)
const UB_OFFSET_MS = 8 * 60 * 60_000;

export function formatUbDate(iso: string): string {
  const s = new Date(new Date(iso).getTime() + UB_OFFSET_MS).toISOString();
  return `${s.slice(5, 10)} ${s.slice(11, 16)}`;
}
