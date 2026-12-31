import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireAdminRole } from '../auth.js';
import { logAudit } from '../audit.js';
import { listRollingBackups, runRollingDatabaseBackup } from '../backup.js';

const ALLOWED_SETTING_KEYS = new Set([
  'site_name',
  'site_name_zh',
  'site_tagline',
  'site_tagline_zh',
  'hero_title',
  'hero_subtitle',
  'hero_subtitle_zh',
  'logo_path',
  'favicon_path',
  'footer_text',
  'footer_text_zh',
  'contact_email',
  'finance_email',
]);

export function createAdminSettingsRouter(db: DatabaseSync, backupsDir?: string): Router {
  const router = Router();

  router.get('/stats', (_req, res) => {
    const count = (sql: string) => Number((db.prepare(sql).get() as { c: number }).c);
    const storageBytes = Number(
      (db.prepare('SELECT COALESCE(SUM(size_bytes), 0) AS s FROM media').get() as { s: number }).s
    );

    const recentPosts = db
      .prepare(
        `SELECT id, type, slug, title, status, published_at, updated_at, is_featured, cover_image
         FROM posts
         ORDER BY updated_at DESC, published_at DESC
         LIMIT 10`
      )
      .all()
      .map((r) => ({ ...(r as Record<string, unknown>), is_featured: Boolean((r as Record<string, unknown>).is_featured) }));

    res.json({
      stats: {
        publishedPosts: count("SELECT COUNT(*) AS c FROM posts WHERE type = 'post' AND status = 'published'"),
        draftPosts: count("SELECT COUNT(*) AS c FROM posts WHERE type = 'post' AND status = 'draft'"),
        pages: count("SELECT COUNT(*) AS c FROM posts WHERE type = 'page'"),
        mediaTotal: count('SELECT COUNT(*) AS c FROM media'),
        imagesTotal: count("SELECT COUNT(*) AS c FROM media WHERE media_kind = 'image'"),
        videosTotal: count("SELECT COUNT(*) AS c FROM media WHERE media_kind = 'video'"),
        categoriesTotal: count('SELECT COUNT(*) AS c FROM categories'),
        commentsTotal: count('SELECT COUNT(*) AS c FROM comments'),
        storageBytes,
      },
      recentPosts,
    });
  });

  router.get('/settings', requireAdminRole, (_req, res) => {
    const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{
      key: string;
      value: string;
    }>;
    const settings: Record<string, string> = {};
    for (const r of rows) {
      if (r.key.startsWith('council_') || r.key.startsWith('mail_')) continue;
      settings[r.key] = r.value;
    }
    res.json({ settings });
  });

  router.put('/settings', requireAdminRole, (req, res) => {
    const updates = (req.body?.settings || req.body || {}) as Record<string, unknown>;
    const upsert = db.prepare(
      'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    db.exec('BEGIN;');
    try {
      for (const [k, v] of Object.entries(updates)) {
        if (ALLOWED_SETTING_KEYS.has(k) && typeof v === 'string') {
          upsert.run(k, v.trim());
        }
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{
      key: string;
      value: string;
    }>;
    const settings: Record<string, string> = {};
    for (const r of rows) {
      if (r.key.startsWith('council_') || r.key.startsWith('mail_')) continue;
      settings[r.key] = r.value;
    }
    const changedKeys = Object.keys(updates).filter((k) => ALLOWED_SETTING_KEYS.has(k));
    if (changedKeys.length > 0) {
      logAudit(db, req, {
        action: 'settings.update',
        targetType: 'settings',
        targetLabel: changedKeys.join(', '),
      });
    }
    res.json({ settings });
  });

  // One-click compacted SQLite database backup (admin role only)
  router.get('/backup/db', requireAdminRole, (req, res) => {
    const tmpFile = path.join(os.tmpdir(), `hunanweb-backup-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.db`);
    const safeTmp = tmpFile.replace(/'/g, "''");
    try {
      db.exec(`VACUUM INTO '${safeTmp}'`);
    } catch (err) {
      if (fs.existsSync(tmpFile)) {
        try { fs.unlinkSync(tmpFile); } catch { /* ignore */ }
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create database backup' });
      return;
    }

    logAudit(db, req, {
      action: 'backup.download',
      targetType: 'database',
      targetLabel: 'hunanweb.db snapshot',
    });

    const dateStamp = new Date().toISOString().slice(0, 10);
    const downloadName = `hunanweb-backup-${dateStamp}.db`;
    res.setHeader('Content-Type', 'application/x-sqlite3');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
    res.setHeader('Cache-Control', 'no-store');

    const cleanup = () => {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {
        // ignore cleanup error
      }
    };

    const stream = fs.createReadStream(tmpFile);
    stream.on('error', () => {
      cleanup();
      if (!res.headersSent) res.status(500).json({ error: 'Failed to stream backup file' });
    });
    res.on('close', cleanup);
    res.on('finish', cleanup);
    stream.pipe(res);
  });

  // List automatic rolling backups in ./data/backups/
  router.get('/backup/list', requireAdminRole, (_req, res) => {
    const dir = backupsDir || path.join(process.cwd(), 'data', 'backups');
    res.json({ backups: listRollingBackups(dir) });
  });

  // Trigger an immediate rolling snapshot (keeps last 7)
  router.post('/backup/run', requireAdminRole, (req, res) => {
    const dir = backupsDir || path.join(process.cwd(), 'data', 'backups');
    try {
      const result = runRollingDatabaseBackup(db, dir, { force: true, keepCount: 7 });
      logAudit(db, req, {
        action: 'backup.rolling',
        targetType: 'database',
        targetLabel: result.filename,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create rolling backup' });
    }
  });

  // Admin activity audit log (admin role only)
  router.get('/audit-logs', requireAdminRole, (req, res) => {
    const q = String(req.query.q || '').trim();
    const actor = String(req.query.actor || '').trim();
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 15) || 15));
    const offset = (page - 1) * limit;

    const where: string[] = [];
    const params: Array<string | number> = [];

    if (actor) {
      where.push('lower(actor_username) = lower(?)');
      params.push(actor);
    }
    if (q) {
      const like = `%${q}%`;
      where.push('(actor_username LIKE ? OR action LIKE ? OR target_type LIKE ? OR target_label LIKE ? OR ip_address LIKE ?)');
      params.push(like, like, like, like, like);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const total = Number(
      (db.prepare(`SELECT COUNT(*) AS c FROM audit_logs ${whereSql}`).get(...params) as { c: number }).c
    );
    const items = db
      .prepare(
        `SELECT * FROM audit_logs ${whereSql}
         ORDER BY created_at DESC, id DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);
    const actors = (
      db
        .prepare('SELECT DISTINCT actor_username FROM audit_logs ORDER BY actor_username ASC')
        .all() as Array<{ actor_username: string }>
    ).map((r) => r.actor_username);

    res.json({
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      actors,
    });
  });

  return router;
}
