import { ArrowRight, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { SourceEntry } from '../../shared/course-schema.js';
import type { StudioMessages } from '../i18n/messages.js';

interface NotebookSidePanelProps {
  trackId: string;
  sources: SourceEntry[];
  messages: StudioMessages;
}

export function NotebookSidePanel({
  trackId,
  sources,
  messages,
}: NotebookSidePanelProps) {
  return (
    <aside
      aria-label={messages.notebookTabTitle}
      className="ide-panel rounded-md p-4 space-y-3"
    >
      <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4" style={{ color: 'var(--accent-info)' }} aria-hidden="true" />
          <h2 className="font-mono-ide text-sm font-semibold" style={{ color: 'var(--text-bright)' }}>
            {messages.notebookTabTitle}
          </h2>
        </div>
        <span
          className="font-mono-ide rounded px-1.5 py-0.5 text-[11px]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--accent-info)',
          }}
        >
          courses/{trackId}/sources
        </span>
      </div>

      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
        {messages.notebookTabSummary}
      </p>

      <div
        className="flex items-center justify-between rounded border px-3 py-2 text-xs"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <span style={{ color: 'var(--text-muted)' }}>{messages.sourcesCountLabel}</span>
        <span className="tabular-telemetry font-semibold" style={{ color: 'var(--text-bright)' }}>
          {sources.length}
        </span>
      </div>

      {sources.length > 0 ? (
        <ul className="space-y-1.5 text-xs">
          {sources.slice(0, 3).map((src) => (
            <li
              key={src.id}
              className="flex items-center justify-between gap-2 rounded border px-2.5 py-1.5"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="truncate" style={{ color: 'var(--text-bright)' }}>
                {src.title}
              </span>
              <span className="font-mono-ide shrink-0 text-[10px] uppercase" style={{ color: 'var(--accent-info)' }}>
                {src.kind}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <Link
        to={`/tracks/${trackId}/notebook`}
        className="ide-focus flex w-full items-center justify-between rounded px-3 py-2 text-xs font-semibold transition-colors"
        style={{
          backgroundColor: 'var(--accent-primary)',
          color: '#1E1F22',
        }}
      >
        <span>{messages.openNotebookCta}</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </aside>
  );
}
