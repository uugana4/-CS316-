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

export type SessionCheck = { ok: true } | { ok: false; reason: 'TOO_FAST' | 'TOO_MANY_STEPS' };

// Алхалтын сесс хүний боломжит хурдтай эсэх. Хуваахгүй, үржүүлж харьцуулна (0 хугацаанд аюулгүй).
export function checkStepSession(steps: number, durationMs: number, eco: Economy = DEFAULT_ECONOMY): SessionCheck {
  if (steps > eco.maxStepsPerSession) return { ok: false, reason: 'TOO_MANY_STEPS' };
  if (steps === 0) return { ok: true };
  if (steps * 60_000 > eco.maxStepsPerMinute * durationMs) return { ok: false, reason: 'TOO_FAST' };
  return { ok: true };
}
