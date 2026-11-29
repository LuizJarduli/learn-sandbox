import { useRef, type ChangeEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Flame,
  Languages,
  Moon,
  Sun,
  Terminal,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import type { Locale, TrackSummary } from '../../shared/course-schema.js';
import type { ThemeMode, ToolHealthReport } from '../../shared/progress-schema.js';
import type { StudioMessages } from '../i18n/messages.js';

interface TopToolbarProps {
  tracks: TrackSummary[];
  activeTrackId: string;
  locale: Locale;
  theme: ThemeMode;
  streakDays: number;
  todayMinutes: number;
  dailyGoalMinutes: number;
  toolHealth: ToolHealthReport | null;
  messages: StudioMessages;
  onSelectTrack: (trackId: string) => void;
  onToggleLocale: () => void;
  onToggleTheme: () => void;
  onExportProgress: () => void;
  onImportProgress: (rawJson: string) => void;
}

export function TopToolbar({
  tracks,
  activeTrackId,
  locale,
  theme,
  streakDays,
  todayMinutes,
  dailyGoalMinutes,
  toolHealth,
  messages,
  onSelectTrack,
  onToggleLocale,
  onToggleTheme,
  onExportProgress,
  onImportProgress,
}: TopToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const missingCount = toolHealth ? toolHealth.tools.filter((tool) => !tool.available).length : 0;
  const goalPct = Math.min(100, Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100));

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportProgress(text);
    event.target.value = '';
  };

  return (
    <header
      className="sticky top-0 z-20 border-b"
      style={{
        backgroundColor: 'var(--bg-tool)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-7 w-7 items-center justify-center rounded border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--accent-primary)',
                color: 'var(--accent-primary)',
              }}
            >
              <Terminal className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="font-mono-ide text-sm font-semibold tracking-tight" style={{ color: 'var(--text-bright)' }}>
                {messages.brandTitle}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {messages.brandSubtitle}
              </div>
            </div>
          </div>

          <nav aria-label="Tracks" className="flex items-center gap-1 rounded border p-0.5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-canvas)' }}>
            {tracks.map((track) => {
              const active = track.manifest.id === activeTrackId;
              return (
                <button
                  key={track.manifest.id}
                  type="button"
                  onClick={() => onSelectTrack(track.manifest.id)}
                  aria-pressed={active}
                  className="ide-focus rounded-sm px-2.5 py-1 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--bg-selection)' : 'transparent',
                    color: active ? 'var(--text-bright)' : 'var(--text-primary)',
                  }}
                >
                  <span className="font-mono-ide">{track.manifest.id === 'dotnet' ? '.NET' : 'Azure'}</span>
                  <span className="ml-1.5 hidden sm:inline opacity-80">
                    {track.manifest.title[locale]}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-2 rounded border px-2.5 py-1 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
            title={`${messages.dailyGoalLabel}: ${todayMinutes}/${dailyGoalMinutes} ${messages.minutesUnit}`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{
                backgroundColor: goalPct >= 100 ? 'var(--accent-pass-bright)' : 'var(--accent-primary)',
              }}
              aria-hidden="true"
            />
            <span style={{ color: 'var(--text-muted)' }}>{messages.dailyGoalLabel}</span>
            <span className="tabular-telemetry font-semibold" style={{ color: 'var(--text-bright)' }}>
              {todayMinutes}/{dailyGoalMinutes} {messages.minutesUnit}
            </span>
          </div>

          <div
            className="flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <Flame className="h-3.5 w-3.5" style={{ color: 'var(--accent-checkpoint)' }} aria-hidden="true" />
            <span style={{ color: 'var(--text-muted)' }}>{messages.streakLabel}</span>
            <span className="tabular-telemetry font-semibold" style={{ color: 'var(--accent-checkpoint)' }}>
              {streakDays}d
            </span>
          </div>

          <div
            className="flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: missingCount > 0 ? 'var(--accent-checkpoint)' : 'var(--border-subtle)',
            }}
          >
            {missingCount > 0 ? (
              <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--accent-checkpoint)' }} aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--accent-pass-bright)' }} aria-hidden="true" />
            )}
            <span className="font-mono-ide text-[11px]" style={{ color: 'var(--text-primary)' }}>
              {missingCount > 0 ? `${missingCount} ${messages.toolsAttention}` : messages.toolsReady}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleLocale}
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
            onClick={onToggleTheme}
            className="ide-focus flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium"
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
            <span className="hidden md:inline font-mono-ide">
              {theme === 'darcula' ? messages.darculaLabel : messages.lightLabel}
            </span>
          </button>

          <button
            type="button"
            onClick={onExportProgress}
            className="ide-focus flex items-center gap-1 rounded border px-2 py-1 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
            title={messages.exportProgress}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">{messages.exportProgress}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="ide-focus flex items-center gap-1 rounded border px-2 py-1 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
            title={messages.importProgress}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">{messages.importProgress}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </div>
    </header>
  );
}
