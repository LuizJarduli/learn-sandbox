import { ArrowRight, Layers, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Locale, TrackDetail, UnitManifest } from '../../shared/course-schema.js';
import type { StudioMessages } from '../i18n/messages.js';

interface ResumeHeroProps {
  track: TrackDetail;
  locale: Locale;
  completedLessonKeys: string[];
  dueReviewCount: number;
  messages: StudioMessages;
}

interface NextLessonTarget {
  unit: UnitManifest;
  lessonId: string;
  lessonTitle: string;
  estimatedMinutes: number;
}

function findNextLesson(
  track: TrackDetail,
  locale: Locale,
  completedLessonKeys: Set<string>,
): NextLessonTarget | null {
  for (const unit of track.units) {
    if (unit.status !== 'ready') continue;
    for (const lesson of unit.lessons) {
      const key = `${track.manifest.id}:${unit.id}:${lesson.id}`;
      if (!completedLessonKeys.has(key)) {
        return {
          unit,
          lessonId: lesson.id,
          lessonTitle: lesson.title[locale],
          estimatedMinutes: lesson.estimatedMinutes,
        };
      }
    }
  }
  return null;
}

export function ResumeHero({
  track,
  locale,
  completedLessonKeys,
  dueReviewCount,
  messages,
}: ResumeHeroProps) {
  const completedSet = new Set(completedLessonKeys);
  const readyLessons = track.units
    .filter((unit) => unit.status === 'ready')
    .flatMap((unit) => unit.lessons.map((lesson) => `${track.manifest.id}:${unit.id}:${lesson.id}`));

  const completedInTrack = readyLessons.filter((key) => completedSet.has(key)).length;
  const masteryPct =
    readyLessons.length > 0 ? Math.round((completedInTrack / readyLessons.length) * 100) : 0;

  const nextLesson = findNextLesson(track, locale, completedSet);

  return (
    <section
      aria-labelledby="resume-hero-heading"
      className="ide-card rounded-md p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="font-mono-ide rounded border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--accent-primary)',
                color: 'var(--accent-primary)',
              }}
            >
              {messages.continueInTenMin}
            </span>
            <Link
              to="/review"
              className="ide-focus font-mono-ide inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] transition-colors hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: dueReviewCount > 0 ? 'var(--accent-review)' : 'var(--border-subtle)',
                color: dueReviewCount > 0 ? 'var(--accent-review)' : 'var(--text-muted)',
              }}
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              {messages.dueForReview} (<span className="tabular-telemetry">{dueReviewCount}</span>)
            </Link>
          </div>

          <h1
            id="resume-hero-heading"
            className="text-xl font-semibold tracking-tight"
            style={{ color: 'var(--text-bright)' }}
          >
            {track.manifest.title[locale]}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            {track.manifest.subtitle[locale]}
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <div
            className="rounded border px-3.5 py-2"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-4 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-flex items-center gap-1">
                <Layers className="h-3 w-3" aria-hidden="true" />
                {messages.trackMastery}
              </span>
              <span className="tabular-telemetry font-semibold" style={{ color: 'var(--accent-pass-bright)' }}>
                {completedInTrack}/{readyLessons.length} ({masteryPct}%)
              </span>
            </div>
            <div
              className="mt-1.5 h-1.5 w-44 overflow-hidden rounded-sm"
              style={{ backgroundColor: 'var(--bg-tool)' }}
            >
              <div
                className="h-full transition-all"
                style={{
                  width: `${masteryPct}%`,
                  backgroundColor: 'var(--accent-pass-bright)',
                }}
              />
            </div>
          </div>

          {nextLesson ? (
            <Link
              to={`/tracks/${track.manifest.id}/units/${nextLesson.unit.id}/lessons/${nextLesson.lessonId}`}
              className="ide-focus inline-flex items-center justify-between gap-3 rounded px-4 py-2.5 text-sm font-semibold transition-colors"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: '#1E1F22',
              }}
            >
              <div className="text-left">
                <div className="text-xs font-medium opacity-85">{messages.resumeNextLesson}</div>
                <div className="line-clamp-1 text-sm font-semibold">
                  {nextLesson.lessonTitle}
                  <span className="font-mono-ide ml-2 text-xs opacity-85">
                    {nextLesson.estimatedMinutes}m
                  </span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          ) : (
            <div
              className="rounded border px-4 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--accent-pass)',
                color: 'var(--accent-pass-bright)',
              }}
            >
              {messages.noReadyLesson}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
