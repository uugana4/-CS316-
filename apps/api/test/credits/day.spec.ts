import { startOfUbDay } from '../../src/credits/day';

describe('startOfUbDay — Улаанбаатарын өдрийн эхлэл (#21)', () => {
  it('UB 12-11 08:30 (UTC 00:30) → UB 12-11 00:00 (UTC 12-10 16:00)', () => {
    expect(startOfUbDay(new Date('2026-12-11T00:30:00Z')).toISOString()).toBe('2026-12-10T16:00:00.000Z');
  });

  it('UB 23:59 (UTC 15:59) → тухайн UB өдрийн эхлэл', () => {
    expect(startOfUbDay(new Date('2026-12-11T15:59:00Z')).toISOString()).toBe('2026-12-10T16:00:00.000Z');
  });

  it('UB 00:00 (UTC 16:00) → шинэ өдөр', () => {
    expect(startOfUbDay(new Date('2026-12-11T16:00:00Z')).toISOString()).toBe('2026-12-11T16:00:00.000Z');
  });
});
