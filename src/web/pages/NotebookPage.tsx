import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  FileDiff,
  Languages,
  Moon,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Sun,
  XCircle,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { ExpansionJobSummary, NotebookOverview } from '../../shared/notebook-schema.js';
import type { StudioState } from '../hooks/useStudioState.js';
import { getMessages } from '../i18n/messages.js';

interface NotebookPageProps {
  studio: StudioState;
}

type SourceTab = 'url' | 'markdown' | 'pdf';

export function NotebookPage({ studio }: NotebookPageProps) {
  const { trackId = 'dotnet' } = useParams();
  const [overview, setOverview] = useState<NotebookOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sourceTab, setSourceTab] = useState<SourceTab>('url');
  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceNotes, setSourceNotes] = useState('');
  const [sourceMarkdown, setSourceMarkdown] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [pdfBase64, setPdfBase64] = useState('');
  const [savingSource, setSavingSource] = useState(false);

  const [goal, setGoal] = useState('');
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
  const [modelInput, setModelInput] = useState('');
  const [timeoutSeconds, setTimeoutSeconds] = useState(300);
  const [activeJob, setActiveJob] = useState<ExpansionJobSummary | null>(null);
  const [startingExpand, setStartingExpand] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const locale = studio.progress?.preferences.locale ?? 'en';
  const theme = studio.progress?.preferences.theme ?? 'darcula';
  const messages = getMessages(locale);

  const fetchNotebook = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/notebook/${trackId}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = (await res.json()) as NotebookOverview;
      setOverview(payload);
      setSelectedSourceIds(payload.sources.map((s) => s.id));
      if (payload.jobs[0]) {
        setActiveJob(payload.jobs[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notebook');
    } finally {
      setLoading(false);
    }
  }, [trackId]);

  useEffect(() => {
    void fetchNotebook();
  }, [fetchNotebook]);

  const activeJobId = activeJob?.id;
  const activeJobRunning = activeJob?.status === 'running' || activeJob?.status === 'validating';

  useEffect(() => {
    if (!activeJobId || !activeJobRunning) {
      return;
    }

    let cancelled = false;
    const pollTimer = setInterval(async () => {
      try {
        const res = await fetch(`/api/notebook/jobs/${activeJobId}`);
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { job: ExpansionJobSummary };
        setActiveJob(data.job);
      } catch {
        // Ignore transient poll errors while SSE streams live updates.
      }
    }, 1000);

    const stream =
      typeof EventSource !== 'undefined'
        ? new EventSource(`/api/notebook/jobs/${activeJobId}/stream`)
        : null;

    stream?.addEventListener('snapshot', (event) => {
      try {
        const snapshot = JSON.parse((event as MessageEvent<string>).data) as ExpansionJobSummary;
        setActiveJob(snapshot);
      } catch {
        // Ignore malformed SSE frames.
      }
    });
    if (stream) {
      stream.onerror = () => {
        stream.close();
      };
    }

    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      stream?.close();
    };
  }, [activeJobId, activeJobRunning]);

  const handlePdfSelect = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]!);
    }
    setPdfFileName(file.name);
    setPdfBase64(btoa(binary));
    if (!sourceTitle) setSourceTitle(file.name.replace(/\.pdf$/i, ''));
  };

  const handleAddSource = async (event: FormEvent) => {
    event.preventDefault();
    setSavingSource(true);
    setError(null);
    try {
      const body =
        sourceTab === 'url'
          ? { kind: 'url', title: sourceTitle, url: sourceUrl, notes: sourceNotes || undefined }
          : sourceTab === 'markdown'
            ? { kind: 'markdown', title: sourceTitle, content: sourceMarkdown }
            : { kind: 'pdf', title: sourceTitle, fileName: pdfFileName, contentBase64: pdfBase64 };

      const res = await fetch(`/api/notebook/${trackId}/sources`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error ?? `HTTP ${res.status}`);
      }
      setSourceTitle('');
      setSourceUrl('');
      setSourceNotes('');
      setSourceMarkdown('');
      setPdfFileName('');
      setPdfBase64('');
      await fetchNotebook();
      await studio.switchTrack(trackId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save source');
    } finally {
      setSavingSource(false);
    }
  };

  const handleExpand = async (event: FormEvent) => {
    event.preventDefault();
    setStartingExpand(true);
    setError(null);
    try {
      const res = await fetch(`/api/notebook/${trackId}/expand`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal,
          sourceIds: selectedSourceIds,
          model: modelInput.trim() || undefined,
          timeoutSeconds,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error ?? `HTTP ${res.status}`);
      }
      const data = (await res.json()) as { job: ExpansionJobSummary };
      setActiveJob(data.job);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start expansion');
    } finally {
      setStartingExpand(false);
    }
  };

  const handleCopyPrompt = async () => {
    const text = activeJob?.agentPrompt ?? overview?.defaultPrompt ?? '';
    if (!text) return;
    await navigator.clipboard?.writeText(text);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleJobAction = async (action: 'cancel' | 'apply' | 'rollback') => {
    if (!activeJob) return;
    setError(null);
    const res = await fetch(`/api/notebook/jobs/${activeJob.id}/${action}`, { method: 'POST' });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      setError(errBody.error ?? `HTTP ${res.status}`);
      return;
    }
    const data = (await res.json()) as { job: ExpansionJobSummary };
    setActiveJob(data.job);
    if (action === 'apply' || action === 'rollback') {
      await studio.switchTrack(trackId);
      await studio.refreshOverview();
    }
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
            <div className="flex items-center gap-1.5 font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--accent-info)' }}>
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.notebookPageTitle} · {trackId}</span>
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

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6">
        {error ? (
          <div
            role="alert"
            className="rounded border px-4 py-2.5 text-xs font-mono-ide"
            style={{
              backgroundColor: 'var(--bg-error-soft)',
              borderColor: 'var(--accent-error)',
              color: 'var(--text-bright)',
            }}
          >
            {error}
          </div>
        ) : null}

        {loading || !overview ? (
          <div className="py-12 text-center font-mono-ide text-sm" style={{ color: 'var(--text-muted)' }}>
            {messages.loadingLabel}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
            <div className="space-y-5 min-w-0">
              <section className="ide-card rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border-hairline)' }}>
                  <h1 className="font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--text-bright)' }}>
                    {messages.addSourceTitle}
                  </h1>
                  <div className="flex gap-1" role="tablist">
                    {(['url', 'markdown', 'pdf'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={sourceTab === tab}
                        onClick={() => setSourceTab(tab)}
                        className="ide-focus font-mono-ide rounded border px-2 py-0.5 text-[11px] uppercase"
                        style={{
                          backgroundColor: sourceTab === tab ? 'var(--bg-selection)' : 'var(--bg-canvas)',
                          borderColor: sourceTab === tab ? 'var(--accent-info)' : 'var(--border-subtle)',
                          color: sourceTab === tab ? 'var(--text-bright)' : 'var(--text-muted)',
                        }}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={(e) => void handleAddSource(e)} className="space-y-3 text-xs">
                  <input
                    type="text"
                    required
                    value={sourceTitle}
                    onChange={(e) => setSourceTitle(e.target.value)}
                    placeholder={messages.sourceTitlePlaceholder}
                    className="ide-focus w-full rounded border px-3 py-2"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-bright)',
                    }}
                  />

                  {sourceTab === 'url' ? (
                    <>
                      <input
                        type="url"
                        required
                        value={sourceUrl}
                        onChange={(e) => setSourceUrl(e.target.value)}
                        placeholder={messages.sourceUrlPlaceholder}
                        className="ide-focus font-mono-ide w-full rounded border px-3 py-2"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-bright)',
                        }}
                      />
                      <textarea
                        rows={2}
                        value={sourceNotes}
                        onChange={(e) => setSourceNotes(e.target.value)}
                        placeholder={messages.sourceNotesPlaceholder}
                        className="ide-focus w-full rounded border px-3 py-2"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </>
                  ) : sourceTab === 'markdown' ? (
                    <textarea
                      rows={4}
                      required
                      value={sourceMarkdown}
                      onChange={(e) => setSourceMarkdown(e.target.value)}
                      placeholder={messages.sourceMarkdownPlaceholder}
                      className="ide-focus font-mono-ide w-full rounded border px-3 py-2"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  ) : (
                    <div className="space-y-1.5">
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={(e) => void handlePdfSelect(e)}
                        className="w-full text-xs"
                      />
                      {pdfFileName ? (
                        <div className="font-mono-ide text-[11px]" style={{ color: 'var(--accent-pass-bright)' }}>
                          {pdfFileName}
                        </div>
                      ) : null}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={savingSource}
                    className="ide-focus inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: '#1E1F22',
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{messages.addSourceButton}</span>
                  </button>
                </form>
              </section>

              <section className="ide-card rounded-md p-4 space-y-3">
                <h2 className="font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--text-bright)' }}>
                  {messages.sourcesListTitle} ({overview.sources.length})
                </h2>

                {overview.sources.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {messages.noSourcesYet}
                  </p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {overview.sources.map((src) => {
                      const checked = selectedSourceIds.includes(src.id);
                      return (
                        <li
                          key={src.id}
                          className="rounded border p-2.5 space-y-1"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: checked ? 'var(--accent-info)' : 'var(--border-subtle)',
                          }}
                        >
                          <label className="flex items-start justify-between gap-2 cursor-pointer">
                            <span className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedSourceIds((prev) =>
                                    prev.includes(src.id)
                                      ? prev.filter((id) => id !== src.id)
                                      : [...prev, src.id],
                                  )
                                }
                              />
                              <span className="truncate font-medium" style={{ color: 'var(--text-bright)' }}>
                                {src.title}
                              </span>
                            </span>
                            <span className="font-mono-ide shrink-0 rounded px-1.5 py-0.5 text-[10px] uppercase" style={{ backgroundColor: 'var(--bg-tool)', color: 'var(--accent-info)' }}>
                              {src.kind}
                            </span>
                          </label>
                          <div className="font-mono-ide text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                            {src.url ?? src.filePath}
                          </div>
                          {src.citedByLessons.length > 0 ? (
                            <div className="font-mono-ide text-[11px]" style={{ color: 'var(--accent-pass-bright)' }}>
                              {messages.citedLessonsLabel}: {src.citedByLessons.join(', ')}
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="ide-card rounded-md p-4 space-y-2">
                <h2 className="font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--accent-review)' }}>
                  {messages.weakConceptsTitle}
                </h2>
                {overview.weakConcepts.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {messages.noWeakConcepts}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {overview.weakConcepts.map((wc) => (
                      <span
                        key={wc.conceptTag}
                        className="font-mono-ide rounded border px-2 py-0.5 text-[11px]"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--accent-review)',
                          color: 'var(--accent-review)',
                        }}
                      >
                        {wc.conceptTag} ({wc.missedCount}x)
                      </span>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="space-y-5 min-w-0">
              <section className="ide-card rounded-md p-4 space-y-3">
                <div className="flex items-center gap-2 border-b pb-2" style={{ borderColor: 'var(--border-hairline)' }}>
                  <Sparkles className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
                  <h2 className="font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--text-bright)' }}>
                    {messages.expandRoadmapTitle}
                  </h2>
                </div>

                <form onSubmit={(e) => void handleExpand(e)} className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <label htmlFor="expand-goal" className="block font-medium" style={{ color: 'var(--text-bright)' }}>
                      {messages.expandGoalLabel}
                    </label>
                    <textarea
                      id="expand-goal"
                      rows={3}
                      required
                      minLength={5}
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      placeholder={messages.expandGoalPlaceholder}
                      className="ide-focus w-full rounded border px-3 py-2"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-bright)',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label htmlFor="expand-model" className="block" style={{ color: 'var(--text-muted)' }}>
                        {messages.expandModelLabel}
                      </label>
                      <input
                        id="expand-model"
                        type="text"
                        value={modelInput}
                        onChange={(e) => setModelInput(e.target.value)}
                        placeholder="gemini-pro-orchestrator-neon"
                        className="ide-focus font-mono-ide w-full rounded border px-3 py-1.5"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="expand-timeout" className="block" style={{ color: 'var(--text-muted)' }}>
                        {messages.expandTimeoutLabel}
                      </label>
                      <input
                        id="expand-timeout"
                        type="number"
                        min={30}
                        max={900}
                        value={timeoutSeconds}
                        onChange={(e) => setTimeoutSeconds(Number(e.target.value) || 300)}
                        className="ide-focus tabular-telemetry w-full rounded border px-3 py-1.5"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={startingExpand || activeJob?.status === 'running' || activeJob?.status === 'validating'}
                      className="ide-focus inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--accent-primary)',
                        color: '#1E1F22',
                      }}
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{messages.expandStartButton}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt()}
                      className="ide-focus inline-flex items-center gap-1.5 rounded border px-3 py-2 text-xs"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {copiedPrompt ? <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent-pass-bright)' }} /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedPrompt ? messages.promptCopiedLabel : messages.copyAgentPromptButton}</span>
                    </button>
                  </div>
                </form>
              </section>

              {activeJob ? (
                <section className="ide-card rounded-md p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: 'var(--border-hairline)' }}>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-ide text-xs font-semibold uppercase" style={{ color: 'var(--text-bright)' }}>
                        {messages.liveStreamTitle}
                      </span>
                      <span
                        className="font-mono-ide rounded border px-2 py-0.5 text-[11px]"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor:
                            activeJob.status === 'ready_for_review' || activeJob.status === 'applied'
                              ? 'var(--accent-pass-bright)'
                              : activeJob.status === 'validation_failed' || activeJob.status === 'error'
                                ? 'var(--accent-error)'
                                : 'var(--accent-checkpoint)',
                          color: 'var(--text-bright)',
                        }}
                      >
                        {activeJob.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {activeJob.status === 'running' ? (
                        <button
                          type="button"
                          onClick={() => void handleJobAction('cancel')}
                          className="ide-focus inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs"
                          style={{
                            backgroundColor: 'var(--bg-error-soft)',
                            borderColor: 'var(--accent-error)',
                            color: 'var(--text-bright)',
                          }}
                        >
                          <Square className="h-3 w-3" aria-hidden="true" />
                          <span>{messages.cancelJobButton}</span>
                        </button>
                      ) : null}

                      {activeJob.status === 'ready_for_review' ? (
                        <button
                          type="button"
                          onClick={() => void handleJobAction('apply')}
                          className="ide-focus inline-flex items-center gap-1 rounded px-3 py-1 text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--accent-pass-bright)',
                            color: '#1E1F22',
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{messages.approveApplyButton}</span>
                        </button>
                      ) : null}

                      {activeJob.status === 'ready_for_review' ||
                      activeJob.status === 'validation_failed' ||
                      activeJob.status === 'applied' ? (
                        <button
                          type="button"
                          onClick={() => void handleJobAction('rollback')}
                          className="ide-focus inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--accent-error)',
                            color: 'var(--accent-error)',
                          }}
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>{messages.rollbackButton}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <pre
                    className="font-mono-ide max-h-44 overflow-auto rounded border p-3 text-[11px] leading-relaxed"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {activeJob.logs.join('\n')}
                  </pre>

                  {activeJob.validation ? (
                    <div className="space-y-2 text-xs">
                      <h3 className="font-mono-ide font-semibold uppercase" style={{ color: 'var(--text-bright)' }}>
                        {messages.validationReportTitle}
                      </h3>
                      <ul className="space-y-1 font-mono-ide">
                        {activeJob.validation.checks.map((check) => (
                          <li
                            key={check.label}
                            className="flex items-start gap-2 rounded border px-2.5 py-1"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              borderColor: check.passed ? 'var(--border-subtle)' : 'var(--accent-error)',
                            }}
                          >
                            {check.passed ? (
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-pass-bright)' }} />
                            ) : (
                              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-error)' }} />
                            )}
                            <span className="min-w-0 break-words" style={{ color: 'var(--text-bright)' }}>
                              {check.label} — {check.detail}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {activeJob.diffFiles.length > 0 ? (
                    <div className="space-y-2 text-xs">
                      <h3 className="font-mono-ide flex items-center gap-1.5 font-semibold uppercase" style={{ color: 'var(--text-bright)' }}>
                        <FileDiff className="h-3.5 w-3.5" style={{ color: 'var(--accent-info)' }} />
                        <span>{messages.diffSummaryTitle} ({activeJob.diffFiles.length})</span>
                      </h3>
                      <ul className="space-y-1.5 font-mono-ide">
                        {activeJob.diffFiles.map((file) => (
                          <li
                            key={file.relativePath}
                            className="rounded border p-2"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              borderColor: 'var(--border-subtle)',
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate" style={{ color: 'var(--text-bright)' }}>
                                {file.relativePath}
                              </span>
                              <span style={{ color: file.status === 'added' ? 'var(--accent-pass-bright)' : 'var(--accent-checkpoint)' }}>
                                {file.status} +{file.addedLines}/-{file.removedLines}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </section>
              ) : null}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
