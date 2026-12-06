import fs from 'node:fs/promises';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { LessonManifestSchema, type LessonManifest } from '../shared/lesson-schema.js';
import { CourseNotFoundError } from './course-loader.js';
import { resolveSafeChildPath } from './security.js';

export interface LessonDiskBundle {
  manifest: LessonManifest;
  markdown: {
    en: string;
    'pt-br': string;
  };
  reference: {
    en: string;
    'pt-br': string;
  } | null;
  starterFiles: Record<string, string>;
  solutionFiles: Record<string, string>;
  testFiles: Record<string, string>;
}

async function readOptionalFile(filePath: string): Promise<string | null> {
  try {
    return await fs.readFile(filePath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

async function readDirectoryFiles(dirPath: string): Promise<Record<string, string>> {
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return {};
    }
    throw error;
  }

  const files: Record<string, string> = {};
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const nested = await readDirectoryFiles(path.join(dirPath, entry.name));
      for (const [subKey, content] of Object.entries(nested)) {
        files[`${entry.name}/${subKey}`] = content;
      }
      continue;
    }
    if (entry.isFile() && !entry.name.startsWith('.')) {
      const safeFile = resolveSafeChildPath(dirPath, entry.name);
      files[entry.name] = await fs.readFile(safeFile, 'utf8');
    }
  }
  return files;
}

export async function loadLessonDiskBundle(
  coursesDir: string,
  trackId: string,
  unitId: string,
  lessonId: string,
): Promise<LessonDiskBundle> {
  const lessonDir = resolveSafeChildPath(coursesDir, trackId, 'units', unitId, 'lessons', lessonId);
  const manifestPath = path.join(lessonDir, 'lesson.yaml');

  let rawManifest: string;
  try {
    rawManifest = await fs.readFile(manifestPath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new CourseNotFoundError(`Lesson "${trackId}/${unitId}/${lessonId}" was not found`);
    }
    throw error;
  }

  const manifest = LessonManifestSchema.parse(parseYaml(rawManifest));
  if (manifest.id !== lessonId || manifest.unitId !== unitId || manifest.trackId !== trackId) {
    throw new Error(
      `Lesson manifest mismatch in ${manifestPath}: expected ${trackId}/${unitId}/${lessonId}, got ${manifest.trackId}/${manifest.unitId}/${manifest.id}`,
    );
  }

  const [enMarkdown, ptBrMarkdown, enReference, ptBrReference, starterFiles, solutionFiles, testFiles] =
    await Promise.all([
      fs.readFile(path.join(lessonDir, 'content.en.md'), 'utf8'),
      fs.readFile(path.join(lessonDir, 'content.pt-br.md'), 'utf8'),
      readOptionalFile(path.join(lessonDir, 'reference.en.md')),
      readOptionalFile(path.join(lessonDir, 'reference.pt-br.md')),
      readDirectoryFiles(path.join(lessonDir, 'starter')),
      readDirectoryFiles(path.join(lessonDir, 'solution')),
      readDirectoryFiles(path.join(lessonDir, 'tests')),
    ]);

  if ((enReference === null) !== (ptBrReference === null)) {
    throw new Error(
      `Lesson "${trackId}/${unitId}/${lessonId}" must provide both reference.en.md and reference.pt-br.md`,
    );
  }

  return {
    manifest,
    markdown: {
      en: enMarkdown,
      'pt-br': ptBrMarkdown,
    },
    reference:
      enReference !== null && ptBrReference !== null
        ? {
            en: enReference,
            'pt-br': ptBrReference,
          }
        : null,
    starterFiles,
    solutionFiles,
    testFiles,
  };
}
