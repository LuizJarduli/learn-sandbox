import { useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight, Clock, Terminal } from 'lucide-react';
import type { DotnetRunResult } from '../../shared/lesson-schema.js';
import type { StudioMessages } from '../i18n/messages.js';

interface RunConsolePanelProps {
  running: boolean;
  result: DotnetRunResult | null;
  error: string | null;
  messages: StudioMessages;
}

export function RunConsolePanel({
  running,
  result,
  error,
  messages,
}: RunConsolePanelProps) {
  const [showRaw, setShowRaw] = useState(false);

  return (
    <section
      aria-label={messages.consoleTitle}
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
          <Terminal className="h-3.5 w-3.5" style={{ color: 'var(--accent-info)' }} aria-hidden="true" />
          <span className="font-mono-ide font-semibold" style={{ color: 'var(--text-bright)' }}>
            {messages.consoleTitle}
          </span>
        </div>
        {result ? (
          <span className="tabular-telemetry text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {result.durationMs} ms · {result.passedCount}/{result.totalCount}
          </span>
        ) : null}
      </div>

      <div className="max-h-64 overflow-y-auto p-3 text-xs space-y-3">
        {running ? (
          <div className="font-mono-ide flex items-center gap-2" style={{ color: 'var(--accent-checkpoint)' }}>
            <Clock className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>{messages.runningTestsLabel}</span>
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
            {messages.consoleIdleHint}
          </p>
        ) : null}

        {!running && result ? (
          <>
            <div
              role="status"
              className="flex items-center justify-between rounded border px-3 py-2 font-mono-ide font-semibold"
              style={{
                backgroundColor: result.passed ? 'var(--bg-canvas)' : 'var(--bg-error-soft)',
                borderColor: result.passed ? 'var(--accent-pass-bright)' : 'var(--accent-error)',
                color: result.passed ? 'var(--accent-pass-bright)' : 'var(--text-bright)',
              }}
            >
              <span className="flex items-center gap-2">
                {result.passed ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4" style={{ color: 'var(--accent-error)' }} aria-hidden="true" />
                )}
                <span>
                  {result.timedOut
                    ? messages.consoleTimeoutBanner
                    : result.passed
                      ? messages.consolePassedBanner
                      : messages.consoleFailedBanner}
                </span>
              </span>
              <span className="tabular-telemetry">
                {result.passedCount}/{result.totalCount}
              </span>
            </div>

            {result.diagnostics.length > 0 ? (
              <div className="space-y-1.5">
                <div className="font-mono-ide text-[11px] font-semibold uppercase" style={{ color: 'var(--accent-checkpoint)' }}>
                  {messages.compilerDiagnosticsLabel}
                </div>
                <ul className="space-y-1 font-mono-ide">
                  {result.diagnostics.map((diag, idx) => (
                    <li
                      key={`${diag.file}-${diag.line}-${diag.code}-${idx}`}
                      className="rounded border px-2.5 py-1.5"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: diag.severity === 'error' ? 'var(--accent-error)' : 'var(--border-subtle)',
                      }}
                    >
                      <span style={{ color: diag.severity === 'error' ? 'var(--accent-error)' : 'var(--accent-checkpoint)' }}>
                        [{diag.code}]
                      </span>{' '}
                      <span style={{ color: 'var(--accent-info)' }}>
                        {diag.file}:{diag.line}:{diag.column}
                      </span>{' '}
                      <span style={{ color: 'var(--text-bright)' }}>{diag.message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {result.testResults.length > 0 ? (
              <div className="space-y-1.5">
                <div className="font-mono-ide text-[11px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {messages.testCasesLabel}
                </div>
                <ul className="space-y-1 font-mono-ide">
                  {result.testResults.map((test) => (
                    <li
                      key={test.name}
                      className="rounded border px-2.5 py-1.5"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: test.passed ? 'var(--border-subtle)' : 'var(--accent-error)',
                      }}
                    >
                      <div className="flex items-start gap-2">
                        <span className="shrink-0" style={{ color: test.passed ? 'var(--accent-pass-bright)' : 'var(--accent-error)' }}>
                          {test.passed ? 'PASS' : 'FAIL'}
                        </span>
                        <span className="min-w-0 break-all" style={{ color: 'var(--text-bright)' }}>{test.name}</span>
                      </div>
                      {test.message ? (
                        <div className="mt-1 pl-10 text-[11px]" style={{ color: 'var(--text-primary)' }}>
                          {test.message}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {result.rawOutput ? (
              <div>
                <button
                  type="button"
                  onClick={() => setShowRaw((prev) => !prev)}
                  className="ide-focus font-mono-ide inline-flex items-center gap-1 text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {showRaw ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  {messages.rawOutputLabel}
                </button>
                {showRaw ? (
                  <pre
                    className="font-mono-ide mt-1.5 max-h-40 overflow-auto rounded border p-2 text-[11px]"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {result.rawOutput}
                  </pre>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
