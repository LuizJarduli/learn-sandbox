import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadAllTracks, loadTrackDetail } from '../src/server/course-loader.js';
import { UnsafePathError } from '../src/server/security.js';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'learn-sandbox-courses-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('course-loader', () => {
  it('loads shipped .NET and Azure track skeletons with full tier and unit parity', async () => {
    const coursesDir = path.resolve(process.cwd(), 'courses');
    const summaries = await loadAllTracks(coursesDir);

    expect(summaries.map((s) => s.manifest.id)).toEqual(['dotnet', 'azure']);
    expect(summaries[0]?.readyUnitCount).toBe(2);
    expect(summaries[1]?.readyUnitCount).toBe(2);

    const dotnetDetail = await loadTrackDetail(coursesDir, 'dotnet');
    expect(dotnetDetail.units).toHaveLength(6);
    expect(dotnetDetail.units[0]?.lessons.length).toBeGreaterThanOrEqual(5);

    const azureDetail = await loadTrackDetail(coursesDir, 'azure');
    expect(azureDetail.units).toHaveLength(6);
    expect(azureDetail.units[0]?.certification).toBe('AZ-900');
  });

  it('rejects path-traversal and null-byte track IDs', async () => {
    const coursesDir = path.resolve(process.cwd(), 'courses');

    await expect(loadTrackDetail(coursesDir, '../etc')).rejects.toThrow(UnsafePathError);
    await expect(loadTrackDetail(coursesDir, 'dotnet\0evil')).rejects.toThrow(UnsafePathError);
  });

  it('rejects malformed track manifests via Zod validation', async () => {
    const dir = await makeTempDir();
    await fs.mkdir(path.join(dir, 'broken'), { recursive: true });
    await fs.writeFile(
      path.join(dir, 'broken', 'track.yaml'),
      'id: broken\norder: -1\n',
      'utf8',
    );

    await expect(loadTrackDetail(dir, 'broken')).rejects.toThrow();
  });
});
