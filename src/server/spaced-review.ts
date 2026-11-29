const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30] as const;

export function computeNextReviewSchedule(input: {
  currentIntervalDays: number;
  correct: boolean;
  now?: Date;
}): { intervalDays: number; dueAt: string } {
  const now = input.now ?? new Date();
  if (!input.correct) {
    return {
      intervalDays: 0,
      dueAt: now.toISOString(),
    };
  }

  const nextInterval =
    REVIEW_INTERVALS_DAYS.find((days) => days > input.currentIntervalDays) ??
    REVIEW_INTERVALS_DAYS[REVIEW_INTERVALS_DAYS.length - 1] ??
    30;

  const nextDue = new Date(now.getTime() + nextInterval * 24 * 60 * 60 * 1000);
  return {
    intervalDays: nextInterval,
    dueAt: nextDue.toISOString(),
  };
}
