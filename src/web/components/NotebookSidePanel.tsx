import { BookOpen, Sparkles } from 'lucide-react';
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
      className="ide-panel rounded-md p-4"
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

      <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
        {messages.notebookTabSummary}
      </p>

      <div
        className="mt-3 flex items-center justify-between rounded border px-3 py-2 text-xs"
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

      <div
        className="mt-3 flex items-start gap-2 rounded border p-3 text-xs leading-relaxed"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-review)' }} aria-hidden="true" />
        <span>{messages.notebookComingSoon}</span>
      </div>
    </aside>
  );
}
