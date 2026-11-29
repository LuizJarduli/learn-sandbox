// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/web/App.js';

const MOCK_TRACKS = {
  tracks: [
    {
      manifest: {
        id: 'dotnet',
        order: 1,
        title: { en: '.NET Engineering Track', 'pt-br': 'Trilha .NET' },
        subtitle: { en: 'Sub', 'pt-br': 'Sub' },
        tiers: [
          {
            id: 'foundations',
            order: 1,
            title: { en: 'Foundations', 'pt-br': 'Fundações' },
            summary: { en: 'Core', 'pt-br': 'Base' },
          },
        ],
        unitIds: ['01-csharp-mental-model'],
      },
      unitCount: 1,
      readyUnitCount: 1,
      readyLessonCount: 1,
      sourceCount: 1,
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('NotebookPage', () => {
  it('saves a new Source, runs Expansion Draft, and approves apply cleanly', async () => {
    window.history.pushState({}, '', '/tracks/dotnet/notebook');
    let sources = [
      {
        id: 'ms-docs',
        kind: 'url',
        title: 'EF Core Docs',
        url: 'https://learn.microsoft.com/en-us/ef/core/',
        filePath: 'sources/ms-docs.md',
        addedAt: '2026-11-29T18:00:00Z',
        citedByLessons: [],
      },
    ];
    let jobs = [
      {
        id: 'job-1',
        trackId: 'dotnet',
        status: 'ready_for_review',
        goal: 'Add EF Core AsNoTracking lesson',
        model: null,
        startedAt: '2026-11-29T18:00:00Z',
        finishedAt: '2026-11-29T18:01:00Z',
        logs: ['[ready] Validation passed'],
        agentPrompt: 'Read .agents/skills/course-author/SKILL.md',
        diffFiles: [
          {
            relativePath: 'units/03-ef-core-performance/unit.yaml',
            status: 'modified',
            addedLines: 12,
            removedLines: 1,
            preview: 'status: ready',
          },
        ],
        validation: {
          valid: true,
          checkedUnits: 3,
          checkedLessons: 11,
          errors: [],
          checks: [
            {
              label: 'dotnet/03-ef-core-performance/01-as-no-tracking',
              kind: 'dotnet',
              passed: true,
              detail: 'starter failed, solution passed',
            },
          ],
        },
        error: null,
      },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === '/api/tracks') return new Response(JSON.stringify(MOCK_TRACKS), { status: 200 });
      if (url === '/api/tracks/dotnet') {
        return new Response(
          JSON.stringify({ manifest: MOCK_TRACKS.tracks[0]!.manifest, units: [], sources }),
          { status: 200 },
        );
      }
      if (url === '/api/health/tools') {
        return new Response(JSON.stringify({ checkedAt: '2026-11-29T18:00:00Z', tools: [] }), { status: 200 });
      }
      if (url === '/api/progress') {
        return new Response(
          JSON.stringify({
            preferences: { locale: 'en', theme: 'darcula', activeTrackId: 'dotnet', dailyGoalMinutes: 15 },
            streakDays: 0,
            todayMinutes: 0,
            dueReviewCount: 0,
            completedLessonKeys: [],
            unlockedUnitKeys: [],
            lessonProgress: [],
          }),
          { status: 200 },
        );
      }
      if (url === '/api/progress/preferences' && init?.method === 'PUT') {
        return new Response(
          JSON.stringify({
            preferences: { locale: 'en', theme: 'darcula', activeTrackId: 'dotnet', dailyGoalMinutes: 15 },
          }),
          { status: 200 },
        );
      }
      if (url === '/api/notebook/dotnet') {
        return new Response(
          JSON.stringify({
            trackId: 'dotnet',
            sources,
            weakConcepts: [{ conceptTag: 'linq-deferred-execution', missedCount: 2, dueAt: '2026-11-29T18:00:00Z' }],
            defaultPrompt: 'Read .agents/skills/course-author/SKILL.md',
            jobs,
          }),
          { status: 200 },
        );
      }
      if (url === '/api/notebook/dotnet/sources' && init?.method === 'POST') {
        const payload = JSON.parse(String(init.body ?? '{}')) as { title: string; url: string };
        sources = [
          ...sources,
          {
            id: 'new-doc',
            kind: 'url',
            title: payload.title,
            url: payload.url,
            filePath: 'sources/new-doc.md',
            addedAt: '2026-11-29T18:05:00Z',
            citedByLessons: [],
          },
        ];
        return new Response(JSON.stringify({ source: sources[1] }), { status: 201 });
      }
      if (url === '/api/notebook/jobs/job-1/apply' && init?.method === 'POST') {
        jobs = [{ ...jobs[0]!, status: 'applied' }];
        return new Response(JSON.stringify({ job: jobs[0] }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: `Unhandled ${url}` }), { status: 404 });
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('EF Core Docs')).toBeInTheDocument();
    });

    expect(screen.getByText(/linq-deferred-execution/i)).toBeInTheDocument();
    expect(screen.getByText('ready_for_review')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Source title/i), {
      target: { value: 'Dapper Notes' },
    });
    fireEvent.change(screen.getByPlaceholderText(/https:\/\/learn\.microsoft\.com/i), {
      target: { value: 'https://learn.microsoft.com/en-us/dotnet/' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Source' }));

    await waitFor(() => {
      expect(screen.getByText('Dapper Notes')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Approve & Apply' }));
    await waitFor(() => {
      expect(screen.getByText('applied')).toBeInTheDocument();
    });
  });
});
