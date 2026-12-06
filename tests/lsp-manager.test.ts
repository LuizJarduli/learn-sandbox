import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LspManager } from '../src/server/lsp-manager.js';

const managers: LspManager[] = [];
const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(managers.splice(0).map((m) => m.disposeAll()));
  await Promise.all(tempDirs.splice(0).map((d) => fs.rm(d, { recursive: true, force: true })));
});

describe('LspManager stdio JSON-RPC bridge', () => {
  it('returns fallback cleanly when LSP binary is unavailable', async () => {
    const manager = new LspManager({
      coursesDir: path.resolve(process.cwd(), 'courses'),
      resolveBinary: async () => null,
    });
    managers.push(manager);

    const opened = await manager.openSession({
      kind: 'lesson',
      trackId: 'dotnet',
      unitId: '01-csharp-mental-model',
      lessonId: '02-value-reference-nullable-types',
      files: { 'ProfileNormalizer.cs': '// test' },
    });

    expect(opened.status).toBe('fallback');
    expect(opened.language).toBe('csharp');
    expect(opened.installHint).toContain('build:lsp');
  });

  it('rejects non-editable or traversal file paths', async () => {
    const manager = new LspManager({
      coursesDir: path.resolve(process.cwd(), 'courses'),
      resolveBinary: async () => null,
    });
    managers.push(manager);

    await expect(
      manager.openSession({
        kind: 'lesson',
        trackId: 'dotnet',
        unitId: '01-csharp-mental-model',
        lessonId: '02-value-reference-nullable-types',
        files: { '../escape.cs': '// bad' },
      }),
    ).rejects.toThrow();
  });

  it('handles UTF-8 Content-Length framing, server requests, completion, hover, and diagnostics via stdio LSP', async () => {
    const fixtureScript = path.resolve(process.cwd(), 'tests', 'fixtures', 'fake-lsp.mjs');
    const manager = new LspManager({
      coursesDir: path.resolve(process.cwd(), 'courses'),
      initialWarmWaitMs: 3_000,
      resolveBinary: async (language) => ({
        command: process.execPath,
        args: [fixtureScript],
        serverName: language === 'bicep' ? 'fake-bicep-ls' : 'fake-csharp-ls',
      }),
    });
    managers.push(manager);

    const opened = await manager.openSession({
      kind: 'lesson',
      trackId: 'azure',
      unitId: '01-cloud-security-foundations',
      lessonId: '04-storage-accounts-tiers-bicep',
      files: { 'main.bicep': 'BROKEN_SYMBOL\nparam location string' },
    });

    expect(opened.status).toBe('ready');
    expect(opened.language).toBe('bicep');
    expect(opened.serverName).toBe('fake-bicep-ls');

    // Wait briefly for initial publishDiagnostics notification from fake-lsp.
    await new Promise((resolve) => setTimeout(resolve, 60));
    const initialDiags = manager.getDiagnostics(opened.sessionId, 'main.bicep');
    expect(initialDiags.diagnostics).toHaveLength(1);
    expect(initialDiags.diagnostics[0]?.code).toBe('CS0103');

    const compResult = await manager.complete(opened.sessionId, {
      filePath: 'main.bicep',
      content: 'ERRORS_DOT_CHECK\n',
      line: 0,
      character: 16,
      triggerCharacter: '.',
    });
    expect(compResult.status).toBe('ready');
    expect(compResult.items.some((item) => item.label === 'ToList' && item.documentation?.includes('café'))).toBe(true);
    expect(compResult.items.some((item) => item.label === 'FakeExtra')).toBe(true);

    const hoverResult = await manager.hover(opened.sessionId, {
      filePath: 'main.bicep',
      line: 0,
      character: 3,
    });
    expect(hoverResult.contents).toContain('ToList<TSource>');

    // Clearing BROKEN_SYMBOL clears diagnostics after sync.
    await new Promise((resolve) => setTimeout(resolve, 60));
    const synced = await manager.syncDocument(opened.sessionId, {
      filePath: 'main.bicep',
      content: 'param location string = resourceGroup().location\n',
    });
    expect(synced.status).toBe('ready');
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(manager.getDiagnostics(opened.sessionId, 'main.bicep').diagnostics).toHaveLength(0);

    await manager.closeSession(opened.sessionId);
    expect(() => manager.getSessionStatus(opened.sessionId)).toThrow();
  });

  it('disposes temp workspaces cleanly on disposeAll', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'lsp-test-'));
    tempDirs.push(tmp);
    const fixtureScript = path.resolve(process.cwd(), 'tests', 'fixtures', 'fake-lsp.mjs');

    const manager = new LspManager({
      coursesDir: path.resolve(process.cwd(), 'courses'),
      initialWarmWaitMs: 3_000,
      resolveBinary: async () => ({
        command: process.execPath,
        args: [fixtureScript],
        serverName: 'fake-bicep-ls',
      }),
    });

    const opened = await manager.openSession({
      kind: 'exam',
      trackId: 'azure',
      unitId: '01-cloud-security-foundations',
      files: { 'main.bicep': 'param x string' },
    });
    expect(opened.status).toBe('ready');

    await manager.disposeAll();
    expect(() => manager.getSessionStatus(opened.sessionId)).toThrow();
  });
});
