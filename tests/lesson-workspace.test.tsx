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
        title: { en: '.NET Engineering Track', 'pt-br': 'Trilha de Engenharia .NET' },
        subtitle: { en: 'Learn .NET', 'pt-br': 'Aprenda .NET' },
        tiers: [
          {
            id: 'foundations',
            order: 1,
            title: { en: 'Foundations', 'pt-br': 'Fundações' },
            summary: { en: 'Core C#', 'pt-br': 'C# base' },
          },
        ],
        unitIds: ['01-csharp-mental-model'],
      },
      unitCount: 1,
      readyUnitCount: 1,
      readyLessonCount: 2,
      sourceCount: 0,
    },
  ],
};

const DOTNET_DETAIL = {
  manifest: MOCK_TRACKS.tracks[0]!.manifest,
  sources: [],
  units: [
    {
      id: '01-csharp-mental-model',
      trackId: 'dotnet',
      order: 1,
      tier: 'foundations',
      status: 'ready',
      title: { en: 'C# & .NET Mental Model', 'pt-br': 'Modelo Mental de C# & .NET' },
      summary: { en: 'Types & LINQ', 'pt-br': 'Tipos & LINQ' },
      lessons: [
        {
          id: '01-sdk-csproj-clr',
          order: 1,
          kind: 'lesson',
          exerciseKind: 'scenario',
          estimatedMinutes: 8,
          title: { en: 'SDK & CLR', 'pt-br': 'SDK & CLR' },
          summary: { en: 'Map Node to .NET', 'pt-br': 'Mapeie Node para .NET' },
          docUrls: ['https://learn.microsoft.com/en-us/dotnet/core/introduction'],
          sourceIds: [],
        },
        {
          id: '02-value-reference-nullable-types',
          order: 2,
          kind: 'lesson',
          exerciseKind: 'dotnet-code',
          estimatedMinutes: 12,
          title: { en: 'Value vs Reference', 'pt-br': 'Valor vs Referência' },
          summary: { en: 'Structs & NRTs', 'pt-br': 'Structs & NRTs' },
          docUrls: ['https://learn.microsoft.com/en-us/dotnet/csharp/nullable-references'],
          sourceIds: [],
        },
      ],
    },
  ],
};

const CODE_LESSON_DETAIL = {
  manifest: {
    id: '02-value-reference-nullable-types',
    unitId: '01-csharp-mental-model',
    trackId: 'dotnet',
    kind: 'lesson',
    exerciseKind: 'dotnet-code',
    title: { en: 'Value vs Reference', 'pt-br': 'Valor vs Referência' },
    summary: { en: 'Structs & NRTs', 'pt-br': 'Structs & NRTs' },
    estimatedMinutes: 12,
    docLinks: [
      {
        title: { en: 'Nullable references', 'pt-br': 'Referências anuláveis' },
        url: 'https://learn.microsoft.com/en-us/dotnet/csharp/nullable-references',
      },
    ],
    hints: [{ en: 'Return the updated struct.', 'pt-br': 'Retorne o struct atualizado.' }],
    concepts: ['value-vs-reference-types'],
    sourceIds: [],
    dotnet: {
      useAspNetCore: false,
      editableFiles: ['ProfileNormalizer.cs'],
      entryFile: 'ProfileNormalizer.cs',
    },
  },
  markdown: {
    en: '# Value vs Reference Types\n\nFix the struct copy bug.\n\n```csharp\npublic readonly record struct Money(decimal Amount);\n```',
    'pt-br': '# Tipos de Valor vs Referência\n\nCorrija o bug de cópia de struct.\n\n```csharp\npublic readonly record struct Money(decimal Amount);\n```',
  },
  reference: {
    en: '# Nullable & Struct API Reference\n\n```csharp\nstring? bio = profile.Bio?.Trim();\n```',
    'pt-br': '# Referência de Structs & Nullable\n\n```csharp\nstring? bio = profile.Bio?.Trim();\n```',
  },
  starterFiles: { 'ProfileNormalizer.cs': '// starter code' },
  solutionFiles: { 'ProfileNormalizer.cs': '// solution code' },
  savedDrafts: {},
  progress: null,
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('LessonWorkspacePage', () => {
  it('renders bilingual prose, reveals hints, preserves solution code across locale switch, and renders Run Console output', async () => {
    let preferences = { locale: 'en', theme: 'darcula', activeTrackId: 'dotnet', dailyGoalMinutes: 15 };
    window.history.pushState(
      {},
      '',
      '/tracks/dotnet/units/01-csharp-mental-model/lessons/02-value-reference-nullable-types',
    );

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === '/api/tracks') return new Response(JSON.stringify(MOCK_TRACKS), { status: 200 });
      if (url === '/api/tracks/dotnet') return new Response(JSON.stringify(DOTNET_DETAIL), { status: 200 });
      if (url === '/api/health/tools') {
        return new Response(JSON.stringify({ checkedAt: '2026-11-29T18:00:00Z', tools: [] }), { status: 200 });
      }
      if (url === '/api/progress') {
        return new Response(
          JSON.stringify({
            preferences,
            streakDays: 1,
            todayMinutes: 5,
            dueReviewCount: 0,
            completedLessonKeys: [],
            unlockedUnitKeys: [],
            lessonProgress: [],
          }),
          { status: 200 },
        );
      }
      if (url === '/api/progress/preferences' && init?.method === 'PUT') {
        const patch = JSON.parse(String(init.body ?? '{}')) as Partial<typeof preferences>;
        preferences = { ...preferences, ...patch };
        return new Response(JSON.stringify({ preferences }), { status: 200 });
      }
      if (url === '/api/tracks/dotnet/units/01-csharp-mental-model/lessons/02-value-reference-nullable-types') {
        return new Response(JSON.stringify(CODE_LESSON_DETAIL), { status: 200 });
      }
      if (url === '/api/progress/draft') {
        return new Response(JSON.stringify({ saved: true }), { status: 200 });
      }
      if (url === '/api/runner/dotnet' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body ?? '{}')) as { files: Record<string, string> };
        const isSolution = body.files['ProfileNormalizer.cs'] === '// solution code';
        return new Response(
          JSON.stringify({
            result: {
              passed: isSolution,
              timedOut: false,
              durationMs: 1450,
              passedCount: isSolution ? 3 : 1,
              failedCount: isSolution ? 0 : 2,
              totalCount: 3,
              diagnostics: [],
              testResults: [{ name: 'ProfileNormalizerTests.WithBonusCents', passed: isSolution }],
              rawOutput: 'ok',
            },
            progress: {
              trackId: 'dotnet',
              unitId: '01-csharp-mental-model',
              lessonId: '02-value-reference-nullable-types',
              status: isSolution ? 'completed' : 'in_progress',
              attempts: 1,
              lastScore: isSolution ? 100 : 33,
              completedAt: isSolution ? '2026-11-29T18:25:00Z' : null,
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
      expect(screen.getByRole('heading', { name: 'Value vs Reference Types' })).toBeInTheDocument();
    });

    expect(document.querySelectorAll('a[target="_blank"]')).toHaveLength(0);
    expect(screen.getByText('Fallback Autocomplete')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Docs & Reference' }));
    expect(screen.getByRole('heading', { name: 'Nullable & Struct API Reference' })).toBeInTheDocument();

    const copyButtons = screen.getAllByRole('button', { name: 'Copy' });
    fireEvent.click(copyButtons[0]!);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Lesson' }));
    expect(screen.getByRole('heading', { name: 'Value vs Reference Types' })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Docs Modal' })[0]!);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reveal Hint' }));
    expect(screen.getByText('Return the updated struct.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reveal Solution' }));
    expect(screen.getByText('// solution code')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Toggle language' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Tipos de Valor vs Referência' })).toBeInTheDocument();
    });
    expect(screen.getByText('// solution code')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Executar Testes' }));
    await waitFor(() => {
      expect(screen.getByText('Todos os testes passaram')).toBeInTheDocument();
    });
    expect(screen.getByText('ProfileNormalizerTests.WithBonusCents')).toBeInTheDocument();
  });
});
