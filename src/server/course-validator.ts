import type {
  ExpansionValidationReport,
  ValidationCheck,
} from '../shared/notebook-schema.js';
import { runAzureBicepExercise, type AzureExecFn } from './azure-runner.js';
import { loadAllTracks, loadTrackDetail } from './course-loader.js';
import { runDotnetExercise } from './dotnet-runner.js';
import { loadExamDiskBundle } from './exam-loader.js';
import { loadLessonDiskBundle } from './lesson-loader.js';

export interface ValidateCoursesOptions {
  trackIdFilter?: string;
  azureExecFn?: AzureExecFn;
}

export async function validateCoursesDir(
  coursesDir: string,
  options: ValidateCoursesOptions = {},
): Promise<ExpansionValidationReport> {
  const { trackIdFilter, azureExecFn } = options;
  const errors: string[] = [];
  const checks: ValidationCheck[] = [];
  let checkedUnits = 0;
  let checkedLessons = 0;

  try {
    const summaries = await loadAllTracks(coursesDir);
    const filtered = trackIdFilter
      ? summaries.filter((item) => item.manifest.id === trackIdFilter)
      : summaries;

    if (filtered.length === 0) {
      errors.push(
        trackIdFilter
          ? `Track "${trackIdFilter}" was not found in ${coursesDir}`
          : `No tracks found in ${coursesDir}`,
      );
      return { valid: false, checkedUnits, checkedLessons, errors, checks };
    }

    for (const summary of filtered) {
      const detail = await loadTrackDetail(coursesDir, summary.manifest.id);
      const seenOrders = new Set<number>();

      for (const unit of detail.units) {
        if (seenOrders.has(unit.order)) {
          errors.push(`Duplicate unit order ${unit.order} in track "${detail.manifest.id}"`);
          continue;
        }
        seenOrders.add(unit.order);

        if (unit.status !== 'ready') continue;
        checkedUnits += 1;

        if (unit.lessons.length === 0) {
          errors.push(`Ready unit "${unit.id}" in track "${detail.manifest.id}" must declare at least 1 lesson`);
          continue;
        }

        for (const lesson of unit.lessons) {
          checkedLessons += 1;
          const label = `${detail.manifest.id}/${unit.id}/${lesson.id}`;
          try {
            const bundle = await loadLessonDiskBundle(coursesDir, detail.manifest.id, unit.id, lesson.id);
            if (!bundle.markdown.en.trim() || !bundle.markdown['pt-br'].trim()) {
              errors.push(`Lesson ${label} has empty bilingual markdown`);
              continue;
            }
            if (bundle.reference && (!bundle.reference.en.trim() || !bundle.reference['pt-br'].trim())) {
              errors.push(`Lesson ${label} has empty bilingual reference markdown`);
              continue;
            }

            if (bundle.manifest.exerciseKind === 'dotnet-code') {
              if (!bundle.manifest.dotnet) {
                errors.push(`Lesson ${label} missing dotnet config`);
                continue;
              }
              const starter = await runDotnetExercise({
                config: bundle.manifest.dotnet,
                starterFiles: bundle.starterFiles,
                testFiles: bundle.testFiles,
                submittedFiles: {},
              });
              if (starter.passed) {
                errors.push(`Starter code for ${label} unexpectedly passed all tests`);
                checks.push({ label, kind: 'dotnet', passed: false, detail: 'Starter must fail' });
                continue;
              }
              const solution = await runDotnetExercise({
                config: bundle.manifest.dotnet,
                starterFiles: bundle.starterFiles,
                testFiles: bundle.testFiles,
                submittedFiles: bundle.solutionFiles,
              });
              const ok = solution.passed && solution.failedCount === 0 && solution.passedCount > 0;
              if (!ok) {
                errors.push(`Solution for ${label} failed dotnet test`);
              }
              checks.push({
                label,
                kind: 'dotnet',
                passed: ok,
                detail: ok
                  ? `starter failed, solution passed (${solution.passedCount} tests in ${solution.durationMs}ms)`
                  : `solution failed (${solution.failedCount} failed)`,
              });
            } else if (bundle.manifest.exerciseKind === 'azure-bicep') {
              if (!bundle.manifest.azureBicep) {
                errors.push(`Lesson ${label} missing azureBicep config`);
                continue;
              }
              const starter = await runAzureBicepExercise({
                config: bundle.manifest.azureBicep,
                starterFiles: bundle.starterFiles,
                submittedFiles: {},
                execFn: azureExecFn,
              });
              if (starter.passed) {
                errors.push(`Starter Bicep for ${label} unexpectedly passed all checks`);
                checks.push({ label, kind: 'azure', passed: false, detail: 'Starter must fail' });
                continue;
              }
              const solution = await runAzureBicepExercise({
                config: bundle.manifest.azureBicep,
                starterFiles: bundle.starterFiles,
                submittedFiles: bundle.solutionFiles,
                execFn: azureExecFn,
              });
              if (!solution.passed) {
                errors.push(`Solution Bicep for ${label} failed assertions or bicep build`);
              }
              const mode = solution.bicepCliAvailable ? 'az-bicep+assertions' : 'structural-offline';
              checks.push({
                label,
                kind: 'azure',
                passed: solution.passed,
                detail: `${solution.assertionResults.length} assertions, ${mode}`,
              });
            } else {
              const count = bundle.manifest.scenario?.questions.length ?? 0;
              if (count === 0) {
                errors.push(`Scenario lesson ${label} must define questions`);
              }
              checks.push({
                label,
                kind: 'scenario',
                passed: count > 0,
                detail: `${count} questions validated`,
              });
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            errors.push(`${label}: ${msg}`);
            checks.push({ label, kind: 'scenario', passed: false, detail: msg });
          }
        }

        if (unit.checkpoint) {
          const examLabel = `${detail.manifest.id}/${unit.id}/exam`;
          try {
            const exam = await loadExamDiskBundle(coursesDir, detail.manifest.id, unit.id);
            if (exam.manifest.liveChallenge.kind === 'dotnet-code') {
              if (!exam.manifest.liveChallenge.dotnet) {
                errors.push(`Exam ${examLabel} missing dotnet config`);
                continue;
              }
              const starter = await runDotnetExercise({
                config: exam.manifest.liveChallenge.dotnet,
                starterFiles: exam.starterFiles,
                testFiles: exam.testFiles,
                submittedFiles: {},
              });
              const solution = await runDotnetExercise({
                config: exam.manifest.liveChallenge.dotnet,
                starterFiles: exam.starterFiles,
                testFiles: exam.testFiles,
                submittedFiles: exam.solutionFiles,
              });
              const ok = !starter.passed && solution.passed && solution.passedCount > 0;
              if (!ok) {
                errors.push(`Exam ${examLabel} failed starter-fail/solution-pass check`);
              }
              checks.push({
                label: examLabel,
                kind: 'exam',
                passed: ok,
                detail: ok ? `${solution.passedCount} tests in ${solution.durationMs}ms` : 'exam dotnet check failed',
              });
            } else {
              if (!exam.manifest.liveChallenge.azureBicep) {
                errors.push(`Exam ${examLabel} missing azureBicep config`);
                continue;
              }
              const starter = await runAzureBicepExercise({
                config: exam.manifest.liveChallenge.azureBicep,
                starterFiles: exam.starterFiles,
                submittedFiles: {},
                execFn: azureExecFn,
              });
              const solution = await runAzureBicepExercise({
                config: exam.manifest.liveChallenge.azureBicep,
                starterFiles: exam.starterFiles,
                submittedFiles: exam.solutionFiles,
                execFn: azureExecFn,
              });
              const ok = !starter.passed && solution.passed;
              if (!ok) {
                errors.push(`Exam ${examLabel} failed starter-fail/solution-pass check`);
              }
              const mode = solution.bicepCliAvailable ? 'az-bicep+assertions' : 'structural-offline';
              checks.push({
                label: examLabel,
                kind: 'exam',
                passed: ok,
                detail: `${solution.assertionResults.length} assertions, ${mode}`,
              });
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            errors.push(`${examLabel}: ${msg}`);
            checks.push({ label: examLabel, kind: 'exam', passed: false, detail: msg });
          }
        }
      }
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  return {
    valid: errors.length === 0,
    checkedUnits,
    checkedLessons,
    errors,
    checks,
  };
}
