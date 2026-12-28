import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './db.js';
import { hashPassword, revokeAllUserSessions } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');

const envPath = path.join(rootDir, '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const dbPath = process.env.DB_PATH || path.join(rootDir, 'data', 'hunanweb.db');

// Supports both:
//   npm run admin:reset-password -- <newPassword>            (resets "admin")
//   npm run admin:reset-password -- <username> <newPassword> (resets "admin" or "sitemgr")
const args = process.argv.slice(2);
let username = 'admin';
let newPassword = '';

if (args.length === 1) {
  newPassword = String(args[0] || '');
} else if (args.length >= 2) {
  username = String(args[0] || 'admin').trim();
  newPassword = String(args[1] || '');
} else {
  console.error('Usage:');
  console.error('  npm run admin:reset-password -- <newPassword>            (resets "admin")');
  console.error('  npm run admin:reset-password -- <username> <newPassword> (resets "admin" or "sitemgr")');
  process.exit(1);
}

if (newPassword.length < 6) {
  console.error('Error: New password must be at least 6 characters long.');
  process.exit(1);
}

const db = openDatabase(dbPath);
try {
  const row = db
    .prepare('SELECT id, username FROM users WHERE lower(username) = lower(?)')
    .get(username) as { id: number; username: string } | undefined;

  if (!row) {
    console.error(`Admin account "${username}" not found.`);
    process.exit(1);
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), row.id);
  const revoked = revokeAllUserSessions(db, Number(row.id));
  console.log(`Password reset for "${row.username}" (${revoked} active session(s) cleared).`);
} finally {
  db.close();
}
