import fs from 'node:fs/promises';
import path from 'node:path';
import { loadAllTracks, loadTrackDetail } from '../src/server/course-loader.js';
import { runDotnetExercise } from '../src/server/dotnet-runner.js';
import { loadLessonDiskBundle } from '../src/server/lesson-loader.js';

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  const coursesDir = path.resolve(process.cwd(), 'courses');
  const summaries = await loadAllTracks(coursesDir);

  if (summaries.length === 0) {
    throw new Error(`No tracks found in ${coursesDir}`);
  }

  for (const summary of summaries) {
    const detail = await loadTrackDetail(coursesDir, summary.manifest.id);
    const seenOrders = new Set<number>();

    for (const unit of detail.units) {
      if (seenOrders.has(unit.order)) {
        throw new Error(`Duplicate unit order ${unit.order} in track "${detail.manifest.id}"`);
      }
      seenOrders.add(unit.order);

      if (unit.status === 'ready' && unit.lessons.length === 0) {
        throw new Error(`Ready unit "${unit.id}" in track "${detail.manifest.id}" must declare at least 1 lesson`);
      }

      for (const lesson of unit.lessons) {
        const lessonYamlPath = path.join(
          coursesDir,
          detail.manifest.id,
          'units',
          unit.id,
          'lessons',
          lesson.id,
          'lesson.yaml',
        );

        const exists = await fileExists(lessonYamlPath);
        if (!exists) {
          if (detail.manifest.id === 'dotnet') {
            throw new Error(`Missing lesson bundle for ${detail.manifest.id}/${unit.id}/${lesson.id}`);
          }
          continue;
        }

        const bundle = await loadLessonDiskBundle(coursesDir, detail.manifest.id, unit.id, lesson.id);
        if (!bundle.markdown.en.trim() || !bundle.markdown['pt-br'].trim()) {
          throw new Error(`Lesson ${unit.id}/${lesson.id} has empty bilingual markdown`);
        }

        if (bundle.manifest.exerciseKind === 'dotnet-code') {
          if (!bundle.manifest.dotnet) {
            throw new Error(`Lesson ${unit.id}/${lesson.id} missing dotnet exercise config`);
          }

          const starterResult = await runDotnetExercise({
            config: bundle.manifest.dotnet,
            starterFiles: bundle.starterFiles,
            testFiles: bundle.testFiles,
            submittedFiles: {},
          });
          if (starterResult.passed) {
            throw new Error(
              `Starter code for ${unit.id}/${lesson.id} unexpectedly passed all tests; exercises must fail initially`,
            );
          }

          const solutionResult = await runDotnetExercise({
            config: bundle.manifest.dotnet,
            starterFiles: bundle.starterFiles,
            testFiles: bundle.testFiles,
            submittedFiles: bundle.solutionFiles,
          });
          if (!solutionResult.passed || solutionResult.failedCount > 0 || solutionResult.passedCount === 0) {
            throw new Error(
              `Solution for ${unit.id}/${lesson.id} failed dotnet test:\n${solutionResult.rawOutput}`,
            );
          }

          console.log(
            `  [dotnet] ${unit.id}/${lesson.id}: starter failed as expected, solution passed (${solutionResult.passedCount} tests in ${solutionResult.durationMs}ms)`,
          );
        } else if (bundle.manifest.exerciseKind === 'scenario') {
          if (!bundle.manifest.scenario || bundle.manifest.scenario.questions.length === 0) {
            throw new Error(`Scenario lesson ${unit.id}/${lesson.id} must define questions`);
          }
          console.log(
            `  [scenario] ${unit.id}/${lesson.id}: ${bundle.manifest.scenario.questions.length} questions validated`,
          );
        }
      }
    }

    console.log(
      `[ok] track=${detail.manifest.id} units=${detail.units.length} readyUnits=${summary.readyUnitCount} readyLessons=${summary.readyLessonCount}`,
    );
  }
}

main().catch((error) => {
  console.error('[validate:courses] failed:', error);
  process.exit(1);
});
