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
  loginMaxFailures: number; // US-18
  loginLockMinutes: number;
  redemptionCodeTtlMinutes: number; // US-11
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
  loginMaxFailures: 5,
  loginLockMinutes: 15,
  redemptionCodeTtlMinutes: 10,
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

// economy_settings хүснэгтийн түлхүүр → Economy-ийн талбар
const SETTING_KEYS: Record<string, keyof Economy> = {
  STEPS_PER_CREDIT: 'stepsPerCredit',
  STEP_DAILY_MAX_CREDITS: 'stepDailyMaxCredits',
  MAX_STEPS_PER_MINUTE: 'maxStepsPerMinute',
  MAX_STEPS_PER_SESSION: 'maxStepsPerSession',
  LESSON_CREDIT: 'lessonCredit',
  LESSON_DAILY_MAX: 'lessonDailyMax',
  QUIZ_PASS_PERCENT: 'quizPassPercent',
  DAILY_TOTAL_MAX_CREDITS: 'dailyTotalMaxCredits',
  LOGIN_MAX_FAILURES: 'loginMaxFailures',
  LOGIN_LOCK_MINUTES: 'loginLockMinutes',
  REDEMPTION_CODE_TTL_MINUTES: 'redemptionCodeTtlMinutes',
};

// DB-ийн мөрүүдийг Economy болгоно. Дутуу түлхүүрт анхдагч утга, мэдэгдэхгүйг үл тооно.
export function economyFromRows(rows: { key: string; value: number }[]): Economy {
  const eco: Economy = { ...DEFAULT_ECONOMY };
  for (const { key, value } of rows) {
    // hasOwn: "constructor" гэх мэт прототипийн түлхүүр санамсаргүй таарахаас сэргийлнэ
    if (Object.hasOwn(SETTING_KEYS, key)) eco[SETTING_KEYS[key]] = value;
  }
  return eco;
}
