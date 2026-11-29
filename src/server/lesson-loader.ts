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
  starterFiles: Record<string, string>;
  solutionFiles: Record<string, string>;
  testFiles: Record<string, string>;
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

  const [enMarkdown, ptBrMarkdown, starterFiles, solutionFiles, testFiles] = await Promise.all([
    fs.readFile(path.join(lessonDir, 'content.en.md'), 'utf8'),
    fs.readFile(path.join(lessonDir, 'content.pt-br.md'), 'utf8'),
    readDirectoryFiles(path.join(lessonDir, 'starter')),
    readDirectoryFiles(path.join(lessonDir, 'solution')),
    readDirectoryFiles(path.join(lessonDir, 'tests')),
  ]);

  return {
    manifest,
    markdown: {
      en: enMarkdown,
      'pt-br': ptBrMarkdown,
    },
    starterFiles,
    solutionFiles,
    testFiles,
  };
}
