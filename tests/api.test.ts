import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app.js';
import { ProgressStore } from '../src/server/db.js';
import { probeLocalTools } from '../src/server/tool-health.js';

const tempDirs: string[] = [];

async function makeTestApp() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'learn-sandbox-api-'));
  tempDirs.push(dir);
  const store = new ProgressStore(path.join(dir, 'progress.db'));
  const coursesDir = path.resolve(process.cwd(), 'courses');

  const app = createApp({
    coursesDir,
    store,
    probeTools: () =>
      probeLocalTools(async (cmd, args) => {
        if (cmd === 'dotnet') return { stdout: '10.0.404\n', stderr: '' };
        if (cmd === 'az' && args[0] === 'bicep') throw new Error('bicep not installed');
        return { stdout: 'agy 1.0.0\n', stderr: '' };
      }),
  });

  return { app, store };
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('Hono API contracts', () => {
  it('reports local tool availability and install hints gracefully when az bicep is absent', async () => {
    const { app, store } = await makeTestApp();
    const response = await app.request('/api/health/tools');
    expect(response.status).toBe(200);

    const data = (await response.json()) as {
      tools: Array<{ name: string; available: boolean; installHint: string | null }>;
    };
    const bicep = data.tools.find((tool) => tool.name === 'azBicep');
    expect(bicep?.available).toBe(false);
    expect(bicep?.installHint).toBe('az bicep install');
    expect(data.tools.some((tool) => tool.name === 'csharpLs')).toBe(true);
    expect(data.tools.some((tool) => tool.name === 'bicepLs')).toBe(true);
    store.close();
  });

  it('returns tracks, track details, and rejects invalid or traversal track IDs', async () => {
    const { app, store } = await makeTestApp();

    const listRes = await app.request('/api/tracks');
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as { tracks: Array<{ manifest: { id: string } }> };
    expect(listData.tracks.map((t) => t.manifest.id)).toEqual(['dotnet', 'azure']);

    const missingRes = await app.request('/api/tracks/non-existent');
    expect(missingRes.status).toBe(404);

    const traversalRes = await app.request('/api/tracks/..%2F..%2Fetc');
    expect(traversalRes.status).toBe(400);
    store.close();
  });

  it('updates preferences and supports JSON export and import round-trips', async () => {
    const { app, store } = await makeTestApp();

    const prefRes = await app.request('/api/progress/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale: 'pt-br', activeTrackId: 'azure' }),
    });
    expect(prefRes.status).toBe(200);

    const exportRes = await app.request('/api/progress/export');
    expect(exportRes.status).toBe(200);
    const exported = await exportRes.json();

    const badImportRes = await app.request('/api/progress/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 2 }),
    });
    expect(badImportRes.status).toBe(400);

    const importRes = await app.request('/api/progress/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(exported),
    });
    expect(importRes.status).toBe(200);
    store.close();
  });
});
