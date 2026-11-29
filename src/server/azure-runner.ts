import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { AzureBicepExerciseConfig, AzureBicepRunResult } from '../shared/lesson-schema.js';
import { resolveSafeChildPath, UnsafePathError } from './security.js';

const execFileAsync = promisify(execFile);
const DEFAULT_TIMEOUT_MS = 15_000;

export type AzureExecFn = (
  command: string,
  args: string[],
  cwd: string,
) => Promise<{ stdout: string; stderr: string }>;

const defaultAzureExec: AzureExecFn = (command, args, cwd) =>
  execFileAsync(command, args, {
    cwd,
    timeout: DEFAULT_TIMEOUT_MS,
    maxBuffer: 256 * 1024,
  });

export interface AzureRunnerOptions {
  config: AzureBicepExerciseConfig;
  starterFiles: Record<string, string>;
  submittedFiles: Record<string, string>;
  execFn?: AzureExecFn;
}

function stripBicepComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/\r?\n/)
    .map((line) => line.replace(/(^|\s)\/\/.*$/, ''))
    .join('\n');
}

function isBicepMissingError(message: string, code?: string): boolean {
  return (
    code === 'ENOENT' ||
    /Bicep CLI not found/i.test(message) ||
    /az bicep install/i.test(message) ||
    /is not recognized as an internal|command not found/i.test(message)
  );
}

export async function runAzureBicepExercise(options: AzureRunnerOptions): Promise<AzureBicepRunResult> {
  const { config, starterFiles, submittedFiles, execFn = defaultAzureExec } = options;

  const editableSet = new Set(config.editableFiles);
  for (const filePath of Object.keys(submittedFiles)) {
    if (!editableSet.has(filePath)) {
      throw new UnsafePathError(`File "${filePath}" is not editable for this Azure exercise`);
    }
  }

  const startedAt = Date.now();
  const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), 'learn-sandbox-azure-'));

  try {
    const mergedFiles: Record<string, string> = { ...starterFiles, ...submittedFiles };
    for (const [relPath, content] of Object.entries(mergedFiles)) {
      const target = resolveSafeChildPath(workspaceDir, relPath);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, content, 'utf8');
    }

    const entryPath = resolveSafeChildPath(workspaceDir, config.entryFile);

    let bicepCliAvailable = true;
    let bicepCompiled: boolean | null = null;
    const bicepDiagnostics: string[] = [];
    let setupHint: string | null = null;

    try {
      await execFn('az', ['bicep', 'build', '--file', entryPath, '--stdout'], workspaceDir);
      bicepCompiled = true;
    } catch (error) {
      const err = error as { message?: string; stdout?: string; stderr?: string; code?: string };
      const combined = `${err.stderr ?? ''}\n${err.stdout ?? ''}\n${err.message ?? ''}`.trim();
      if (isBicepMissingError(combined, err.code)) {
        bicepCliAvailable = false;
        bicepCompiled = null;
        setupHint = 'az bicep install';
      } else {
        bicepCliAvailable = true;
        bicepCompiled = false;
        for (const line of combined.split(/\r?\n/)) {
          const clean = line.trim();
          if (clean) bicepDiagnostics.push(clean);
        }
      }
    }

    const sanitizedCorpus = stripBicepComments(
      config.editableFiles.map((file) => mergedFiles[file] ?? '').join('\n'),
    );

    const assertionResults = config.assertions.map((assertion) => {
      const regex = new RegExp(assertion.pattern, 'im');
      const matches = regex.test(sanitizedCorpus);
      const passed = assertion.kind === 'must-match' ? matches : !matches;
      return {
        id: assertion.id,
        description: assertion.description,
        passed,
      };
    });

    const allAssertionsPassed = assertionResults.every((item) => item.passed);
    const passed = allAssertionsPassed && (bicepCliAvailable ? bicepCompiled === true : true);

    return {
      passed,
      bicepCliAvailable,
      bicepCompiled,
      bicepDiagnostics: bicepDiagnostics.slice(0, 20),
      durationMs: Date.now() - startedAt,
      assertionResults,
      setupHint,
    };
  } finally {
    await fs.rm(workspaceDir, { recursive: true, force: true });
  }
}
