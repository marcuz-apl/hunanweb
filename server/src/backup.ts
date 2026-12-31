import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { getBrandConfig } from './brand.js';

export interface RollingBackupFile {
  filename: string;
  size_bytes: number;
  created_at: string;
}

export const AUTO_BACKUP_FREQUENCIES = ['off', '6h', '12h', 'daily', 'weekly'] as const;
export type AutoBackupFrequency = (typeof AUTO_BACKUP_FREQUENCIES)[number];

const FREQUENCY_MS: Record<Exclude<AutoBackupFrequency, 'off'>, number> = {
  '6h': 6 * 60 * 60 * 1000,
  '12h': 12 * 60 * 60 * 1000,
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
};

export function getBackupPrefix(db?: DatabaseSync): string {
  return `${getBrandConfig(db).filePrefix}-auto-`;
}

export function normalizeBackupFrequency(val: unknown): AutoBackupFrequency {
  const s = String(val || '').trim().toLowerCase();
  return (AUTO_BACKUP_FREQUENCIES as readonly string[]).includes(s)
    ? (s as AutoBackupFrequency)
    : 'daily';
}

export function getAutoBackupFrequency(db: DatabaseSync): AutoBackupFrequency {
  const row = db
    .prepare("SELECT value FROM site_settings WHERE key = 'auto_backup_frequency'")
    .get() as { value: string } | undefined;
  return row ? normalizeBackupFrequency(row.value) : 'daily';
}

export function listRollingBackups(backupsDir: string, prefix = 'portal-auto-'): RollingBackupFile[] {
  if (!fs.existsSync(backupsDir)) return [];
  const entries = fs.readdirSync(backupsDir, { withFileTypes: true });
  const files: RollingBackupFile[] = [];
  for (const e of entries) {
    if (!e.isFile() || !e.name.startsWith(prefix) || !e.name.endsWith('.db')) continue;
    const stat = fs.statSync(path.join(backupsDir, e.name));
    files.push({
      filename: e.name,
      size_bytes: stat.size,
      created_at: stat.mtime.toISOString(),
    });
  }
  files.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.filename.localeCompare(a.filename));
  return files;
}

export function runRollingDatabaseBackup(
  db: DatabaseSync,
  backupsDir: string,
  options?: { force?: boolean; keepCount?: number; frequency?: AutoBackupFrequency }
): { created: boolean; filename: string; backups: RollingBackupFile[] } {
  const keepCount = Math.max(1, options?.keepCount ?? 7);
  const frequency = options?.frequency ?? getAutoBackupFrequency(db);
  fs.mkdirSync(backupsDir, { recursive: true });

  const prefix = getBackupPrefix(db);
  const existing = listRollingBackups(backupsDir, prefix);
  if (!options?.force) {
    if (frequency === 'off') {
      return { created: false, filename: '', backups: existing };
    }
    const latest = existing[0];
    if (latest) {
      const elapsed = Date.now() - new Date(latest.created_at).getTime();
      if (elapsed < FREQUENCY_MS[frequency]) {
        return { created: false, filename: latest.filename, backups: existing };
      }
    }
  }

  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const timeStamp = now.toISOString().slice(11, 19).replace(/:/g, '');
  const targetName = `${prefix}${dateStamp}-${timeStamp}.db`;
  const targetPath = path.join(backupsDir, targetName);
  const tmpPath = path.join(backupsDir, `.tmp-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.db`);

  try {
    db.exec(`VACUUM INTO '${tmpPath.replace(/'/g, "''")}'`);
    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    if (fs.existsSync(tmpPath)) {
      try { fs.unlinkSync(tmpPath); } catch { /* ignore */ }
    }
    throw err;
  }

  // Prune backups older than keepCount
  const all = listRollingBackups(backupsDir, prefix);
  for (const stale of all.slice(keepCount)) {
    try {
      fs.unlinkSync(path.join(backupsDir, stale.filename));
    } catch {
      // ignore prune error
    }
  }

  return {
    created: true,
    filename: targetName,
    backups: listRollingBackups(backupsDir, prefix),
  };
}
