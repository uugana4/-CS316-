import { DEFAULT_ECONOMY, Economy, TodayTotals, remaining } from './economy';

export interface QuizScore {
  scorePercent: number;
  passed: boolean;
}

// Сорилын оноо. answers[i] нь i-р асуултад хэрэглэгчийн сонгосон хариултын индекс.
export function scoreQuiz(answers: number[], correct: number[], eco: Economy = DEFAULT_ECONOMY): QuizScore {
  if (answers.length !== correct.length) {
    throw new Error('Хариултын тоо асуултын тоотой таарахгүй байна');
  }
  const right = answers.filter((a, i) => a === correct[i]).length;
  const scorePercent = Math.round((right * 100) / correct.length);
  return { scorePercent, passed: scorePercent >= eco.quizPassPercent };
}

// Хичээлээр олгох кредит: тэнцсэн, анх удаа, өдрийн 3 хичээл болон нийт 50-ийн хязгаарт багтсан бол.
export function calcLessonCredits(
  passed: boolean,
  alreadyCredited: boolean,
  today: TodayTotals,
  eco: Economy = DEFAULT_ECONOMY,
): number {
  if (!passed || alreadyCredited) return 0;
  if (remaining(eco.lessonDailyMax, today.lessonsCredited) === 0) return 0;
  return Math.min(eco.lessonCredit, remaining(eco.dailyTotalMaxCredits, today.totalCredits));
}
