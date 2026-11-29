import { Hono } from 'hono';
import { ZodError } from 'zod';
import {
  DotnetRunRequestSchema,
  DraftResetRequestSchema,
  DraftUpdateRequestSchema,
  ScenarioSubmitRequestSchema,
} from '../shared/lesson-schema.js';
import { PreferencesUpdateSchema, type ToolHealthReport } from '../shared/progress-schema.js';
import { CourseNotFoundError, loadAllTracks, loadTrackDetail } from './course-loader.js';
import type { ProgressStore } from './db.js';
import { runDotnetExercise } from './dotnet-runner.js';
import { loadLessonDiskBundle } from './lesson-loader.js';
import { evaluateScenario } from './scenario-runner.js';
import { UnsafePathError } from './security.js';
import { probeLocalTools } from './tool-health.js';

export interface AppDependencies {
  coursesDir: string;
  store: ProgressStore;
  probeTools?: () => Promise<ToolHealthReport>;
}

export function createApp({ coursesDir, store, probeTools = () => probeLocalTools() }: AppDependencies): Hono {
  const app = new Hono();

  app.onError((error, c) => {
    if (error instanceof UnsafePathError) {
      return c.json({ error: error.message }, 400);
    }
    if (error instanceof CourseNotFoundError) {
      return c.json({ error: error.message }, 404);
    }
    if (error instanceof ZodError) {
      return c.json({ error: 'Validation failed', issues: error.issues }, 400);
    }
    return c.json({ error: error instanceof Error ? error.message : 'Internal server error' }, 500);
  });

  app.get('/api/health/tools', async (c) => {
    const report = await probeTools();
    return c.json(report);
  });

  app.get('/api/tracks', async (c) => {
    const tracks = await loadAllTracks(coursesDir);
    return c.json({ tracks });
  });

  app.get('/api/tracks/:trackId', async (c) => {
    const { trackId } = c.req.param();
    const track = await loadTrackDetail(coursesDir, trackId);
    return c.json(track);
  });

  app.get('/api/tracks/:trackId/units/:unitId/lessons/:lessonId', async (c) => {
    const { trackId, unitId, lessonId } = c.req.param();
    const bundle = await loadLessonDiskBundle(coursesDir, trackId, unitId, lessonId);
    const savedDrafts = store.getCodeDrafts(trackId, unitId, lessonId);
    const progress = store.getLessonProgress(trackId, unitId, lessonId);

    return c.json({
      manifest: bundle.manifest,
      markdown: bundle.markdown,
      starterFiles: bundle.starterFiles,
      solutionFiles: bundle.solutionFiles,
      savedDrafts,
      progress,
    });
  });

  app.get('/api/progress', (c) => {
    return c.json(store.getOverview());
  });

  app.put('/api/progress/preferences', async (c) => {
    const body = await c.req.json();
    const parsed = PreferencesUpdateSchema.parse(body);
    const preferences = store.updatePreferences(parsed);
    return c.json({ preferences });
  });

  app.put('/api/progress/draft', async (c) => {
    const body = await c.req.json();
    const parsed = DraftUpdateRequestSchema.parse(body);
    const bundle = await loadLessonDiskBundle(
      coursesDir,
      parsed.trackId,
      parsed.unitId,
      parsed.lessonId,
    );
    const editableFiles = bundle.manifest.dotnet?.editableFiles ?? [];
    if (!editableFiles.includes(parsed.filePath)) {
      throw new UnsafePathError(`Draft file "${parsed.filePath}" is not editable`);
    }
    store.saveCodeDraft(parsed);
    return c.json({ saved: true });
  });

  app.delete('/api/progress/draft', async (c) => {
    const body = await c.req.json();
    const parsed = DraftResetRequestSchema.parse(body);
    await loadLessonDiskBundle(coursesDir, parsed.trackId, parsed.unitId, parsed.lessonId);
    store.deleteCodeDrafts(parsed.trackId, parsed.unitId, parsed.lessonId);
    return c.json({ reset: true });
  });

  app.post('/api/runner/dotnet', async (c) => {
    const body = await c.req.json();
    const parsed = DotnetRunRequestSchema.parse(body);
    const bundle = await loadLessonDiskBundle(
      coursesDir,
      parsed.trackId,
      parsed.unitId,
      parsed.lessonId,
    );
    if (!bundle.manifest.dotnet) {
      return c.json({ error: 'Lesson does not define a .NET exercise' }, 400);
    }

    const result = await runDotnetExercise({
      config: bundle.manifest.dotnet,
      starterFiles: bundle.starterFiles,
      testFiles: bundle.testFiles,
      submittedFiles: parsed.files,
    });

    const score = result.totalCount > 0 ? Math.round((result.passedCount / result.totalCount) * 100) : 0;
    const progress = store.recordLessonOutcome({
      trackId: parsed.trackId,
      unitId: parsed.unitId,
      lessonId: parsed.lessonId,
      passed: result.passed,
      score,
      estimatedMinutes: bundle.manifest.estimatedMinutes,
    });

    return c.json({ result, progress, overview: store.getOverview() });
  });

  app.post('/api/runner/scenario', async (c) => {
    const body = await c.req.json();
    const parsed = ScenarioSubmitRequestSchema.parse(body);
    const bundle = await loadLessonDiskBundle(
      coursesDir,
      parsed.trackId,
      parsed.unitId,
      parsed.lessonId,
    );
    if (!bundle.manifest.scenario) {
      return c.json({ error: 'Lesson does not define a scenario drill' }, 400);
    }

    const result = evaluateScenario(bundle.manifest.scenario.questions, parsed.answers);
    const progress = store.recordLessonOutcome({
      trackId: parsed.trackId,
      unitId: parsed.unitId,
      lessonId: parsed.lessonId,
      passed: result.passed,
      score: result.score,
      estimatedMinutes: bundle.manifest.estimatedMinutes,
    });

    return c.json({ result, progress, overview: store.getOverview() });
  });

  app.get('/api/progress/export', (c) => {
    return c.json(store.exportSnapshot());
  });

  app.post('/api/progress/import', async (c) => {
    const body = await c.req.json();
    const snapshot = store.importSnapshot(body);
    return c.json({ imported: true, snapshot, overview: store.getOverview() });
  });

  return app;
}
