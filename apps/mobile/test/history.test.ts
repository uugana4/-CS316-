import { getTransactions } from '../src/api/credits';
import { formatAmount, formatUbDate, transactionLabel } from '../src/history';

describe('getTransactions (US-05)', () => {
  it('токентой GET /me/transactions → жагсаалт', async () => {
    const items = [{ id: 1, amount: 3, sourceType: 'STEP_SESSION', createdAt: '2026-12-11T02:00:00.000Z' }];
    const f = jest.fn(async (_url: string, _init?: RequestInit) => ({
      status: 200,
      ok: true,
      json: async () => items,
    }));
    expect(await getTransactions('http://api', 'tok', { fetchFn: f as unknown as typeof fetch })).toEqual({
      ok: true,
      data: items,
    });
    expect(f.mock.calls[0][0]).toBe('http://api/me/transactions');
    expect((f.mock.calls[0][1] as { headers: Record<string, string> }).headers.Authorization).toBe('Bearer tok');
  });
});

describe('гүйлгээний харагдах байдал', () => {
  it('эх сурвалжийн монгол нэр', () => {
    expect(transactionLabel('STEP_SESSION')).toBe('Алхалт');
    expect(transactionLabel('LESSON_ATTEMPT')).toBe('Хичээл');
    expect(transactionLabel('EVENT_REGISTRATION')).toBe('Арга хэмжээ');
    expect(transactionLabel('REDEMPTION')).toBe('Дэлгүүрт зарцуулсан');
    expect(transactionLabel('REDEMPTION_REFUND')).toBe('Буцаалт');
    expect(transactionLabel('REVERSAL')).toBe('Залруулга');
  });

  it('мэдэгдэхгүй эх сурвалж → кодоороо (апп унахгүй)', () => {
    expect(transactionLabel('NEW_THING')).toBe('NEW_THING');
  });

  it('дүн тэмдэгтэй', () => {
    expect(formatAmount(5)).toBe('+5');
    expect(formatAmount(-10)).toBe('-10');
    expect(formatAmount(0)).toBe('0');
  });

  it('огноо Улаанбаатарын цагаар, шөнө дундыг зөв давна', () => {
    expect(formatUbDate('2026-12-11T02:00:00.000Z')).toBe('12-11 10:00');
    expect(formatUbDate('2026-12-10T17:30:00.000Z')).toBe('12-11 01:30');
  });
});
