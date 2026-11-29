import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ProgressStore, computeStreakDays } from '../src/server/db.js';

const tempDirs: string[] = [];

async function makeStore(): Promise<{ store: ProgressStore; dbPath: string }> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'learn-sandbox-db-'));
  tempDirs.push(dir);
  const dbPath = path.join(dir, 'progress.db');
  return { store: new ProgressStore(dbPath), dbPath };
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('ProgressStore', () => {
  it('persists preferences, daily minutes, streaks, and lesson progress across restarts', async () => {
    const { store, dbPath } = await makeStore();
    store.updatePreferences({ locale: 'pt-br', theme: 'intellij-light', activeTrackId: 'azure' });
    store.recordStudyActivity({ minutes: 10, completedLesson: true, date: '2026-11-28' });
    store.recordStudyActivity({ minutes: 12, completedLesson: true, date: '2026-11-29' });
    store.upsertLessonProgress({
      trackId: 'azure',
      unitId: '01-cloud-security-foundations',
      lessonId: '01-resource-hierarchy-scopes',
      status: 'completed',
      attempts: 1,
      lastScore: 100,
      completedAt: '2026-11-29T18:00:00.000Z',
    });
    store.close();

    const reopened = new ProgressStore(dbPath);
    const overview = reopened.getOverview(new Date('2026-11-29T19:00:00.000Z'));

    expect(overview.preferences.locale).toBe('pt-br');
    expect(overview.preferences.theme).toBe('intellij-light');
    expect(overview.preferences.activeTrackId).toBe('azure');
    expect(overview.streakDays).toBe(2);
    expect(overview.todayMinutes).toBe(12);
    expect(overview.completedLessonKeys).toContain(
      'azure:01-cloud-security-foundations:01-resource-hierarchy-scopes',
    );
    reopened.close();
  });

  it('round-trips JSON export/import and rejects corrupt payloads', async () => {
    const { store: source } = await makeStore();
    source.updatePreferences({ locale: 'pt-br', activeTrackId: 'azure' });
    source.recordStudyActivity({ minutes: 15, completedLesson: true, date: '2026-11-29' });
    const snapshot = source.exportSnapshot(new Date('2026-11-29T18:00:00.000Z'));
    source.close();

    const { store: target } = await makeStore();
    target.importSnapshot(snapshot);
    const restored = target.getOverview(new Date('2026-11-29T18:05:00.000Z'));
    expect(restored.preferences.locale).toBe('pt-br');
    expect(restored.preferences.activeTrackId).toBe('azure');
    expect(restored.todayMinutes).toBe(15);

    expect(() => target.importSnapshot({ version: 99, broken: true })).toThrow();
    target.close();
  });

  it('computes consecutive streaks ending today or yesterday', () => {
    const streak = computeStreakDays(
      [
        { activityDate: '2026-11-27', minutesStudied: 10, lessonsCompleted: 1, goalMinutes: 15 },
        { activityDate: '2026-11-28', minutesStudied: 15, lessonsCompleted: 1, goalMinutes: 15 },
      ],
      '2026-11-29',
    );
    expect(streak).toBe(2);
  });
});
