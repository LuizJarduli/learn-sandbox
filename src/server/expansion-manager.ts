import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  ExpandRoadmapRequest,
  ExpansionDiffFile,
  ExpansionJobSummary,
} from '../shared/notebook-schema.js';
import type { AzureExecFn } from './azure-runner.js';
import { CourseNotFoundError, loadTrackDetail } from './course-loader.js';
import { validateCoursesDir } from './course-validator.js';
import type { ProgressStore } from './db.js';
import { buildExpansionPrompt, getTrackWeakConcepts } from './notebook-service.js';
import { resolveSafeChildPath } from './security.js';

export interface ExpansionManagerConfig {
  coursesDir: string;
  draftsDir: string;
  agyBin?: string;
  azureExecFn?: AzureExecFn;
}

interface InternalJob extends ExpansionJobSummary {
  stagingRoot: string;
  stagingTrackDir: string;
  liveTrackDir: string;
  backupDir: string;
  child?: ChildProcess;
  timer?: ReturnType<typeof setTimeout>;
  cancelled?: boolean;
}

export function parseAgyStreamLine(rawLine: string): string | null {
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  try {
    const parsed = JSON.parse(trimmed) as {
      event?: string;
      init?: { model?: string };
      step_update?: { step_index?: number; step_type?: string; state?: string; text_delta?: string };
      result?: { status?: string; duration_seconds?: number; response?: string };
    };

    if (parsed.event === 'init') {
      return `[init] model=${parsed.init?.model ?? 'default'}`;
    }
    if (parsed.event === 'step_update' && parsed.step_update) {
      const { step_type: stepType = 'step', state = 'RUNNING', text_delta: delta } = parsed.step_update;
      const snippet = delta ? `: ${delta.trim().slice(0, 140)}` : '';
      return `[${stepType}] ${state}${snippet}`;
    }
    if (parsed.event === 'result' && parsed.result) {
      const secs = parsed.result.duration_seconds ? ` (${parsed.result.duration_seconds.toFixed(1)}s)` : '';
      return `[result] ${parsed.result.status ?? 'DONE'}${secs}`;
    }
  } catch {
    return trimmed;
  }

  return trimmed;
}

async function listRelativeFiles(dirPath: string, prefix = ''): Promise<Map<string, string>> {
  const results = new Map<string, string>();
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return results;
    throw error;
  }

  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const nested = await listRelativeFiles(full, rel);
      for (const [k, v] of nested) results.set(k, v);
    } else if (entry.isFile()) {
      const content = await fs.readFile(full, 'utf8');
      results.set(rel, content);
    }
  }
  return results;
}

async function computeTrackDiff(
  liveTrackDir: string,
  stagingTrackDir: string,
): Promise<ExpansionDiffFile[]> {
  const [liveFiles, stagedFiles] = await Promise.all([
    listRelativeFiles(liveTrackDir),
    listRelativeFiles(stagingTrackDir),
  ]);

  const diffFiles: ExpansionDiffFile[] = [];
  for (const [relPath, stagedContent] of stagedFiles.entries()) {
    const liveContent = liveFiles.get(relPath);
    if (liveContent === undefined) {
      const lines = stagedContent.split(/\r?\n/);
      diffFiles.push({
        relativePath: relPath,
        status: 'added',
        addedLines: lines.length,
        removedLines: 0,
        preview: lines.slice(0, 24).join('\n'),
      });
    } else if (liveContent !== stagedContent) {
      const oldLines = liveContent.split(/\r?\n/);
      const newLines = stagedContent.split(/\r?\n/);
      diffFiles.push({
        relativePath: relPath,
        status: 'modified',
        addedLines: Math.max(0, newLines.length - oldLines.length) || 1,
        removedLines: Math.max(0, oldLines.length - newLines.length),
        preview: newLines.slice(0, 24).join('\n'),
      });
    }
  }

  return diffFiles.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

function toPublicSummary(job: InternalJob): ExpansionJobSummary {
  return {
    id: job.id,
    trackId: job.trackId,
    status: job.status,
    goal: job.goal,
    model: job.model,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    logs: [...job.logs],
    agentPrompt: job.agentPrompt,
    diffFiles: [...job.diffFiles],
    validation: job.validation,
    error: job.error,
  };
}

export class ExpansionManager {
  private readonly coursesDir: string;
  private readonly draftsDir: string;
  private readonly agyBin: string;
  private readonly azureExecFn?: AzureExecFn;
  private readonly jobs = new Map<string, InternalJob>();
  private readonly emitter = new EventEmitter();

  constructor(config: ExpansionManagerConfig) {
    this.coursesDir = path.resolve(config.coursesDir);
    this.draftsDir = path.resolve(config.draftsDir);
    this.agyBin = config.agyBin ?? process.env.LEARN_SANDBOX_AGY_BIN ?? 'agy';
    this.azureExecFn = config.azureExecFn;
  }

  listJobs(): ExpansionJobSummary[] {
    return Array.from(this.jobs.values())
      .map(toPublicSummary)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  getJob(jobId: string): ExpansionJobSummary {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new CourseNotFoundError(`Expansion Draft job "${jobId}" was not found`);
    }
    return toPublicSummary(job);
  }

  subscribe(jobId: string, listener: (job: ExpansionJobSummary) => void): () => void {
    const channel = `job:${jobId}`;
    this.emitter.on(channel, listener);
    return () => {
      this.emitter.off(channel, listener);
    };
  }

  private emitUpdate(job: InternalJob): void {
    this.emitter.emit(`job:${job.id}`, toPublicSummary(job));
  }

  async startJob(
    trackId: string,
    request: ExpandRoadmapRequest,
    store: ProgressStore,
  ): Promise<ExpansionJobSummary> {
    const detail = await loadTrackDetail(this.coursesDir, trackId);
    const liveTrackDir = resolveSafeChildPath(this.coursesDir, trackId);
    const jobId = crypto.randomUUID().slice(0, 12);
    const jobRoot = resolveSafeChildPath(this.draftsDir, jobId);
    const stagingCoursesDir = path.join(jobRoot, 'courses');
    const stagingTrackDir = path.join(stagingCoursesDir, trackId);
    const backupDir = path.join(jobRoot, 'backup');

    await fs.mkdir(stagingCoursesDir, { recursive: true });
    await fs.cp(liveTrackDir, stagingTrackDir, { recursive: true });

    const selectedSources =
      request.sourceIds.length > 0
        ? detail.sources.filter((src) => request.sourceIds.includes(src.id))
        : detail.sources;
    const weakConcepts = getTrackWeakConcepts(store, trackId);

    const agentPrompt = buildExpansionPrompt({
      trackId,
      goal: request.goal,
      sources: selectedSources,
      weakConcepts,
      stagingTrackDir,
    });

    const job: InternalJob = {
      id: jobId,
      trackId,
      status: 'running',
      goal: request.goal,
      model: request.model ?? null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      logs: [`[staging] Prepared isolated workspace at ${stagingTrackDir}`],
      agentPrompt,
      diffFiles: [],
      validation: null,
      error: null,
      stagingRoot: jobRoot,
      stagingTrackDir,
      liveTrackDir,
      backupDir,
    };

    this.jobs.set(jobId, job);

    const args = [
      '-p',
      agentPrompt,
      '--output-format',
      'stream-json',
      '--mode',
      'accept-edits',
      '--print-timeout',
      `${request.timeoutSeconds}s`,
    ];
    if (request.model) {
      args.push('--model', request.model);
    }

    const repoRoot = path.resolve(this.coursesDir, '..');
    const child = spawn(this.agyBin, args, {
      cwd: repoRoot,
      shell: false,
      env: {
        ...process.env,
        LEARN_SANDBOX_STAGING_DIR: stagingTrackDir,
        LEARN_SANDBOX_TRACK_ID: trackId,
      },
    });
    job.child = child;

    job.timer = setTimeout(() => {
      if (job.status === 'running') {
        job.logs.push(`[timeout] Exceeded ${request.timeoutSeconds}s; terminating agy`);
        job.cancelled = true;
        child.kill('SIGTERM');
      }
    }, (request.timeoutSeconds + 5) * 1000);

    let lineBuffer = '';
    const ingestChunk = (chunk: Buffer) => {
      lineBuffer += chunk.toString('utf8');
      const parts = lineBuffer.split(/\r?\n/);
      lineBuffer = parts.pop() ?? '';
      for (const line of parts) {
        const formatted = parseAgyStreamLine(line);
        if (formatted) {
          job.logs.push(formatted);
          if (job.logs.length > 250) job.logs.shift();
          this.emitUpdate(job);
        }
      }
    };

    child.stdout?.on('data', ingestChunk);
    child.stderr?.on('data', ingestChunk);

    child.on('error', (err) => {
      if (job.timer) clearTimeout(job.timer);
      job.status = 'error';
      job.finishedAt = new Date().toISOString();
      job.error = `Failed to spawn "${this.agyBin}": ${err.message}`;
      job.logs.push(`[error] ${job.error}`);
      this.emitUpdate(job);
    });

    child.on('close', (code) => {
      if (job.timer) clearTimeout(job.timer);
      if (lineBuffer.trim()) {
        const trailing = parseAgyStreamLine(lineBuffer);
        if (trailing) job.logs.push(trailing);
        lineBuffer = '';
      }

      if (job.cancelled) {
        job.status = 'cancelled';
        job.finishedAt = new Date().toISOString();
        job.logs.push('[cancelled] Expansion job cancelled by user or timeout');
        this.emitUpdate(job);
        return;
      }

      if (code !== 0) {
        job.status = 'error';
        job.finishedAt = new Date().toISOString();
        job.error = `agy exited with code ${code ?? 'unknown'}`;
        job.logs.push(`[error] ${job.error}`);
        this.emitUpdate(job);
        return;
      }

      void this.validateDraft(job, stagingCoursesDir);
    });

    return toPublicSummary(job);
  }

  private async validateDraft(job: InternalJob, stagingCoursesDir: string): Promise<void> {
    job.status = 'validating';
    job.logs.push('[validate] Running schema, bilingual, and exercise checks on Expansion Draft...');
    this.emitUpdate(job);

    try {
      const [diffFiles, validation] = await Promise.all([
        computeTrackDiff(job.liveTrackDir, job.stagingTrackDir),
        validateCoursesDir(stagingCoursesDir, {
          trackIdFilter: job.trackId,
          azureExecFn: this.azureExecFn,
        }),
      ]);

      job.diffFiles = diffFiles;
      job.validation = validation;
      job.finishedAt = new Date().toISOString();
      job.status = validation.valid ? 'ready_for_review' : 'validation_failed';
      job.logs.push(
        validation.valid
          ? `[ready] Validation passed (${validation.checks.length} checks, ${diffFiles.length} changed files)`
          : `[failed] Validation failed: ${validation.errors.join('; ')}`,
      );
    } catch (err) {
      job.finishedAt = new Date().toISOString();
      job.status = 'error';
      job.error = err instanceof Error ? err.message : String(err);
      job.logs.push(`[error] ${job.error}`);
    }

    this.emitUpdate(job);
  }

  cancelJob(jobId: string): ExpansionJobSummary {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new CourseNotFoundError(`Expansion Draft job "${jobId}" was not found`);
    }
    if (job.status === 'running' && job.child) {
      job.cancelled = true;
      job.child.kill('SIGTERM');
    }
    return toPublicSummary(job);
  }

  async applyJob(jobId: string): Promise<ExpansionJobSummary> {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new CourseNotFoundError(`Expansion Draft job "${jobId}" was not found`);
    }
    if (job.status !== 'ready_for_review') {
      throw new Error(`Cannot apply job "${jobId}" with status "${job.status}"`);
    }

    const stagedFiles = await listRelativeFiles(job.stagingTrackDir);
    for (const relPath of stagedFiles.keys()) {
      resolveSafeChildPath(job.liveTrackDir, relPath);
    }

    await fs.rm(job.backupDir, { recursive: true, force: true });
    await fs.cp(job.liveTrackDir, job.backupDir, { recursive: true });
    await fs.cp(job.stagingTrackDir, job.liveTrackDir, { recursive: true, force: true });

    job.status = 'applied';
    job.logs.push('[applied] Expansion Draft merged into live track');
    this.emitUpdate(job);
    return toPublicSummary(job);
  }

  async rollbackJob(jobId: string): Promise<ExpansionJobSummary> {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new CourseNotFoundError(`Expansion Draft job "${jobId}" was not found`);
    }

    if (job.status === 'applied') {
      await fs.rm(job.liveTrackDir, { recursive: true, force: true });
      await fs.cp(job.backupDir, job.liveTrackDir, { recursive: true });
    }

    await fs.rm(job.stagingRoot, { recursive: true, force: true });
    job.status = 'rolled_back';
    job.logs.push('[rolled_back] Reverted draft and cleaned staging workspace');
    this.emitUpdate(job);
    return toPublicSummary(job);
  }
}
