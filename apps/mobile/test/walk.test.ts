import { describeFinish } from '../src/walk';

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
