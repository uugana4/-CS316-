// Кредитийн дүрмийн тохиргоо. Анхдагч утга нь economy_settings хүснэгтийн seed-тэй ижил.
export interface Economy {
  stepsPerCredit: number;
  stepDailyMaxCredits: number;
  maxStepsPerMinute: number;
  maxStepsPerSession: number;
  lessonCredit: number;
  lessonDailyMax: number;
  quizPassPercent: number;
  dailyTotalMaxCredits: number;
}

export const DEFAULT_ECONOMY: Economy = {
  stepsPerCredit: 1000,
  stepDailyMaxCredits: 10,
  maxStepsPerMinute: 200,
  maxStepsPerSession: 30000,
  lessonCredit: 5,
  lessonDailyMax: 3,
  quizPassPercent: 80,
  dailyTotalMaxCredits: 50,
};

// Хэрэглэгчийн өнөөдрийн цуглуулсан хэмжээ
export interface TodayTotals {
  stepCredits: number;
  lessonsCredited: number;
  totalCredits: number;
}

// Хязгаараас үлдсэн хэмжээ. Хэтэрсэн бол сөрөг биш 0.
export function remaining(limit: number, used: number): number {
  return Math.max(0, limit - used);
}
