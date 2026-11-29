import { AlertCircle, AlertTriangle, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import type { Locale } from '../../shared/course-schema.js';
import type { AzureBicepRunResult } from '../../shared/lesson-schema.js';
import type { StudioMessages } from '../i18n/messages.js';

interface AzureConsolePanelProps {
  running: boolean;
  locale: Locale;
  result: AzureBicepRunResult | null;
  error: string | null;
  messages: StudioMessages;
}

export function AzureConsolePanel({
  running,
  locale,
  result,
  error,
  messages,
}: AzureConsolePanelProps) {
  const passedCount = result ? result.assertionResults.filter((item) => item.passed).length : 0;
  const totalCount = result ? result.assertionResults.length : 0;

  return (
    <section
      aria-label={messages.azureConsoleTitle}
      className="flex flex-col"
      style={{ backgroundColor: 'var(--bg-elevated)' }}
    >
      <div
        className="flex items-center justify-between border-b px-3 py-1.5 text-xs"
        style={{
          backgroundColor: 'var(--bg-tool)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--accent-info)' }} aria-hidden="true" />
          <span className="font-mono-ide font-semibold" style={{ color: 'var(--text-bright)' }}>
            {messages.azureConsoleTitle}
          </span>
        </div>
        {result ? (
          <span className="tabular-telemetry text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {result.durationMs} ms · {passedCount}/{totalCount}
          </span>
        ) : null}
      </div>

      <div className="max-h-64 overflow-y-auto p-3 text-xs space-y-3">
        {running ? (
          <div className="font-mono-ide flex items-center gap-2" style={{ color: 'var(--accent-checkpoint)' }}>
            <Clock className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>{messages.runningAzureChecksLabel}</span>
          </div>
        ) : null}

        {!running && error ? (
          <div
            role="alert"
            className="rounded border px-3 py-2 font-mono-ide"
            style={{
              backgroundColor: 'var(--bg-error-soft)',
              borderColor: 'var(--accent-error)',
              color: 'var(--text-bright)',
            }}
          >
            {error}
          </div>
        ) : null}

        {!running && !error && !result ? (
          <p className="font-mono-ide" style={{ color: 'var(--text-muted)' }}>
            {messages.azureConsoleIdleHint}
          </p>
        ) : null}

        {!running && result ? (
          <>
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded border px-3 py-2 font-mono-ide font-semibold"
              style={{
                backgroundColor: result.passed ? 'var(--bg-canvas)' : 'var(--bg-error-soft)',
                borderColor: result.passed ? 'var(--accent-pass-bright)' : 'var(--accent-error)',
                color: result.passed ? 'var(--accent-pass-bright)' : 'var(--text-bright)',
              }}
            >
              <span className="flex items-center gap-2">
                {result.passed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-error)' }} aria-hidden="true" />
                )}
                <span>{result.passed ? messages.azureAssertionsPassed : messages.azureAssertionsFailed}</span>
              </span>
              <span className="tabular-telemetry shrink-0">
                {passedCount}/{totalCount}
              </span>
            </div>

            {!result.bicepCliAvailable && result.setupHint ? (
              <div
                className="flex items-center gap-2 rounded border px-3 py-2 font-mono-ide text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--accent-checkpoint)',
                  color: 'var(--accent-checkpoint)',
                }}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {messages.bicepCliMissingTip} <code>{result.setupHint}</code>)
                </span>
              </div>
            ) : (
              <div
                className="rounded border px-3 py-1.5 font-mono-ide text-[11px]"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: result.bicepCompiled ? 'var(--accent-pass)' : 'var(--accent-error)',
                  color: result.bicepCompiled ? 'var(--accent-pass-bright)' : 'var(--accent-error)',
                }}
              >
                {result.bicepCompiled ? messages.bicepCompiledOk : messages.bicepCompileFailed}
              </div>
            )}

            {result.bicepDiagnostics.length > 0 ? (
              <ul className="space-y-1 font-mono-ide text-[11px]">
                {result.bicepDiagnostics.map((line, idx) => (
                  <li
                    key={idx}
                    className="rounded border px-2.5 py-1.5 break-words"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--accent-error)',
                      color: 'var(--text-bright)',
                    }}
                  >
                    {line}
                  </li>
                ))}
              </ul>
            ) : null}

            <ul className="space-y-1 font-mono-ide">
              {result.assertionResults.map((assertion) => (
                <li
                  key={assertion.id}
                  className="flex items-start gap-2 rounded border px-2.5 py-1.5"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: assertion.passed ? 'var(--border-subtle)' : 'var(--accent-error)',
                  }}
                >
                  <span
                    className="shrink-0"
                    style={{ color: assertion.passed ? 'var(--accent-pass-bright)' : 'var(--accent-error)' }}
                  >
                    {assertion.passed ? 'PASS' : 'FAIL'}
                  </span>
                  <span className="min-w-0 break-words" style={{ color: 'var(--text-bright)' }}>
                    {assertion.description[locale]}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </section>
  );
}
