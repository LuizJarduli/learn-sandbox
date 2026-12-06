import { z } from 'zod';

const slugSchema = z.string().regex(/^[a-z0-9-]+$/);

export const LspLanguageSchema = z.enum(['csharp', 'bicep']);
export type LspLanguage = z.infer<typeof LspLanguageSchema>;

export const LspSessionStatusSchema = z.enum(['ready', 'warming', 'fallback']);
export type LspSessionStatus = z.infer<typeof LspSessionStatusSchema>;

export const LspSessionOpenRequestSchema = z.object({
  kind: z.enum(['lesson', 'exam']),
  trackId: slugSchema,
  unitId: slugSchema,
  lessonId: slugSchema.optional(),
  files: z.record(z.string().min(1), z.string()),
});
export type LspSessionOpenRequest = z.infer<typeof LspSessionOpenRequestSchema>;

export const LspSessionOpenResponseSchema = z.object({
  sessionId: z.string(),
  language: LspLanguageSchema,
  status: LspSessionStatusSchema,
  serverName: z.string().nullable(),
  installHint: z.string().nullable(),
});
export type LspSessionOpenResponse = z.infer<typeof LspSessionOpenResponseSchema>;

export const LspSyncRequestSchema = z.object({
  filePath: z.string().min(1),
  content: z.string(),
});
export type LspSyncRequest = z.infer<typeof LspSyncRequestSchema>;

export const LspPositionRequestSchema = z.object({
  filePath: z.string().min(1),
  content: z.string().optional(),
  line: z.number().int().nonnegative(),
  character: z.number().int().nonnegative(),
  triggerCharacter: z.string().max(4).optional(),
});
export type LspPositionRequest = z.infer<typeof LspPositionRequestSchema>;

export const LspCompletionItemSchema = z.object({
  label: z.string(),
  kind: z.string(),
  detail: z.string().optional(),
  documentation: z.string().optional(),
  insertText: z.string().optional(),
  sortText: z.string().optional(),
  isSnippet: z.boolean().optional(),
});
export type LspCompletionItem = z.infer<typeof LspCompletionItemSchema>;

export const LspDiagnosticSchema = z.object({
  file: z.string(),
  line: z.number().int().nonnegative(),
  column: z.number().int().nonnegative(),
  endLine: z.number().int().nonnegative(),
  endColumn: z.number().int().nonnegative(),
  severity: z.enum(['error', 'warning', 'info']),
  code: z.string().optional(),
  message: z.string(),
});
export type LspDiagnostic = z.infer<typeof LspDiagnosticSchema>;
