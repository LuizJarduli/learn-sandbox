import { useState } from 'react';
import type { StudioState } from '../hooks/useStudioState.js';
import { getMessages } from '../i18n/messages.js';
import { NotebookSidePanel } from '../components/NotebookSidePanel.js';
import { ResumeHero } from '../components/ResumeHero.js';
import { RoadmapPath } from '../components/RoadmapPath.js';
import { ToolHealthBanner } from '../components/ToolHealthBanner.js';
import { TopToolbar } from '../components/TopToolbar.js';

interface StudioHomePageProps {
  studio: StudioState;
}

export function StudioHomePage({ studio }: StudioHomePageProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const locale = studio.progress?.preferences.locale ?? 'en';
  const theme = studio.progress?.preferences.theme ?? 'darcula';
  const messages = getMessages(locale);

  const handleExport = async () => {
    const json = await studio.exportProgressJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `learn-sandbox-progress-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (studio.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-sm font-mono-ide" style={{ color: 'var(--text-muted)' }}>
        {messages.loadingLabel}
      </div>
    );
  }

  if (studio.error || !studio.activeTrack || !studio.progress) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div
          role="alert"
          className="rounded border px-4 py-3 text-sm"
          style={{
            backgroundColor: 'var(--bg-error-soft)',
            borderColor: 'var(--accent-error)',
            color: 'var(--text-bright)',
          }}
        >
          {messages.errorLoadLabel} {studio.error ? `(${studio.error})` : ''}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <TopToolbar
        tracks={studio.tracks}
        activeTrackId={studio.activeTrack.manifest.id}
        locale={locale}
        theme={theme}
        streakDays={studio.progress.streakDays}
        todayMinutes={studio.progress.todayMinutes}
        dailyGoalMinutes={studio.progress.preferences.dailyGoalMinutes}
        toolHealth={studio.toolHealth}
        messages={messages}
        onSelectTrack={(trackId) => void studio.switchTrack(trackId)}
        onToggleLocale={() => void studio.toggleLocale()}
        onToggleTheme={() => void studio.toggleTheme()}
        onExportProgress={() => void handleExport()}
        onImportProgress={(raw) => void studio.importProgressJson(raw)}
      />

      <ToolHealthBanner
        toolHealth={studio.toolHealth}
        dismissed={bannerDismissed}
        messages={messages}
        onDismiss={() => setBannerDismissed(true)}
      />

      {studio.statusBanner ? (
        <div
          role="status"
          className="mx-auto mt-3 flex max-w-7xl items-center justify-between rounded border px-4 py-2 text-xs"
          style={{
            backgroundColor:
              studio.statusBanner.kind === 'error' ? 'var(--bg-error-soft)' : 'var(--bg-elevated)',
            borderColor:
              studio.statusBanner.kind === 'error' ? 'var(--accent-error)' : 'var(--accent-pass)',
            color: 'var(--text-bright)',
          }}
        >
          <span>
            {studio.statusBanner.text === 'import_ok'
              ? messages.importSuccess
              : messages.importError}
          </span>
          <button
            type="button"
            onClick={studio.clearStatusBanner}
            className="font-mono-ide underline"
          >
            {messages.dismissLabel}
          </button>
        </div>
      ) : null}

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        <ResumeHero
          track={studio.activeTrack}
          locale={locale}
          completedLessonKeys={studio.progress.completedLessonKeys}
          dueReviewCount={studio.progress.dueReviewCount}
          messages={messages}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
          <RoadmapPath
            track={studio.activeTrack}
            locale={locale}
            completedLessonKeys={studio.progress.completedLessonKeys}
            unlockedUnitKeys={studio.progress.unlockedUnitKeys}
            messages={messages}
          />
          <div className="lg:sticky lg:top-16 lg:self-start">
            <NotebookSidePanel
              trackId={studio.activeTrack.manifest.id}
              sources={studio.activeTrack.sources}
              messages={messages}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
