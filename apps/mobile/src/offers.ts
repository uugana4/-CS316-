import type { OfferPayload, RedemptionStatus } from './api/offers';

const DAY = 24 * 60 * 60_000;

export interface OfferForm {
  title: string;
  description: string;
  creditCost: string;
  quantity: string;
  days: string; // хэдэн хоног хүчинтэй
}

// Формын текстийг серверийн хэлбэрт. Буруу утгыг шалгахыг серверт үлдээнэ (мессеж нэг газар).
export function toOfferPayload(f: OfferForm, now: Date): OfferPayload {
  let validUntil = '';
  const days = Number(f.days);
  if (f.days.trim() !== '' && Number.isFinite(days)) {
    try {
      validUntil = new Date(now.getTime() + days * DAY).toISOString();
    } catch {
      validUntil = ''; // хэт том тоо — апп унахгүй
    }
  }
  return {
    title: f.title.trim(),
    description: f.description.trim(),
    creditCost: Number(f.creditCost),
    quantity: Number(f.quantity),
    validUntil,
  };
}

// Дэлгүүрийн жагсаалтад урамшууллын төлөв
export function offerStatus(o: { active: boolean; quantityLeft: number; validUntil: string }, now: Date): string {
  if (!o.active) return 'Идэвхгүй';
  if (new Date(o.validUntil) <= now) return 'Хугацаа дууссан';
  if (o.quantityLeft <= 0) return 'Дууссан';
  return 'Идэвхтэй';
}

// «Авах» товч идэвхгүй байх шалтгаан. Үлдэгдэл мэдэгдэхгүй бол сервер шийднэ (US-11).
export function redeemBlock(o: { creditCost: number }, balance: number | null): string | null {
  if (balance === null || balance >= o.creditCost) return null;
  return `${o.creditCost - balance} кредит дутуу`;
}

// Кодын үлдсэн хугацаа "м:сс". Секундийг дээш бүхэлдэнэ — 0.5 сек үлдэхэд "0:00" харагдахгүй.
export function countdown(expiresAt: string, now: Date): string | null {
  const s = Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / 1000);
  if (!(s > 0)) return null; // дууссан эсвэл огноо буруу (NaN)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const REDEMPTION_LABELS: Record<RedemptionStatus, string> = {
  PENDING: '⏳ Хүлээгдэж буй',
  CONFIRMED: '✅ Ашигласан',
  EXPIRED: '⌛ Хугацаа дууссан (кредит буцсан)',
};

export function redemptionLabel(s: RedemptionStatus): string {
  return REDEMPTION_LABELS[s] ?? s;
}
