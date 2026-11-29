import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type {
  CompilerDiagnostic,
  DotnetExerciseConfig,
  DotnetRunResult,
  TestCaseResult,
} from '../shared/lesson-schema.js';
import { resolveSafeChildPath, UnsafePathError } from './security.js';

const execFileAsync = promisify(execFile);
const MAX_OUTPUT_BYTES = 512 * 1024;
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

function buildCsproj(useAspNetCore: boolean): string {
  const frameworkRef = useAspNetCore
    ? '  <ItemGroup>\n    <FrameworkReference Include="Microsoft.AspNetCore.App" />\n  </ItemGroup>\n'
    : '';

  return `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
    <IsPackable>false</IsPackable>
  </PropertyGroup>
${frameworkRef}  <ItemGroup>
    <PackageReference Include="Microsoft.NET.Test.Sdk" Version="17.14.0" />
    <PackageReference Include="xunit" Version="2.9.3" />
    <PackageReference Include="xunit.runner.visualstudio" Version="2.5.3" />
  </ItemGroup>
</Project>
`;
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

async function directoryExists(targetPath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(targetPath);
    return stat.isDirectory();
  } catch {
    return false;
  }
}

async function resolveNugetSources(customCacheDir?: string): Promise<string[]> {
  const candidates = [
    customCacheDir,
    path.resolve(process.cwd(), '.learn-sandbox', 'nuget-cache'),
    path.join(os.homedir(), '.nuget', 'packages'),
  ].filter((entry): entry is string => Boolean(entry));

  const existing: string[] = [];
  for (const dir of candidates) {
    if (await directoryExists(dir)) {
      existing.push(dir);
    }
  }
  return existing;
}

async function execDotnet(
  args: string[],
  cwd: string,
  timeoutMs: number,
): Promise<{ stdout: string; stderr: string; exitCode: number; timedOut: boolean }> {
  const startedAt = Date.now();
  try {
    const { stdout, stderr } = await execFileAsync('dotnet', args, {
      cwd,
      timeout: timeoutMs,
      maxBuffer: MAX_OUTPUT_BYTES,
      env: {
        ...process.env,
        DOTNET_CLI_TELEMETRY_OPTOUT: '1',
        DOTNET_NOLOGO: '1',
        MSBUILDDISABLENODEREUSE: '1',
      },
    });
    return { stdout, stderr, exitCode: 0, timedOut: false };
  } catch (error) {
    const execErr = error as {
      stdout?: string;
      stderr?: string;
      code?: number | string;
      killed?: boolean;
      signal?: string;
    };
    const elapsed = Date.now() - startedAt;
    const timedOut =
      Boolean(execErr.killed) ||
      execErr.signal === 'SIGTERM' ||
      execErr.code === 'ETIMEDOUT' ||
      execErr.code === 143 ||
      elapsed >= timeoutMs;
    return {
      stdout: execErr.stdout ?? '',
      stderr: execErr.stderr ?? '',
      exitCode: typeof execErr.code === 'number' ? execErr.code : 1,
      timedOut,
    };
  }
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
    try {
      const globalJson = await fs.readFile(globalJsonPath, 'utf8');
      await fs.writeFile(path.join(workspaceDir, 'global.json'), globalJson, 'utf8');
    } catch {
      // Proceed with default SDK resolution if global.json is absent in custom test fixtures.
    }

    await fs.writeFile(
      path.join(workspaceDir, 'SandboxExercise.csproj'),
      buildCsproj(config.useAspNetCore),
      'utf8',
    );

    const mergedEditable: Record<string, string> = { ...starterFiles, ...submittedFiles };
    for (const [relPath, content] of Object.entries(mergedEditable)) {
      const target = resolveSafeChildPath(workspaceDir, relPath);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, content, 'utf8');
    }

    for (const [relPath, content] of Object.entries(testFiles)) {
      const target = resolveSafeChildPath(workspaceDir, 'tests', relPath);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, content, 'utf8');
    }

    const sources = await resolveNugetSources(nugetCacheDir);
    const restoreArgs = ['restore', 'SandboxExercise.csproj', '--nologo', '--verbosity', 'quiet'];
    if (sources.length > 0) {
      for (const source of sources) {
        restoreArgs.push('--source', source);
      }
      restoreArgs.push('--ignore-failed-sources');
    }

    let restoreResult = await execDotnet(restoreArgs, workspaceDir, timeoutMs);
    // Retry once against default NuGet config if an offline local cache lacks a newly added package.
    if (restoreResult.exitCode !== 0 && !restoreResult.timedOut && sources.length > 0) {
      restoreResult = await execDotnet(
        ['restore', 'SandboxExercise.csproj', '--nologo', '--verbosity', 'quiet'],
        workspaceDir,
        timeoutMs,
      );
    }

    if (restoreResult.timedOut) {
      const durationMs = Date.now() - startedAt;
      return {
        passed: false,
        timedOut: true,
        durationMs,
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
      .slice(0, MAX_OUTPUT_BYTES);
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
