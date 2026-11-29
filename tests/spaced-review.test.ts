import { describe, expect, it } from 'vitest';
import { computeNextReviewSchedule } from '../src/server/spaced-review.js';

describe('spaced-review scheduler', () => {
  it('advances intervals progressively across correct recalls and caps at 30 days', () => {
    const now = new Date('2026-11-29T18:00:00.000Z');
    const first = computeNextReviewSchedule({ currentIntervalDays: 0, correct: true, now });
    expect(first.intervalDays).toBe(1);

    const second = computeNextReviewSchedule({ currentIntervalDays: 1, correct: true, now });
    expect(second.intervalDays).toBe(3);

    const third = computeNextReviewSchedule({ currentIntervalDays: 3, correct: true, now });
    expect(third.intervalDays).toBe(7);

    const capped = computeNextReviewSchedule({ currentIntervalDays: 30, correct: true, now });
    expect(capped.intervalDays).toBe(30);
  });

  it('resets interval to 0 and schedules immediate retry on wrong answer', () => {
    const now = new Date('2026-11-29T18:00:00.000Z');
    const reset = computeNextReviewSchedule({ currentIntervalDays: 14, correct: false, now });
    expect(reset.intervalDays).toBe(0);
    expect(reset.dueAt).toBe(now.toISOString());
  });
});
