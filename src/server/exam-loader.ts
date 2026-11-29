import fs from 'node:fs/promises';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { CheckpointExamManifestSchema, type CheckpointExamManifest } from '../shared/exam-schema.js';
import type { ScenarioQuestion } from '../shared/lesson-schema.js';
import { CourseNotFoundError } from './course-loader.js';
import { loadLessonDiskBundle } from './lesson-loader.js';
import { resolveSafeChildPath } from './security.js';

export interface ExamDiskBundle {
  manifest: CheckpointExamManifest;
  starterFiles: Record<string, string>;
  solutionFiles: Record<string, string>;
  testFiles: Record<string, string>;
}

async function readDir(dirPath: string): Promise<Record<string, string>> {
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
    if (entry.isFile() && !entry.name.startsWith('.')) {
      const safeFile = resolveSafeChildPath(dirPath, entry.name);
      files[entry.name] = await fs.readFile(safeFile, 'utf8');
    }
  }
  return files;
}

export async function loadExamDiskBundle(
  coursesDir: string,
  trackId: string,
  unitId: string,
): Promise<ExamDiskBundle> {
  const examDir = resolveSafeChildPath(coursesDir, trackId, 'units', unitId, 'exam');
  const manifestPath = path.join(examDir, 'exam.yaml');

  let rawManifest: string;
  try {
    rawManifest = await fs.readFile(manifestPath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new CourseNotFoundError(`Checkpoint Exam for "${trackId}/${unitId}" was not found`);
    }
    throw error;
  }

  const manifest = CheckpointExamManifestSchema.parse(parseYaml(rawManifest));
  if (manifest.trackId !== trackId || manifest.unitId !== unitId) {
    throw new Error(
      `Exam manifest mismatch in ${manifestPath}: expected ${trackId}/${unitId}, got ${manifest.trackId}/${manifest.unitId}`,
    );
  }

  const [starterFiles, solutionFiles, testFiles] = await Promise.all([
    readDir(path.join(examDir, 'starter')),
    readDir(path.join(examDir, 'solution')),
    readDir(path.join(examDir, 'tests')),
  ]);

  return {
    manifest,
    starterFiles,
    solutionFiles,
    testFiles,
  };
}

export async function findQuestionByRef(
  coursesDir: string,
  ref: { trackId: string; unitId: string; lessonId: string; questionId: string },
): Promise<ScenarioQuestion | null> {
  try {
    if (ref.lessonId === 'exam') {
      const exam = await loadExamDiskBundle(coursesDir, ref.trackId, ref.unitId);
      return exam.manifest.questions.find((q) => q.id === ref.questionId) ?? null;
    }
    const lesson = await loadLessonDiskBundle(coursesDir, ref.trackId, ref.unitId, ref.lessonId);
    return lesson.manifest.scenario?.questions.find((q) => q.id === ref.questionId) ?? null;
  } catch {
    return null;
  }
}
