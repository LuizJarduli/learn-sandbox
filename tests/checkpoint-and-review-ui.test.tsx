// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/web/App.js';

const MOCK_TRACKS = {
  tracks: [
    {
      manifest: {
        id: 'azure',
        order: 2,
        title: { en: 'Azure Cloud & Architecture Track', 'pt-br': 'Trilha Azure Cloud & Arquitetura' },
        subtitle: { en: 'AZ-900 to AZ-305', 'pt-br': 'AZ-900 até AZ-305' },
        tiers: [
          {
            id: 'foundations',
            order: 1,
            certification: 'AZ-900',
            title: { en: 'Foundations', 'pt-br': 'Fundações' },
            summary: { en: 'Security', 'pt-br': 'Segurança' },
          },
        ],
        unitIds: ['01-cloud-security-foundations'],
      },
      unitCount: 1,
      readyUnitCount: 1,
      readyLessonCount: 1,
      sourceCount: 0,
    },
  ],
};

const AZURE_DETAIL = {
  manifest: MOCK_TRACKS.tracks[0]!.manifest,
  sources: [],
  units: [
    {
      id: '01-cloud-security-foundations',
      trackId: 'azure',
      order: 1,
      tier: 'foundations',
      status: 'ready',
      certification: 'AZ-900',
      title: { en: 'Cloud & Security Foundations', 'pt-br': 'Fundações' },
      summary: { en: 'RBAC', 'pt-br': 'RBAC' },
      lessons: [],
      checkpoint: {
        id: '06-checkpoint-cloud-security',
        passThreshold: 80,
        estimatedMinutes: 12,
        title: { en: 'Checkpoint Exam', 'pt-br': 'Checkpoint Exam' },
        summary: { en: 'Pass >=80%', 'pt-br': 'Nota >=80%' },
      },
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CheckpointExamPage & SpacedReviewPage', () => {
  it('submits a Checkpoint Exam and passes with unlocked roadmap CTA', async () => {
    window.history.pushState({}, '', '/tracks/azure/units/01-cloud-security-foundations/exam');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === '/api/tracks') return new Response(JSON.stringify(MOCK_TRACKS), { status: 200 });
      if (url === '/api/tracks/azure') return new Response(JSON.stringify(AZURE_DETAIL), { status: 200 });
      if (url === '/api/health/tools') {
        return new Response(JSON.stringify({ checkedAt: '2026-11-29T18:00:00Z', tools: [] }), { status: 200 });
      }
      if (url === '/api/progress') {
        return new Response(
          JSON.stringify({
            preferences: { locale: 'en', theme: 'darcula', activeTrackId: 'azure', dailyGoalMinutes: 15 },
            streakDays: 1,
            todayMinutes: 5,
            dueReviewCount: 1,
            completedLessonKeys: [],
            unlockedUnitKeys: [],
            lessonProgress: [],
          }),
          { status: 200 },
        );
      }
      if (url === '/api/exams/azure/01-cloud-security-foundations') {
        return new Response(
          JSON.stringify({
            manifest: {
              id: '06-checkpoint-cloud-security',
              trackId: 'azure',
              unitId: '01-cloud-security-foundations',
              passThreshold: 80,
              estimatedMinutes: 12,
              title: { en: 'Checkpoint Exam: Cloud & Security', 'pt-br': 'Checkpoint Exam' },
              summary: { en: 'Prove mastery', 'pt-br': 'Comprove' },
              questions: [
                {
                  id: 'q1',
                  prompt: { en: 'Pick role', 'pt-br': 'Escolha role' },
                  options: [
                    { id: 'a', label: { en: 'Storage Blob Data Reader', 'pt-br': 'Storage Blob Data Reader' } },
                    { id: 'b', label: { en: 'Contributor', 'pt-br': 'Contributor' } },
                  ],
                  correctOptionId: 'a',
                  explanation: { en: 'Data plane role needed.', 'pt-br': 'Role de data plane.' },
                  conceptTag: 'rbac',
                },
                {
                  id: 'q2',
                  prompt: { en: 'Pick lock', 'pt-br': 'Escolha lock' },
                  options: [
                    { id: 'x', label: { en: 'CanNotDelete', 'pt-br': 'CanNotDelete' } },
                    { id: 'y', label: { en: 'ReadOnly', 'pt-br': 'ReadOnly' } },
                  ],
                  correctOptionId: 'x',
                  explanation: { en: 'Allows updates.', 'pt-br': 'Permite updates.' },
                  conceptTag: 'locks',
                },
              ],
              liveChallenge: {
                kind: 'azure-bicep',
                prompt: { en: 'Harden main.bicep', 'pt-br': 'Proteja main.bicep' },
                azureBicep: {
                  editableFiles: ['main.bicep'],
                  entryFile: 'main.bicep',
                  assertions: [],
                },
              },
            },
            starterFiles: { 'main.bicep': 'starter' },
            solutionFiles: { 'main.bicep': 'solution' },
          }),
          { status: 200 },
        );
      }
      if (url === '/api/exams/azure/01-cloud-security-foundations/submit' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            result: {
              passed: true,
              score: 100,
              passThreshold: 80,
              scenarioCorrect: 2,
              scenarioTotal: 2,
              liveChallengePassed: true,
              liveChallengeKind: 'azure-bicep',
              liveChallengeResult: {
                passed: true,
                bicepCliAvailable: false,
                bicepCompiled: null,
                bicepDiagnostics: [],
                durationMs: 22,
                assertionResults: [],
                setupHint: 'az bicep install',
              },
              questionResults: [
                {
                  questionId: 'q1',
                  correct: true,
                  selectedOptionId: 'a',
                  correctOptionId: 'a',
                  explanation: { en: 'Data plane role needed.', 'pt-br': 'Role de data plane.' },
                  conceptTag: 'rbac',
                },
                {
                  questionId: 'q2',
                  correct: true,
                  selectedOptionId: 'x',
                  correctOptionId: 'x',
                  explanation: { en: 'Allows updates.', 'pt-br': 'Permite updates.' },
                  conceptTag: 'locks',
                },
              ],
              unlockedUnitId: '02-compute-messaging-observability',
              queuedReviewCount: 0,
            },
            overview: {},
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ error: `Unhandled ${url}` }), { status: 404 });
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Checkpoint Exam: Cloud & Security' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('Storage Blob Data Reader'));
    fireEvent.click(screen.getByLabelText('CanNotDelete'));
    fireEvent.click(screen.getByRole('button', { name: 'Reveal Solution' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Checkpoint Exam' }));

    await waitFor(() => {
      expect(screen.getByText('Checkpoint Exam Passed — Next Unit Unlocked')).toBeInTheDocument();
    });
  });

  it('answers a due Spaced Review item and displays the next review interval', async () => {
    window.history.pushState({}, '', '/review');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === '/api/tracks') return new Response(JSON.stringify(MOCK_TRACKS), { status: 200 });
      if (url === '/api/tracks/azure') return new Response(JSON.stringify(AZURE_DETAIL), { status: 200 });
      if (url === '/api/health/tools') {
        return new Response(JSON.stringify({ checkedAt: '2026-11-29T18:00:00Z', tools: [] }), { status: 200 });
      }
      if (url === '/api/progress') {
        return new Response(
          JSON.stringify({
            preferences: { locale: 'en', theme: 'darcula', activeTrackId: 'azure', dailyGoalMinutes: 15 },
            streakDays: 1,
            todayMinutes: 5,
            dueReviewCount: 1,
            completedLessonKeys: [],
            unlockedUnitKeys: [],
            lessonProgress: [],
          }),
          { status: 200 },
        );
      }
      if (url === '/api/review/due') {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'azure:01:exam:q1',
                trackId: 'azure',
                unitId: '01-cloud-security-foundations',
                lessonId: 'exam',
                conceptTag: 'rbac',
                intervalDays: 0,
                dueAt: '2026-11-29T18:00:00Z',
                missedCount: 1,
                question: {
                  id: 'q1',
                  prompt: { en: 'Which role reads blobs?', 'pt-br': 'Qual role lê blobs?' },
                  options: [
                    { id: 'a', label: { en: 'Storage Blob Data Reader', 'pt-br': 'Storage Blob Data Reader' } },
                    { id: 'b', label: { en: 'Contributor', 'pt-br': 'Contributor' } },
                  ],
                  correctOptionId: 'a',
                  explanation: { en: 'Data plane access.', 'pt-br': 'Acesso data plane.' },
                  conceptTag: 'rbac',
                },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url === '/api/review/azure%3A01%3Aexam%3Aq1/answer' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            correct: true,
            correctOptionId: 'a',
            explanation: { en: 'Data plane access.', 'pt-br': 'Acesso data plane.' },
            nextIntervalDays: 1,
            overview: {},
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ error: `Unhandled ${url}` }), { status: 404 });
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Which role reads blobs?' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText('Storage Blob Data Reader'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit Answer' }));

    await waitFor(() => {
      expect(screen.getByText('Locked in!')).toBeInTheDocument();
    });
    expect(screen.getByText(/Next review in: 1d/i)).toBeInTheDocument();
  });
});
