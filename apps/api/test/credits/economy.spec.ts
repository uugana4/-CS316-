import { DEFAULT_ECONOMY, economyFromRows } from '../../src/credits/economy';

describe('economyFromRows — economy_settings мөрүүдийг Economy болгох (#22)', () => {
  it('бүх түлхүүрийг хөрвүүлнэ', () => {
    const rows = [
      { key: 'STEPS_PER_CREDIT', value: 500 },
      { key: 'STEP_DAILY_MAX_CREDITS', value: 20 },
      { key: 'MAX_STEPS_PER_MINUTE', value: 180 },
      { key: 'MAX_STEPS_PER_SESSION', value: 25000 },
      { key: 'LESSON_CREDIT', value: 7 },
      { key: 'LESSON_DAILY_MAX', value: 2 },
      { key: 'QUIZ_PASS_PERCENT', value: 60 },
      { key: 'DAILY_TOTAL_MAX_CREDITS', value: 40 },
      { key: 'LOGIN_MAX_FAILURES', value: 3 },
      { key: 'LOGIN_LOCK_MINUTES', value: 30 },
      { key: 'REDEMPTION_CODE_TTL_MINUTES', value: 7 },
    ];
    expect(economyFromRows(rows)).toEqual({
      stepsPerCredit: 500,
      stepDailyMaxCredits: 20,
      maxStepsPerMinute: 180,
      maxStepsPerSession: 25000,
      lessonCredit: 7,
      lessonDailyMax: 2,
      quizPassPercent: 60,
      dailyTotalMaxCredits: 40,
      loginMaxFailures: 3,
      loginLockMinutes: 30,
      redemptionCodeTtlMinutes: 7,
    });
  });

  it('дутуу түлхүүрт анхдагч утга', () => {
    expect(economyFromRows([{ key: 'LESSON_CREDIT', value: 7 }])).toEqual({ ...DEFAULT_ECONOMY, lessonCredit: 7 });
  });

  it('мэдэгдэхгүй түлхүүрийг үл тооно (QR_ROTATE_SECONDS гэх мэт)', () => {
    expect(economyFromRows([{ key: 'QR_ROTATE_SECONDS', value: 30 }])).toEqual(DEFAULT_ECONOMY);
  });
});
