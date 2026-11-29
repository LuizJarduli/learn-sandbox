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
        subtitle: { en: 'Learn .NET fast', 'pt-br': 'Aprenda .NET rápido' },
        tiers: [
          {
            id: 'foundations',
            order: 1,
            title: { en: 'Foundations', 'pt-br': 'Fundações' },
            summary: { en: 'Core CLR & C#', 'pt-br': 'CLR & C#' },
          },
        ],
        unitIds: ['01-csharp-mental-model'],
      },
      unitCount: 1,
      readyUnitCount: 1,
      readyLessonCount: 1,
      sourceCount: 0,
    },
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
            summary: { en: 'Cloud security', 'pt-br': 'Segurança cloud' },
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
      summary: { en: 'Type system and LINQ', 'pt-br': 'Sistema de tipos e LINQ' },
      lessons: [
        {
          id: '01-sdk-csproj-clr',
          order: 1,
          kind: 'lesson',
          exerciseKind: 'scenario',
          estimatedMinutes: 8,
          title: { en: 'SDK, .csproj & CLR vs Node.js', 'pt-br': 'SDK, .csproj & CLR vs Node.js' },
          summary: { en: 'Map Node to .NET', 'pt-br': 'Mapeie Node para .NET' },
          docUrls: ['https://learn.microsoft.com/en-us/dotnet/core/introduction'],
          sourceIds: [],
        },
      ],
    },
  ],
};

const AZURE_DETAIL = {
  manifest: MOCK_TRACKS.tracks[1]!.manifest,
  sources: [],
  units: [
    {
      id: '01-cloud-security-foundations',
      trackId: 'azure',
      order: 1,
      tier: 'foundations',
      status: 'ready',
      certification: 'AZ-900',
      title: { en: 'Cloud & Security Foundations', 'pt-br': 'Fundações de Cloud & Segurança' },
      summary: { en: 'RBAC & Managed Identity', 'pt-br': 'RBAC & Managed Identity' },
      lessons: [
        {
          id: '01-resource-hierarchy-scopes',
          order: 1,
          kind: 'lesson',
          exerciseKind: 'scenario',
          estimatedMinutes: 8,
          title: { en: 'Management Groups & Subscriptions', 'pt-br': 'Management Groups & Subscriptions' },
          summary: { en: 'Place policy scopes cleanly', 'pt-br': 'Posicione escopos de policy' },
          docUrls: ['https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/ready/azure-setup-guide/organize-resources'],
          sourceIds: [],
        },
      ],
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('StudioHomePage', () => {
  it('renders Darcula Studio Home, displays missing azBicep tip, and switches Track & Locale', async () => {
    let currentPreferences = {
      locale: 'en',
      theme: 'darcula',
      activeTrackId: 'dotnet',
      dailyGoalMinutes: 15,
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === '/api/tracks') {
        return new Response(JSON.stringify(MOCK_TRACKS), { status: 200 });
      }
      if (url === '/api/tracks/dotnet') {
        return new Response(JSON.stringify(DOTNET_DETAIL), { status: 200 });
      }
      if (url === '/api/tracks/azure') {
        return new Response(JSON.stringify(AZURE_DETAIL), { status: 200 });
      }
      if (url === '/api/progress') {
        return new Response(
          JSON.stringify({
            preferences: currentPreferences,
            streakDays: 3,
            todayMinutes: 10,
            dueReviewCount: 2,
            completedLessonKeys: [],
            unlockedUnitKeys: [],
            lessonProgress: [],
          }),
          { status: 200 },
        );
      }
      if (url === '/api/progress/preferences' && init?.method === 'PUT') {
        const patch = JSON.parse(String(init.body ?? '{}')) as Partial<typeof currentPreferences>;
        currentPreferences = { ...currentPreferences, ...patch };
        return new Response(JSON.stringify({ preferences: currentPreferences }), { status: 200 });
      }
      if (url === '/api/health/tools') {
        return new Response(
          JSON.stringify({
            checkedAt: '2026-11-29T18:00:00.000Z',
            tools: [
              { name: 'dotnet', available: true, version: '10.0.404', requiredFor: '.NET', installHint: null },
              {
                name: 'azBicep',
                available: false,
                version: null,
                requiredFor: 'Azure Bicep',
                installHint: 'az bicep install',
              },
            ],
          }),
          { status: 200 },
        );
      }

      return new Response(JSON.stringify({ error: `Unhandled mock URL: ${url}` }), { status: 404 });
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '.NET Engineering Track' })).toBeInTheDocument();
    });

    expect(document.documentElement.dataset.theme).toBe('darcula');
    expect(screen.getByText('az bicep install')).toBeInTheDocument();
    expect(screen.getByText(/Due for Review/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Azure/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Azure Cloud & Architecture Track' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Toggle language' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Trilha Azure Cloud & Arquitetura' })).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalled();
  });
});
