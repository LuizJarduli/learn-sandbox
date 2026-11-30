import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';

let tempRoot: string;
let apiProc: ChildProcess;
let webProc: ChildProcess;

async function waitForHttp(url: string, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return;
    } catch {
      // Server still booting.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

test.beforeAll(async () => {
  const repoRoot = process.cwd();
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'learn-sandbox-e2e-'));
  const coursesCopy = path.join(tempRoot, 'courses');
  await fs.cp(path.join(repoRoot, 'courses'), coursesCopy, { recursive: true });

  const fakeAgy = path.join(repoRoot, 'e2e', 'fake-agy.mjs');
  await fs.chmod(fakeAgy, 0o755);

  apiProc = spawn('npx', ['tsx', 'src/server/index.ts'], {
    cwd: repoRoot,
    env: {
      ...process.env,
      PORT: '4329',
      LEARN_SANDBOX_COURSES_DIR: coursesCopy,
      LEARN_SANDBOX_DB_PATH: path.join(tempRoot, 'progress.db'),
      LEARN_SANDBOX_DRAFTS_DIR: path.join(tempRoot, 'drafts'),
      LEARN_SANDBOX_AGY_BIN: fakeAgy,
    },
    stdio: 'pipe',
  });

  webProc = spawn('npx', ['vite', '--port', '5179', '--strictPort', '--bypass-lock'], {
    cwd: repoRoot,
    env: {
      ...process.env,
      VITE_PORT: '5179',
      VITE_API_PORT: '4329',
    },
    stdio: 'pipe',
  });

  await waitForHttp('http://127.0.0.1:4329/api/health/tools');
  await waitForHttp('http://127.0.0.1:5179/');
});

test.afterAll(async () => {
  apiProc?.kill('SIGTERM');
  webProc?.kill('SIGTERM');
  if (tempRoot) {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

test('full end-to-end learner and Notebook expansion journey', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '.NET Engineering Track' })).toBeVisible();

  await page.getByRole('button', { name: 'Toggle language' }).click();
  await expect(page.getByRole('heading', { name: 'Trilha de Engenharia .NET' })).toBeVisible();
  await page.getByRole('button', { name: 'Toggle language' }).click();

  await page.goto('/tracks/dotnet/units/01-csharp-mental-model/lessons/02-value-reference-nullable-types');
  await expect(page.getByRole('button', { name: 'Run Tests' })).toBeVisible();
  await page.getByRole('button', { name: 'Run Tests' }).click();
  await expect(page.getByText('Build or test check failed')).toBeVisible({ timeout: 25_000 });

  await page.getByRole('button', { name: 'Reveal Solution' }).click();
  await page.getByRole('button', { name: 'Run Tests' }).click();
  await expect(page.getByText('All tests passed')).toBeVisible({ timeout: 25_000 });

  await page.goto('/tracks/azure/units/01-cloud-security-foundations/lessons/04-storage-accounts-tiers-bicep');
  await page.getByRole('button', { name: 'Run Bicep Checks' }).click();
  await expect(page.getByText('Azure template checks failed')).toBeVisible();
  await page.getByRole('button', { name: 'Reveal Solution' }).click();
  await page.getByRole('button', { name: 'Run Bicep Checks' }).click();
  await expect(page.getByText('All Azure security & architecture checks passed')).toBeVisible();

  await page.goto('/tracks/azure/units/01-cloud-security-foundations/exam');
  await page.getByText('Managed Identity always requires Subscription `Owner`').click();
  await page.getByText('`ReadOnly`').click();
  await page.getByText('Attaching a Public IP to the Private Endpoint').click();
  await page.getByRole('button', { name: 'Submit Checkpoint Exam' }).click();
  await expect(page.getByText('Threshold not met')).toBeVisible();

  await page.goto('/review');
  await expect(page.getByText('1 / 3')).toBeVisible();
  await page.getByText('`Contributor` grants control-plane management rights only', { exact: false }).click();
  await page.getByRole('button', { name: 'Submit Answer' }).click();
  await expect(page.getByText('Locked in!')).toBeVisible();

  await page.goto('/tracks/azure/units/01-cloud-security-foundations/exam');
  await page.getByText('`Contributor` grants control-plane management rights only', { exact: false }).click();
  await page.getByText('`CanNotDelete`').click();
  await page.getByText('Linking a Private DNS Zone', { exact: false }).click();
  await page.getByRole('button', { name: 'Reveal Solution' }).click();
  await page.getByRole('button', { name: 'Submit Checkpoint Exam' }).click();
  await expect(page.getByText('Checkpoint Exam Passed — Next Unit Unlocked')).toBeVisible();

  await page.goto('/tracks/azure/notebook');
  await page.getByPlaceholder(/Source title/i).fill('RBAC Deep Dive Notes');
  await page.getByPlaceholder(/https:\/\/learn\.microsoft\.com/i).fill('https://learn.microsoft.com/en-us/azure/role-based-access-control/');
  await page.getByRole('button', { name: 'Save Source' }).click();
  await expect(page.getByText('RBAC Deep Dive Notes')).toBeVisible();

  await page.getByLabel('Expansion Goal').fill('Add a new RBAC drill lesson from RBAC Deep Dive Notes');
  await page.getByRole('button', { name: 'Expand Roadmap' }).click();
  await expect(page.getByText('ready_for_review')).toBeVisible({ timeout: 45_000 });
  await expect(
    page.getByText('units/01-cloud-security-foundations/lessons/06-notebook-generated-drill/lesson.yaml'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Approve & Apply' }).click();
  await expect(page.getByText('applied', { exact: true })).toBeVisible();
});
