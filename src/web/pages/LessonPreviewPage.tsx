import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { StudioState } from '../hooks/useStudioState.js';
import { getMessages } from '../i18n/messages.js';

interface LessonPreviewPageProps {
  studio: StudioState;
}

export function LessonPreviewPage({ studio }: LessonPreviewPageProps) {
  const { trackId, unitId, lessonId } = useParams();
  const locale = studio.progress?.preferences.locale ?? 'en';
  const messages = getMessages(locale);

  const activeTrack = studio.activeTrack;
  const unit =
    activeTrack && activeTrack.manifest.id === trackId
      ? activeTrack.units.find((entry) => entry.id === unitId)
      : undefined;
  const lesson = unit?.lessons.find((entry) => entry.id === lessonId);

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-8">
      <Link
        to="/"
        className="ide-focus inline-flex items-center gap-1.5 text-xs font-medium"
        style={{ color: 'var(--accent-info)' }}
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        {messages.backToStudio}
      </Link>

      <section className="ide-card rounded-md p-6 space-y-4">
        <div className="font-mono-ide text-xs uppercase" style={{ color: 'var(--accent-primary)' }}>
          {messages.lessonShellTitle} — {trackId}/{unitId}/{lessonId}
        </div>
        <h1 className="text-xl font-semibold" style={{ color: 'var(--text-bright)' }}>
          {lesson ? lesson.title[locale] : lessonId}
        </h1>
        {lesson ? (
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            {lesson.summary[locale]}
          </p>
        ) : null}

        <div
          className="rounded border p-3 text-xs"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          {messages.lessonShellNote}
        </div>

        {lesson && lesson.docUrls.length > 0 ? (
          <div className="space-y-2">
            <h2 className="font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--text-bright)' }}>
              {messages.officialDocsLabel}
            </h2>
            <ul className="space-y-1 text-xs">
              {lesson.docUrls.map((url) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline"
                    style={{ color: 'var(--accent-info)' }}
                  >
                    <span>{url}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </main>
  );
}
