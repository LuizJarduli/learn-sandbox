import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  LspCompletionItem,
  LspDiagnostic,
  LspLanguage,
  LspSessionOpenResponse,
  LspSessionStatus,
} from '../../shared/lsp-schema.js';

export interface UseLspSessionParams {
  enabled: boolean;
  kind: 'lesson' | 'exam';
  trackId: string | undefined;
  unitId: string | undefined;
  lessonId?: string | undefined;
  files: Record<string, string>;
}

export interface LspCompletionQuery {
  filePath: string;
  content: string;
  line: number;
  character: number;
  triggerCharacter?: string;
  signal?: AbortSignal;
}

export interface LspHoverQuery {
  filePath: string;
  content: string;
  line: number;
  character: number;
}

export interface LspSessionState {
  status: LspSessionStatus;
  language: LspLanguage | null;
  serverName: string | null;
  installHint: string | null;
  diagnosticsByFile: Record<string, LspDiagnostic[]>;
  syncFile: (filePath: string, content: string) => void;
  requestCompletions: (query: LspCompletionQuery) => Promise<LspCompletionItem[]>;
  requestHover: (query: LspHoverQuery) => Promise<string | null>;
}

export function useLspSession({
  enabled,
  kind,
  trackId,
  unitId,
  lessonId,
  files,
}: UseLspSessionParams): LspSessionState {
  const [status, setStatus] = useState<LspSessionStatus>('fallback');
  const [language, setLanguage] = useState<LspLanguage | null>(null);
  const [serverName, setServerName] = useState<string | null>(null);
  const [installHint, setInstallHint] = useState<string | null>(null);
  const [diagnosticsByFile, setDiagnosticsByFile] = useState<Record<string, LspDiagnostic[]>>({});

  const sessionIdRef = useRef<string | null>(null);
  const statusRef = useRef<LspSessionStatus>('fallback');
  const filesRef = useRef(files);
  filesRef.current = files;
  const syncTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (!enabled || !trackId || !unitId || (kind === 'lesson' && !lessonId)) {
      sessionIdRef.current = null;
      setStatus('fallback');
      setServerName(null);
      setInstallHint(null);
      setDiagnosticsByFile({});
      return;
    }

    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let activeSessionId: string | null = null;
    const workspaceTimers = syncTimersRef.current;

    setDiagnosticsByFile({});
    setStatus('warming');

    async function pollUntilReady(sessionId: string, attemptsLeft: number): Promise<void> {
      if (cancelled || attemptsLeft <= 0) {
        if (!cancelled && statusRef.current === 'warming') {
          setStatus('fallback');
        }
        return;
      }

      try {
        const res = await fetch(`/api/lsp/session/${sessionId}`);
        if (!res.ok) {
          if (!cancelled) setStatus('fallback');
          return;
        }
        const info = (await res.json()) as LspSessionOpenResponse;
        if (cancelled) return;
        setStatus(info.status);
        setLanguage(info.language);
        setServerName(info.serverName);
        setInstallHint(info.installHint);

        if (info.status === 'warming') {
          pollTimer = setTimeout(() => {
            void pollUntilReady(sessionId, attemptsLeft - 1);
          }, 700);
        } else if (info.status === 'ready') {
          const entryFiles = Object.entries(filesRef.current);
          await Promise.all(
            entryFiles.map(async ([filePath, content]) => {
              const syncRes = await fetch(`/api/lsp/session/${sessionId}/sync`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filePath, content }),
              });
              if (!syncRes.ok || cancelled) return;
              const payload = (await syncRes.json()) as { diagnostics?: LspDiagnostic[] };
              if (!cancelled && Array.isArray(payload.diagnostics)) {
                setDiagnosticsByFile((prev) => ({ ...prev, [filePath]: payload.diagnostics! }));
              }
            }),
          );
        }
      } catch {
        if (!cancelled) setStatus('fallback');
      }
    }

    async function openSession(): Promise<void> {
      try {
        const res = await fetch('/api/lsp/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind,
            trackId,
            unitId,
            ...(lessonId ? { lessonId } : {}),
            files: filesRef.current,
          }),
        });
        if (!res.ok) {
          if (!cancelled) setStatus('fallback');
          return;
        }
        const opened = (await res.json()) as LspSessionOpenResponse;
        if (cancelled) {
          void fetch(`/api/lsp/session/${opened.sessionId}`, { method: 'DELETE' }).catch(() => {});
          return;
        }
        activeSessionId = opened.sessionId;
        sessionIdRef.current = opened.sessionId;
        setStatus(opened.status);
        setLanguage(opened.language);
        setServerName(opened.serverName);
        setInstallHint(opened.installHint);

        if (opened.status === 'warming') {
          pollTimer = setTimeout(() => {
            void pollUntilReady(opened.sessionId, 20);
          }, 700);
        } else if (opened.status === 'ready') {
          const firstFile = Object.keys(filesRef.current)[0];
          if (firstFile) {
            const diagRes = await fetch(
              `/api/lsp/session/${opened.sessionId}/diagnostics?filePath=${encodeURIComponent(firstFile)}`,
            );
            if (diagRes.ok && !cancelled) {
              const diagPayload = (await diagRes.json()) as { diagnostics?: LspDiagnostic[] };
              if (Array.isArray(diagPayload.diagnostics)) {
                setDiagnosticsByFile((prev) => ({ ...prev, [firstFile]: diagPayload.diagnostics! }));
              }
            }
          }
        }
      } catch {
        if (!cancelled) setStatus('fallback');
      }
    }

    void openSession();

    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
      for (const timer of workspaceTimers.values()) {
        clearTimeout(timer);
      }
      workspaceTimers.clear();
      sessionIdRef.current = null;
      if (activeSessionId) {
        void fetch(`/api/lsp/session/${activeSessionId}`, { method: 'DELETE' }).catch(() => {});
      }
    };
  }, [enabled, kind, trackId, unitId, lessonId]);

  const syncFile = useCallback((filePath: string, content: string) => {
    const sessionId = sessionIdRef.current;
    if (!sessionId || !filePath) return;

    const existingTimer = syncTimersRef.current.get(filePath);
    if (existingTimer) clearTimeout(existingTimer);

    const timer = setTimeout(() => {
      syncTimersRef.current.delete(filePath);
      const currentSessionId = sessionIdRef.current;
      if (!currentSessionId) return;

      void fetch(`/api/lsp/session/${currentSessionId}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath, content }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const payload = (await res.json()) as {
            status?: LspSessionStatus;
            diagnostics?: LspDiagnostic[];
          };
          if (payload.status) {
            setStatus(payload.status);
          }
          if (Array.isArray(payload.diagnostics)) {
            setDiagnosticsByFile((prev) => ({ ...prev, [filePath]: payload.diagnostics! }));
          }
        })
        .catch(() => {});
    }, 300);

    syncTimersRef.current.set(filePath, timer);
  }, []);

  const requestCompletions = useCallback(async (query: LspCompletionQuery): Promise<LspCompletionItem[]> => {
    const sessionId = sessionIdRef.current;
    if (!sessionId || statusRef.current !== 'ready') {
      return [];
    }

    try {
      const res = await fetch(`/api/lsp/session/${sessionId}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: query.signal,
        body: JSON.stringify({
          filePath: query.filePath,
          content: query.content,
          line: query.line,
          character: query.character,
          ...(query.triggerCharacter ? { triggerCharacter: query.triggerCharacter } : {}),
        }),
      });
      if (!res.ok) return [];
      const payload = (await res.json()) as { items?: LspCompletionItem[] };
      return Array.isArray(payload.items) ? payload.items : [];
    } catch {
      return [];
    }
  }, []);

  const requestHover = useCallback(async (query: LspHoverQuery): Promise<string | null> => {
    const sessionId = sessionIdRef.current;
    if (!sessionId || statusRef.current !== 'ready') {
      return null;
    }

    try {
      const res = await fetch(`/api/lsp/session/${sessionId}/hover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(query),
      });
      if (!res.ok) return null;
      const payload = (await res.json()) as { contents?: string | null };
      return payload.contents ?? null;
    } catch {
      return null;
    }
  }, []);

  return {
    status,
    language,
    serverName,
    installHint,
    diagnosticsByFile,
    syncFile,
    requestCompletions,
    requestHover,
  };
}
