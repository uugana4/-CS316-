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
