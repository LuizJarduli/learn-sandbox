import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  Languages,
  Lightbulb,
  Moon,
  Play,
  RotateCcw,
  Sun,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Link, useParams } from 'react-router-dom';
import remarkGfm from 'remark-gfm';
import { AzureConsolePanel } from '../components/AzureConsolePanel.js';
import { DarculaCodeEditor } from '../components/DarculaCodeEditor.js';
import { RunConsolePanel } from '../components/RunConsolePanel.js';
import { ScenarioDrillPanel } from '../components/ScenarioDrillPanel.js';
import { useLessonWorkspace } from '../hooks/useLessonWorkspace.js';
import type { StudioState } from '../hooks/useStudioState.js';
import { getMessages } from '../i18n/messages.js';

interface LessonWorkspacePageProps {
  studio: StudioState;
}

interface LessonLinkTarget {
  unitId: string;
  lessonId: string;
}

export function LessonWorkspacePage({ studio }: LessonWorkspacePageProps) {
  const { trackId, unitId, lessonId } = useParams();
  const [revealedHintsCount, setRevealedHintsCount] = useState(0);

  const locale = studio.progress?.preferences.locale ?? 'en';
  const theme = studio.progress?.preferences.theme ?? 'darcula';
  const messages = getMessages(locale);

  const workspace = useLessonWorkspace(trackId, unitId, lessonId, studio.refreshOverview);

  const { prevLesson, nextLesson, fallbackSummary } = useMemo(() => {
    const track = studio.activeTrack;
    if (!track || track.manifest.id !== trackId) {
      return { prevLesson: null, nextLesson: null, fallbackSummary: null };
    }

    const flatLessons: LessonLinkTarget[] = [];
    for (const unit of track.units) {
      if (unit.status !== 'ready') continue;
      for (const item of unit.lessons) {
        flatLessons.push({ unitId: unit.id, lessonId: item.id });
      }
    }

    const currentIdx = flatLessons.findIndex(
      (item) => item.unitId === unitId && item.lessonId === lessonId,
    );
    const prev = currentIdx > 0 ? flatLessons[currentIdx - 1] ?? null : null;
    const next =
      currentIdx >= 0 && currentIdx < flatLessons.length - 1
        ? flatLessons[currentIdx + 1] ?? null
        : null;

    const unit = track.units.find((entry) => entry.id === unitId);
    const summary = unit?.lessons.find((entry) => entry.id === lessonId) ?? null;

    return { prevLesson: prev, nextLesson: next, fallbackSummary: summary };
  }, [studio.activeTrack, trackId, unitId, lessonId]);

  const handleLessonNavReset = () => {
    setRevealedHintsCount(0);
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
        <div className="flex flex-wrap items-center gap-3 min-w-0">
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

          <div className="font-mono-ide hidden sm:flex items-center gap-1.5 truncate text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>{trackId}</span>
            <span>/</span>
            <span>{unitId}</span>
            <span>/</span>
            <span style={{ color: 'var(--text-bright)' }}>{lessonId}</span>
          </div>

          {workspace.lesson?.progress?.status === 'completed' ? (
            <span
              className="font-mono-ide inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--accent-pass)',
                color: 'var(--accent-pass-bright)',
              }}
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {messages.lessonCompletedTag}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {prevLesson ? (
            <Link
              to={`/tracks/${trackId}/units/${prevLesson.unitId}/lessons/${prevLesson.lessonId}`}
              onClick={handleLessonNavReset}
              className="ide-focus inline-flex items-center gap-1 rounded border px-2 py-1 text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              <span>{messages.previousLessonLabel}</span>
            </Link>
          ) : null}

          {nextLesson ? (
            <Link
              to={`/tracks/${trackId}/units/${nextLesson.unitId}/lessons/${nextLesson.lessonId}`}
              onClick={handleLessonNavReset}
              className="ide-focus inline-flex items-center gap-1 rounded border px-2 py-1 text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-bright)',
              }}
            >
              <span>{messages.nextLessonLabel}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          ) : null}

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

  if (workspace.loading) {
    return (
      <div className="min-h-screen">
        {renderTopBar()}
        <div className="flex items-center justify-center py-20 font-mono-ide text-sm" style={{ color: 'var(--text-muted)' }}>
          {messages.loadingLabel}
        </div>
      </div>
    );
  }

  if (workspace.missingBundle) {
    return (
      <div className="min-h-screen">
        {renderTopBar()}
        <main className="mx-auto max-w-3xl px-4 py-8">
          <section className="ide-card rounded-md p-6 space-y-4">
            <div className="font-mono-ide text-xs uppercase" style={{ color: 'var(--accent-primary)' }}>
              {messages.lessonShellTitle}
            </div>
            <h1 className="text-xl font-semibold" style={{ color: 'var(--text-bright)' }}>
              {fallbackSummary ? fallbackSummary.title[locale] : lessonId}
            </h1>
            {fallbackSummary ? (
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {fallbackSummary.summary[locale]}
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
            {fallbackSummary && fallbackSummary.docUrls.length > 0 ? (
              <ul className="space-y-1 text-xs">
                {fallbackSummary.docUrls.map((url) => (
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
            ) : null}
          </section>
        </main>
      </div>
    );
  }

  if (workspace.error || !workspace.lesson) {
    return (
      <div className="min-h-screen">
        {renderTopBar()}
        <main className="mx-auto max-w-3xl px-4 py-8">
          <div
            role="alert"
            className="rounded border px-4 py-3 text-sm"
            style={{
              backgroundColor: 'var(--bg-error-soft)',
              borderColor: 'var(--accent-error)',
              color: 'var(--text-bright)',
            }}
          >
            {messages.errorLoadLabel} {workspace.error ? `(${workspace.error})` : ''}
          </div>
        </main>
      </div>
    );
  }

  const { lesson } = workspace;
  const isAzureBicep = lesson.manifest.exerciseKind === 'azure-bicep';
  const editableFiles =
    lesson.manifest.dotnet?.editableFiles ??
    lesson.manifest.azureBicep?.editableFiles ??
    Object.keys(workspace.files);
  const hints = lesson.manifest.hints;
  const isRunningCode = isAzureBicep ? workspace.runningAzure : workspace.runningDotnet;

  return (
    <div className="min-h-screen flex flex-col">
      {renderTopBar()}

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <article
          className="border-b p-5 lg:h-[calc(100vh-49px)] lg:overflow-y-auto lg:border-b-0 lg:border-r space-y-6"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className="font-mono-ide rounded border px-2 py-0.5 uppercase"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--accent-info)',
                color: 'var(--accent-info)',
              }}
            >
              {lesson.manifest.kind === 'mini-lab' ? messages.miniLabBadge : messages.lessonBadge}
            </span>
            <span className="tabular-telemetry" style={{ color: 'var(--text-muted)' }}>
              {lesson.manifest.estimatedMinutes} {messages.minutesUnit}
            </span>
          </div>

          <div className="lesson-prose">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {lesson.markdown[locale]}
            </ReactMarkdown>
          </div>

          <section className="ide-card rounded-md p-3.5 space-y-2">
            <h2 className="font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--text-bright)' }}>
              {messages.officialDocsLabel}
            </h2>
            <ul className="space-y-1.5 text-xs">
              {lesson.manifest.docLinks.map((doc) => (
                <li key={doc.url}>
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="ide-focus inline-flex items-center gap-1.5 underline"
                    style={{ color: 'var(--accent-info)' }}
                  >
                    <span>{doc.title[locale]}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {hints.length > 0 ? (
            <section className="ide-card rounded-md p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5" style={{ color: 'var(--accent-checkpoint)' }} aria-hidden="true" />
                  <h2 className="font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--accent-checkpoint)' }}>
                    {messages.hintsLabel} ({revealedHintsCount}/{hints.length})
                  </h2>
                </div>

                {revealedHintsCount < hints.length ? (
                  <button
                    type="button"
                    onClick={() => setRevealedHintsCount((count) => Math.min(hints.length, count + 1))}
                    className="ide-focus rounded border px-2.5 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--accent-checkpoint)',
                      color: 'var(--accent-checkpoint)',
                    }}
                  >
                    {messages.showHintLabel}
                  </button>
                ) : null}
              </div>

              {revealedHintsCount > 0 ? (
                <ol className="space-y-2 text-xs">
                  {hints.slice(0, revealedHintsCount).map((hint, idx) => (
                    <li
                      key={idx}
                      className="rounded border px-3 py-2 leading-relaxed"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span className="font-mono-ide mr-1.5 font-semibold" style={{ color: 'var(--accent-checkpoint)' }}>
                        #{idx + 1}
                      </span>
                      {hint[locale]}
                    </li>
                  ))}
                </ol>
              ) : null}
            </section>
          ) : null}
        </article>

        <section
          className="flex min-w-0 flex-col lg:h-[calc(100vh-49px)] lg:overflow-y-auto"
          style={{ backgroundColor: 'var(--bg-canvas)' }}
        >
          {lesson.manifest.exerciseKind === 'scenario' && lesson.manifest.scenario ? (
            <div className="p-5">
              <ScenarioDrillPanel
                questions={lesson.manifest.scenario.questions}
                locale={locale}
                submitting={workspace.submittingScenario}
                result={workspace.scenarioResult}
                messages={messages}
                onSubmit={(answers) => void workspace.submitScenario(answers)}
              />
            </div>
          ) : (
            <>
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
                style={{
                  backgroundColor: 'var(--bg-tool)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Source files">
                  {editableFiles.map((filePath) => {
                    const active = filePath === workspace.activeFile;
                    return (
                      <button
                        key={filePath}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => workspace.setActiveFile(filePath)}
                        className="ide-focus font-mono-ide rounded-sm border px-2.5 py-1 text-xs"
                        style={{
                          backgroundColor: active ? 'var(--bg-canvas)' : 'transparent',
                          borderColor: active ? 'var(--accent-primary)' : 'transparent',
                          color: active ? 'var(--text-bright)' : 'var(--text-muted)',
                        }}
                      >
                        {filePath}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {workspace.draftStatus !== 'idle' ? (
                    <span className="font-mono-ide text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {workspace.draftStatus === 'saving' ? messages.draftSavingLabel : messages.draftSavedLabel}
                    </span>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => void workspace.resetDrafts()}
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
                    onClick={workspace.revealSolution}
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
                    disabled={isRunningCode}
                    onClick={() => void (isAzureBicep ? workspace.runAzure() : workspace.runDotnet())}
                    className="ide-focus inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: '#1E1F22',
                    }}
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isRunningCode
                        ? isAzureBicep
                          ? messages.runningAzureChecksLabel
                          : messages.runningTestsLabel
                        : isAzureBicep
                          ? messages.runAzureChecksLabel
                          : messages.runTestsLabel}
                    </span>
                  </button>
                </div>
              </div>

              <DarculaCodeEditor
                value={workspace.files[workspace.activeFile] ?? ''}
                theme={theme}
                language={isAzureBicep ? 'bicep' : 'csharp'}
                ariaLabel={`Code editor for ${workspace.activeFile}`}
                onChange={(nextValue) => workspace.updateFileContent(workspace.activeFile, nextValue)}
              />

              {isAzureBicep ? (
                <AzureConsolePanel
                  running={workspace.runningAzure}
                  locale={locale}
                  result={workspace.azureResult}
                  error={workspace.azureError}
                  messages={messages}
                />
              ) : (
                <RunConsolePanel
                  running={workspace.runningDotnet}
                  result={workspace.dotnetResult}
                  error={workspace.dotnetError}
                  messages={messages}
                />
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
