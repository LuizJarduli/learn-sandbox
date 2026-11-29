import { z } from 'zod';
import { LocalizedTextSchema } from './course-schema.js';
import {
  AzureBicepExerciseConfigSchema,
  AzureBicepRunResultSchema,
  DotnetExerciseConfigSchema,
  DotnetRunResultSchema,
  ScenarioQuestionResultSchema,
  ScenarioQuestionSchema,
} from './lesson-schema.js';

export const CheckpointLiveChallengeSchema = z.object({
  kind: z.enum(['dotnet-code', 'azure-bicep']),
  prompt: LocalizedTextSchema,
  dotnet: DotnetExerciseConfigSchema.optional(),
  azureBicep: AzureBicepExerciseConfigSchema.optional(),
});
export type CheckpointLiveChallenge = z.infer<typeof CheckpointLiveChallengeSchema>;

export const CheckpointExamManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  trackId: z.string().regex(/^[a-z0-9-]+$/),
  unitId: z.string().regex(/^[a-z0-9-]+$/),
  passThreshold: z.number().int().min(50).max(100).default(80),
  estimatedMinutes: z.number().int().positive().max(60).default(12),
  title: LocalizedTextSchema,
  summary: LocalizedTextSchema,
  questions: z.array(ScenarioQuestionSchema).min(2),
  liveChallenge: CheckpointLiveChallengeSchema,
});
export type CheckpointExamManifest = z.infer<typeof CheckpointExamManifestSchema>;

export const ExamSubmitRequestSchema = z.object({
  answers: z.record(z.string().min(1), z.string()),
  files: z.record(z.string().min(1), z.string()),
  testOut: z.boolean().optional(),
});
export type ExamSubmitRequest = z.infer<typeof ExamSubmitRequestSchema>;

export const ExamSubmitResultSchema = z.object({
  passed: z.boolean(),
  score: z.number().int().min(0).max(100),
  passThreshold: z.number().int().min(50).max(100),
  scenarioCorrect: z.number().int().nonnegative(),
  scenarioTotal: z.number().int().nonnegative(),
  liveChallengePassed: z.boolean(),
  liveChallengeKind: z.enum(['dotnet-code', 'azure-bicep']),
  liveChallengeResult: z.union([DotnetRunResultSchema, AzureBicepRunResultSchema]),
  questionResults: z.array(ScenarioQuestionResultSchema),
  unlockedUnitId: z.string().nullable(),
  queuedReviewCount: z.number().int().nonnegative(),
});
export type ExamSubmitResult = z.infer<typeof ExamSubmitResultSchema>;

export const ReviewDueItemSchema = z.object({
  id: z.string(),
  trackId: z.string(),
  unitId: z.string(),
  lessonId: z.string(),
  conceptTag: z.string(),
  intervalDays: z.number().int().nonnegative(),
  dueAt: z.string(),
  missedCount: z.number().int().nonnegative(),
  question: ScenarioQuestionSchema,
});
export type ReviewDueItem = z.infer<typeof ReviewDueItemSchema>;

export const ReviewAnswerRequestSchema = z.object({
  selectedOptionId: z.string().min(1),
});
export type ReviewAnswerRequest = z.infer<typeof ReviewAnswerRequestSchema>;
