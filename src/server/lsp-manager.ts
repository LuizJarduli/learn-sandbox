import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type {
  LspCompletionItem,
  LspDiagnostic,
  LspLanguage,
  LspPositionRequest,
  LspSessionOpenRequest,
  LspSessionOpenResponse,
  LspSessionStatus,
  LspSyncRequest,
} from '../shared/lsp-schema.js';
import { CourseNotFoundError } from './course-loader.js';
import { materializeDotnetWorkspace, restoreDotnetWorkspace } from './dotnet-workspace.js';
import { loadExamDiskBundle } from './exam-loader.js';
import { loadLessonDiskBundle } from './lesson-loader.js';
import { LspStdioClient } from './lsp-client.js';
import { resolveSafeChildPath, UnsafePathError } from './security.js';
import { resolveLspBinary, type ResolvedLspBinary } from './tool-health.js';

const MAX_ACTIVE_SESSIONS = 3;
const IDLE_TTL_MS = 10 * 60 * 1000;
const INITIAL_WARM_WAIT_MS = 1_500;

export interface LspManagerOptions {
  coursesDir: string;
  nugetCacheDir?: string;
  globalJsonPath?: string;
  resolveBinary?: (language: LspLanguage) => Promise<ResolvedLspBinary | null>;
  initialWarmWaitMs?: number;
}

interface WorkspaceBundleInfo {
  language: LspLanguage;
  editableFiles: string[];
  starterFiles: Record<string, string>;
  testFiles: Record<string, string>;
  useAspNetCore: boolean;
}

interface LspSessionEntry {
  sessionId: string;
  workspaceKey: string;
  language: LspLanguage;
  status: LspSessionStatus;
  serverName: string | null;
  installHint: string | null;
  editableFiles: Set<string>;
  files: Map<string, string>;
  versions: Map<string, number>;
  diagnosticsByFile: Map<string, LspDiagnostic[]>;
  workspaceDir: string | null;
  client: LspStdioClient | null;
  initPromise: Promise<void> | null;
  lastUsedAt: number;
  disposed: boolean;
}

interface RawLspDiagnostic {
  range?: {
    start?: { line?: number; character?: number };
    end?: { line?: number; character?: number };
  };
  severity?: number;
  code?: string | number;
  message?: string;
}

interface RawLspCompletionItem {
  label?: string;
  kind?: number;
  detail?: string;
  documentation?: string | { kind?: string; value?: string };
  insertText?: string;
  insertTextFormat?: number;
  sortText?: string;
}

function getInstallHint(language: LspLanguage): string {
  return language === 'csharp'
    ? 'pnpm run build:lsp'
    : 'dotnet tool install --tool-path .learn-sandbox/tools Azure.Bicep.LangServer';
}

function mapCompletionKind(kind?: number): string {
  switch (kind) {
    case 2:
      return 'method';
    case 3:
      return 'function';
    case 4:
      return 'method';
    case 5:
    case 10:
      return 'property';
    case 6:
      return 'variable';
    case 7:
    case 22:
      return 'class';
    case 8:
      return 'interface';
    case 9:
      return 'namespace';
    case 13:
    case 20:
      return 'enum';
    case 14:
      return 'keyword';
    case 15:
      return 'text';
    case 21:
      return 'constant';
    case 25:
      return 'type';
    default:
      return 'text';
  }
}

function extractMarkupText(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }
  if (value && typeof value === 'object' && 'value' in value && typeof (value as { value: unknown }).value === 'string') {
    const trimmed = (value as { value: string }).value.trim();
    return trimmed || undefined;
  }
  return undefined;
}

function formatHoverContents(contents: unknown): string | null {
  if (!contents) return null;
  if (typeof contents === 'string') return contents.trim() || null;
  if (Array.isArray(contents)) {
    const parts = contents
      .map((entry) => formatHoverContents(entry))
      .filter((entry): entry is string => Boolean(entry));
    return parts.length > 0 ? parts.join('\n\n') : null;
  }
  if (typeof contents === 'object') {
    const obj = contents as { language?: string; value?: unknown };
    if (typeof obj.value === 'string') {
      return obj.value.trim() || null;
    }
  }
  return null;
}

function mapDiagnosticSeverity(severity?: number): LspDiagnostic['severity'] {
  if (severity === 2) return 'warning';
  if (severity === 3 || severity === 4) return 'info';
  return 'error';
}

export class LspManager {
  private readonly coursesDir: string;
  private readonly nugetCacheDir?: string;
  private readonly globalJsonPath?: string;
  private readonly resolveBinary: (language: LspLanguage) => Promise<ResolvedLspBinary | null>;
  private readonly initialWarmWaitMs: number;
  private readonly sessions = new Map<string, LspSessionEntry>();
  private readonly cleanupTimer: ReturnType<typeof setInterval>;

  constructor(options: LspManagerOptions) {
    this.coursesDir = options.coursesDir;
    this.nugetCacheDir = options.nugetCacheDir;
    this.globalJsonPath = options.globalJsonPath;
    this.resolveBinary = options.resolveBinary ?? ((language) => resolveLspBinary(language));
    this.initialWarmWaitMs = options.initialWarmWaitMs ?? INITIAL_WARM_WAIT_MS;
    this.cleanupTimer = setInterval(() => {
      void this.evictIdleSessions();
    }, 60_000);
    this.cleanupTimer.unref();
  }

  private async loadWorkspaceBundle(request: LspSessionOpenRequest): Promise<WorkspaceBundleInfo> {
    if (request.kind === 'lesson') {
      if (!request.lessonId) {
        throw new UnsafePathError('lessonId is required when opening a lesson LSP session');
      }
      const bundle = await loadLessonDiskBundle(
        this.coursesDir,
        request.trackId,
        request.unitId,
        request.lessonId,
      );
      if (bundle.manifest.exerciseKind === 'dotnet-code' && bundle.manifest.dotnet) {
        return {
          language: 'csharp',
          editableFiles: bundle.manifest.dotnet.editableFiles,
          starterFiles: bundle.starterFiles,
          testFiles: bundle.testFiles,
          useAspNetCore: bundle.manifest.dotnet.useAspNetCore,
        };
      }
      if (bundle.manifest.exerciseKind === 'azure-bicep' && bundle.manifest.azureBicep) {
        return {
          language: 'bicep',
          editableFiles: bundle.manifest.azureBicep.editableFiles,
          starterFiles: bundle.starterFiles,
          testFiles: {},
          useAspNetCore: false,
        };
      }
      throw new UnsafePathError('Lesson does not use a code editor');
    }

    const exam = await loadExamDiskBundle(this.coursesDir, request.trackId, request.unitId);
    if (exam.manifest.liveChallenge.kind === 'dotnet-code' && exam.manifest.liveChallenge.dotnet) {
      return {
        language: 'csharp',
        editableFiles: exam.manifest.liveChallenge.dotnet.editableFiles,
        starterFiles: exam.starterFiles,
        testFiles: exam.testFiles,
        useAspNetCore: exam.manifest.liveChallenge.dotnet.useAspNetCore,
      };
    }
    if (exam.manifest.liveChallenge.kind === 'azure-bicep' && exam.manifest.liveChallenge.azureBicep) {
      return {
        language: 'bicep',
        editableFiles: exam.manifest.liveChallenge.azureBicep.editableFiles,
        starterFiles: exam.starterFiles,
        testFiles: {},
        useAspNetCore: false,
      };
    }
    throw new UnsafePathError('Exam live challenge does not define a supported editor');
  }

  private toResponse(session: LspSessionEntry): LspSessionOpenResponse {
    return {
      sessionId: session.sessionId,
      language: session.language,
      status: session.status,
      serverName: session.serverName,
      installHint: session.installHint,
    };
  }

  private getSessionOrThrow(sessionId: string): LspSessionEntry {
    const session = this.sessions.get(sessionId);
    if (!session || session.disposed) {
      throw new CourseNotFoundError(`LSP session "${sessionId}" was not found`);
    }
    session.lastUsedAt = Date.now();
    return session;
  }

  private async evictIdleSessions(): Promise<void> {
    const cutoff = Date.now() - IDLE_TTL_MS;
    const stale = Array.from(this.sessions.values()).filter((s) => s.lastUsedAt < cutoff);
    await Promise.all(stale.map((s) => this.closeSession(s.sessionId)));
  }

  private async evictOldestIfFull(): Promise<void> {
    while (this.sessions.size >= MAX_ACTIVE_SESSIONS) {
      const oldest = Array.from(this.sessions.values()).sort((a, b) => a.lastUsedAt - b.lastUsedAt)[0];
      if (!oldest) break;
      await this.closeSession(oldest.sessionId);
    }
  }

  async openSession(request: LspSessionOpenRequest): Promise<LspSessionOpenResponse> {
    const bundle = await this.loadWorkspaceBundle(request);
    const editableSet = new Set(bundle.editableFiles);
    for (const filePath of Object.keys(request.files)) {
      if (!editableSet.has(filePath)) {
        throw new UnsafePathError(`File "${filePath}" is not editable for this workspace`);
      }
    }

    const workspaceKey = `${request.kind}:${request.trackId}:${request.unitId}:${request.lessonId ?? 'exam'}`;
    for (const existing of this.sessions.values()) {
      if (existing.workspaceKey === workspaceKey && !existing.disposed) {
        existing.lastUsedAt = Date.now();
        for (const [filePath, content] of Object.entries(request.files)) {
          if (existing.files.get(filePath) !== content) {
            await this.applyDocumentUpdate(existing, filePath, content);
          }
        }
        return this.toResponse(existing);
      }
    }

    const binary = await this.resolveBinary(bundle.language);
    if (!binary) {
      const fallbackId = `fallback-${crypto.randomUUID().slice(0, 8)}`;
      const entry: LspSessionEntry = {
        sessionId: fallbackId,
        workspaceKey,
        language: bundle.language,
        status: 'fallback',
        serverName: null,
        installHint: getInstallHint(bundle.language),
        editableFiles: editableSet,
        files: new Map(Object.entries({ ...bundle.starterFiles, ...request.files })),
        versions: new Map(),
        diagnosticsByFile: new Map(),
        workspaceDir: null,
        client: null,
        initPromise: null,
        lastUsedAt: Date.now(),
        disposed: false,
      };
      await this.evictOldestIfFull();
      this.sessions.set(fallbackId, entry);
      return this.toResponse(entry);
    }

    await this.evictOldestIfFull();
    const sessionId = crypto.randomUUID();
    const mergedFiles = { ...bundle.starterFiles, ...request.files };
    const versions = new Map<string, number>();
    for (const filePath of Object.keys(mergedFiles)) {
      versions.set(filePath, 1);
    }

    const session: LspSessionEntry = {
      sessionId,
      workspaceKey,
      language: bundle.language,
      status: 'warming',
      serverName: binary.serverName,
      installHint: null,
      editableFiles: editableSet,
      files: new Map(Object.entries(mergedFiles)),
      versions,
      diagnosticsByFile: new Map(),
      workspaceDir: null,
      client: null,
      initPromise: null,
      lastUsedAt: Date.now(),
      disposed: false,
    };
    this.sessions.set(sessionId, session);

    session.initPromise = this.initializeSession(session, bundle, binary, request.files).catch(async () => {
      if (!session.disposed) {
        session.status = 'fallback';
        session.installHint = getInstallHint(session.language);
      }
      if (session.client) {
        await session.client.close();
        session.client = null;
      }
    });

    await Promise.race([
      session.initPromise,
      new Promise<void>((resolve) => setTimeout(resolve, this.initialWarmWaitMs)),
    ]);

    return this.toResponse(session);
  }

  private async initializeSession(
    session: LspSessionEntry,
    bundle: WorkspaceBundleInfo,
    binary: ResolvedLspBinary,
    submittedFiles: Record<string, string>,
  ): Promise<void> {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), 'learn-sandbox-lsp-'));
    if (session.disposed) {
      await fs.rm(workspaceDir, { recursive: true, force: true });
      return;
    }
    session.workspaceDir = workspaceDir;

    if (bundle.language === 'csharp' && binary.serverName === 'roslyn-ls') {
      for (const [relPath, content] of session.files.entries()) {
        const target = resolveSafeChildPath(workspaceDir, relPath);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, content, 'utf8');
      }
      for (const [relPath, content] of Object.entries(bundle.testFiles)) {
        const target = resolveSafeChildPath(workspaceDir, 'tests', relPath);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, content, 'utf8');
      }
    } else if (bundle.language === 'csharp') {
      await materializeDotnetWorkspace(workspaceDir, {
        config: {
          useAspNetCore: bundle.useAspNetCore,
          editableFiles: bundle.editableFiles,
          entryFile: bundle.editableFiles[0] ?? 'Program.cs',
        },
        starterFiles: bundle.starterFiles,
        testFiles: bundle.testFiles,
        submittedFiles,
        globalJsonPath: this.globalJsonPath,
      });
      const restore = await restoreDotnetWorkspace(workspaceDir, this.nugetCacheDir, 20_000);
      if (restore.timedOut || restore.exitCode !== 0) {
        throw new Error('Failed to restore .NET workspace for LSP');
      }
    } else {
      for (const [relPath, content] of session.files.entries()) {
        const target = resolveSafeChildPath(workspaceDir, relPath);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, content, 'utf8');
      }
    }

    if (session.disposed) return;

    const launchArgs =
      binary.serverName === 'roslyn-ls' && bundle.useAspNetCore
        ? [...binary.args, '--aspnetcore']
        : binary.args;

    const client = new LspStdioClient({
      command: binary.command,
      args: launchArgs,
      cwd: workspaceDir,
      onNotification: (method, params) => {
        if (method === 'textDocument/publishDiagnostics') {
          this.handlePublishDiagnostics(session, params);
        }
      },
      onExit: () => {
        if (!session.disposed && session.status === 'ready') {
          session.status = 'fallback';
        }
      },
    });
    session.client = client;

    const rootUri = pathToFileURL(workspaceDir).href;
    await client.request(
      'initialize',
      {
        processId: process.pid,
        rootUri,
        rootPath: workspaceDir,
        workspaceFolders: [{ uri: rootUri, name: 'sandbox' }],
        capabilities: {
          textDocument: {
            synchronization: {
              dynamicRegistration: false,
              didSave: true,
            },
            completion: {
              dynamicRegistration: false,
              completionItem: {
                snippetSupport: false,
                documentationFormat: ['markdown', 'plaintext'],
              },
            },
            hover: {
              dynamicRegistration: false,
              contentFormat: ['markdown', 'plaintext'],
            },
            publishDiagnostics: {
              relatedInformation: true,
            },
          },
          workspace: {
            workspaceFolders: true,
            configuration: true,
          },
        },
      },
      15_000,
    );

    if (session.disposed) return;

    client.notify('initialized', {});

    for (const [relPath, content] of session.files.entries()) {
      const fileUri = pathToFileURL(resolveSafeChildPath(workspaceDir, relPath)).href;
      client.notify('textDocument/didOpen', {
        textDocument: {
          uri: fileUri,
          languageId: bundle.language === 'csharp' ? 'csharp' : 'bicep',
          version: session.versions.get(relPath) ?? 1,
          text: content,
        },
      });
    }

    session.status = 'ready';
  }

  private handlePublishDiagnostics(session: LspSessionEntry, params: unknown): void {
    if (!session.workspaceDir || !params || typeof params !== 'object') return;
    const payload = params as { uri?: string; diagnostics?: RawLspDiagnostic[] };
    if (!payload.uri || !Array.isArray(payload.diagnostics)) return;

    let fsPath: string;
    try {
      fsPath = fileURLToPath(payload.uri);
    } catch {
      return;
    }

    const relPath = path.relative(session.workspaceDir, fsPath).split(path.sep).join('/');
    if (!session.editableFiles.has(relPath)) return;

    const mapped: LspDiagnostic[] = payload.diagnostics
      .filter((diag) => typeof diag.message === 'string' && diag.message.trim().length > 0)
      .map((diag) => ({
        file: relPath,
        line: diag.range?.start?.line ?? 0,
        column: diag.range?.start?.character ?? 0,
        endLine: diag.range?.end?.line ?? diag.range?.start?.line ?? 0,
        endColumn: diag.range?.end?.character ?? (diag.range?.start?.character ?? 0) + 1,
        severity: mapDiagnosticSeverity(diag.severity),
        code: diag.code !== undefined ? String(diag.code) : undefined,
        message: diag.message!.trim(),
      }));

    session.diagnosticsByFile.set(relPath, mapped);
  }

  private async applyDocumentUpdate(session: LspSessionEntry, filePath: string, content: string): Promise<void> {
    if (!session.editableFiles.has(filePath)) {
      throw new UnsafePathError(`File "${filePath}" is not editable for this LSP session`);
    }

    session.files.set(filePath, content);
    const nextVersion = (session.versions.get(filePath) ?? 1) + 1;
    session.versions.set(filePath, nextVersion);

    if (!session.workspaceDir || !session.client || session.status !== 'ready') {
      return;
    }

    const target = resolveSafeChildPath(session.workspaceDir, filePath);
    await fs.writeFile(target, content, 'utf8');
    session.client.notify('textDocument/didChange', {
      textDocument: {
        uri: pathToFileURL(target).href,
        version: nextVersion,
      },
      contentChanges: [{ text: content }],
    });
  }

  getSessionStatus(sessionId: string): LspSessionOpenResponse {
    const session = this.getSessionOrThrow(sessionId);
    return this.toResponse(session);
  }

  async syncDocument(
    sessionId: string,
    input: LspSyncRequest,
  ): Promise<{ status: LspSessionStatus; diagnostics: LspDiagnostic[] }> {
    const session = this.getSessionOrThrow(sessionId);
    await this.applyDocumentUpdate(session, input.filePath, input.content);
    return {
      status: session.status,
      diagnostics: session.diagnosticsByFile.get(input.filePath) ?? [],
    };
  }

  async complete(
    sessionId: string,
    input: LspPositionRequest,
  ): Promise<{ status: LspSessionStatus; items: LspCompletionItem[] }> {
    const session = this.getSessionOrThrow(sessionId);
    if (!session.editableFiles.has(input.filePath)) {
      throw new UnsafePathError(`File "${input.filePath}" is not editable for this LSP session`);
    }

    if (input.content !== undefined && session.files.get(input.filePath) !== input.content) {
      await this.applyDocumentUpdate(session, input.filePath, input.content);
    }

    if (session.status !== 'ready' || !session.client || !session.workspaceDir) {
      return { status: session.status, items: [] };
    }

    const uri = pathToFileURL(resolveSafeChildPath(session.workspaceDir, input.filePath)).href;
    try {
      const raw = await session.client.request<
        RawLspCompletionItem[] | { items?: RawLspCompletionItem[] } | null
      >(
        'textDocument/completion',
        {
          textDocument: { uri },
          position: { line: input.line, character: input.character },
          context: input.triggerCharacter
            ? { triggerKind: 2, triggerCharacter: input.triggerCharacter }
            : { triggerKind: 1 },
        },
        2_500,
      );

      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
      const items: LspCompletionItem[] = list
        .filter((item): item is RawLspCompletionItem & { label: string } => typeof item.label === 'string')
        .slice(0, 80)
        .map((item) => ({
          label: item.label,
          kind: mapCompletionKind(item.kind),
          detail: item.detail?.trim() || undefined,
          documentation: extractMarkupText(item.documentation),
          insertText: item.insertText?.trim() || undefined,
          sortText: item.sortText,
          isSnippet: item.insertTextFormat === 2,
        }));

      return { status: session.status, items };
    } catch {
      return { status: session.status, items: [] };
    }
  }

  async hover(
    sessionId: string,
    input: LspPositionRequest,
  ): Promise<{ status: LspSessionStatus; contents: string | null }> {
    const session = this.getSessionOrThrow(sessionId);
    if (!session.editableFiles.has(input.filePath)) {
      throw new UnsafePathError(`File "${input.filePath}" is not editable for this LSP session`);
    }

    if (input.content !== undefined && session.files.get(input.filePath) !== input.content) {
      await this.applyDocumentUpdate(session, input.filePath, input.content);
    }

    if (session.status !== 'ready' || !session.client || !session.workspaceDir) {
      return { status: session.status, contents: null };
    }

    const uri = pathToFileURL(resolveSafeChildPath(session.workspaceDir, input.filePath)).href;
    try {
      const raw = await session.client.request<{ contents?: unknown } | null>(
        'textDocument/hover',
        {
          textDocument: { uri },
          position: { line: input.line, character: input.character },
        },
        1_500,
      );
      return {
        status: session.status,
        contents: formatHoverContents(raw?.contents),
      };
    } catch {
      return { status: session.status, contents: null };
    }
  }

  getDiagnostics(sessionId: string, filePath: string): { status: LspSessionStatus; diagnostics: LspDiagnostic[] } {
    const session = this.getSessionOrThrow(sessionId);
    if (!session.editableFiles.has(filePath)) {
      throw new UnsafePathError(`File "${filePath}" is not editable for this LSP session`);
    }
    return {
      status: session.status,
      diagnostics: session.diagnosticsByFile.get(filePath) ?? [],
    };
  }

  async closeSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    session.disposed = true;
    this.sessions.delete(sessionId);
    if (session.client) {
      await session.client.close();
      session.client = null;
    }
    if (session.workspaceDir) {
      await fs.rm(session.workspaceDir, { recursive: true, force: true });
      session.workspaceDir = null;
    }
  }

  async disposeAll(): Promise<void> {
    clearInterval(this.cleanupTimer);
    const ids = Array.from(this.sessions.keys());
    await Promise.all(ids.map((id) => this.closeSession(id)));
  }
}
