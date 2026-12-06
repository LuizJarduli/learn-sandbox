import { useEffect, useId } from 'react';
import { BookOpen, X } from 'lucide-react';
import type { Locale } from '../../shared/course-schema.js';
import type { DocLink } from '../../shared/lesson-schema.js';
import type { StudioMessages } from '../i18n/messages.js';
import { MarkdownContent } from './MarkdownContent.js';

interface ReferenceModalProps {
  open: boolean;
  title: string;
  markdown: string;
  docLinks: DocLink[];
  locale: Locale;
  messages: StudioMessages;
  onClose: () => void;
}

export function ReferenceModal({
  open,
  title,
  markdown,
  docLinks,
  locale,
  messages,
  onClose,
}: ReferenceModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 16, 18, 0.72)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-md border"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <header
          className="flex items-center justify-between gap-3 border-b px-4 py-3"
          style={{
            backgroundColor: 'var(--bg-tool)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-info)' }} aria-hidden="true" />
            <h2 id={titleId} className="truncate text-sm font-semibold" style={{ color: 'var(--text-bright)' }}>
              {messages.referenceTabLabel} · {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="ide-focus inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
            aria-label={messages.closeModalLabel}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.closeModalLabel}</span>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5" style={{ backgroundColor: 'var(--bg-canvas)' }}>
          <MarkdownContent
            markdown={markdown}
            copyLabel={messages.copyCodeLabel}
            copiedLabel={messages.copiedCodeLabel}
          />
        </div>

        {docLinks.length > 0 ? (
          <footer
            className="border-t px-4 py-2 text-[11px]"
            style={{
              backgroundColor: 'var(--bg-tool)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-muted)',
            }}
          >
            <span className="font-mono-ide mr-2 font-semibold" style={{ color: 'var(--text-primary)' }}>
              {messages.provenanceFooterPrefix}
            </span>
            <span>{docLinks.map((doc) => doc.title[locale]).join(' · ')}</span>
          </footer>
        ) : null}
      </div>
    </div>
  );
}
