import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AzureBicepRunResult,
  DotnetRunResult,
  LessonDetail,
  ScenarioSubmitResult,
} from '../../shared/lesson-schema.js';
import type { LessonProgressRecord } from '../../shared/progress-schema.js';

export interface LessonWorkspaceState {
  loading: boolean;
  missingBundle: boolean;
  error: string | null;
  lesson: LessonDetail | null;
  files: Record<string, string>;
  activeFile: string;
  draftStatus: 'idle' | 'saving' | 'saved';
  runningDotnet: boolean;
  dotnetResult: DotnetRunResult | null;
  dotnetError: string | null;
  runningAzure: boolean;
  azureResult: AzureBicepRunResult | null;
  azureError: string | null;
  submittingScenario: boolean;
  scenarioResult: ScenarioSubmitResult | null;
  setActiveFile: (filePath: string) => void;
  updateFileContent: (filePath: string, content: string) => void;
  resetDrafts: () => Promise<void>;
  revealSolution: () => void;
  runDotnet: () => Promise<void>;
  runAzure: () => Promise<void>;
  submitScenario: (answers: Record<string, string>) => Promise<void>;
}

export function useLessonWorkspace(
  trackId: string | undefined,
  unitId: string | undefined,
  lessonId: string | undefined,
  onOutcomeRecorded: () => Promise<void>,
): LessonWorkspaceState {
  const [loading, setLoading] = useState(true);
  const [missingBundle, setMissingBundle] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState('');
  const [draftStatus, setDraftStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [runningDotnet, setRunningDotnet] = useState(false);
  const [dotnetResult, setDotnetResult] = useState<DotnetRunResult | null>(null);
  const [dotnetError, setDotnetError] = useState<string | null>(null);
  const [runningAzure, setRunningAzure] = useState(false);
  const [azureResult, setAzureResult] = useState<AzureBicepRunResult | null>(null);
  const [azureError, setAzureError] = useState<string | null>(null);
  const [submittingScenario, setSubmittingScenario] = useState(false);
  const [scenarioResult, setScenarioResult] = useState<ScenarioSubmitResult | null>(null);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!trackId || !unitId || !lessonId) return;
    let active = true;

    setLoading(true);
    setMissingBundle(false);
    setError(null);
    setDotnetResult(null);
    setDotnetError(null);
    setAzureResult(null);
    setAzureError(null);
    setScenarioResult(null);
    setDraftStatus('idle');

    async function fetchLesson(): Promise<void> {
      try {
        const res = await fetch(`/api/tracks/${trackId}/units/${unitId}/lessons/${lessonId}`);
        if (res.status === 404) {
          if (!active) return;
          setMissingBundle(true);
          setLesson(null);
          return;
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const detail = (await res.json()) as LessonDetail;
        if (!active) return;

        const mergedFiles = {
          ...detail.starterFiles,
          ...detail.savedDrafts,
        };
        const entry =
          detail.manifest.dotnet?.entryFile ??
          detail.manifest.azureBicep?.entryFile ??
          Object.keys(mergedFiles)[0] ??
          '';

        setLesson(detail);
        setFiles(mergedFiles);
        setActiveFile(entry);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load lesson');
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchLesson();
    return () => {
      active = false;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [trackId, unitId, lessonId]);

  const persistDraft = useCallback(
    async (filePath: string, content: string) => {
      if (!trackId || !unitId || !lessonId) return;
      await fetch('/api/progress/draft', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackId, unitId, lessonId, filePath, content }),
      });
      setDraftStatus('saved');
    },
    [trackId, unitId, lessonId],
  );

  const updateFileContent = useCallback(
    (filePath: string, content: string) => {
      setFiles((prev) => ({ ...prev, [filePath]: content }));
      setDraftStatus('saving');
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = setTimeout(() => {
        void persistDraft(filePath, content);
      }, 300);
    },
    [persistDraft],
  );

  const resetDrafts = useCallback(async () => {
    if (!trackId || !unitId || !lessonId || !lesson) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    await fetch('/api/progress/draft', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trackId, unitId, lessonId }),
    });
    setFiles({ ...lesson.starterFiles });
    setDotnetResult(null);
    setDotnetError(null);
    setAzureResult(null);
    setAzureError(null);
    setDraftStatus('idle');
  }, [trackId, unitId, lessonId, lesson]);

  const revealSolution = useCallback(() => {
    if (!lesson) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    const nextFiles = { ...lesson.starterFiles, ...lesson.solutionFiles };
    setFiles(nextFiles);
    setDraftStatus('saving');
    void Promise.all(
      Object.entries(nextFiles).map(([filePath, content]) => persistDraft(filePath, content)),
    );
  }, [lesson, persistDraft]);

  const runDotnet = useCallback(async () => {
    if (!trackId || !unitId || !lessonId) return;
    setRunningDotnet(true);
    setDotnetError(null);

    try {
      const response = await fetch('/api/runner/dotnet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackId, unitId, lessonId, files }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `HTTP ${response.status}`);
      }
      const data = (await response.json()) as {
        result: DotnetRunResult;
        progress: LessonProgressRecord;
      };
      setDotnetResult(data.result);
      setLesson((prev) => (prev ? { ...prev, progress: data.progress } : prev));
      await onOutcomeRecorded();
    } catch (err) {
      setDotnetError(err instanceof Error ? err.message : 'Runner failed');
    } finally {
      setRunningDotnet(false);
    }
  }, [trackId, unitId, lessonId, files, onOutcomeRecorded]);

  const runAzure = useCallback(async () => {
    if (!trackId || !unitId || !lessonId) return;
    setRunningAzure(true);
    setAzureError(null);

    try {
      const response = await fetch('/api/runner/azure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackId, unitId, lessonId, files }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `HTTP ${response.status}`);
      }
      const data = (await response.json()) as {
        result: AzureBicepRunResult;
        progress: LessonProgressRecord;
      };
      setAzureResult(data.result);
      setLesson((prev) => (prev ? { ...prev, progress: data.progress } : prev));
      await onOutcomeRecorded();
    } catch (err) {
      setAzureError(err instanceof Error ? err.message : 'Azure runner failed');
    } finally {
      setRunningAzure(false);
    }
  }, [trackId, unitId, lessonId, files, onOutcomeRecorded]);

  const submitScenario = useCallback(
    async (answers: Record<string, string>) => {
      if (!trackId || !unitId || !lessonId) return;
      setSubmittingScenario(true);
      try {
        const response = await fetch('/api/runner/scenario', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trackId, unitId, lessonId, answers }),
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = (await response.json()) as {
          result: ScenarioSubmitResult;
          progress: LessonProgressRecord;
        };
        setScenarioResult(data.result);
        setLesson((prev) => (prev ? { ...prev, progress: data.progress } : prev));
        await onOutcomeRecorded();
      } finally {
        setSubmittingScenario(false);
      }
    },
    [trackId, unitId, lessonId, onOutcomeRecorded],
  );

  return {
    loading,
    missingBundle,
    error,
    lesson,
    files,
    activeFile,
    draftStatus,
    runningDotnet,
    dotnetResult,
    dotnetError,
    runningAzure,
    azureResult,
    azureError,
    submittingScenario,
    scenarioResult,
    setActiveFile,
    updateFileContent,
    resetDrafts,
    revealSolution,
    runDotnet,
    runAzure,
    submitScenario,
  };
}
