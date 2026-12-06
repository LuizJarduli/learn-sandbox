import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app.js';
import { ProgressStore } from '../src/server/db.js';

const tempDirs: string[] = [];

async function makeLessonApi() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'learn-sandbox-lesson-api-'));
  tempDirs.push(dir);
  const store = new ProgressStore(path.join(dir, 'progress.db'));
  const coursesDir = path.resolve(process.cwd(), 'courses');
  const app = createApp({ coursesDir, store });
  return { app, store };
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('Lesson & Runner API routes', () => {
  it('loads lesson detail, persists and resets code drafts, and rejects non-editable draft paths', async () => {
    const { app, store } = await makeLessonApi();

    const getRes = await app.request(
      '/api/tracks/dotnet/units/01-csharp-mental-model/lessons/02-value-reference-nullable-types',
    );
    expect(getRes.status).toBe(200);
    const detail = (await getRes.json()) as {
      reference: { en: string; 'pt-br': string } | null;
      starterFiles: Record<string, string>;
      solutionFiles: Record<string, string>;
      savedDrafts: Record<string, string>;
    };
    expect(detail.reference?.en.trim().length).toBeGreaterThan(20);
    expect(detail.reference?.['pt-br'].trim().length).toBeGreaterThan(20);
    expect(detail.starterFiles['ProfileNormalizer.cs']).toContain('AddCentsInPlace');
    expect(detail.solutionFiles['ProfileNormalizer.cs']).toContain('new WalletBalance');

    const badDraft = await app.request('/api/progress/draft', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackId: 'dotnet',
        unitId: '01-csharp-mental-model',
        lessonId: '02-value-reference-nullable-types',
        filePath: '../tests/Evil.cs',
        content: 'nope',
      }),
    });
    expect(badDraft.status).toBe(400);

    const saveDraft = await app.request('/api/progress/draft', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackId: 'dotnet',
        unitId: '01-csharp-mental-model',
        lessonId: '02-value-reference-nullable-types',
        filePath: 'ProfileNormalizer.cs',
        content: '// custom draft',
      }),
    });
    expect(saveDraft.status).toBe(200);

    const reloaded = await app.request(
      '/api/tracks/dotnet/units/01-csharp-mental-model/lessons/02-value-reference-nullable-types',
    );
    const reloadedData = (await reloaded.json()) as { savedDrafts: Record<string, string> };
    expect(reloadedData.savedDrafts['ProfileNormalizer.cs']).toBe('// custom draft');

    const resetRes = await app.request('/api/progress/draft', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackId: 'dotnet',
        unitId: '01-csharp-mental-model',
        lessonId: '02-value-reference-nullable-types',
      }),
    });
    expect(resetRes.status).toBe(200);
    store.close();
  });

  it('runs scenario drills and real dotnet exercises and records completion in SQLite', async () => {
    const { app, store } = await makeLessonApi();

    const scenarioRes = await app.request('/api/runner/scenario', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackId: 'dotnet',
        unitId: '01-csharp-mental-model',
        lessonId: '01-sdk-csproj-clr',
        answers: {
          'q1-csproj-mapping': 'csproj',
          'q2-execution-model': 'il-jit',
          'q3-sdk-pinning': 'global-json',
        },
      }),
    });
    expect(scenarioRes.status).toBe(200);
    const scenarioData = (await scenarioRes.json()) as {
      result: { passed: boolean; score: number };
      overview: { completedLessonKeys: string[] };
    };
    expect(scenarioData.result.passed).toBe(true);
    expect(scenarioData.result.score).toBe(100);
    expect(scenarioData.overview.completedLessonKeys).toContain(
      'dotnet:01-csharp-mental-model:01-sdk-csproj-clr',
    );

    const lessonRes = await app.request(
      '/api/tracks/dotnet/units/01-csharp-mental-model/lessons/02-value-reference-nullable-types',
    );
    const lesson = (await lessonRes.json()) as { solutionFiles: Record<string, string> };

    const dotnetRes = await app.request('/api/runner/dotnet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackId: 'dotnet',
        unitId: '01-csharp-mental-model',
        lessonId: '02-value-reference-nullable-types',
        files: lesson.solutionFiles,
      }),
    });
    expect(dotnetRes.status).toBe(200);
    const dotnetData = (await dotnetRes.json()) as {
      result: { passed: boolean; passedCount: number };
      overview: { completedLessonKeys: string[] };
    };
    expect(dotnetData.result.passed).toBe(true);
    expect(dotnetData.result.passedCount).toBe(3);
    expect(dotnetData.overview.completedLessonKeys).toContain(
      'dotnet:01-csharp-mental-model:02-value-reference-nullable-types',
    );
    store.close();
  }, 30_000);
});
