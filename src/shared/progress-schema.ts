import { z } from 'zod';
import { LocaleSchema } from './course-schema.js';

export const ThemeModeSchema = z.enum(['darcula', 'intellij-light']);
export type ThemeMode = z.infer<typeof ThemeModeSchema>;

export const PreferencesSchema = z.object({
  locale: LocaleSchema.default('en'),
  theme: ThemeModeSchema.default('darcula'),
  activeTrackId: z.string().regex(/^[a-z0-9-]+$/).default('dotnet'),
  dailyGoalMinutes: z.number().int().min(5).max(180).default(15),
});
export type Preferences = z.infer<typeof PreferencesSchema>;

export const PreferencesUpdateSchema = PreferencesSchema.partial();
export type PreferencesUpdate = z.infer<typeof PreferencesUpdateSchema>;

export const LessonProgressRecordSchema = z.object({
  trackId: z.string().min(1),
  unitId: z.string().min(1),
  lessonId: z.string().min(1),
  status: z.enum(['not_started', 'in_progress', 'completed']),
  attempts: z.number().int().nonnegative(),
  lastScore: z.number().int().min(0).max(100).nullable(),
  completedAt: z.string().nullable(),
});
export type LessonProgressRecord = z.infer<typeof LessonProgressRecordSchema>;

export const DailyActivityRecordSchema = z.object({
  activityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  minutesStudied: z.number().int().nonnegative(),
  lessonsCompleted: z.number().int().nonnegative(),
  goalMinutes: z.number().int().positive(),
});
export type DailyActivityRecord = z.infer<typeof DailyActivityRecordSchema>;

export const ExamAttemptRecordSchema = z.object({
  id: z.number().int().positive().optional(),
  trackId: z.string().min(1),
  unitId: z.string().min(1),
  score: z.number().int().min(0).max(100),
  passed: z.boolean(),
  testOut: z.boolean(),
  missedQuestionIds: z.array(z.string()),
  createdAt: z.string(),
});
export type ExamAttemptRecord = z.infer<typeof ExamAttemptRecordSchema>;

export const ReviewItemRecordSchema = z.object({
  id: z.string().min(1),
  trackId: z.string().min(1),
  unitId: z.string().min(1),
  lessonId: z.string().min(1),
  conceptTag: z.string().min(1),
  intervalDays: z.number().int().nonnegative(),
  dueAt: z.string(),
  missedCount: z.number().int().nonnegative(),
});
export type ReviewItemRecord = z.infer<typeof ReviewItemRecordSchema>;

export const CodeDraftRecordSchema = z.object({
  trackId: z.string().min(1),
  unitId: z.string().min(1),
  lessonId: z.string().min(1),
  filePath: z.string().min(1),
  content: z.string(),
  updatedAt: z.string(),
});
export type CodeDraftRecord = z.infer<typeof CodeDraftRecordSchema>;

export const ProgressSnapshotSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  preferences: PreferencesSchema,
  lessonProgress: z.array(LessonProgressRecordSchema),
  dailyActivity: z.array(DailyActivityRecordSchema),
  examAttempts: z.array(ExamAttemptRecordSchema),
  reviewItems: z.array(ReviewItemRecordSchema),
  codeDrafts: z.array(CodeDraftRecordSchema),
});
export type ProgressSnapshot = z.infer<typeof ProgressSnapshotSchema>;

export const ProgressOverviewSchema = z.object({
  preferences: PreferencesSchema,
  streakDays: z.number().int().nonnegative(),
  todayMinutes: z.number().int().nonnegative(),
  dueReviewCount: z.number().int().nonnegative(),
  completedLessonKeys: z.array(z.string()),
  unlockedUnitKeys: z.array(z.string()),
  lessonProgress: z.array(LessonProgressRecordSchema),
});
export type ProgressOverview = z.infer<typeof ProgressOverviewSchema>;

export const ToolStatusSchema = z.object({
  name: z.enum(['dotnet', 'azBicep', 'agy', 'csharpLs', 'bicepLs']),
  available: z.boolean(),
  version: z.string().nullable(),
  requiredFor: z.string(),
  installHint: z.string().nullable(),
});
export type ToolStatus = z.infer<typeof ToolStatusSchema>;

export const ToolHealthReportSchema = z.object({
  checkedAt: z.string(),
  tools: z.array(ToolStatusSchema),
});
export type ToolHealthReport = z.infer<typeof ToolHealthReportSchema>;
