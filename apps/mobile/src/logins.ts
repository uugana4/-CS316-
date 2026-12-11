// Нэвтрэх түүхийн харагдах байдал (US-16)
const OUTCOMES: Record<string, string> = {
  SUCCESS: '✓ Амжилттай',
  WRONG_PASSWORD: '✗ Буруу нууц үг',
  UNKNOWN_EMAIL: '✗ Бүртгэлгүй и-мэйл',
  NOT_APPROVED: '✗ Зөвшөөрөгдөөгүй',
  RATE_LIMITED: '⛔ Түр хаагдсан (олон буруу оролдлого)',
};

export function outcomeLabel(code: string): string {
  return Object.prototype.hasOwnProperty.call(OUTCOMES, code) ? OUTCOMES[code] : code;
}

const MAX_DEVICE = 40;

// User-Agent-ийг хэрэглэгчид ойлгомжтой болгоно: «миний утас мөн үү?» гэдгийг ялгахад
export function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return 'Тодорхойгүй төхөөрөмж';
  if (/Darwin|iPhone|iOS/i.test(userAgent)) return 'iPhone (iOS)';
  if (/Android/i.test(userAgent)) return 'Android';
  if (/^curl\//i.test(userAgent)) return 'curl (терминал)';
  return userAgent.length > MAX_DEVICE ? userAgent.slice(0, MAX_DEVICE) + '…' : userAgent;
}
