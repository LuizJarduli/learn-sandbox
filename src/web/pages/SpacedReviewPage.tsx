import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Languages,
  Moon,
  RotateCcw,
  Sun,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { LocalizedText } from '../../shared/course-schema.js';
import type { ReviewDueItem } from '../../shared/exam-schema.js';
import type { StudioState } from '../hooks/useStudioState.js';
import { getMessages } from '../i18n/messages.js';

interface SpacedReviewPageProps {
  studio: StudioState;
}

interface ReviewAnswerFeedback {
  correct: boolean;
  correctOptionId: string;
  explanation: LocalizedText;
  nextIntervalDays: number;
}

export function SpacedReviewPage({ studio }: SpacedReviewPageProps) {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<ReviewDueItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<ReviewAnswerFeedback | null>(null);

  const locale = studio.progress?.preferences.locale ?? 'en';
  const theme = studio.progress?.preferences.theme ?? 'darcula';
  const messages = getMessages(locale);

  useEffect(() => {
    let active = true;
    async function loadQueue(): Promise<void> {
      try {
        const res = await fetch('/api/review/due');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = (await res.json()) as { items: ReviewDueItem[] };
        if (!active) return;
        setItems(payload.items);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadQueue();
    return () => {
      active = false;
    };
  }, []);

  const currentItem = items[currentIndex] ?? null;

  const handleSubmitAnswer = async () => {
    if (!currentItem || !selectedOption) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/review/${encodeURIComponent(currentItem.id)}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selectedOptionId: selectedOption }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = (await res.json()) as ReviewAnswerFeedback;
      setFeedback(payload);
      await studio.refreshOverview();
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    setFeedback(null);
    setSelectedOption('');
    setCurrentIndex((idx) => idx + 1);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className="sticky top-0 z-20 border-b"
        style={{
          backgroundColor: 'var(--bg-tool)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="ide-focus inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent-info)',
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.backToStudio}</span>
            </Link>
            <div className="flex items-center gap-1.5 font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--accent-review)' }}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.reviewPageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void studio.toggleLocale()}
              className="ide-focus flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-bright)',
              }}
              aria-label="Toggle language"
            >
              <Languages className="h-3.5 w-3.5" style={{ color: 'var(--accent-info)' }} aria-hidden="true" />
              <span className="font-mono-ide">{locale === 'en' ? 'EN' : 'pt-BR'}</span>
            </button>

            <button
              type="button"
              onClick={() => void studio.toggleTheme()}
              className="ide-focus flex items-center gap-1 rounded border px-2 py-1 text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
              aria-label="Toggle theme"
            >
              {theme === 'darcula' ? (
                <Moon className="h-3.5 w-3.5" style={{ color: 'var(--accent-review)' }} aria-hidden="true" />
              ) : (
                <Sun className="h-3.5 w-3.5" style={{ color: 'var(--accent-checkpoint)' }} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        {loading ? (
          <div className="py-12 text-center font-mono-ide text-sm" style={{ color: 'var(--text-muted)' }}>
            {messages.loadingLabel}
          </div>
        ) : !currentItem ? (
          <section className="ide-card rounded-md p-6 text-center space-y-3">
            <CheckCircle2 className="mx-auto h-8 w-8" style={{ color: 'var(--accent-pass-bright)' }} aria-hidden="true" />
            <h1 className="text-lg font-semibold" style={{ color: 'var(--text-bright)' }}>
              {messages.reviewEmptyTitle}
            </h1>
            <p className="mx-auto max-w-lg text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {messages.reviewEmptyBody}
            </p>
            <div className="pt-2">
              <Link
                to="/"
                className="ide-focus inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: '#1E1F22',
                }}
              >
                {messages.backToStudio}
              </Link>
            </div>
          </section>
        ) : (
          <section className="ide-card rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-hairline)' }}>
              <span className="font-mono-ide text-xs font-semibold" style={{ color: 'var(--accent-review)' }}>
                {currentItem.trackId} / {currentItem.conceptTag}
              </span>
              <span className="tabular-telemetry font-mono-ide text-xs" style={{ color: 'var(--text-muted)' }}>
                {currentIndex + 1} / {items.length}
              </span>
            </div>

            <h1 className="text-base font-semibold leading-relaxed" style={{ color: 'var(--text-bright)' }}>
              {currentItem.question.prompt[locale]}
            </h1>

            {currentItem.question.codeSnippet ? (
              <pre
                className="font-mono-ide overflow-x-auto rounded border p-3 text-xs"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <code>{currentItem.question.codeSnippet}</code>
              </pre>
            ) : null}

            <div className="space-y-2">
              {currentItem.question.options.map((option) => {
                const selected = selectedOption === option.id;
                return (
                  <label
                    key={option.id}
                    className="flex cursor-pointer items-start gap-2.5 rounded border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: selected ? 'var(--bg-selection)' : 'var(--bg-canvas)',
                      borderColor: selected ? 'var(--accent-info)' : 'var(--border-subtle)',
                      color: 'var(--text-bright)',
                    }}
                  >
                    <input
                      type="radio"
                      name={currentItem.id}
                      value={option.id}
                      disabled={Boolean(feedback)}
                      checked={selected}
                      onChange={() => setSelectedOption(option.id)}
                      className="mt-0.5"
                    />
                    <span className="leading-relaxed">{option.label[locale]}</span>
                  </label>
                );
              })}
            </div>

            {feedback ? (
              <div
                role="status"
                className="rounded border p-3 space-y-1.5 text-xs"
                style={{
                  backgroundColor: feedback.correct ? 'var(--bg-canvas)' : 'var(--bg-error-soft)',
                  borderColor: feedback.correct ? 'var(--accent-pass)' : 'var(--accent-error)',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="flex items-center justify-between font-mono-ide font-semibold" style={{ color: feedback.correct ? 'var(--accent-pass-bright)' : 'var(--text-bright)' }}>
                  <span className="flex items-center gap-1.5">
                    {feedback.correct ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" style={{ color: 'var(--accent-error)' }} />}
                    {feedback.correct ? messages.reviewCorrectLabel : messages.reviewIncorrectLabel}
                  </span>
                  <span>
                    {messages.reviewIntervalLabel}: {feedback.nextIntervalDays}d
                  </span>
                </div>
                <p className="leading-relaxed">{feedback.explanation[locale]}</p>
              </div>
            ) : null}

            <div className="flex justify-end">
              {!feedback ? (
                <button
                  type="button"
                  disabled={submitting || !selectedOption}
                  onClick={() => void handleSubmitAnswer()}
                  className="ide-focus rounded px-4 py-2 text-xs font-semibold disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: '#1E1F22',
                  }}
                >
                  {messages.reviewSubmitAnswer}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="ide-focus inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: '#1E1F22',
                  }}
                >
                  <span>{messages.reviewNextItem}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
