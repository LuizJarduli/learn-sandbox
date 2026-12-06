import path from 'node:path';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { ZodError } from 'zod';
import {
  ExamSubmitRequestSchema,
  ReviewAnswerRequestSchema,
} from '../shared/exam-schema.js';
import {
  AzureBicepRunRequestSchema,
  DotnetRunRequestSchema,
  DraftResetRequestSchema,
  DraftUpdateRequestSchema,
  ScenarioSubmitRequestSchema,
} from '../shared/lesson-schema.js';
import {
  LspPositionRequestSchema,
  LspSessionOpenRequestSchema,
  LspSyncRequestSchema,
} from '../shared/lsp-schema.js';
import {
  CreateSourceRequestSchema,
  ExpandRoadmapRequestSchema,
  type ExpansionJobSummary,
} from '../shared/notebook-schema.js';
import { PreferencesUpdateSchema, type ToolHealthReport } from '../shared/progress-schema.js';
import { runAzureBicepExercise, type AzureExecFn } from './azure-runner.js';
import { CourseNotFoundError, loadAllTracks, loadTrackDetail } from './course-loader.js';
import type { ProgressStore } from './db.js';
import { runDotnetExercise } from './dotnet-runner.js';
import { findQuestionByRef, loadExamDiskBundle } from './exam-loader.js';
import { ExpansionManager } from './expansion-manager.js';
import { loadLessonDiskBundle } from './lesson-loader.js';
import { LspManager } from './lsp-manager.js';
import { addNotebookSource, getNotebookOverview } from './notebook-service.js';
import { evaluateScenario } from './scenario-runner.js';
import { UnsafePathError } from './security.js';
import { computeNextReviewSchedule } from './spaced-review.js';
import { probeLocalTools } from './tool-health.js';

export interface AppDependencies {
  coursesDir: string;
  store: ProgressStore;
  draftsDir?: string;
  agyBin?: string;
  probeTools?: () => Promise<ToolHealthReport>;
  azureExecFn?: AzureExecFn;
  lspManager?: LspManager;
}

export function createApp({
  coursesDir,
  store,
  draftsDir = path.resolve(coursesDir, '..', '.learn-sandbox', 'drafts'),
  agyBin,
  probeTools = () => probeLocalTools(),
  azureExecFn,
  lspManager = new LspManager({ coursesDir }),
}: AppDependencies): Hono {
  const app = new Hono();
  const expansionManager = new ExpansionManager({
    coursesDir,
    draftsDir,
    agyBin,
    azureExecFn,
  });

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
      reference: bundle.reference,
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
    const editableFiles =
      bundle.manifest.dotnet?.editableFiles ?? bundle.manifest.azureBicep?.editableFiles ?? [];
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
    const missedItems = result.results
      .filter((item) => !item.correct)
      .map((item) => ({
        id: `${parsed.trackId}:${parsed.unitId}:${parsed.lessonId}:${item.questionId}`,
        trackId: parsed.trackId,
        unitId: parsed.unitId,
        lessonId: parsed.lessonId,
        conceptTag: item.conceptTag,
      }));
    if (missedItems.length > 0) {
      store.enqueueReviewItems(missedItems);
    }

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

  app.post('/api/runner/azure', async (c) => {
    const body = await c.req.json();
    const parsed = AzureBicepRunRequestSchema.parse(body);
    const bundle = await loadLessonDiskBundle(
      coursesDir,
      parsed.trackId,
      parsed.unitId,
      parsed.lessonId,
    );
    if (!bundle.manifest.azureBicep) {
      return c.json({ error: 'Lesson does not define an Azure Bicep exercise' }, 400);
    }

    const result = await runAzureBicepExercise({
      config: bundle.manifest.azureBicep,
      starterFiles: bundle.starterFiles,
      submittedFiles: parsed.files,
      execFn: azureExecFn,
    });

    const passedAssertions = result.assertionResults.filter((item) => item.passed).length;
    const totalAssertions = result.assertionResults.length;
    const score = totalAssertions > 0 ? Math.round((passedAssertions / totalAssertions) * 100) : 0;

    const progress = store.recordLessonOutcome({
      trackId: parsed.trackId,
      unitId: parsed.unitId,
      lessonId: parsed.lessonId,
      passed: result.passed,
      score: result.passed ? 100 : Math.min(99, score),
      estimatedMinutes: bundle.manifest.estimatedMinutes,
    });

    return c.json({ result, progress, overview: store.getOverview() });
  });

  app.get('/api/exams/:trackId/:unitId', async (c) => {
    const { trackId, unitId } = c.req.param();
    const bundle = await loadExamDiskBundle(coursesDir, trackId, unitId);
    const attempts = store.getExamAttempts(trackId, unitId);
    return c.json({
      manifest: bundle.manifest,
      starterFiles: bundle.starterFiles,
      solutionFiles: bundle.solutionFiles,
      attempts,
    });
  });

  app.post('/api/exams/:trackId/:unitId/submit', async (c) => {
    const { trackId, unitId } = c.req.param();
    const body = await c.req.json();
    const parsed = ExamSubmitRequestSchema.parse(body);

    const track = await loadTrackDetail(coursesDir, trackId);
    const bundle = await loadExamDiskBundle(coursesDir, trackId, unitId);
    const scenarioEval = evaluateScenario(bundle.manifest.questions, parsed.answers);

    let liveChallengePassed = false;
    let liveChallengeResult;
    if (bundle.manifest.liveChallenge.kind === 'dotnet-code') {
      if (!bundle.manifest.liveChallenge.dotnet) {
        return c.json({ error: 'Exam live challenge missing dotnet config' }, 400);
      }
      liveChallengeResult = await runDotnetExercise({
        config: bundle.manifest.liveChallenge.dotnet,
        starterFiles: bundle.starterFiles,
        testFiles: bundle.testFiles,
        submittedFiles: parsed.files,
      });
      liveChallengePassed = liveChallengeResult.passed;
    } else {
      if (!bundle.manifest.liveChallenge.azureBicep) {
        return c.json({ error: 'Exam live challenge missing azureBicep config' }, 400);
      }
      liveChallengeResult = await runAzureBicepExercise({
        config: bundle.manifest.liveChallenge.azureBicep,
        starterFiles: bundle.starterFiles,
        submittedFiles: parsed.files,
        execFn: azureExecFn,
      });
      liveChallengePassed = liveChallengeResult.passed;
    }

    const totalWeight = bundle.manifest.questions.length + 2;
    const earnedWeight = scenarioEval.correctCount + (liveChallengePassed ? 2 : 0);
    const score = Math.round((earnedWeight / totalWeight) * 100);
    const passed = score >= bundle.manifest.passThreshold && liveChallengePassed;

    const missedItems = scenarioEval.results
      .filter((item) => !item.correct)
      .map((item) => ({
        id: `${trackId}:${unitId}:exam:${item.questionId}`,
        trackId,
        unitId,
        lessonId: 'exam',
        conceptTag: item.conceptTag,
      }));
    if (missedItems.length > 0) {
      store.enqueueReviewItems(missedItems);
    }

    store.recordExamAttempt({
      trackId,
      unitId,
      score,
      passed,
      testOut: Boolean(parsed.testOut),
      missedQuestionIds: scenarioEval.results.filter((r) => !r.correct).map((r) => r.questionId),
    });
    store.recordStudyActivity({ minutes: passed ? bundle.manifest.estimatedMinutes : 4 });

    let unlockedUnitId: string | null = null;
    if (passed) {
      const currentIdx = track.units.findIndex((unit) => unit.id === unitId);
      const nextUnit = currentIdx >= 0 ? track.units[currentIdx + 1] : undefined;
      if (nextUnit) unlockedUnitId = nextUnit.id;
    }

    return c.json({
      result: {
        passed,
        score,
        passThreshold: bundle.manifest.passThreshold,
        scenarioCorrect: scenarioEval.correctCount,
        scenarioTotal: scenarioEval.totalCount,
        liveChallengePassed,
        liveChallengeKind: bundle.manifest.liveChallenge.kind,
        liveChallengeResult,
        questionResults: scenarioEval.results,
        unlockedUnitId,
        queuedReviewCount: missedItems.length,
      },
      overview: store.getOverview(),
    });
  });

  app.post('/api/units/:trackId/:unitId/test-out', async (c) => {
    const { trackId, unitId } = c.req.param();
    const track = await loadTrackDetail(coursesDir, trackId);
    const exists = track.units.some((unit) => unit.id === unitId);
    if (!exists) {
      throw new CourseNotFoundError(`Unit "${trackId}/${unitId}" was not found`);
    }

    store.recordExamAttempt({
      trackId,
      unitId,
      score: 100,
      passed: true,
      testOut: true,
      missedQuestionIds: [],
    });

    return c.json({ unlocked: true, overview: store.getOverview() });
  });

  app.get('/api/review/due', async (c) => {
    const dueRecords = store.listDueReviewItems();
    const hydrated = await Promise.all(
      dueRecords.map(async (record) => {
        const questionId = record.id.split(':').pop() ?? '';
        const question = await findQuestionByRef(coursesDir, {
          trackId: record.trackId,
          unitId: record.unitId,
          lessonId: record.lessonId,
          questionId,
        });
        return question ? { ...record, question } : null;
      }),
    );

    return c.json({
      items: hydrated.filter((item): item is NonNullable<typeof item> => item !== null),
    });
  });

  app.post('/api/review/:itemId/answer', async (c) => {
    const { itemId } = c.req.param();
    const body = await c.req.json();
    const parsed = ReviewAnswerRequestSchema.parse(body);

    const record = store.getReviewItem(itemId);
    if (!record) {
      throw new CourseNotFoundError(`Review item "${itemId}" was not found`);
    }

    const questionId = record.id.split(':').pop() ?? '';
    const question = await findQuestionByRef(coursesDir, {
      trackId: record.trackId,
      unitId: record.unitId,
      lessonId: record.lessonId,
      questionId,
    });
    if (!question) {
      throw new CourseNotFoundError(`Question source for "${itemId}" was not found`);
    }

    const correct = parsed.selectedOptionId === question.correctOptionId;
    const schedule = computeNextReviewSchedule({
      currentIntervalDays: record.intervalDays,
      correct,
    });
    const updated = store.updateReviewItemSchedule(itemId, {
      intervalDays: schedule.intervalDays,
      dueAt: schedule.dueAt,
      missedCount: correct ? record.missedCount : record.missedCount + 1,
    });
    store.recordStudyActivity({ minutes: 2 });

    return c.json({
      correct,
      correctOptionId: question.correctOptionId,
      explanation: question.explanation,
      nextIntervalDays: updated.intervalDays,
      dueAt: updated.dueAt,
      overview: store.getOverview(),
    });
  });

  app.get('/api/progress/export', (c) => {
    return c.json(store.exportSnapshot());
  });

  app.post('/api/progress/import', async (c) => {
    const body = await c.req.json();
    const snapshot = store.importSnapshot(body);
    return c.json({ imported: true, snapshot, overview: store.getOverview() });
  });

  app.get('/api/notebook/:trackId', async (c) => {
    const { trackId } = c.req.param();
    const overview = await getNotebookOverview(coursesDir, store, trackId, expansionManager.listJobs());
    return c.json(overview);
  });

  app.post('/api/notebook/:trackId/sources', async (c) => {
    const { trackId } = c.req.param();
    const body = await c.req.json();
    const parsed = CreateSourceRequestSchema.parse(body);
    const source = await addNotebookSource(coursesDir, trackId, parsed);
    return c.json({ source }, 201);
  });

  app.post('/api/notebook/:trackId/expand', async (c) => {
    const { trackId } = c.req.param();
    const body = await c.req.json();
    const parsed = ExpandRoadmapRequestSchema.parse(body);
    const job = await expansionManager.startJob(trackId, parsed, store);
    return c.json({ job }, 202);
  });

  app.get('/api/notebook/jobs/:jobId', (c) => {
    const { jobId } = c.req.param();
    return c.json({ job: expansionManager.getJob(jobId) });
  });

  app.get('/api/notebook/jobs/:jobId/stream', (c) => {
    const { jobId } = c.req.param();
    const initial = expansionManager.getJob(jobId);

    return streamSSE(c, async (stream) => {
      await stream.writeSSE({ event: 'snapshot', data: JSON.stringify(initial) });

      const terminalStates = new Set([
        'ready_for_review',
        'validation_failed',
        'applied',
        'rolled_back',
        'cancelled',
        'error',
      ]);
      if (terminalStates.has(initial.status)) {
        return;
      }

      await new Promise<void>((resolve) => {
        const unsubscribe = expansionManager.subscribe(jobId, (snapshot: ExpansionJobSummary) => {
          void stream.writeSSE({ event: 'snapshot', data: JSON.stringify(snapshot) });
          if (terminalStates.has(snapshot.status)) {
            unsubscribe();
            resolve();
          }
        });
        stream.onAbort(() => {
          unsubscribe();
          resolve();
        });
      });
    });
  });

  app.post('/api/notebook/jobs/:jobId/cancel', (c) => {
    const { jobId } = c.req.param();
    return c.json({ job: expansionManager.cancelJob(jobId) });
  });

  app.post('/api/notebook/jobs/:jobId/apply', async (c) => {
    const { jobId } = c.req.param();
    try {
      const job = await expansionManager.applyJob(jobId);
      return c.json({ job });
    } catch (error) {
      if (error instanceof CourseNotFoundError || error instanceof UnsafePathError) throw error;
      return c.json({ error: error instanceof Error ? error.message : 'Cannot apply job' }, 400);
    }
  });

  app.post('/api/notebook/jobs/:jobId/rollback', async (c) => {
    const { jobId } = c.req.param();
    const job = await expansionManager.rollbackJob(jobId);
    return c.json({ job });
  });

  app.post('/api/lsp/session', async (c) => {
    const body = await c.req.json();
    const parsed = LspSessionOpenRequestSchema.parse(body);
    const session = await lspManager.openSession(parsed);
    return c.json(session);
  });

  app.get('/api/lsp/session/:sessionId', (c) => {
    const { sessionId } = c.req.param();
    return c.json(lspManager.getSessionStatus(sessionId));
  });

  app.post('/api/lsp/session/:sessionId/sync', async (c) => {
    const { sessionId } = c.req.param();
    const body = await c.req.json();
    const parsed = LspSyncRequestSchema.parse(body);
    const synced = await lspManager.syncDocument(sessionId, parsed);
    return c.json(synced);
  });

  app.post('/api/lsp/session/:sessionId/complete', async (c) => {
    const { sessionId } = c.req.param();
    const body = await c.req.json();
    const parsed = LspPositionRequestSchema.parse(body);
    const result = await lspManager.complete(sessionId, parsed);
    return c.json(result);
  });

  app.post('/api/lsp/session/:sessionId/hover', async (c) => {
    const { sessionId } = c.req.param();
    const body = await c.req.json();
    const parsed = LspPositionRequestSchema.parse(body);
    const result = await lspManager.hover(sessionId, parsed);
    return c.json(result);
  });

  app.get('/api/lsp/session/:sessionId/diagnostics', (c) => {
    const { sessionId } = c.req.param();
    const filePath = c.req.query('filePath') ?? '';
    return c.json(lspManager.getDiagnostics(sessionId, filePath));
  });

  app.delete('/api/lsp/session/:sessionId', async (c) => {
    const { sessionId } = c.req.param();
    await lspManager.closeSession(sessionId);
    return c.json({ closed: true });
  });

  return app;
}
