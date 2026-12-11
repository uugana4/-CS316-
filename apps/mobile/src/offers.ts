import type { OfferPayload } from './api/offers';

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
