import { Hono } from 'hono';
import { ZodError } from 'zod';
import { PreferencesUpdateSchema, type ToolHealthReport } from '../shared/progress-schema.js';
import { CourseNotFoundError, loadAllTracks, loadTrackDetail } from './course-loader.js';
import type { ProgressStore } from './db.js';
import { UnsafePathError } from './security.js';
import { probeLocalTools } from './tool-health.js';

export interface AppDependencies {
  coursesDir: string;
  store: ProgressStore;
  probeTools?: () => Promise<ToolHealthReport>;
}

export function createApp({ coursesDir, store, probeTools = () => probeLocalTools() }: AppDependencies): Hono {
  const app = new Hono();

  app.onError((error, c) => {
    if (error instanceof UnsafePathError) {
      return c.json({ error: error.message }, 400);
    }
    if (error instanceof CourseNotFoundError) {
      return c.json({ error: error.message }, 404);
    }
    if (error instanceof ZodError) {
      return c.json({ error: 'Validation failed', issues: error.issues }, 400);
    }
    return c.json({ error: error instanceof Error ? error.message : 'Internal server error' }, 500);
  });

  app.get('/api/health/tools', async (c) => {
    const report = await probeTools();
    return c.json(report);
  });

  app.get('/api/tracks', async (c) => {
    const tracks = await loadAllTracks(coursesDir);
    return c.json({ tracks });
  });

  app.get('/api/tracks/:trackId', async (c) => {
    const { trackId } = c.req.param();
    const track = await loadTrackDetail(coursesDir, trackId);
    return c.json(track);
  });

  app.get('/api/progress', (c) => {
    return c.json(store.getOverview());
  });

  app.put('/api/progress/preferences', async (c) => {
    const body = await c.req.json();
    const parsed = PreferencesUpdateSchema.parse(body);
    const preferences = store.updatePreferences(parsed);
    return c.json({ preferences });
  });

  app.get('/api/progress/export', (c) => {
    return c.json(store.exportSnapshot());
  });

  app.post('/api/progress/import', async (c) => {
    const body = await c.req.json();
    const snapshot = store.importSnapshot(body);
    return c.json({ imported: true, snapshot, overview: store.getOverview() });
  });

  return app;
}
