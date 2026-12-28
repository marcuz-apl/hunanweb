import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.js';
import { revokeAllUserSessions } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');

const envPath = path.join(rootDir, '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const dbPath = process.env.DB_PATH || path.join(rootDir, 'data', 'hunanweb.db');
const username = String(process.argv[2] || 'admin').trim();

const db = openDatabase(dbPath);
try {
  const row = db
    .prepare('SELECT id, username FROM users WHERE lower(username) = lower(?)')
    .get(username) as { id: number; username: string } | undefined;

  if (!row) {
    console.error(`Admin account "${username}" not found.`);
    process.exit(1);
  }

  db.prepare(
    `UPDATE users
     SET mfa_enabled = 0,
         mfa_secret = '',
         mfa_pending_secret = '',
         mfa_recovery_hashes = '[]',
         mfa_last_step = 0,
         mfa_enabled_at = ''
     WHERE id = ?`
  ).run(row.id);

  const revoked = revokeAllUserSessions(db, Number(row.id));
  console.log(`2FA revoked for "${row.username}" (${revoked} active session(s) cleared).`);
} finally {
  db.close();
}
