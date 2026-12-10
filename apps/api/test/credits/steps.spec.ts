import { calcStepCredits } from '../../src/credits/steps';

const fresh = { stepCredits: 0, lessonsCredited: 0, totalCredits: 0 };

describe('calcStepCredits — алхмаас кредит', () => {
  it('1000 алхам тутамд 1 кредит: 5000 алхам → 5', () => {
    expect(calcStepCredits(5000, fresh)).toBe(5);
  });

  it('1000-д хүрээгүй алхам кредитгүй: 999 → 0', () => {
    expect(calcStepCredits(999, fresh)).toBe(0);
  });

  it('бутархайг доош нь тоймлоно: 1999 → 1', () => {
    expect(calcStepCredits(1999, fresh)).toBe(1);
  });
});

describe('calcStepCredits — алхмын өдрийн хязгаар (10)', () => {
  it('өнөөдөр 8 авсан бол 5000 алхмаас зөвхөн 2', () => {
    expect(calcStepCredits(5000, { ...fresh, stepCredits: 8, totalCredits: 8 })).toBe(2);
  });

  it('хязгаараас аль хэдийн хэтэрсэн (12) бол сөрөг биш 0', () => {
    expect(calcStepCredits(5000, { ...fresh, stepCredits: 12, totalCredits: 12 })).toBe(0);
  });
});

describe('calcStepCredits — нийт өдрийн хязгаар (50)', () => {
  it('өнөөдөр нийт 48 авсан бол алхмаас зөвхөн 2', () => {
    expect(calcStepCredits(5000, { ...fresh, stepCredits: 0, totalCredits: 48 })).toBe(2);
  });
});

describe('calcStepCredits — буруу оролт', () => {
  it.each([-1, 1.5, NaN])('%p алхам → алдаа', (bad) => {
    expect(() => calcStepCredits(bad, fresh)).toThrow('Алхмын тоо сөрөг бус бүхэл тоо байх ёстой');
  });
});
