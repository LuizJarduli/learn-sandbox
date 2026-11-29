import fs from 'node:fs/promises';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import {
  SourcesIndexSchema,
  TrackManifestSchema,
  UnitManifestSchema,
  type SourceEntry,
  type TrackDetail,
  type TrackSummary,
  type UnitManifest,
} from '../shared/course-schema.js';
import { resolveSafeChildPath } from './security.js';

export class CourseNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CourseNotFoundError';
  }
}

async function readYamlFile(filePath: string): Promise<unknown> {
  const raw = await fs.readFile(filePath, 'utf8');
  return parseYaml(raw);
}

async function loadSources(trackDir: string): Promise<SourceEntry[]> {
  const indexPath = path.join(trackDir, 'sources', 'index.yaml');
  try {
    const parsed = await readYamlFile(indexPath);
    return SourcesIndexSchema.parse(parsed ?? {}).sources;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

async function loadUnitManifest(trackDir: string, trackId: string, unitId: string): Promise<UnitManifest> {
  const unitFile = resolveSafeChildPath(trackDir, 'units', unitId, 'unit.yaml');
  const parsed = await readYamlFile(unitFile);
  const unit = UnitManifestSchema.parse(parsed);

  if (unit.id !== unitId || unit.trackId !== trackId) {
    throw new Error(
      `Unit manifest mismatch in ${unitFile}: expected track="${trackId}", unit="${unitId}", got track="${unit.trackId}", unit="${unit.id}"`,
    );
  }

  return unit;
}

export async function loadTrackDetail(coursesDir: string, trackId: string): Promise<TrackDetail> {
  let trackDir: string;
  try {
    trackDir = resolveSafeChildPath(coursesDir, trackId);
  } catch (error) {
    throw error;
  }

  const trackFile = path.join(trackDir, 'track.yaml');
  let rawTrack: unknown;
  try {
    rawTrack = await readYamlFile(trackFile);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new CourseNotFoundError(`Track "${trackId}" was not found`);
    }
    throw error;
  }

  const manifest = TrackManifestSchema.parse(rawTrack);
  if (manifest.id !== trackId) {
    throw new Error(`Track manifest ID mismatch in ${trackFile}: expected "${trackId}", got "${manifest.id}"`);
  }

  const units = await Promise.all(
    manifest.unitIds.map((unitId) => loadUnitManifest(trackDir, trackId, unitId)),
  );
  const tierIds = new Set(manifest.tiers.map((tier) => tier.id));
  for (const unit of units) {
    if (!tierIds.has(unit.tier)) {
      throw new Error(`Unit "${unit.id}" references unknown tier "${unit.tier}" in track "${trackId}"`);
    }
  }

  const sources = await loadSources(trackDir);

  return {
    manifest,
    units: units.sort((a, b) => a.order - b.order),
    sources,
  };
}

export async function loadAllTracks(coursesDir: string): Promise<TrackSummary[]> {
  let entries;
  try {
    entries = await fs.readdir(coursesDir, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }

  const trackDirs = entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'));
  const summaries: TrackSummary[] = [];

  for (const dir of trackDirs) {
    const detail = await loadTrackDetail(coursesDir, dir.name);
    const readyUnits = detail.units.filter((unit) => unit.status === 'ready');
    const readyLessonCount = readyUnits.reduce((sum, unit) => sum + unit.lessons.length, 0);

    summaries.push({
      manifest: detail.manifest,
      unitCount: detail.units.length,
      readyUnitCount: readyUnits.length,
      readyLessonCount,
      sourceCount: detail.sources.length,
    });
  }

  return summaries.sort((a, b) => a.manifest.order - b.manifest.order);
}
