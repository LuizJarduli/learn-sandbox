import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { ToolHealthReport, ToolStatus } from '../shared/progress-schema.js';

const execFileAsync = promisify(execFile);

export type CommandExecFn = (
  command: string,
  args: string[],
) => Promise<{ stdout: string; stderr: string }>;

const defaultExecFn: CommandExecFn = (command, args) =>
  execFileAsync(command, args, {
    timeout: 3000,
    maxBuffer: 128 * 1024,
  });

async function checkSingleTool(
  execFn: CommandExecFn,
  config: {
    name: ToolStatus['name'];
    command: string;
    args: string[];
    requiredFor: string;
    installHint: string;
    parseVersion: (output: string) => string | null;
  },
): Promise<ToolStatus> {
  const { name, command, args, requiredFor, installHint, parseVersion } = config;
  try {
    const { stdout, stderr } = await execFn(command, args);
    const combined = `${stdout}\n${stderr}`.trim();
    const version = parseVersion(combined);
    return {
      name,
      available: true,
      version,
      requiredFor,
      installHint: null,
    };
  } catch {
    return {
      name,
      available: false,
      version: null,
      requiredFor,
      installHint,
    };
  }
}

export async function probeLocalTools(execFn: CommandExecFn = defaultExecFn): Promise<ToolHealthReport> {
  const tools = await Promise.all([
    checkSingleTool(execFn, {
      name: 'dotnet',
      command: 'dotnet',
      args: ['--version'],
      requiredFor: '.NET Track code compilation & xUnit runner',
      installHint: 'Install .NET 10 SDK (https://dotnet.microsoft.com/download)',
      parseVersion: (output) => output.split(/\r?\n/)[0]?.trim() || null,
    }),
    checkSingleTool(execFn, {
      name: 'azBicep',
      command: 'az',
      args: ['bicep', 'version'],
      requiredFor: 'Azure Track Bicep compilation & offline template checks',
      installHint: 'az bicep install',
      parseVersion: (output) => {
        const match = output.match(/Bicep CLI version\s+([^\s]+)/i);
        return match?.[1] ?? (output.split(/\r?\n/)[0]?.trim() || null);
      },
    }),
    checkSingleTool(execFn, {
      name: 'agy',
      command: 'agy',
      args: ['--version'],
      requiredFor: 'Notebook one-click Expansion Draft generation',
      installHint: 'Install Antigravity CLI (agy) or use Copy Agent Prompt fallback',
      parseVersion: (output) => output.split(/\r?\n/)[0]?.trim() || null,
    }),
  ]);

  return {
    checkedAt: new Date().toISOString(),
    tools,
  };
}
