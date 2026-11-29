import path from 'node:path';
import { runAzureBicepExercise } from '../src/server/azure-runner.js';
import { loadAllTracks, loadTrackDetail } from '../src/server/course-loader.js';
import { runDotnetExercise } from '../src/server/dotnet-runner.js';
import { loadExamDiskBundle } from '../src/server/exam-loader.js';
import { loadLessonDiskBundle } from '../src/server/lesson-loader.js';

async function validateDotnetExercise(
  label: string,
  config: NonNullable<Awaited<ReturnType<typeof loadLessonDiskBundle>>['manifest']['dotnet']>,
  starterFiles: Record<string, string>,
  solutionFiles: Record<string, string>,
  testFiles: Record<string, string>,
): Promise<void> {
  const starterResult = await runDotnetExercise({
    config,
    starterFiles,
    testFiles,
    submittedFiles: {},
  });
  if (starterResult.passed) {
    throw new Error(`Starter code for ${label} unexpectedly passed all tests; exercises must fail initially`);
  }

  const solutionResult = await runDotnetExercise({
    config,
    starterFiles,
    testFiles,
    submittedFiles: solutionFiles,
  });
  if (!solutionResult.passed || solutionResult.failedCount > 0 || solutionResult.passedCount === 0) {
    throw new Error(`Solution for ${label} failed dotnet test:\n${solutionResult.rawOutput}`);
  }

  console.log(
    `  [dotnet] ${label}: starter failed as expected, solution passed (${solutionResult.passedCount} tests in ${solutionResult.durationMs}ms)`,
  );
}

async function validateAzureExercise(
  label: string,
  config: NonNullable<Awaited<ReturnType<typeof loadLessonDiskBundle>>['manifest']['azureBicep']>,
  starterFiles: Record<string, string>,
  solutionFiles: Record<string, string>,
): Promise<void> {
  const starterResult = await runAzureBicepExercise({
    config,
    starterFiles,
    submittedFiles: {},
  });
  if (starterResult.passed) {
    throw new Error(`Starter Bicep for ${label} unexpectedly passed all assertions; exercises must fail initially`);
  }

  const solutionResult = await runAzureBicepExercise({
    config,
    starterFiles,
    submittedFiles: solutionFiles,
  });
  if (!solutionResult.passed) {
    throw new Error(
      `Solution Bicep for ${label} failed checks: ${JSON.stringify(solutionResult)}`,
    );
  }

  const bicepMode = solutionResult.bicepCliAvailable ? 'az-bicep+assertions' : 'structural-offline';
  console.log(
    `  [azure] ${label}: starter failed as expected, solution passed (${solutionResult.assertionResults.length} assertions, ${bicepMode})`,
  );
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

      if (unit.status !== 'ready') {
        continue;
      }

      if (unit.lessons.length === 0) {
        throw new Error(`Ready unit "${unit.id}" in track "${detail.manifest.id}" must declare at least 1 lesson`);
      }

      for (const lesson of unit.lessons) {
        const bundle = await loadLessonDiskBundle(coursesDir, detail.manifest.id, unit.id, lesson.id);
        if (!bundle.markdown.en.trim() || !bundle.markdown['pt-br'].trim()) {
          throw new Error(`Lesson ${detail.manifest.id}/${unit.id}/${lesson.id} has empty bilingual markdown`);
        }

        const label = `${detail.manifest.id}/${unit.id}/${lesson.id}`;
        if (bundle.manifest.exerciseKind === 'dotnet-code') {
          if (!bundle.manifest.dotnet) throw new Error(`Lesson ${label} missing dotnet config`);
          await validateDotnetExercise(
            label,
            bundle.manifest.dotnet,
            bundle.starterFiles,
            bundle.solutionFiles,
            bundle.testFiles,
          );
        } else if (bundle.manifest.exerciseKind === 'azure-bicep') {
          if (!bundle.manifest.azureBicep) throw new Error(`Lesson ${label} missing azureBicep config`);
          await validateAzureExercise(
            label,
            bundle.manifest.azureBicep,
            bundle.starterFiles,
            bundle.solutionFiles,
          );
        } else if (bundle.manifest.exerciseKind === 'scenario') {
          if (!bundle.manifest.scenario || bundle.manifest.scenario.questions.length === 0) {
            throw new Error(`Scenario lesson ${label} must define questions`);
          }
          console.log(`  [scenario] ${label}: ${bundle.manifest.scenario.questions.length} questions validated`);
        }
      }

      if (unit.checkpoint) {
        const exam = await loadExamDiskBundle(coursesDir, detail.manifest.id, unit.id);
        const examLabel = `${detail.manifest.id}/${unit.id}/exam`;
        if (exam.manifest.liveChallenge.kind === 'dotnet-code') {
          if (!exam.manifest.liveChallenge.dotnet) throw new Error(`Exam ${examLabel} missing dotnet config`);
          await validateDotnetExercise(
            examLabel,
            exam.manifest.liveChallenge.dotnet,
            exam.starterFiles,
            exam.solutionFiles,
            exam.testFiles,
          );
        } else {
          if (!exam.manifest.liveChallenge.azureBicep) throw new Error(`Exam ${examLabel} missing azureBicep config`);
          await validateAzureExercise(
            examLabel,
            exam.manifest.liveChallenge.azureBicep,
            exam.starterFiles,
            exam.solutionFiles,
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
