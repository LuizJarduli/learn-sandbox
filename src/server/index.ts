import path from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { ProgressStore } from './db.js';
import { LspManager } from './lsp-manager.js';

const rootDir = process.cwd();
const coursesDir = process.env.LEARN_SANDBOX_COURSES_DIR ?? path.join(rootDir, 'courses');
const dbPath = process.env.LEARN_SANDBOX_DB_PATH ?? path.join(rootDir, '.learn-sandbox', 'progress.db');
const draftsDir = process.env.LEARN_SANDBOX_DRAFTS_DIR ?? path.join(rootDir, '.learn-sandbox', 'drafts');
const agyBin = process.env.LEARN_SANDBOX_AGY_BIN;
const port = Number(process.env.PORT ?? 4321);

const store = new ProgressStore(dbPath);
const lspManager = new LspManager({ coursesDir });
const app = createApp({ coursesDir, store, draftsDir, agyBin, lspManager });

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
    void lspManager.disposeAll().finally(() => {
      store.close();
      process.exit(0);
    });
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
