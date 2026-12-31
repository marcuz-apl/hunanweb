import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, resolveDbPath } from './db.js';
import { getBrandConfig } from './brand.js';
import { ensureEditorAccount, ensureSiteMgrAccount } from './auth.js';
import { seedDatabase } from './seed.js';
import { createApp } from './app.js';
import { runRollingDatabaseBackup } from './backup.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');

// Load local gitignored .env if present (Node 22 native)
const envPath = path.join(rootDir, '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const dbPath = resolveDbPath(rootDir);
const rawDir = path.join(rootDir, 'server', 'seed-data');
const mediaDir = path.join(rootDir, 'media');
const publicDir = path.join(rootDir, 'public');
const clientDistDir = path.join(rootDir, 'client', 'dist');
const port = Number(process.env.PORT || 6010);
const host = process.env.HOST || '127.0.0.1';

if (!fs.existsSync(dbPath)) {
  console.log('Database not found — running initial seed...');
  seedDatabase({ dbPath, rawDir, mediaDir });
}

const db = openDatabase(dbPath);
ensureSiteMgrAccount(db);
ensureEditorAccount(db);
const backupsDir = path.join(path.dirname(path.resolve(dbPath)), 'backups');
const app = createApp({ db, mediaDir, publicDir, clientDistDir, envFilePath: envPath, backupsDir });

try {
  runRollingDatabaseBackup(db, backupsDir);
} catch (err) {
  console.warn('Initial rolling DB backup skipped:', err instanceof Error ? err.message : err);
}
const backupTimer = setInterval(() => {
  try {
    runRollingDatabaseBackup(db, backupsDir);
  } catch (err) {
    console.warn('Scheduled rolling DB backup failed:', err instanceof Error ? err.message : err);
  }
}, 60 * 60 * 1000);
backupTimer.unref();

const server = app.listen(port, host, () => {
  const brand = getBrandConfig(db);
  console.log(`${brand.siteName} portal running at http://${host}:${port}`);
  console.log(`Admin Panel: http://${host}:${port}/admin`);
});

const shutdown = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
