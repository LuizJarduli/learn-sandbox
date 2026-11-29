import path from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { ProgressStore } from './db.js';

const rootDir = process.cwd();
const coursesDir = path.join(rootDir, 'courses');
const dbPath = path.join(rootDir, '.learn-sandbox', 'progress.db');
const port = Number(process.env.PORT ?? 4321);

const store = new ProgressStore(dbPath);
const app = createApp({ coursesDir, store });

// Bind strictly to 127.0.0.1 so local runners and filesystem endpoints are never exposed on the LAN.
const server = serve(
  {
    fetch: app.fetch,
    hostname: '127.0.0.1',
    port,
  },
  (info) => {
    console.log(`learn-sandbox API listening on http://${info.address}:${info.port}`);
  },
);

function shutdown(): void {
  server.close(() => {
    store.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
