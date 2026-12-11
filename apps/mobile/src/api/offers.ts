import { authed, type Opts, postJson } from './http';

// Хэрэглэгчид харагдах урамшуулал (US-10)
export interface Offer {
  id: number;
  title: string;
  description: string;
  creditCost: number;
  quantityLeft: number;
  validUntil: string;
  storeName: string;
}

// Дэлгүүрийн өөрийн урамшуулал
export interface StoreOffer {
  id: number;
  title: string;
  description: string;
  creditCost: number;
  quantityLeft: number;
  validUntil: string;
  active: boolean;
}

export interface OfferPayload {
  title: string;
  description: string;
  creditCost: number;
  quantity: number;
  validUntil: string;
}

export function getOffers(baseUrl: string, token: string, { fetchFn = fetch, timeoutMs }: Opts = {}) {
  return authed<Offer[]>(fetchFn, `${baseUrl}/offers`, token, {}, timeoutMs);
}

export function getStoreOffers(baseUrl: string, token: string, { fetchFn = fetch, timeoutMs }: Opts = {}) {
  return authed<StoreOffer[]>(fetchFn, `${baseUrl}/store/offers`, token, {}, timeoutMs);
}

export function createOffer(
  baseUrl: string,
  token: string,
  payload: OfferPayload,
  { fetchFn = fetch, timeoutMs }: Opts = {},
) {
  return authed<StoreOffer>(fetchFn, `${baseUrl}/store/offers`, token, postJson(payload), timeoutMs);
}

// Урамшуулал авах (US-11)
export interface RedeemResult {
  id: number;
  code: string;
  expiresAt: string;
  offerTitle: string;
}

export type RedemptionStatus = 'PENDING' | 'CONFIRMED' | 'EXPIRED';

export interface Redemption {
  id: number;
  offerTitle: string;
  storeName: string;
  code: string | null; // зөвхөн хүлээгдэж буй үед
  status: RedemptionStatus;
  expiresAt: string;
  confirmedAt: string | null;
}

export function redeemOffer(
  baseUrl: string,
  token: string,
  offerId: number,
  { fetchFn = fetch, timeoutMs }: Opts = {},
) {
  return authed<RedeemResult>(fetchFn, `${baseUrl}/offers/${offerId}/redeem`, token, postJson({}), timeoutMs);
}

export function getRedemptions(baseUrl: string, token: string, { fetchFn = fetch, timeoutMs }: Opts = {}) {
  return authed<Redemption[]>(fetchFn, `${baseUrl}/me/redemptions`, token, {}, timeoutMs);
}
