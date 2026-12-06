import type { DotnetRunResult } from '../../shared/lesson-schema.js';
import type { LspDiagnostic } from '../../shared/lsp-schema.js';

export function resolveEditorDiagnostics(
  activeFile: string,
  lspDiagnostics: LspDiagnostic[] | undefined,
  dotnetResult: DotnetRunResult | null,
): LspDiagnostic[] {
  if (lspDiagnostics && lspDiagnostics.length > 0) {
    return lspDiagnostics;
  }
  if (!dotnetResult || !activeFile) {
    return [];
  }

  return dotnetResult.diagnostics
    .filter((diag) => diag.file === activeFile || diag.file.endsWith(`/${activeFile}`))
    .map((diag) => {
      const zeroLine = Math.max(0, diag.line - 1);
      const zeroCol = Math.max(0, diag.column - 1);
      return {
        file: activeFile,
        line: zeroLine,
        column: zeroCol,
        endLine: zeroLine,
        endColumn: zeroCol + 1,
        severity: diag.severity,
        code: diag.code,
        message: diag.message,
      };
    });
}
