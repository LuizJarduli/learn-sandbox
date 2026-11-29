import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app.js';
import { ProgressStore } from '../src/server/db.js';
import { parseAgyStreamLine } from '../src/server/expansion-manager.js';

const tempDirs: string[] = [];

async function makeTempFixtureEnv(fakeAgyScript: string) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'learn-sandbox-nb-'));
  tempDirs.push(dir);

  const coursesDir = path.join(dir, 'courses');
  const draftsDir = path.join(dir, 'drafts');
  const trackDir = path.join(coursesDir, 'azure');
  const unitDir = path.join(trackDir, 'units', '01-cloud-security-foundations');
  const lessonDir = path.join(unitDir, 'lessons', '01-base-scenario');

  await fs.mkdir(path.join(trackDir, 'sources'), { recursive: true });
  await fs.mkdir(lessonDir, { recursive: true });
  await fs.writeFile(path.join(trackDir, 'sources', 'index.yaml'), 'sources: []\n', 'utf8');

  await fs.writeFile(
    path.join(trackDir, 'track.yaml'),
    `id: azure
order: 1
title: { en: "Azure", pt-br: "Azure" }
subtitle: { en: "Sub", pt-br: "Sub" }
tiers:
  - id: foundations
    order: 1
    title: { en: "Foundations", pt-br: "Fundações" }
    summary: { en: "Summary", pt-br: "Resumo" }
unitIds:
  - 01-cloud-security-foundations
`,
    'utf8',
  );

  await fs.writeFile(
    path.join(unitDir, 'unit.yaml'),
    `id: 01-cloud-security-foundations
trackId: azure
order: 1
tier: foundations
status: ready
title: { en: "Unit 1", pt-br: "Unit 1" }
summary: { en: "Summary", pt-br: "Resumo" }
lessons:
  - id: 01-base-scenario
    order: 1
    kind: lesson
    exerciseKind: scenario
    estimatedMinutes: 5
    title: { en: "Base", pt-br: "Base" }
    summary: { en: "Base", pt-br: "Base" }
    docUrls: ["https://learn.microsoft.com/en-us/azure/"]
    sourceIds: []
`,
    'utf8',
  );

  await fs.writeFile(
    path.join(lessonDir, 'lesson.yaml'),
    `id: 01-base-scenario
unitId: 01-cloud-security-foundations
trackId: azure
kind: lesson
exerciseKind: scenario
title: { en: "Base", pt-br: "Base" }
summary: { en: "Base", pt-br: "Base" }
estimatedMinutes: 5
docLinks:
  - title: { en: "Docs", pt-br: "Docs" }
    url: https://learn.microsoft.com/en-us/azure/
scenario:
  questions:
    - id: q1
      prompt: { en: "Q?", pt-br: "P?" }
      options:
        - id: a
          label: { en: "A", pt-br: "A" }
        - id: b
          label: { en: "B", pt-br: "B" }
      correctOptionId: a
      explanation: { en: "A", pt-br: "A" }
      conceptTag: rbac
`,
    'utf8',
  );
  await fs.writeFile(path.join(lessonDir, 'content.en.md'), '# Base\n', 'utf8');
  await fs.writeFile(path.join(lessonDir, 'content.pt-br.md'), '# Base\n', 'utf8');

  const agyPath = path.join(dir, 'fake-agy.mjs');
  await fs.writeFile(agyPath, fakeAgyScript, { mode: 0o755 });

  const store = new ProgressStore(path.join(dir, 'progress.db'));
  const app = createApp({ coursesDir, store, draftsDir, agyBin: agyPath });
  return { app, store, coursesDir, unitDir };
}

async function waitForJobTerminal(
  app: ReturnType<typeof createApp>,
  jobId: string,
): Promise<{ status: string; diffFiles: Array<{ relativePath: string }>; validation: { valid: boolean } | null }> {
  for (let i = 0; i < 60; i += 1) {
    const res = await app.request(`/api/notebook/jobs/${jobId}`);
    const data = (await res.json()) as {
      job: { status: string; diffFiles: Array<{ relativePath: string }>; validation: { valid: boolean } | null };
    };
    if (
      data.job.status !== 'running' &&
      data.job.status !== 'validating'
    ) {
      return data.job;
    }
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw new Error('Timed out waiting for fake agy job');
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('Notebook Sources & agy Expansion Draft pipeline', () => {
  it('parses real agy stream-json NDJSON lines cleanly', () => {
    expect(parseAgyStreamLine('{"event":"init","init":{"model":"gemini-3.8-flash-low"}}')).toBe(
      '[init] model=gemini-3.8-flash-low',
    );
    expect(
      parseAgyStreamLine(
        '{"event":"step_update","step_update":{"step_type":"agent_response","state":"DONE","text_delta":"ok"}}',
      ),
    ).toBe('[agent_response] DONE: ok');
    expect(
      parseAgyStreamLine('{"event":"result","result":{"status":"SUCCESS","duration_seconds":2.5}}'),
    ).toBe('[result] SUCCESS (2.5s)');
  });

  it('adds URL, Markdown, and PDF Sources and validates Expansion Draft before Apply and Rollback', async () => {
    const validScript = `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const staging = process.env.LEARN_SANDBOX_STAGING_DIR;
const unitDir = path.join(staging, 'units', '01-cloud-security-foundations');
const lessonDir = path.join(unitDir, 'lessons', '02-generated-drill');
fs.mkdirSync(lessonDir, { recursive: true });
fs.writeFileSync(path.join(lessonDir, 'content.en.md'), '# Generated Lesson\\n', 'utf8');
fs.writeFileSync(path.join(lessonDir, 'content.pt-br.md'), '# Lesson Gerada\\n', 'utf8');
fs.writeFileSync(path.join(lessonDir, 'lesson.yaml'), \`id: 02-generated-drill
unitId: 01-cloud-security-foundations
trackId: azure
kind: lesson
exerciseKind: scenario
title: { en: "Generated", pt-br: "Gerada" }
summary: { en: "From source", pt-br: "Da fonte" }
estimatedMinutes: 6
docLinks:
  - title: { en: "MS Docs", pt-br: "MS Docs" }
    url: https://learn.microsoft.com/en-us/azure/
sourceIds: ["azure-notes"]
scenario:
  questions:
    - id: q-gen
      prompt: { en: "Gen?", pt-br: "Ger?" }
      options:
        - id: y
          label: { en: "Yes", pt-br: "Sim" }
        - id: n
          label: { en: "No", pt-br: "Não" }
      correctOptionId: y
      explanation: { en: "Yes", pt-br: "Sim" }
      conceptTag: rbac
\`, 'utf8');
const unitYaml = fs.readFileSync(path.join(unitDir, 'unit.yaml'), 'utf8') + \`  - id: 02-generated-drill
    order: 2
    kind: lesson
    exerciseKind: scenario
    estimatedMinutes: 6
    title: { en: "Generated", pt-br: "Gerada" }
    summary: { en: "From source", pt-br: "Da fonte" }
    docUrls: ["https://learn.microsoft.com/en-us/azure/"]
    sourceIds: ["azure-notes"]
\`;
fs.writeFileSync(path.join(unitDir, 'unit.yaml'), unitYaml, 'utf8');
console.log(JSON.stringify({ event: 'init', init: { model: 'fake-agy' } }));
console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', duration_seconds: 0.1 } }));
`;

    const { app, store, unitDir } = await makeTempFixtureEnv(validScript);

    const urlRes = await app.request('/api/notebook/azure/sources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'url', title: 'Azure Docs', url: 'https://learn.microsoft.com/en-us/azure/' }),
    });
    expect(urlRes.status).toBe(201);

    const mdRes = await app.request('/api/notebook/azure/sources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'markdown', title: 'Azure Notes', content: 'Use Managed Identity.' }),
    });
    expect(mdRes.status).toBe(201);

    const pdfRes = await app.request('/api/notebook/azure/sources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'pdf',
        title: 'Exam Guide',
        fileName: 'az305.pdf',
        contentBase64: Buffer.from('%PDF-1.4 stub').toString('base64'),
      }),
    });
    expect(pdfRes.status).toBe(201);

    const expandRes = await app.request('/api/notebook/azure/expand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal: 'Add a scenario lesson from Azure Notes', sourceIds: ['azure-notes'] }),
    });
    expect(expandRes.status).toBe(202);
    const { job } = (await expandRes.json()) as { job: { id: string } };

    const finished = await waitForJobTerminal(app, job.id);
    expect(finished.status).toBe('ready_for_review');
    expect(finished.validation?.valid).toBe(true);
    expect(finished.diffFiles.some((f) => f.relativePath.includes('02-generated-drill'))).toBe(true);

    const applyRes = await app.request(`/api/notebook/jobs/${job.id}/apply`, { method: 'POST' });
    expect(applyRes.status).toBe(200);
    await expect(
      fs.access(path.join(unitDir, 'lessons', '02-generated-drill', 'lesson.yaml')),
    ).resolves.toBeUndefined();

    const rollbackRes = await app.request(`/api/notebook/jobs/${job.id}/rollback`, { method: 'POST' });
    expect(rollbackRes.status).toBe(200);
    await expect(
      fs.access(path.join(unitDir, 'lessons', '02-generated-drill', 'lesson.yaml')),
    ).rejects.toThrow();

    store.close();
  });

  it('blocks applying an Expansion Draft when automated validation fails and supports job cancellation', async () => {
    const brokenScript = `#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const staging = process.env.LEARN_SANDBOX_STAGING_DIR;
fs.writeFileSync(path.join(staging, 'track.yaml'), 'id: azure\\norder: -1\\n', 'utf8');
console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', duration_seconds: 0.1 } }));
`;

    const { app, store } = await makeTempFixtureEnv(brokenScript);
    const expandRes = await app.request('/api/notebook/azure/expand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal: 'Break track manifest on purpose' }),
    });
    const { job } = (await expandRes.json()) as { job: { id: string } };
    const finished = await waitForJobTerminal(app, job.id);

    expect(finished.status).toBe('validation_failed');
    expect(finished.validation?.valid).toBe(false);

    const applyRes = await app.request(`/api/notebook/jobs/${job.id}/apply`, { method: 'POST' });
    expect(applyRes.status).toBe(400);
    store.close();

    const slowScript = `#!/usr/bin/env node
setTimeout(() => {}, 10000);
`;
    const slowEnv = await makeTempFixtureEnv(slowScript);
    const slowExpand = await slowEnv.app.request('/api/notebook/azure/expand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal: 'Long running task to cancel' }),
    });
    const slowData = (await slowExpand.json()) as { job: { id: string } };

    const cancelRes = await slowEnv.app.request(`/api/notebook/jobs/${slowData.job.id}/cancel`, {
      method: 'POST',
    });
    expect(cancelRes.status).toBe(200);
    const cancelled = await waitForJobTerminal(slowEnv.app, slowData.job.id);
    expect(cancelled.status).toBe('cancelled');
    slowEnv.store.close();
  });
});
