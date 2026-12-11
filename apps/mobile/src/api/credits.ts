import { authed, type AuthedResult, type Opts } from './http';

export interface CreditSummary {
  balance: number;
  today: { earned: number; remaining: number; stepCredits: number; stepRemaining: number };
}

// Нүүр дэлгэцийн үлдэгдэл ба өнөөдрийн хязгаар (US-04)
export function getCredits(baseUrl: string, token: string, { fetchFn = fetch, timeoutMs }: Opts = {}) {
  return authed<CreditSummary>(fetchFn, `${baseUrl}/me/credits`, token, {}, timeoutMs);
}

export interface Transaction {
  id: number;
  amount: number;
  sourceType: string;
  createdAt: string;
}

// Гүйлгээний түүх: шинэ нь эхэндээ, ≤ 50 (US-05)
export function getTransactions(baseUrl: string, token: string, { fetchFn = fetch, timeoutMs }: Opts = {}) {
  return authed<Transaction[]>(fetchFn, `${baseUrl}/me/transactions`, token, {}, timeoutMs);
}

export type { AuthedResult };
