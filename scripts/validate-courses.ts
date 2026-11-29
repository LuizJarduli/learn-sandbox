import path from 'node:path';
import { loadAllTracks, loadTrackDetail } from '../src/server/course-loader.js';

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
