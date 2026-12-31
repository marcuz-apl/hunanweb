import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

export interface RollingBackupFile {
  filename: string;
  size_bytes: number;
  created_at: string;
}

const BACKUP_PREFIX = 'hunanweb-auto-';

export function listRollingBackups(backupsDir: string): RollingBackupFile[] {
  if (!fs.existsSync(backupsDir)) return [];
  const entries = fs.readdirSync(backupsDir, { withFileTypes: true });
  const files: RollingBackupFile[] = [];
  for (const e of entries) {
    if (!e.isFile() || !e.name.startsWith(BACKUP_PREFIX) || !e.name.endsWith('.db')) continue;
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
  options?: { force?: boolean; keepCount?: number }
): { created: boolean; filename: string; backups: RollingBackupFile[] } {
  const keepCount = Math.max(1, options?.keepCount ?? 7);
  fs.mkdirSync(backupsDir, { recursive: true });

  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const dailyName = `${BACKUP_PREFIX}${dateStamp}.db`;
  const dailyPath = path.join(backupsDir, dailyName);

  if (!options?.force && fs.existsSync(dailyPath)) {
    return { created: false, filename: dailyName, backups: listRollingBackups(backupsDir) };
  }

  const targetName = options?.force
    ? `${BACKUP_PREFIX}${dateStamp}-${now.toISOString().slice(11, 19).replace(/:/g, '')}.db`
    : dailyName;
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
  const all = listRollingBackups(backupsDir);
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
    backups: listRollingBackups(backupsDir),
  };
}
