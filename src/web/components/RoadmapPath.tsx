import { Award, Check, ChevronRight, Clock, Code2, FastForward, FileText, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Locale, TrackDetail } from '../../shared/course-schema.js';
import type { StudioMessages } from '../i18n/messages.js';

interface RoadmapPathProps {
  track: TrackDetail;
  locale: Locale;
  completedLessonKeys: string[];
  unlockedUnitKeys: string[];
  messages: StudioMessages;
}

export function RoadmapPath({
  track,
  locale,
  completedLessonKeys,
  unlockedUnitKeys,
  messages,
}: RoadmapPathProps) {
  const completedSet = new Set(completedLessonKeys);
  const passedUnitSet = new Set(unlockedUnitKeys);

  return (
    <section aria-labelledby="roadmap-heading" className="space-y-6">
      <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border-hairline)' }}>
        <h2 id="roadmap-heading" className="font-mono-ide text-sm font-semibold uppercase tracking-wider" style={{ color: 'var(--text-bright)' }}>
          {messages.roadmapHeading}
        </h2>
        <span className="tabular-telemetry text-xs" style={{ color: 'var(--text-muted)' }}>
          {track.units.length} Units
        </span>
      </div>

      <div className="space-y-8">
        {track.manifest.tiers.map((tier) => {
          const tierUnits = track.units.filter((unit) => unit.tier === tier.id);
          if (tierUnits.length === 0) return null;

          return (
            <div key={tier.id} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="font-mono-ide rounded border px-2 py-0.5 text-[11px] font-semibold uppercase"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--accent-review)',
                      color: 'var(--accent-review)',
                    }}
                  >
                    {tier.title[locale]}
                  </span>
                  {tier.certification ? (
                    <span
                      className="font-mono-ide rounded border px-1.5 py-0.5 text-[11px]"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--accent-checkpoint)',
                      }}
                    >
                      {tier.certification}
                    </span>
                  ) : null}
                </div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {tier.summary[locale]}
                </p>
              </div>

              <div className="space-y-4 border-l-2 pl-4" style={{ borderColor: 'var(--border-subtle)' }}>
                {tierUnits.map((unit) => {
                  const isReady = unit.status === 'ready';
                  const unitIdx = track.units.findIndex((entry) => entry.id === unit.id);
                  const prevUnit = unitIdx > 0 ? track.units[unitIdx - 1] : undefined;
                  const unitPassed = passedUnitSet.has(`${track.manifest.id}:${unit.id}`);
                  const isUnlocked =
                    isReady &&
                    (unit.order === 1 ||
                      !prevUnit ||
                      passedUnitSet.has(`${track.manifest.id}:${prevUnit.id}`));

                  return (
                    <article
                      key={unit.id}
                      className="ide-card rounded-md p-4"
                      style={{
                        borderLeftWidth: '3px',
                        borderLeftColor: unitPassed
                          ? 'var(--accent-pass-bright)'
                          : isUnlocked
                            ? 'var(--accent-info)'
                            : 'var(--text-muted)',
                        opacity: isReady ? 1 : 0.78,
                      }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-ide text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                              UNIT {String(unit.order).padStart(2, '0')}
                            </span>
                            <span
                              className="font-mono-ide rounded px-1.5 py-0.5 text-[11px]"
                              style={{
                                backgroundColor: 'var(--bg-canvas)',
                                color: isReady ? 'var(--accent-pass-bright)' : 'var(--text-muted)',
                              }}
                            >
                              {isReady ? messages.unitStatusReady : messages.unitStatusPlanned}
                            </span>
                            {unit.certification ? (
                              <span className="font-mono-ide text-[11px]" style={{ color: 'var(--accent-checkpoint)' }}>
                                [{unit.certification}]
                              </span>
                            ) : null}
                            {unitPassed ? (
                              <span
                                className="font-mono-ide inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px]"
                                style={{
                                  backgroundColor: 'var(--bg-canvas)',
                                  color: 'var(--accent-pass-bright)',
                                }}
                              >
                                <Check className="h-3 w-3" aria-hidden="true" />
                                {messages.examPassedBadge}
                              </span>
                            ) : null}
                          </div>
                          <h3 className="text-base font-semibold" style={{ color: 'var(--text-bright)' }}>
                            {unit.title[locale]}
                          </h3>
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                            {unit.summary[locale]}
                          </p>
                        </div>

                        {!isReady ? (
                          <span
                            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px]"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            {messages.plannedUnitHint}
                          </span>
                        ) : !isUnlocked && prevUnit ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px]"
                              style={{
                                backgroundColor: 'var(--bg-canvas)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              {messages.lockedUnitLabel}
                            </span>
                            <Link
                              to={`/tracks/${track.manifest.id}/units/${prevUnit.id}/exam?mode=test-out`}
                              className="ide-focus font-mono-ide inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold"
                              style={{
                                backgroundColor: 'var(--bg-canvas)',
                                borderColor: 'var(--accent-checkpoint)',
                                color: 'var(--accent-checkpoint)',
                              }}
                            >
                              <FastForward className="h-3 w-3" aria-hidden="true" />
                              {messages.testOutLabel}
                            </Link>
                          </div>
                        ) : null}
                      </div>

                      {isReady ? (
                        <ol className="mt-4 space-y-2">
                          {unit.lessons.map((lesson) => {
                            const key = `${track.manifest.id}:${unit.id}:${lesson.id}`;
                            const isCompleted = completedSet.has(key);
                            const isMiniLab = lesson.kind === 'mini-lab';

                            return (
                              <li key={lesson.id}>
                                <Link
                                  to={`/tracks/${track.manifest.id}/units/${unit.id}/lessons/${lesson.id}`}
                                  className="ide-focus group flex items-center justify-between gap-3 rounded border px-3 py-2 transition-colors hover:bg-[var(--bg-hover)]"
                                  style={{
                                    backgroundColor: 'var(--bg-canvas)',
                                    borderColor: isCompleted ? 'var(--accent-pass)' : 'var(--border-subtle)',
                                    opacity: isUnlocked ? 1 : 0.72,
                                  }}
                                >
                                  <div className="flex min-w-0 items-center gap-3">
                                    <span
                                      className="font-mono-ide flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs font-semibold"
                                      style={{
                                        borderColor: isCompleted
                                          ? 'var(--accent-pass-bright)'
                                          : isMiniLab
                                            ? 'var(--accent-primary)'
                                            : 'var(--accent-info)',
                                        color: isCompleted
                                          ? 'var(--accent-pass-bright)'
                                          : isMiniLab
                                            ? 'var(--accent-primary)'
                                            : 'var(--accent-info)',
                                      }}
                                    >
                                      {isCompleted ? <Check className="h-3.5 w-3.5" /> : lesson.order}
                                    </span>

                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="truncate text-sm font-medium" style={{ color: 'var(--text-bright)' }}>
                                          {lesson.title[locale]}
                                        </span>
                                        <span
                                          className="font-mono-ide inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] uppercase"
                                          style={{
                                            backgroundColor: 'var(--bg-tool)',
                                            color: isMiniLab ? 'var(--accent-primary)' : 'var(--accent-info)',
                                          }}
                                        >
                                          {isMiniLab ? (
                                            <Code2 className="h-2.5 w-2.5" aria-hidden="true" />
                                          ) : (
                                            <FileText className="h-2.5 w-2.5" aria-hidden="true" />
                                          )}
                                          {isMiniLab ? messages.miniLabBadge : messages.lessonBadge}
                                        </span>
                                      </div>
                                      <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                                        {lesson.summary[locale]}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-2">
                                    <span className="tabular-telemetry inline-flex items-center gap-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                                      <Clock className="h-3 w-3" aria-hidden="true" />
                                      {lesson.estimatedMinutes}m
                                    </span>
                                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                                  </div>
                                </Link>
                              </li>
                            );
                          })}

                          {unit.checkpoint ? (
                            <li>
                              <Link
                                to={`/tracks/${track.manifest.id}/units/${unit.id}/exam`}
                                className="ide-focus group flex items-center justify-between gap-3 rounded border px-3 py-2 transition-colors hover:bg-[var(--bg-hover)]"
                                style={{
                                  backgroundColor: 'var(--bg-gutter)',
                                  borderColor: unitPassed ? 'var(--accent-pass-bright)' : 'var(--accent-checkpoint)',
                                }}
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded border"
                                    style={{
                                      borderColor: unitPassed ? 'var(--accent-pass-bright)' : 'var(--accent-checkpoint)',
                                      color: unitPassed ? 'var(--accent-pass-bright)' : 'var(--accent-checkpoint)',
                                    }}
                                  >
                                    {unitPassed ? (
                                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                    ) : (
                                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                                    )}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className="truncate text-sm font-semibold"
                                        style={{ color: unitPassed ? 'var(--accent-pass-bright)' : 'var(--accent-checkpoint)' }}
                                      >
                                        {unit.checkpoint.title[locale]}
                                      </span>
                                      <span className="tabular-telemetry rounded px-1.5 py-0.5 text-[10px]" style={{ backgroundColor: 'var(--bg-tool)', color: 'var(--accent-checkpoint)' }}>
                                        &gt;={unit.checkpoint.passThreshold}%
                                      </span>
                                    </div>
                                    <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                                      {unit.checkpoint.summary[locale]}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  <span className="tabular-telemetry text-xs" style={{ color: 'var(--text-muted)' }}>
                                    {unit.checkpoint.estimatedMinutes}m
                                  </span>
                                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                                </div>
                              </Link>
                            </li>
                          ) : null}
                        </ol>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
