import { scoreQuiz, calcLessonCredits } from '../../src/credits/lessons';

const fresh = { stepCredits: 0, lessonsCredited: 0, totalCredits: 0 };
const correct = [1, 0, 1, 1, 0];

describe('scoreQuiz — сорилын оноо', () => {
  it('5/5 → 100%, тэнцсэн', () => {
    expect(scoreQuiz([1, 0, 1, 1, 0], correct)).toEqual({ scorePercent: 100, passed: true });
  });

  it('4/5 → яг 80%, тэнцсэн (хил)', () => {
    expect(scoreQuiz([1, 0, 1, 1, 2], correct)).toEqual({ scorePercent: 80, passed: true });
  });

  it('3/5 → 60%, тэнцээгүй', () => {
    expect(scoreQuiz([1, 0, 1, 2, 2], correct)).toEqual({ scorePercent: 60, passed: false });
  });

  it('хариултын тоо таарахгүй → алдаа', () => {
    expect(() => scoreQuiz([1, 0], correct)).toThrow('Хариултын тоо асуултын тоотой таарахгүй байна');
  });
});

describe('calcLessonCredits — хичээлийн кредит', () => {
  it('тэнцсэн, анх удаа → 5', () => {
    expect(calcLessonCredits(true, false, fresh)).toBe(5);
  });

  it('тэнцээгүй → 0', () => {
    expect(calcLessonCredits(false, false, fresh)).toBe(0);
  });

  it('энэ хичээлээр өмнө нь авсан → 0', () => {
    expect(calcLessonCredits(true, true, fresh)).toBe(0);
  });

  it('өнөөдөр 3 хичээлээр авсан → 0', () => {
    expect(calcLessonCredits(true, false, { ...fresh, lessonsCredited: 3, totalCredits: 15 })).toBe(0);
  });

  it('өнөөдөр нийт 48 авсан → зөвхөн 2', () => {
    expect(calcLessonCredits(true, false, { ...fresh, totalCredits: 48 })).toBe(2);
  });
});
