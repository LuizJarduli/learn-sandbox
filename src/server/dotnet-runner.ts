import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type {
  CompilerDiagnostic,
  DotnetExerciseConfig,
  DotnetRunResult,
  TestCaseResult,
} from '../shared/lesson-schema.js';
import {
  execDotnet,
  MAX_DOTNET_OUTPUT_BYTES,
  materializeDotnetWorkspace,
  restoreDotnetWorkspace,
} from './dotnet-workspace.js';
import { UnsafePathError } from './security.js';

const DEFAULT_TIMEOUT_MS = 30_000;

export interface DotnetRunnerOptions {
  config: DotnetExerciseConfig;
  starterFiles: Record<string, string>;
  testFiles: Record<string, string>;
  submittedFiles: Record<string, string>;
  timeoutMs?: number;
  nugetCacheDir?: string;
  globalJsonPath?: string;
}

export function parseDotnetOutput(rawOutput: string, workspaceDir?: string): {
  diagnostics: CompilerDiagnostic[];
  testResults: TestCaseResult[];
  passedCount: number;
  failedCount: number;
  totalCount: number;
} {
  const lines = rawOutput.split(/\r?\n/);
  const diagnostics: CompilerDiagnostic[] = [];
  const seenDiagnosticKeys = new Set<string>();
  const testResults: TestCaseResult[] = [];
  const seenTests = new Set<string>();

  const normalizedWorkspace = workspaceDir ? `${path.resolve(workspaceDir)}${path.sep}` : null;
  const diagnosticRegex = /^(.+?)\((\d+),(\d+)\):\s+(error|warning)\s+([A-Z]+\d+):\s+(.+?)(?:\s+\[.+\])?$/;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    const diagMatch = trimmed.match(diagnosticRegex);
    if (diagMatch) {
      const [, rawFile = '', lineStr = '0', colStr = '0', severity = 'error', code = '', message = ''] = diagMatch;
      const cleanFile = normalizedWorkspace && rawFile.startsWith(normalizedWorkspace)
        ? rawFile.slice(normalizedWorkspace.length)
        : path.basename(rawFile);
      const dedupeKey = `${cleanFile}:${lineStr}:${colStr}:${code}:${message}`;
      if (!seenDiagnosticKeys.has(dedupeKey)) {
        seenDiagnosticKeys.add(dedupeKey);
        diagnostics.push({
          file: cleanFile,
          line: Number(lineStr),
          column: Number(colStr),
          code,
          severity: severity === 'warning' ? 'warning' : 'error',
          message: message.trim(),
        });
      }
      continue;
    }

    const passedMatch = trimmed.match(/^Passed\s+(.+?)\s+\[.+\]$/);
    if (passedMatch) {
      const name = passedMatch[1]!.trim();
      if (!seenTests.has(name)) {
        seenTests.add(name);
        testResults.push({ name, passed: true });
      }
      continue;
    }

    const failedMatch = trimmed.match(/^Failed\s+(.+?)\s+\[.+\]$/);
    if (failedMatch) {
      const name = failedMatch[1]!.trim();
      const messageLines: string[] = [];
      for (let j = i + 1; j < Math.min(lines.length, i + 8); j += 1) {
        const nextLine = (lines[j] ?? '').trim();
        if (
          nextLine.startsWith('Stack Trace:') ||
          nextLine.startsWith('Passed ') ||
          nextLine.startsWith('Failed ') ||
          nextLine.startsWith('Test Run ')
        ) {
          break;
        }
        if (nextLine && nextLine !== 'Error Message:') {
          messageLines.push(nextLine);
        }
      }
      if (!seenTests.has(name)) {
        seenTests.add(name);
        testResults.push({
          name,
          passed: false,
          message: messageLines.join(' ').trim() || undefined,
        });
      }
    }
  }

  const passedSummary = rawOutput.match(/Passed:\s+(\d+)/);
  const failedSummary = rawOutput.match(/Failed:\s+(\d+)/);
  const totalSummary = rawOutput.match(/Total tests:\s+(\d+)/);

  const passedCount = passedSummary
    ? Number(passedSummary[1])
    : testResults.filter((item) => item.passed).length;
  const failedCount = failedSummary
    ? Number(failedSummary[1])
    : testResults.filter((item) => !item.passed).length;
  const totalCount = totalSummary ? Number(totalSummary[1]) : passedCount + failedCount;

  return {
    diagnostics,
    testResults,
    passedCount,
    failedCount,
    totalCount,
  };
}

export async function runDotnetExercise(options: DotnetRunnerOptions): Promise<DotnetRunResult> {
  const {
    config,
    starterFiles,
    testFiles,
    submittedFiles,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    nugetCacheDir,
    globalJsonPath = path.resolve(process.cwd(), 'global.json'),
  } = options;

  const editableSet = new Set(config.editableFiles);
  for (const filePath of Object.keys(submittedFiles)) {
    if (!editableSet.has(filePath)) {
      throw new UnsafePathError(`File "${filePath}" is not editable for this lesson`);
    }
  }

  const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), 'learn-sandbox-dotnet-'));
  const startedAt = Date.now();

  try {
    await materializeDotnetWorkspace(workspaceDir, {
      config,
      starterFiles,
      testFiles,
      submittedFiles,
      globalJsonPath,
    });

    const restoreResult = await restoreDotnetWorkspace(workspaceDir, nugetCacheDir, timeoutMs);

    if (restoreResult.timedOut) {
      return {
        passed: false,
        timedOut: true,
        durationMs: Date.now() - startedAt,
        passedCount: 0,
        failedCount: 0,
        totalCount: 0,
        diagnostics: [],
        testResults: [],
        rawOutput: `${restoreResult.stdout}\n${restoreResult.stderr}`.trim(),
      };
    }

    const remainingTimeout = timeoutMs - (Date.now() - startedAt);
    if (remainingTimeout <= 0) {
      return {
        passed: false,
        timedOut: true,
        durationMs: Date.now() - startedAt,
        passedCount: 0,
        failedCount: 0,
        totalCount: 0,
        diagnostics: [],
        testResults: [],
        rawOutput: `${restoreResult.stdout}\n${restoreResult.stderr}`.trim(),
      };
    }

    const testResult = await execDotnet(
      [
        'test',
        'SandboxExercise.csproj',
        '--no-restore',
        '--nologo',
        '--disable-build-servers',
        '-p:UseSharedCompilation=false',
        '--verbosity',
        'minimal',
        '--logger',
        'console;verbosity=normal',
      ],
      workspaceDir,
      remainingTimeout,
    );

    const combinedOutput = `${restoreResult.stdout}\n${restoreResult.stderr}\n${testResult.stdout}\n${testResult.stderr}`
      .trim()
      .slice(0, MAX_DOTNET_OUTPUT_BYTES);
    const parsed = parseDotnetOutput(combinedOutput, workspaceDir);
    const hasCompilerError = parsed.diagnostics.some((item) => item.severity === 'error');
    const passed =
      !testResult.timedOut &&
      testResult.exitCode === 0 &&
      !hasCompilerError &&
      parsed.failedCount === 0 &&
      parsed.totalCount > 0;

    return {
      passed,
      timedOut: testResult.timedOut,
      durationMs: Date.now() - startedAt,
      passedCount: parsed.passedCount,
      failedCount: parsed.failedCount,
      totalCount: parsed.totalCount,
      diagnostics: parsed.diagnostics,
      testResults: parsed.testResults,
      rawOutput: combinedOutput,
    };
  } finally {
    await fs.rm(workspaceDir, { recursive: true, force: true });
  }
}
