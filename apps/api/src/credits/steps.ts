import { DEFAULT_ECONOMY, Economy, TodayTotals, remaining } from './economy';

export function calcStepCredits(steps: number, today: TodayTotals, eco: Economy = DEFAULT_ECONOMY): number {
  if (!Number.isInteger(steps) || steps < 0) {
    throw new Error('Алхмын тоо сөрөг бус бүхэл тоо байх ёстой');
  }
  const earned = Math.floor(steps / eco.stepsPerCredit);
  return Math.min(
    earned,
    remaining(eco.stepDailyMaxCredits, today.stepCredits),
    remaining(eco.dailyTotalMaxCredits, today.totalCredits),
  );
}
