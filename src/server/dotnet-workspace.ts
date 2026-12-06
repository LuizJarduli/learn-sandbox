import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { DotnetExerciseConfig } from '../shared/lesson-schema.js';
import { resolveSafeChildPath } from './security.js';

const execFileAsync = promisify(execFile);
export const MAX_DOTNET_OUTPUT_BYTES = 512 * 1024;

export interface DotnetWorkspaceMaterializeOptions {
  config: DotnetExerciseConfig;
  starterFiles: Record<string, string>;
  testFiles: Record<string, string>;
  submittedFiles: Record<string, string>;
  globalJsonPath?: string;
}

export interface ExecDotnetResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
}

export function buildCsproj(useAspNetCore: boolean): string {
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

async function directoryExists(targetPath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(targetPath);
    return stat.isDirectory();
  } catch {
    return false;
  }
}

export async function resolveNugetSources(customCacheDir?: string): Promise<string[]> {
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

export async function execDotnet(
  args: string[],
  cwd: string,
  timeoutMs: number,
): Promise<ExecDotnetResult> {
  const startedAt = Date.now();
  try {
    const { stdout, stderr } = await execFileAsync('dotnet', args, {
      cwd,
      timeout: timeoutMs,
      maxBuffer: MAX_DOTNET_OUTPUT_BYTES,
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

export async function materializeDotnetWorkspace(
  workspaceDir: string,
  options: DotnetWorkspaceMaterializeOptions,
): Promise<void> {
  const {
    config,
    starterFiles,
    testFiles,
    submittedFiles,
    globalJsonPath = path.resolve(process.cwd(), 'global.json'),
  } = options;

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
}

export async function restoreDotnetWorkspace(
  workspaceDir: string,
  nugetCacheDir?: string,
  timeoutMs = 30_000,
): Promise<ExecDotnetResult> {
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
  return restoreResult;
}
