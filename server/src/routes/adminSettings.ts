import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireAdminRole } from '../auth.js';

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

export function createAdminSettingsRouter(db: DatabaseSync): Router {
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
    res.json({ settings });
  });

  return router;
}
