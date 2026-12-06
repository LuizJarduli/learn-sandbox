import { execFile } from 'node:child_process';
import { constants as fsConstants } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { ToolHealthReport, ToolStatus } from '../shared/progress-schema.js';

const execFileAsync = promisify(execFile);

export type CommandExecFn = (
  command: string,
  args: string[],
) => Promise<{ stdout: string; stderr: string }>;

export interface ResolvedLspBinary {
  command: string;
  args: string[];
  serverName: string;
}

const defaultExecFn: CommandExecFn = (command, args) =>
  execFileAsync(command, args, {
    timeout: 3000,
    maxBuffer: 128 * 1024,
    env: {
      ...process.env,
      DOTNET_ROLL_FORWARD: 'Major',
      DOTNET_CLI_TELEMETRY_OPTOUT: '1',
      DOTNET_NOLOGO: '1',
    },
  });

async function isExecutableFile(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath, fsConstants.X_OK);
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

async function isReadableFile(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath, fsConstants.R_OK);
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

async function findInPath(binaryName: string): Promise<string | null> {
  const pathEnv = process.env.PATH ?? '';
  for (const dir of pathEnv.split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, binaryName);
    if (await isExecutableFile(candidate)) {
      return candidate;
    }
  }
  return null;
}

export async function resolveLspBinary(
  language: 'csharp' | 'bicep',
  rootDir = process.cwd(),
): Promise<ResolvedLspBinary | null> {
  if (language === 'csharp') {
    const envBin = process.env.LEARN_SANDBOX_CSHARP_LS_BIN;
    if (envBin && (await isExecutableFile(envBin))) {
      return { command: envBin, args: [], serverName: 'csharp-ls' };
    }

    const roslynDll = path.join(rootDir, '.learn-sandbox', 'tools', 'roslyn-ls', 'RoslynLs.dll');
    if (await isReadableFile(roslynDll)) {
      return { command: 'dotnet', args: [roslynDll], serverName: 'roslyn-ls' };
    }

    const candidates = [
      path.join(rootDir, '.learn-sandbox', 'tools', 'csharp-ls'),
      path.join(os.homedir(), '.dotnet', 'tools', 'csharp-ls'),
    ];
    for (const candidate of candidates) {
      if (await isExecutableFile(candidate)) {
        return { command: candidate, args: [], serverName: 'csharp-ls' };
      }
    }

    const pathHit = await findInPath('csharp-ls');
    if (pathHit) {
      return { command: pathHit, args: [], serverName: 'csharp-ls' };
    }
    return null;
  }

  const envBin = process.env.LEARN_SANDBOX_BICEP_LS_BIN;
  if (envBin && (await isExecutableFile(envBin))) {
    return { command: envBin, args: [], serverName: 'bicep-ls' };
  }

  const localBins = [
    path.join(rootDir, '.learn-sandbox', 'tools', 'bicep-ls'),
    path.join(rootDir, '.learn-sandbox', 'tools', 'Azure.Bicep.LangServer'),
    path.join(os.homedir(), '.dotnet', 'tools', 'bicep-ls'),
  ];
  for (const candidate of localBins) {
    if (await isExecutableFile(candidate)) {
      return { command: candidate, args: [], serverName: 'bicep-ls' };
    }
  }

  const azureBicepDll = path.join(os.homedir(), '.azure', 'bin', 'bicep-langserver', 'Bicep.LangServer.dll');
  if (await isReadableFile(azureBicepDll)) {
    return { command: 'dotnet', args: [azureBicepDll], serverName: 'bicep-ls' };
  }

  const pathHit = await findInPath('bicep-ls');
  if (pathHit) {
    return { command: pathHit, args: [], serverName: 'bicep-ls' };
  }

  return null;
}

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

async function probeLspTool(
  language: 'csharp' | 'bicep',
  execFn: CommandExecFn,
  isCustomExec: boolean,
): Promise<ToolStatus> {
  const isCsharp = language === 'csharp';
  const name: ToolStatus['name'] = isCsharp ? 'csharpLs' : 'bicepLs';
  const requiredFor = isCsharp
    ? 'Live C# IntelliSense, hover docs & inline diagnostics'
    : 'Live Azure Bicep IntelliSense & schema diagnostics';
  const installHint = isCsharp
    ? 'pnpm run build:lsp'
    : 'dotnet tool install --tool-path .learn-sandbox/tools Azure.Bicep.LangServer';

  if (isCustomExec) {
    return checkSingleTool(execFn, {
      name,
      command: isCsharp ? 'csharp-ls' : 'bicep-ls',
      args: ['--version'],
      requiredFor,
      installHint,
      parseVersion: (output) => output.split(/\r?\n/)[0]?.trim() || null,
    });
  }

  const resolved = await resolveLspBinary(language);
  if (!resolved) {
    return { name, available: false, version: null, requiredFor, installHint };
  }

  if (isCsharp && resolved.serverName === 'roslyn-ls') {
    return {
      name,
      available: true,
      version: 'net10.0',
      requiredFor,
      installHint: null,
    };
  }

  if (isCsharp) {
    return checkSingleTool(execFn, {
      name,
      command: resolved.command,
      args: ['--version'],
      requiredFor,
      installHint,
      parseVersion: (output) => {
        const match = output.match(/csharp-ls,\s*([^\s(]+)/i);
        return match?.[1] ?? (output.split(/\r?\n/)[0]?.trim() || 'installed');
      },
    });
  }

  // bicep-ls enters stdio JSON-RPC immediately instead of exiting on --version.
  return {
    name,
    available: true,
    version: 'installed',
    requiredFor,
    installHint: null,
  };
}

export async function probeLocalTools(execFn: CommandExecFn = defaultExecFn): Promise<ToolHealthReport> {
  const isCustomExec = execFn !== defaultExecFn;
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
    probeLspTool('csharp', execFn, isCustomExec),
    probeLspTool('bicep', execFn, isCustomExec),
  ]);

  return {
    checkedAt: new Date().toISOString(),
    tools,
  };
}
