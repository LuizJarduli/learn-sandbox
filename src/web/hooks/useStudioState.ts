import { useCallback, useEffect, useState } from 'react';
import type { Locale, TrackDetail, TrackSummary } from '../../shared/course-schema.js';
import type {
  PreferencesUpdate,
  ProgressOverview,
  ThemeMode,
  ToolHealthReport,
} from '../../shared/progress-schema.js';

export interface StudioState {
  loading: boolean;
  error: string | null;
  tracks: TrackSummary[];
  activeTrack: TrackDetail | null;
  progress: ProgressOverview | null;
  toolHealth: ToolHealthReport | null;
  statusBanner: { kind: 'success' | 'error'; text: string } | null;
  switchTrack: (trackId: string) => Promise<void>;
  toggleLocale: () => Promise<void>;
  toggleTheme: () => Promise<void>;
  refreshOverview: () => Promise<void>;
  exportProgressJson: () => Promise<string>;
  importProgressJson: (rawJson: string) => Promise<boolean>;
  clearStatusBanner: () => void;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} on ${url}`);
  }
  return (await response.json()) as T;
}

export function useStudioState(): StudioState {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [activeTrack, setActiveTrack] = useState<TrackDetail | null>(null);
  const [progress, setProgress] = useState<ProgressOverview | null>(null);
  const [toolHealth, setToolHealth] = useState<ToolHealthReport | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadInitial(): Promise<void> {
      try {
        const [{ tracks: trackList }, overview, health] = await Promise.all([
          fetchJson<{ tracks: TrackSummary[] }>('/api/tracks'),
          fetchJson<ProgressOverview>('/api/progress'),
          fetchJson<ToolHealthReport>('/api/health/tools'),
        ]);

        const preferredId = overview.preferences.activeTrackId;
        const chosenId =
          trackList.find((item) => item.manifest.id === preferredId)?.manifest.id ??
          trackList[0]?.manifest.id ??
          null;

        const trackDetail = chosenId ? await fetchJson<TrackDetail>(`/api/tracks/${chosenId}`) : null;

        if (!active) return;
        setTracks(trackList);
        setProgress(overview);
        setToolHealth(health);
        setActiveTrack(trackDetail);
        document.documentElement.dataset.theme = overview.preferences.theme;
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load studio state');
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const persistPreferences = useCallback(async (patch: PreferencesUpdate) => {
    const { preferences } = await fetchJson<{ preferences: ProgressOverview['preferences'] }>(
      '/api/progress/preferences',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      },
    );
    setProgress((current) => (current ? { ...current, preferences } : current));
    document.documentElement.dataset.theme = preferences.theme;
    return preferences;
  }, []);

  const switchTrack = useCallback(
    async (trackId: string) => {
      const [detail] = await Promise.all([
        fetchJson<TrackDetail>(`/api/tracks/${trackId}`),
        persistPreferences({ activeTrackId: trackId }),
      ]);
      setActiveTrack(detail);
    },
    [persistPreferences],
  );

  const toggleLocale = useCallback(async () => {
    const currentLocale: Locale = progress?.preferences.locale ?? 'en';
    const nextLocale: Locale = currentLocale === 'en' ? 'pt-br' : 'en';
    await persistPreferences({ locale: nextLocale });
  }, [persistPreferences, progress?.preferences.locale]);

  const toggleTheme = useCallback(async () => {
    const currentTheme: ThemeMode = progress?.preferences.theme ?? 'darcula';
    const nextTheme: ThemeMode = currentTheme === 'darcula' ? 'intellij-light' : 'darcula';
    await persistPreferences({ theme: nextTheme });
  }, [persistPreferences, progress?.preferences.theme]);

  const refreshOverview = useCallback(async () => {
    const overview = await fetchJson<ProgressOverview>('/api/progress');
    setProgress(overview);
  }, []);

  const exportProgressJson = useCallback(async () => {
    const snapshot = await fetchJson<unknown>('/api/progress/export');
    return JSON.stringify(snapshot, null, 2);
  }, []);

  const importProgressJson = useCallback(async (rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      const result = await fetchJson<{ overview: ProgressOverview }>('/api/progress/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      setProgress(result.overview);
      document.documentElement.dataset.theme = result.overview.preferences.theme;
      const trackDetail = await fetchJson<TrackDetail>(
        `/api/tracks/${result.overview.preferences.activeTrackId}`,
      );
      setActiveTrack(trackDetail);
      setStatusBanner({ kind: 'success', text: 'import_ok' });
      return true;
    } catch {
      setStatusBanner({ kind: 'error', text: 'import_err' });
      return false;
    }
  }, []);

  const clearStatusBanner = useCallback(() => {
    setStatusBanner(null);
  }, []);

  return {
    loading,
    error,
    tracks,
    activeTrack,
    progress,
    toolHealth,
    statusBanner,
    switchTrack,
    toggleLocale,
    toggleTheme,
    refreshOverview,
    exportProgressJson,
    importProgressJson,
    clearStatusBanner,
  };
}
