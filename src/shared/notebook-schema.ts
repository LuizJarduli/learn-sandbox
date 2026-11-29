import { z } from 'zod';
import { SourceEntrySchema } from './course-schema.js';

export const CreateSourceRequestSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('url'),
    title: z.string().min(1).max(200),
    url: z.string().url(),
    notes: z.string().max(50_000).optional(),
  }),
  z.object({
    kind: z.literal('markdown'),
    title: z.string().min(1).max(200),
    content: z.string().min(1).max(200_000),
  }),
  z.object({
    kind: z.literal('pdf'),
    title: z.string().min(1).max(200),
    fileName: z.string().min(1).max(200),
    contentBase64: z.string().min(1).max(15_000_000),
  }),
]);
export type CreateSourceRequest = z.infer<typeof CreateSourceRequestSchema>;

export const ExpandRoadmapRequestSchema = z.object({
  goal: z.string().min(5).max(4000),
  targetUnitId: z.string().regex(/^[a-z0-9-]+$/).optional(),
  sourceIds: z.array(z.string().regex(/^[a-z0-9-]+$/)).default([]),
  model: z.string().min(1).max(120).optional(),
  timeoutSeconds: z.number().int().min(30).max(900).default(300),
});
export type ExpandRoadmapRequest = z.infer<typeof ExpandRoadmapRequestSchema>;

export const ExpansionDiffFileSchema = z.object({
  relativePath: z.string(),
  status: z.enum(['added', 'modified']),
  addedLines: z.number().int().nonnegative(),
  removedLines: z.number().int().nonnegative(),
  preview: z.string(),
});
export type ExpansionDiffFile = z.infer<typeof ExpansionDiffFileSchema>;

export const ValidationCheckSchema = z.object({
  label: z.string(),
  kind: z.enum(['dotnet', 'azure', 'scenario', 'exam']),
  passed: z.boolean(),
  detail: z.string(),
});
export type ValidationCheck = z.infer<typeof ValidationCheckSchema>;

export const ExpansionValidationReportSchema = z.object({
  valid: z.boolean(),
  checkedUnits: z.number().int().nonnegative(),
  checkedLessons: z.number().int().nonnegative(),
  errors: z.array(z.string()),
  checks: z.array(ValidationCheckSchema),
});
export type ExpansionValidationReport = z.infer<typeof ExpansionValidationReportSchema>;

export const ExpansionJobStatusSchema = z.enum([
  'running',
  'validating',
  'ready_for_review',
  'validation_failed',
  'applied',
  'rolled_back',
  'cancelled',
  'error',
]);
export type ExpansionJobStatus = z.infer<typeof ExpansionJobStatusSchema>;

export const ExpansionJobSummarySchema = z.object({
  id: z.string(),
  trackId: z.string(),
  status: ExpansionJobStatusSchema,
  goal: z.string(),
  model: z.string().nullable(),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  logs: z.array(z.string()),
  agentPrompt: z.string(),
  diffFiles: z.array(ExpansionDiffFileSchema),
  validation: ExpansionValidationReportSchema.nullable(),
  error: z.string().nullable(),
});
export type ExpansionJobSummary = z.infer<typeof ExpansionJobSummarySchema>;

export const NotebookSourceViewSchema = SourceEntrySchema.extend({
  citedByLessons: z.array(z.string()),
});
export type NotebookSourceView = z.infer<typeof NotebookSourceViewSchema>;

export const WeakConceptSummarySchema = z.object({
  conceptTag: z.string(),
  missedCount: z.number().int().nonnegative(),
  dueAt: z.string(),
});
export type WeakConceptSummary = z.infer<typeof WeakConceptSummarySchema>;

export const NotebookOverviewSchema = z.object({
  trackId: z.string(),
  sources: z.array(NotebookSourceViewSchema),
  weakConcepts: z.array(WeakConceptSummarySchema),
  defaultPrompt: z.string(),
  jobs: z.array(ExpansionJobSummarySchema),
});
export type NotebookOverview = z.infer<typeof NotebookOverviewSchema>;
