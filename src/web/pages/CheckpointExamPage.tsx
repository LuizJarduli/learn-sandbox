import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Eye,
  FastForward,
  Languages,
  Moon,
  RotateCcw,
  Send,
  Sun,
  XCircle,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { CheckpointExamManifest, ExamSubmitResult } from '../../shared/exam-schema.js';
import type { AzureBicepRunResult, DotnetRunResult } from '../../shared/lesson-schema.js';
import { AzureConsolePanel } from '../components/AzureConsolePanel.js';
import { DarculaCodeEditor } from '../components/DarculaCodeEditor.js';
import { RunConsolePanel } from '../components/RunConsolePanel.js';
import { resolveEditorDiagnostics } from '../editor/merge-diagnostics.js';
import { useLspSession } from '../hooks/useLspSession.js';
import type { StudioState } from '../hooks/useStudioState.js';
import { getMessages } from '../i18n/messages.js';

interface CheckpointExamPageProps {
  studio: StudioState;
}

interface ExamBundleResponse {
  manifest: CheckpointExamManifest;
  starterFiles: Record<string, string>;
  solutionFiles: Record<string, string>;
}

export function CheckpointExamPage({ studio }: CheckpointExamPageProps) {
  const { trackId, unitId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isTestOutMode = searchParams.get('mode') === 'test-out';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exam, setExam] = useState<ExamBundleResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ExamSubmitResult | null>(null);

  const locale = studio.progress?.preferences.locale ?? 'en';
  const theme = studio.progress?.preferences.theme ?? 'darcula';
  const messages = getMessages(locale);

  const lsp = useLspSession({
    enabled: Boolean(exam),
    kind: 'exam',
    trackId,
    unitId,
    files,
  });

  useEffect(() => {
    if (!trackId || !unitId) return;
    let active = true;
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswers({});

    async function loadExam(): Promise<void> {
      try {
        const res = await fetch(`/api/exams/${trackId}/${unitId}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = (await res.json()) as ExamBundleResponse;
        if (!active) return;

        const entry =
          payload.manifest.liveChallenge.dotnet?.entryFile ??
          payload.manifest.liveChallenge.azureBicep?.entryFile ??
          Object.keys(payload.starterFiles)[0] ??
          '';

        setExam(payload);
        setFiles({ ...payload.starterFiles });
        setActiveFile(entry);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load exam');
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadExam();
    return () => {
      active = false;
    };
  }, [trackId, unitId]);

  const handleSubmit = async () => {
    if (!trackId || !unitId) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/exams/${trackId}/${unitId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, files, testOut: isTestOutMode }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = (await res.json()) as { result: ExamSubmitResult };
      setResult(payload.result);
      await studio.refreshOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Exam submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDirectTestOut = async () => {
    if (!trackId || !unitId) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/units/${trackId}/${unitId}/test-out`, { method: 'POST' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await studio.refreshOverview();
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test-out failed');
    } finally {
      setSubmitting(false);
    }
  };

  const renderTopBar = () => (
    <header
      className="sticky top-0 z-20 border-b"
      style={{
        backgroundColor: 'var(--bg-tool)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <div className="flex flex-wrap items-center gap-3">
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
          <span className="font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--accent-checkpoint)' }}>
            {messages.examTitlePrefix} · {trackId}/{unitId}
          </span>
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
  );

  if (loading) {
    return (
      <div className="min-h-screen">
        {renderTopBar()}
        <div className="flex items-center justify-center py-20 font-mono-ide text-sm" style={{ color: 'var(--text-muted)' }}>
          {messages.loadingLabel}
        </div>
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="min-h-screen">
        {renderTopBar()}
        <main className="mx-auto max-w-4xl px-4 py-8">
          <div
            role="alert"
            className="rounded border px-4 py-3 text-sm"
            style={{
              backgroundColor: 'var(--bg-error-soft)',
              borderColor: 'var(--accent-error)',
              color: 'var(--text-bright)',
            }}
          >
            {messages.errorLoadLabel} {error ? `(${error})` : ''}
          </div>
        </main>
      </div>
    );
  }

  const { manifest } = exam;
  const isAzure = manifest.liveChallenge.kind === 'azure-bicep';
  const editableFiles =
    manifest.liveChallenge.dotnet?.editableFiles ??
    manifest.liveChallenge.azureBicep?.editableFiles ??
    Object.keys(files);
  const allAnswered = manifest.questions.every((q) => Boolean(answers[q.id]));
  const dotnetChallengeResult =
    result?.liveChallengeKind === 'dotnet-code'
      ? (result.liveChallengeResult as DotnetRunResult)
      : null;
  const activeDiagnostics = resolveEditorDiagnostics(
    activeFile,
    lsp.diagnosticsByFile[activeFile],
    dotnetChallengeResult,
  );

  return (
    <div className="min-h-screen flex flex-col">
      {renderTopBar()}

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6">
        <section className="ide-card rounded-md p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Award className="h-4 w-4" style={{ color: 'var(--accent-checkpoint)' }} aria-hidden="true" />
              <span className="font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--accent-checkpoint)' }}>
                &gt;= {manifest.passThreshold}% · {manifest.estimatedMinutes}m
              </span>
              {isTestOutMode ? (
                <span
                  className="font-mono-ide rounded border px-2 py-0.5 text-[11px]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--accent-review)',
                    color: 'var(--accent-review)',
                  }}
                >
                  {messages.testOutLabel}
                </span>
              ) : null}
            </div>
            <h1 className="text-xl font-semibold" style={{ color: 'var(--text-bright)' }}>
              {manifest.title[locale]}
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
              {manifest.summary[locale]}
            </p>
          </div>

          {isTestOutMode ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleDirectTestOut()}
              className="ide-focus inline-flex items-center gap-1.5 rounded border px-3 py-2 text-xs font-semibold shrink-0"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--accent-checkpoint)',
                color: 'var(--accent-checkpoint)',
              }}
            >
              <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.testOutConfirmLabel}</span>
            </button>
          ) : null}
        </section>

        {result ? (
          <section
            role="status"
            className="rounded-md border p-4 space-y-2"
            style={{
              backgroundColor: result.passed ? 'var(--bg-elevated)' : 'var(--bg-error-soft)',
              borderColor: result.passed ? 'var(--accent-pass-bright)' : 'var(--accent-error)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono-ide text-sm font-semibold" style={{ color: result.passed ? 'var(--accent-pass-bright)' : 'var(--text-bright)' }}>
                {result.passed ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" style={{ color: 'var(--accent-error)' }} />}
                <span>{result.passed ? messages.examPassBanner : messages.examFailBanner}</span>
              </div>
              <span className="tabular-telemetry font-mono-ide text-sm font-semibold" style={{ color: 'var(--text-bright)' }}>
                {messages.examScoreLabel}: {result.score}%
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs" style={{ color: 'var(--text-primary)' }}>
              <span className="font-mono-ide">
                Scenarios: {result.scenarioCorrect}/{result.scenarioTotal} · Live Fix: {result.liveChallengePassed ? 'PASS' : 'FAIL'}
                {result.queuedReviewCount > 0 ? ` · ${messages.examReviewQueuedLabel}: ${result.queuedReviewCount}` : ''}
              </span>

              <Link
                to="/"
                className="ide-focus inline-flex items-center gap-1 rounded px-3 py-1 font-semibold"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: '#1E1F22',
                }}
              >
                {messages.examUnlockedUnitCta}
              </Link>
            </div>
          </section>
        ) : null}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <section className="space-y-4">
            <h2 className="font-mono-ide text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-bright)' }}>
              {messages.examScenariosHeading}
            </h2>

            {manifest.questions.map((question, idx) => {
              const outcome = result?.questionResults.find((item) => item.questionId === question.id);
              return (
                <fieldset
                  key={question.id}
                  className="ide-card rounded-md p-4 space-y-3"
                  style={{
                    borderColor: outcome
                      ? outcome.correct
                        ? 'var(--accent-pass)'
                        : 'var(--accent-error)'
                      : 'var(--border-hairline)',
                  }}
                >
                  <legend className="font-mono-ide px-1 text-xs font-semibold" style={{ color: 'var(--accent-checkpoint)' }}>
                    Q{idx + 1} · {question.conceptTag}
                  </legend>

                  <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--text-bright)' }}>
                    {question.prompt[locale]}
                  </p>

                  <div className="space-y-2">
                    {question.options.map((option) => {
                      const selected = answers[question.id] === option.id;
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

                  {outcome ? (
                    <div
                      className="rounded border p-2.5 text-xs leading-relaxed"
                      style={{
                        backgroundColor: outcome.correct ? 'var(--bg-canvas)' : 'var(--bg-error-soft)',
                        borderColor: outcome.correct ? 'var(--accent-pass)' : 'var(--accent-error)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {outcome.explanation[locale]}
                    </div>
                  ) : null}
                </fieldset>
              );
            })}
          </section>

          <section className="space-y-3 min-w-0">
            <h2 className="font-mono-ide text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-bright)' }}>
              {messages.examLiveChallengeHeading}
            </h2>

            <div className="ide-card rounded-md p-3.5 text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {manifest.liveChallenge.prompt[locale]}
            </div>

            <div className="ide-card overflow-hidden rounded-md">
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
                style={{
                  backgroundColor: 'var(--bg-tool)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex flex-wrap items-center gap-1" role="tablist">
                  {editableFiles.map((filePath) => (
                    <button
                      key={filePath}
                      type="button"
                      role="tab"
                      aria-selected={filePath === activeFile}
                      onClick={() => setActiveFile(filePath)}
                      className="ide-focus font-mono-ide rounded-sm border px-2.5 py-1 text-xs"
                      style={{
                        backgroundColor: filePath === activeFile ? 'var(--bg-canvas)' : 'transparent',
                        borderColor: filePath === activeFile ? 'var(--accent-primary)' : 'transparent',
                        color: filePath === activeFile ? 'var(--text-bright)' : 'var(--text-muted)',
                      }}
                    >
                      {filePath}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const starter = { ...exam.starterFiles };
                      setFiles(starter);
                      setResult(null);
                      if (activeFile && starter[activeFile] !== undefined) {
                        lsp.syncFile(activeFile, starter[activeFile]);
                      }
                    }}
                    className="ide-focus inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>{messages.resetCodeLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const revealed = { ...exam.starterFiles, ...exam.solutionFiles };
                      setFiles(revealed);
                      if (activeFile && revealed[activeFile] !== undefined) {
                        lsp.syncFile(activeFile, revealed[activeFile]);
                      }
                    }}
                    className="ide-focus inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--accent-checkpoint)',
                    }}
                  >
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    <span>{messages.revealSolutionLabel}</span>
                  </button>

                  <button
                    type="button"
                    disabled={submitting || !allAnswered}
                    onClick={() => void handleSubmit()}
                    className="ide-focus inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: '#1E1F22',
                    }}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{submitting ? messages.examSubmittingLabel : messages.examSubmitLabel}</span>
                  </button>
                </div>
              </div>

              <DarculaCodeEditor
                value={files[activeFile] ?? ''}
                theme={theme}
                language={isAzure ? 'bicep' : 'csharp'}
                ariaLabel={`Exam editor for ${activeFile}`}
                filePath={activeFile}
                workspaceFiles={files}
                lspStatus={lsp.status}
                lspServerName={lsp.serverName}
                lspInstallHint={lsp.installHint}
                diagnostics={activeDiagnostics}
                onRequestCompletions={lsp.requestCompletions}
                onRequestHover={lsp.requestHover}
                statusMessages={{
                  lspReadyPrefix: messages.lspReadyPrefix,
                  lspWarmingLabel: messages.lspWarmingLabel,
                  lspFallbackLabel: messages.lspFallbackLabel,
                  intellisenseShortcutHint: messages.intellisenseShortcutHint,
                }}
                onChange={(nextValue) => {
                  setFiles((prev) => ({
                    ...prev,
                    [activeFile]: nextValue,
                  }));
                  lsp.syncFile(activeFile, nextValue);
                }}
              />

              {isAzure ? (
                <AzureConsolePanel
                  running={submitting}
                  locale={locale}
                  result={
                    result?.liveChallengeKind === 'azure-bicep'
                      ? (result.liveChallengeResult as AzureBicepRunResult)
                      : null
                  }
                  error={null}
                  messages={messages}
                />
              ) : (
                <RunConsolePanel
                  running={submitting}
                  result={
                    result?.liveChallengeKind === 'dotnet-code'
                      ? (result.liveChallengeResult as DotnetRunResult)
                      : null
                  }
                  error={null}
                  messages={messages}
                />
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
