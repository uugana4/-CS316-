import { describeFinish, finalSteps } from '../src/walk';

describe('describeFinish — алхалтын үр дүнгийн текст', () => {
  it('кредит авсан', () => {
    expect(describeFinish({ status: 'COMPLETED', creditsAwarded: 3 })).toBe('+3 кредит авлаа!');
  });

  it('0 кредит → яагаад гэдгийг тайлбарлана', () => {
    expect(describeFinish({ status: 'COMPLETED', creditsAwarded: 0 })).toBe(
      'Энэ удаа кредит нэмэгдсэнгүй: 1000 алхам = 1 кредит, эсвэл өнөөдрийн хязгаар дүүрсэн.',
    );
  });

  it('REJECTED → серверийн шалтгаан', () => {
    expect(describeFinish({ status: 'REJECTED', creditsAwarded: 0, reason: 'TOO_FAST', message: 'Хэт хурдан' })).toBe(
      'Кредит олгогдсонгүй: Хэт хурдан',
    );
  });
});

describe('finalSteps — дэлгэц түгжигдсэн үеийн алхам (#33)', () => {
  const START = new Date('2026-12-11T02:00:00Z');
  const END = new Date('2026-12-11T02:10:00Z');
  const source = (steps: number) => ({ getStepCountAsync: jest.fn(async () => ({ steps })) });

  it('Android: системийн бүртгэлийг асуухгүй, тоолсон утга', async () => {
    const s = source(999);
    expect(await finalSteps('android', 120, START, END, s)).toBe(120);
    expect(s.getStepCountAsync).not.toHaveBeenCalled();
  });

  it('iOS: түгжигдсэн хооронд алхсан нь бүртгэлд байвал түүнийг авна', async () => {
    const s = source(1500);
    expect(await finalSteps('ios', 900, START, END, s)).toBe(1500);
    expect(s.getStepCountAsync).toHaveBeenCalledWith(START, END);
  });

  it('iOS: бүртгэл бага бол тоолсон утга (буураахгүй)', async () => {
    expect(await finalSteps('ios', 900, START, END, source(850))).toBe(900);
  });

  it('iOS: бүртгэл уншиж чадахгүй бол тоолсон утга (алхалт алдагдахгүй)', async () => {
    const s = { getStepCountAsync: jest.fn(async () => Promise.reject(new Error('not authorized'))) };
    expect(await finalSteps('ios', 900, START, END, s)).toBe(900);
  });
});
