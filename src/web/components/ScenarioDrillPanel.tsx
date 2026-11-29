import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { Locale } from '../../shared/course-schema.js';
import type { ScenarioQuestion, ScenarioSubmitResult } from '../../shared/lesson-schema.js';
import type { StudioMessages } from '../i18n/messages.js';

interface ScenarioDrillPanelProps {
  questions: ScenarioQuestion[];
  locale: Locale;
  submitting: boolean;
  result: ScenarioSubmitResult | null;
  messages: StudioMessages;
  onSubmit: (answers: Record<string, string>) => void;
}

export function ScenarioDrillPanel({
  questions,
  locale,
  submitting,
  result,
  messages,
  onSubmit,
}: ScenarioDrillPanelProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const allAnswered = questions.every((question) => Boolean(answers[question.id]));

  return (
    <section className="space-y-4">
      {questions.map((question, index) => {
        const questionOutcome = result?.results.find((item) => item.questionId === question.id);

        return (
          <fieldset
            key={question.id}
            className="ide-card rounded-md p-4 space-y-3"
            style={{
              borderColor: questionOutcome
                ? questionOutcome.correct
                  ? 'var(--accent-pass)'
                  : 'var(--accent-error)'
                : 'var(--border-hairline)',
            }}
          >
            <legend className="font-mono-ide px-1 text-xs font-semibold" style={{ color: 'var(--accent-checkpoint)' }}>
              Q{index + 1} · {question.conceptTag}
            </legend>

            <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--text-bright)' }}>
              {question.prompt[locale]}
            </p>

            {question.codeSnippet ? (
              <pre
                className="font-mono-ide overflow-x-auto rounded border p-3 text-xs"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <code>{question.codeSnippet}</code>
              </pre>
            ) : null}

            <div className="space-y-2">
              {question.options.map((option) => {
                const selected = answers[question.id] === option.id;
                return (
                  <label
                    key={option.id}
                    className="flex cursor-pointer items-start gap-2.5 rounded border px-3 py-2 text-xs transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--bg-selection)' : 'var(--bg-canvas)',
                      borderColor: selected ? 'var(--accent-info)' : 'var(--border-subtle)',
                      color: 'var(--text-bright)',
                    }}
                  >
                    <input
                      type="radio"
                      name={question.id}
                      value={option.id}
                      checked={selected}
                      onChange={() =>
                        setAnswers((prev) => ({
                          ...prev,
                          [question.id]: option.id,
                        }))
                      }
                      className="mt-0.5"
                    />
                    <span className="leading-relaxed">{option.label[locale]}</span>
                  </label>
                );
              })}
            </div>

            {questionOutcome ? (
              <div
                className="flex items-start gap-2 rounded border p-2.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: questionOutcome.correct ? 'var(--bg-canvas)' : 'var(--bg-error-soft)',
                  borderColor: questionOutcome.correct ? 'var(--accent-pass)' : 'var(--accent-error)',
                  color: 'var(--text-primary)',
                }}
              >
                {questionOutcome.correct ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-pass-bright)' }} />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-error)' }} />
                )}
                <span>{questionOutcome.explanation[locale]}</span>
              </div>
            ) : null}
          </fieldset>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={submitting || !allAnswered}
          onClick={() => onSubmit(answers)}
          className="ide-focus rounded px-4 py-2 text-xs font-semibold disabled:opacity-50"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: '#1E1F22',
          }}
        >
          {submitting ? messages.checkingAnswersLabel : messages.checkAnswersLabel}
        </button>

        {result ? (
          <div className="font-mono-ide text-xs font-semibold" style={{ color: result.passed ? 'var(--accent-pass-bright)' : 'var(--accent-checkpoint)' }}>
            {messages.scenarioScoreLabel}: {result.correctCount}/{result.totalCount} ({result.score}%)
          </div>
        ) : null}
      </div>
    </section>
  );
}
