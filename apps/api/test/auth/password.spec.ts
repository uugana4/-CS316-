import { hashPassword, verifyPassword } from '../../src/auth/password';

describe('нууц үгийн hash', () => {
  it('scrypt$ форматтай, нууц үгийг өөрийг нь агуулахгүй', () => {
    const h = hashPassword('Uram1234!');
    expect(h.startsWith('scrypt$')).toBe(true);
    expect(h).not.toContain('Uram1234!');
  });

  it('ижил нууц үгийн хоёр hash ялгаатай (salt)', () => {
    expect(hashPassword('Uram1234!')).not.toBe(hashPassword('Uram1234!'));
  });

  it('зөв нууц үг → true, буруу → false', () => {
    const h = hashPassword('Uram1234!');
    expect(verifyPassword('Uram1234!', h)).toBe(true);
    expect(verifyPassword('uram1234!', h)).toBe(false);
  });

  it('эвдэрсэн hash → алдаа шидэхгүй, false', () => {
    expect(verifyPassword('Uram1234!', 'хог')).toBe(false);
    expect(verifyPassword('Uram1234!', 'scrypt$abc$12')).toBe(false);
  });
});
