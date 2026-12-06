import fs from 'node:fs/promises';
import path from 'node:path';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { SourcesIndexSchema, type SourceEntry } from '../shared/course-schema.js';
import type {
  CreateSourceRequest,
  ExpansionJobSummary,
  NotebookOverview,
  NotebookSourceView,
  WeakConceptSummary,
} from '../shared/notebook-schema.js';
import { loadTrackDetail } from './course-loader.js';
import type { ProgressStore } from './db.js';
import { resolveSafeChildPath, UnsafePathError } from './security.js';

const MAX_PDF_BYTES = 10 * 1024 * 1024;

function slugifyTitle(raw: string): string {
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'source';
}

export function getTrackWeakConcepts(store: ProgressStore, trackId: string): WeakConceptSummary[] {
  const items = store.listReviewItemsByTrack(trackId);
  const byConcept = new Map<string, WeakConceptSummary>();

  for (const item of items) {
    const existing = byConcept.get(item.conceptTag);
    if (!existing) {
      byConcept.set(item.conceptTag, {
        conceptTag: item.conceptTag,
        missedCount: item.missedCount,
        dueAt: item.dueAt,
      });
    } else {
      existing.missedCount += item.missedCount;
      if (item.dueAt < existing.dueAt) existing.dueAt = item.dueAt;
    }
  }

  return Array.from(byConcept.values()).sort((a, b) => b.missedCount - a.missedCount);
}

export function buildExpansionPrompt(input: {
  trackId: string;
  goal: string;
  sources: SourceEntry[];
  weakConcepts: WeakConceptSummary[];
  stagingTrackDir: string;
}): string {
  const { trackId, goal, sources, weakConcepts, stagingTrackDir } = input;
  const sourceLines =
    sources.length > 0
      ? sources
          .map(
            (src) =>
              `- [${src.id}] (${src.kind}) ${src.title}${src.url ? ` — ${src.url}` : ''}${src.filePath ? ` (file: ${src.filePath})` : ''}`,
          )
          .join('\n')
      : '- (No specific Sources selected; rely on official Microsoft Learn / .NET / Azure documentation)';

  const weakLines =
    weakConcepts.length > 0
      ? weakConcepts.map((w) => `- ${w.conceptTag} (missed ${w.missedCount}x)`).join('\n')
      : '- None recorded yet';

  return [
    `Read and follow the repository skill at .agents/skills/course-author/SKILL.md and CONTEXT.md.`,
    ``,
    `Target Track: "${trackId}"`,
    `Staging Target Directory (WRITE ONLY INSIDE THIS DIRECTORY): ${stagingTrackDir}`,
    ``,
    `Learner Goal:`,
    goal,
    ``,
    `Notebook Sources to ingest and cite (use matching sourceIds in lesson.yaml):`,
    sourceLines,
    ``,
    `Spaced Review Weak Concepts to reinforce:`,
    weakLines,
    ``,
    `Requirements:`,
    `1. Update or add ready Units/Lessons inside ${stagingTrackDir} (including unit.yaml, track.yaml unitIds if adding a Unit, lesson.yaml, content.en.md, content.pt-br.md, reference.en.md, reference.pt-br.md with self-contained official-doc digests and copyable snippets so the learner never needs external links, and starter/solution/tests when coding or Bicep applies).`,
    `2. Ensure starter/ fails and solution/ passes all checks.`,
    `3. Keep canonical technical terms in English across both en and pt-br prose.`,
  ].join('\n');
}

export async function addNotebookSource(
  coursesDir: string,
  trackId: string,
  input: CreateSourceRequest,
): Promise<SourceEntry> {
  await loadTrackDetail(coursesDir, trackId);

  const sourcesDir = resolveSafeChildPath(coursesDir, trackId, 'sources');
  await fs.mkdir(sourcesDir, { recursive: true });

  const indexPath = path.join(sourcesDir, 'index.yaml');
  let existingSources: SourceEntry[] = [];
  try {
    const raw = await fs.readFile(indexPath, 'utf8');
    existingSources = SourcesIndexSchema.parse(parseYaml(raw) ?? {}).sources;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  const baseId = slugifyTitle(input.title);
  let id = baseId;
  let suffix = 2;
  const existingIds = new Set(existingSources.map((s) => s.id));
  while (existingIds.has(id)) {
    id = `${baseId}-${suffix}`;
    suffix += 1;
  }

  let fileName: string;
  if (input.kind === 'url') {
    fileName = `${id}.md`;
    const body = [
      `# ${input.title}`,
      ``,
      `- URL: ${input.url}`,
      input.notes ? `\n## Notes\n\n${input.notes.trim()}\n` : '',
    ].join('\n');
    const target = resolveSafeChildPath(sourcesDir, fileName);
    await fs.writeFile(target, body, 'utf8');
  } else if (input.kind === 'markdown') {
    fileName = `${id}.md`;
    const target = resolveSafeChildPath(sourcesDir, fileName);
    await fs.writeFile(target, `# ${input.title}\n\n${input.content.trim()}\n`, 'utf8');
  } else {
    const safeOriginal = path.basename(input.fileName).replace(/[^a-zA-Z0-9._-]/g, '-');
    if (!safeOriginal.toLowerCase().endsWith('.pdf')) {
      throw new UnsafePathError('Uploaded PDF filename must end with .pdf');
    }
    const buffer = Buffer.from(input.contentBase64, 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_PDF_BYTES) {
      throw new UnsafePathError('PDF payload is empty or exceeds 10MB limit');
    }
    fileName = `${id}.pdf`;
    const target = resolveSafeChildPath(sourcesDir, fileName);
    await fs.writeFile(target, buffer);
  }

  const entry: SourceEntry = {
    id,
    kind: input.kind,
    title: input.title.trim(),
    ...(input.kind === 'url' ? { url: input.url } : {}),
    filePath: `sources/${fileName}`,
    addedAt: new Date().toISOString(),
  };

  const nextIndex = { sources: [...existingSources, entry] };
  await fs.writeFile(indexPath, stringifyYaml(nextIndex), 'utf8');
  return entry;
}

export async function getNotebookOverview(
  coursesDir: string,
  store: ProgressStore,
  trackId: string,
  jobs: ExpansionJobSummary[],
): Promise<NotebookOverview> {
  const detail = await loadTrackDetail(coursesDir, trackId);
  const weakConcepts = getTrackWeakConcepts(store, trackId);

  const citations = new Map<string, string[]>();
  for (const unit of detail.units) {
    for (const lesson of unit.lessons) {
      for (const sourceId of lesson.sourceIds) {
        const list = citations.get(sourceId) ?? [];
        list.push(`${unit.id}/${lesson.id}`);
        citations.set(sourceId, list);
      }
    }
  }

  const sources: NotebookSourceView[] = detail.sources.map((src) => ({
    ...src,
    citedByLessons: citations.get(src.id) ?? [],
  }));

  const defaultPrompt = buildExpansionPrompt({
    trackId,
    goal: `Expand ${detail.manifest.title.en} using the latest Notebook Sources and address weak Spaced Review concepts.`,
    sources: detail.sources,
    weakConcepts,
    stagingTrackDir: `courses/${trackId}`,
  });

  return {
    trackId,
    sources,
    weakConcepts,
    defaultPrompt,
    jobs: jobs.filter((job) => job.trackId === trackId),
  };
}
