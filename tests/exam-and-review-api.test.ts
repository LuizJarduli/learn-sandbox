import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app.js';
import { ProgressStore } from '../src/server/db.js';

const tempDirs: string[] = [];

async function makeSlice03Api() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'learn-sandbox-slice03-api-'));
  tempDirs.push(dir);
  const store = new ProgressStore(path.join(dir, 'progress.db'));
  const coursesDir = path.resolve(process.cwd(), 'courses');
  const app = createApp({
    coursesDir,
    store,
    azureExecFn: async () => ({ stdout: '{}', stderr: '' }),
  });
  return { app, store };
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('Azure runner, Checkpoint Exam, Test-Out & Spaced Review APIs', () => {
  it('runs Azure Bicep lesson checks and records completion', async () => {
    const { app, store } = await makeSlice03Api();

    const getRes = await app.request(
      '/api/tracks/azure/units/01-cloud-security-foundations/lessons/04-storage-accounts-tiers-bicep',
    );
    expect(getRes.status).toBe(200);
    const lesson = (await getRes.json()) as { solutionFiles: Record<string, string> };

    const runRes = await app.request('/api/runner/azure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackId: 'azure',
        unitId: '01-cloud-security-foundations',
        lessonId: '04-storage-accounts-tiers-bicep',
        files: lesson.solutionFiles,
      }),
    });
    expect(runRes.status).toBe(200);
    const runData = (await runRes.json()) as {
      result: { passed: boolean };
      overview: { completedLessonKeys: string[] };
    };
    expect(runData.result.passed).toBe(true);
    expect(runData.overview.completedLessonKeys).toContain(
      'azure:01-cloud-security-foundations:04-storage-accounts-tiers-bicep',
    );
    store.close();
  });

  it('queues missed scenario/exam answers into Spaced Review and unlocks Unit 02 on passing Checkpoint Exam', async () => {
    const { app, store } = await makeSlice03Api();

    const examGet = await app.request('/api/exams/azure/01-cloud-security-foundations');
    expect(examGet.status).toBe(200);
    const examBundle = (await examGet.json()) as {
      starterFiles: Record<string, string>;
      solutionFiles: Record<string, string>;
    };

    const failSubmit = await app.request('/api/exams/azure/01-cloud-security-foundations/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answers: {
          'exam-azure-u1-q1': 'needs-owner',
          'exam-azure-u1-q2': 'read-only',
          'exam-azure-u1-q3': 'private-dns',
        },
        files: examBundle.starterFiles,
      }),
    });
    expect(failSubmit.status).toBe(200);
    const failData = (await failSubmit.json()) as {
      result: { passed: boolean; queuedReviewCount: number };
      overview: { dueReviewCount: number; unlockedUnitKeys: string[] };
    };
    expect(failData.result.passed).toBe(false);
    expect(failData.result.queuedReviewCount).toBe(2);
    expect(failData.overview.dueReviewCount).toBe(2);
    expect(failData.overview.unlockedUnitKeys).toEqual([]);

    const dueRes = await app.request('/api/review/due');
    expect(dueRes.status).toBe(200);
    const dueData = (await dueRes.json()) as {
      items: Array<{ id: string; question: { correctOptionId: string } }>;
    };
    expect(dueData.items).toHaveLength(2);

    const firstDue = dueData.items[0]!;
    const answerReview = await app.request(`/api/review/${encodeURIComponent(firstDue.id)}/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selectedOptionId: firstDue.question.correctOptionId }),
    });
    expect(answerReview.status).toBe(200);
    const reviewResp = (await answerReview.json()) as {
      correct: boolean;
      nextIntervalDays: number;
      overview: { dueReviewCount: number };
    };
    expect(reviewResp.correct).toBe(true);
    expect(reviewResp.nextIntervalDays).toBe(1);
    expect(reviewResp.overview.dueReviewCount).toBe(1);

    const passSubmit = await app.request('/api/exams/azure/01-cloud-security-foundations/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answers: {
          'exam-azure-u1-q1': 'control-vs-data',
          'exam-azure-u1-q2': 'cannot-delete',
          'exam-azure-u1-q3': 'private-dns',
        },
        files: examBundle.solutionFiles,
      }),
    });
    expect(passSubmit.status).toBe(200);
    const passData = (await passSubmit.json()) as {
      result: { passed: boolean; score: number; unlockedUnitId: string | null };
      overview: { unlockedUnitKeys: string[] };
    };
    expect(passData.result.passed).toBe(true);
    expect(passData.result.score).toBe(100);
    expect(passData.result.unlockedUnitId).toBe('02-compute-messaging-observability');
    expect(passData.overview.unlockedUnitKeys).toContain('azure:01-cloud-security-foundations');
    store.close();
  });

  it('unlocks a unit directly via test-out endpoint', async () => {
    const { app, store } = await makeSlice03Api();

    const res = await app.request('/api/units/dotnet/01-csharp-mental-model/test-out', {
      method: 'POST',
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as { unlocked: boolean; overview: { unlockedUnitKeys: string[] } };
    expect(data.unlocked).toBe(true);
    expect(data.overview.unlockedUnitKeys).toContain('dotnet:01-csharp-mental-model');
    store.close();
  });
});
