import path from 'node:path';
import { validateCoursesDir } from '../src/server/course-validator.js';

async function main(): Promise<void> {
  const coursesDir = path.resolve(process.cwd(), 'courses');
  const report = await validateCoursesDir(coursesDir);

  for (const check of report.checks) {
    console.log(`  [${check.kind}] ${check.label}: ${check.passed ? 'ok' : 'FAILED'} (${check.detail})`);
  }

  if (!report.valid) {
    for (const error of report.errors) {
      console.error(`[error] ${error}`);
    }
    process.exit(1);
  }

  console.log(
    `[ok] validated readyUnits=${report.checkedUnits} readyLessons=${report.checkedLessons} checks=${report.checks.length}`,
  );
}

main().catch((error) => {
  console.error('[validate:courses] failed:', error);
  process.exit(1);
});
