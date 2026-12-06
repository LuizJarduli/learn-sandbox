import { z } from 'zod';
import { LocalizedTextSchema } from './course-schema.js';
import { LessonProgressRecordSchema } from './progress-schema.js';

export const ScenarioOptionSchema = z.object({
  id: z.string().min(1),
  label: LocalizedTextSchema,
});
export type ScenarioOption = z.infer<typeof ScenarioOptionSchema>;

export const ScenarioQuestionSchema = z.object({
  id: z.string().min(1),
  prompt: LocalizedTextSchema,
  codeSnippet: z.string().optional(),
  codeLanguage: z.string().optional(),
  options: z.array(ScenarioOptionSchema).min(2),
  correctOptionId: z.string().min(1),
  explanation: LocalizedTextSchema,
  conceptTag: z.string().min(1),
});
export type ScenarioQuestion = z.infer<typeof ScenarioQuestionSchema>;

export const DocLinkSchema = z.object({
  title: LocalizedTextSchema,
  url: z.string().url(),
});
export type DocLink = z.infer<typeof DocLinkSchema>;

export const DotnetExerciseConfigSchema = z.object({
  useAspNetCore: z.boolean().default(false),
  editableFiles: z.array(z.string().min(1)).min(1),
  entryFile: z.string().min(1),
});
export type DotnetExerciseConfig = z.infer<typeof DotnetExerciseConfigSchema>;

export const AzureBicepAssertionSchema = z.object({
  id: z.string().min(1),
  description: LocalizedTextSchema,
  kind: z.enum(['must-match', 'must-not-match']),
  pattern: z.string().min(1),
});
export type AzureBicepAssertion = z.infer<typeof AzureBicepAssertionSchema>;

export const AzureBicepExerciseConfigSchema = z.object({
  editableFiles: z.array(z.string().min(1)).min(1),
  entryFile: z.string().min(1),
  assertions: z.array(AzureBicepAssertionSchema).min(1),
});
export type AzureBicepExerciseConfig = z.infer<typeof AzureBicepExerciseConfigSchema>;

export const LessonManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  unitId: z.string().regex(/^[a-z0-9-]+$/),
  trackId: z.string().regex(/^[a-z0-9-]+$/),
  kind: z.enum(['lesson', 'mini-lab']),
  exerciseKind: z.enum(['dotnet-code', 'azure-bicep', 'scenario']),
  title: LocalizedTextSchema,
  summary: LocalizedTextSchema,
  estimatedMinutes: z.number().int().positive().max(120),
  docLinks: z.array(DocLinkSchema).default([]),
  hints: z.array(LocalizedTextSchema).default([]),
  concepts: z.array(z.string().min(1)).default([]),
  sourceIds: z.array(z.string().min(1)).default([]),
  dotnet: DotnetExerciseConfigSchema.optional(),
  azureBicep: AzureBicepExerciseConfigSchema.optional(),
  scenario: z
    .object({
      questions: z.array(ScenarioQuestionSchema).min(1),
    })
    .optional(),
});
export type LessonManifest = z.infer<typeof LessonManifestSchema>;

export interface LessonDetail {
  manifest: LessonManifest;
  markdown: {
    en: string;
    'pt-br': string;
  };
  reference: {
    en: string;
    'pt-br': string;
  } | null;
  starterFiles: Record<string, string>;
  solutionFiles: Record<string, string>;
  savedDrafts: Record<string, string>;
  progress: z.infer<typeof LessonProgressRecordSchema> | null;
}

export const DraftUpdateRequestSchema = z.object({
  trackId: z.string().regex(/^[a-z0-9-]+$/),
  unitId: z.string().regex(/^[a-z0-9-]+$/),
  lessonId: z.string().regex(/^[a-z0-9-]+$/),
  filePath: z.string().min(1),
  content: z.string(),
});
export type DraftUpdateRequest = z.infer<typeof DraftUpdateRequestSchema>;

export const DraftResetRequestSchema = z.object({
  trackId: z.string().regex(/^[a-z0-9-]+$/),
  unitId: z.string().regex(/^[a-z0-9-]+$/),
  lessonId: z.string().regex(/^[a-z0-9-]+$/),
});
export type DraftResetRequest = z.infer<typeof DraftResetRequestSchema>;

export const DotnetRunRequestSchema = z.object({
  trackId: z.string().regex(/^[a-z0-9-]+$/),
  unitId: z.string().regex(/^[a-z0-9-]+$/),
  lessonId: z.string().regex(/^[a-z0-9-]+$/),
  files: z.record(z.string().min(1), z.string()),
});
export type DotnetRunRequest = z.infer<typeof DotnetRunRequestSchema>;

export const CompilerDiagnosticSchema = z.object({
  file: z.string(),
  line: z.number().int().nonnegative(),
  column: z.number().int().nonnegative(),
  code: z.string(),
  severity: z.enum(['error', 'warning']),
  message: z.string(),
});
export type CompilerDiagnostic = z.infer<typeof CompilerDiagnosticSchema>;

export const TestCaseResultSchema = z.object({
  name: z.string(),
  passed: z.boolean(),
  message: z.string().optional(),
});
export type TestCaseResult = z.infer<typeof TestCaseResultSchema>;

export const DotnetRunResultSchema = z.object({
  passed: z.boolean(),
  timedOut: z.boolean(),
  durationMs: z.number().nonnegative(),
  passedCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
  totalCount: z.number().int().nonnegative(),
  diagnostics: z.array(CompilerDiagnosticSchema),
  testResults: z.array(TestCaseResultSchema),
  rawOutput: z.string(),
});
export type DotnetRunResult = z.infer<typeof DotnetRunResultSchema>;

export const ScenarioSubmitRequestSchema = z.object({
  trackId: z.string().regex(/^[a-z0-9-]+$/),
  unitId: z.string().regex(/^[a-z0-9-]+$/),
  lessonId: z.string().regex(/^[a-z0-9-]+$/),
  answers: z.record(z.string().min(1), z.string()),
});
export type ScenarioSubmitRequest = z.infer<typeof ScenarioSubmitRequestSchema>;

export const ScenarioQuestionResultSchema = z.object({
  questionId: z.string(),
  correct: z.boolean(),
  selectedOptionId: z.string(),
  correctOptionId: z.string(),
  explanation: LocalizedTextSchema,
  conceptTag: z.string(),
});

export const ScenarioSubmitResultSchema = z.object({
  passed: z.boolean(),
  score: z.number().int().min(0).max(100),
  correctCount: z.number().int().nonnegative(),
  totalCount: z.number().int().nonnegative(),
  results: z.array(ScenarioQuestionResultSchema),
});
export type ScenarioSubmitResult = z.infer<typeof ScenarioSubmitResultSchema>;

export const AzureBicepRunRequestSchema = z.object({
  trackId: z.string().regex(/^[a-z0-9-]+$/),
  unitId: z.string().regex(/^[a-z0-9-]+$/),
  lessonId: z.string().regex(/^[a-z0-9-]+$/),
  files: z.record(z.string().min(1), z.string()),
});
export type AzureBicepRunRequest = z.infer<typeof AzureBicepRunRequestSchema>;

export const AzureBicepAssertionResultSchema = z.object({
  id: z.string(),
  description: LocalizedTextSchema,
  passed: z.boolean(),
});

export const AzureBicepRunResultSchema = z.object({
  passed: z.boolean(),
  bicepCliAvailable: z.boolean(),
  bicepCompiled: z.boolean().nullable(),
  bicepDiagnostics: z.array(z.string()),
  durationMs: z.number().nonnegative(),
  assertionResults: z.array(AzureBicepAssertionResultSchema),
  setupHint: z.string().nullable(),
});
export type AzureBicepRunResult = z.infer<typeof AzureBicepRunResultSchema>;
