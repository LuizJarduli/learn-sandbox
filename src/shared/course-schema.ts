import { z } from 'zod';

export const LocaleSchema = z.enum(['en', 'pt-br']);
export type Locale = z.infer<typeof LocaleSchema>;

export const LocalizedTextSchema = z.object({
  en: z.string().min(1),
  'pt-br': z.string().min(1),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const TierIdSchema = z.enum(['foundations', 'practitioner', 'architect']);
export type TierId = z.infer<typeof TierIdSchema>;

export const UnitStatusSchema = z.enum(['ready', 'planned']);
export type UnitStatus = z.infer<typeof UnitStatusSchema>;

export const ExerciseKindSchema = z.enum([
  'dotnet-code',
  'azure-bicep',
  'scenario',
  'checkpoint-exam',
]);
export type ExerciseKind = z.infer<typeof ExerciseKindSchema>;

export const LessonSummarySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  order: z.number().int().positive(),
  kind: z.enum(['lesson', 'mini-lab']),
  exerciseKind: ExerciseKindSchema,
  estimatedMinutes: z.number().int().positive().max(120),
  title: LocalizedTextSchema,
  summary: LocalizedTextSchema,
  docUrls: z.array(z.string().url()).min(1),
  sourceIds: z.array(z.string()).default([]),
});
export type LessonSummary = z.infer<typeof LessonSummarySchema>;

export const CheckpointSummarySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  passThreshold: z.number().int().min(50).max(100).default(80),
  estimatedMinutes: z.number().int().positive().max(60).default(12),
  title: LocalizedTextSchema,
  summary: LocalizedTextSchema,
});
export type CheckpointSummary = z.infer<typeof CheckpointSummarySchema>;

export const UnitManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  trackId: z.string().regex(/^[a-z0-9-]+$/),
  order: z.number().int().positive(),
  tier: TierIdSchema,
  status: UnitStatusSchema,
  certification: z.string().optional(),
  title: LocalizedTextSchema,
  summary: LocalizedTextSchema,
  lessons: z.array(LessonSummarySchema).default([]),
  checkpoint: CheckpointSummarySchema.optional(),
});
export type UnitManifest = z.infer<typeof UnitManifestSchema>;

export const TierDefinitionSchema = z.object({
  id: TierIdSchema,
  order: z.number().int().positive(),
  certification: z.string().optional(),
  title: LocalizedTextSchema,
  summary: LocalizedTextSchema,
});
export type TierDefinition = z.infer<typeof TierDefinitionSchema>;

export const TrackManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  order: z.number().int().positive(),
  title: LocalizedTextSchema,
  subtitle: LocalizedTextSchema,
  tiers: z.array(TierDefinitionSchema).min(1),
  unitIds: z.array(z.string().regex(/^[a-z0-9-]+$/)).min(1),
});
export type TrackManifest = z.infer<typeof TrackManifestSchema>;

export const SourceEntrySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  kind: z.enum(['url', 'markdown', 'pdf']),
  title: z.string().min(1),
  url: z.string().url().optional(),
  filePath: z.string().min(1).optional(),
  addedAt: z.string().min(1),
});
export type SourceEntry = z.infer<typeof SourceEntrySchema>;

export const SourcesIndexSchema = z.object({
  sources: z.array(SourceEntrySchema).default([]),
});
export type SourcesIndex = z.infer<typeof SourcesIndexSchema>;

export interface TrackSummary {
  manifest: TrackManifest;
  unitCount: number;
  readyUnitCount: number;
  readyLessonCount: number;
  sourceCount: number;
}

export interface TrackDetail {
  manifest: TrackManifest;
  units: UnitManifest[];
  sources: SourceEntry[];
}
