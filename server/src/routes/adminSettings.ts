import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireAdminRole } from '../auth.js';
import { logAudit } from '../audit.js';
import {
  getAutoBackupFrequency,
  getBackupPrefix,
  listRollingBackups,
  normalizeBackupFrequency,
  runRollingDatabaseBackup,
} from '../backup.js';
import { getBrandConfig } from '../brand.js';

const ALLOWED_SETTING_KEYS = new Set([
  'site_name',
  'site_name_zh',
  'site_short_name',
  'site_legal_name',
  'site_tagline',
  'site_tagline_zh',
  'hero_title',
  'hero_subtitle',
  'hero_subtitle_zh',
  'hero_slides_mode',
  'hero_random_count',
  'hero_slides_json',
  'logo_path',
  'favicon_path',
  'join_banner_path',
  'footer_text',
  'footer_text_zh',
  'default_author',
  'cms_title',
  'site_established_year',
  'portal_about_en',
  'portal_about_zh',
  'file_prefix',
  'site_domain',
  'site_location',
  'site_location_zh',
  'secondary_lang',
  'contact_email',
  'finance_email',
  'auto_backup_frequency',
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

    // Visitor analytics
    const visitSummary = db
      .prepare(
        `SELECT COUNT(*) AS visits,
                COALESCE(SUM(page_views), 0) AS page_views,
                COUNT(DISTINCT ip_address) AS unique_ips
         FROM visitor_logs`
      )
      .get() as { visits: number; page_views: number; unique_ips: number };

    const collapseTop = (rows: Array<{ label: string; count: number }>, maxSlices = 6) => {
      if (rows.length <= maxSlices) return rows;
      const top = rows.slice(0, maxSlices);
      const rest = rows.slice(maxSlices).reduce((sum, r) => sum + r.count, 0);
      return rest > 0 ? [...top, { label: 'Other', count: rest }] : top;
    };

    const rawRegionRows = db
      .prepare(
        `SELECT
           CASE
             WHEN TRIM(city) != '' AND TRIM(region) != '' THEN TRIM(city) || ', ' || TRIM(region)
             WHEN TRIM(city) != '' AND TRIM(country) != '' THEN TRIM(city) || ', ' || TRIM(country)
             WHEN TRIM(region) != '' THEN TRIM(region)
             WHEN TRIM(country) != '' THEN TRIM(country)
             ELSE 'Unknown'
           END AS label,
           COUNT(*) AS c
         FROM visitor_logs
         GROUP BY label
         ORDER BY c DESC, label ASC`
      )
      .all() as Array<{ label: string; c: number }>;

    const rawCountryRows = db
      .prepare(
        `SELECT
           CASE WHEN TRIM(country) != '' THEN TRIM(country) ELSE 'Unknown' END AS label,
           COUNT(*) AS c
         FROM visitor_logs
         GROUP BY label
         ORDER BY c DESC, label ASC`
      )
      .all() as Array<{ label: string; c: number }>;

    const visitorTrend = (
      db
        .prepare(
          `SELECT substr(visited_at, 1, 10) AS date,
                  COUNT(*) AS visits,
                  COALESCE(SUM(page_views), 0) AS pageViews
           FROM visitor_logs
           WHERE length(visited_at) >= 10
           GROUP BY date
           ORDER BY date ASC`
        )
        .all() as Array<{ date: string; visits: number; pageViews: number }>
    ).map((r) => ({
      date: String(r.date),
      visits: Number(r.visits),
      pageViews: Number(r.pageViews),
    }));

    // Member analytics (mutually exclusive buckets: Active/Paid, Expiring/Expired, Pending)
    const todayIso = new Date().toISOString().slice(0, 10);
    const soonIso = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);
    const memberRows = db
      .prepare(
        `SELECT payment_status, member_status, membership_expires_at
         FROM member_registrations`
      )
      .all() as Array<{ payment_status: string; member_status: string; membership_expires_at: string | null }>;

    let membersPaid = 0;
    let membersExpiring = 0;
    let membersPending = 0;
    for (const m of memberRows) {
      const exp = (m.membership_expires_at || '').trim();
      const isPaidOrApproved = m.payment_status === 'paid' || m.member_status === 'approved';
      if (exp && exp <= soonIso && (exp < todayIso || isPaidOrApproved)) {
        membersExpiring += 1;
      } else if (isPaidOrApproved) {
        membersPaid += 1;
      } else {
        membersPending += 1;
      }
    }

    // Archive posts by year
    const postsByYear = (
      db
        .prepare(
          `SELECT substr(published_at, 1, 4) AS year, COUNT(*) AS c
           FROM posts
           WHERE type = 'post' AND status = 'published' AND length(published_at) >= 4
           GROUP BY year
           ORDER BY year ASC`
        )
        .all() as Array<{ year: string; c: number }>
    )
      .filter((r) => /^\d{4}$/.test(r.year))
      .map((r) => ({ year: r.year, count: Number(r.c) }));

    // Media & storage breakdown by kind
    const mediaGroups = db
      .prepare(
        `SELECT
           CASE
             WHEN media_kind = 'image' THEN 'image'
             WHEN media_kind = 'video' THEN 'video'
             ELSE 'document'
           END AS kind,
           COUNT(*) AS c,
           COALESCE(SUM(size_bytes), 0) AS bytes
         FROM media
         GROUP BY kind`
      )
      .all() as Array<{ kind: string; c: number; bytes: number }>;

    const mediaKindMap = new Map(mediaGroups.map((g) => [g.kind, { count: Number(g.c), bytes: Number(g.bytes) }]));
    const mediaByKind = [
      { kind: 'image', label: 'Photos', ...(mediaKindMap.get('image') || { count: 0, bytes: 0 }) },
      { kind: 'video', label: 'Videos', ...(mediaKindMap.get('video') || { count: 0, bytes: 0 }) },
      { kind: 'document', label: 'Documents', ...(mediaKindMap.get('document') || { count: 0, bytes: 0 }) },
    ];

    res.json({
      stats: {
        publishedPosts: count("SELECT COUNT(*) AS c FROM posts WHERE type = 'post' AND status = 'published'"),
        draftPosts: count("SELECT COUNT(*) AS c FROM posts WHERE type = 'post' AND status = 'draft'"),
        pages: count("SELECT COUNT(*) AS c FROM posts WHERE type = 'page'"),
        mediaTotal: count('SELECT COUNT(*) AS c FROM media'),
        imagesTotal: mediaKindMap.get('image')?.count || 0,
        videosTotal: mediaKindMap.get('video')?.count || 0,
        docsTotal: mediaKindMap.get('document')?.count || 0,
        categoriesTotal: count('SELECT COUNT(*) AS c FROM categories'),
        commentsTotal: count('SELECT COUNT(*) AS c FROM comments'),
        storageBytes,
        membersTotal: memberRows.length,
        membersPaid,
        membersPending,
        membersExpiring,
        visitsTotal: Number(visitSummary.visits || 0),
        pageViewsTotal: Number(visitSummary.page_views || 0),
        uniqueVisitorsTotal: Number(visitSummary.unique_ips || 0),
      },
      charts: {
        visitorLocationsByRegion: collapseTop(
          rawRegionRows.map((r) => ({ label: r.label, count: Number(r.c) })),
          6
        ),
        visitorLocationsByCountry: collapseTop(
          rawCountryRows.map((r) => ({ label: r.label, count: Number(r.c) })),
          6
        ),
        visitorTrend,
        memberBreakdown: [
          { label: 'Active / Paid', count: membersPaid },
          { label: 'Pending', count: membersPending },
          { label: 'Expiring / Due', count: membersExpiring },
        ],
        postsByYear,
        mediaByKind,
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
      if (r.key.startsWith('council_') || r.key.startsWith('mail_') || r.key.startsWith('payment_secret_')) continue;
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
      if (r.key.startsWith('council_') || r.key.startsWith('mail_') || r.key.startsWith('payment_secret_')) continue;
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
    const filePrefix = getBrandConfig(db).filePrefix;
    const tmpFile = path.join(os.tmpdir(), `${filePrefix}-backup-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.db`);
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
      targetLabel: 'SQLite database snapshot',
    });

    const dateStamp = new Date().toISOString().slice(0, 10);
    const downloadName = `${filePrefix}-backup-${dateStamp}.db`;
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

  // List automatic rolling backups in ./data/backups/ + current frequency
  router.get('/backup/list', requireAdminRole, (_req, res) => {
    const dir = backupsDir || path.join(process.cwd(), 'data', 'backups');
    res.json({
      frequency: getAutoBackupFrequency(db),
      backups: listRollingBackups(dir, getBackupPrefix(db)),
    });
  });

  // Update auto-backup frequency (and take an immediate timestamped snapshot when enabled)
  router.put('/backup/frequency', requireAdminRole, (req, res) => {
    const dir = backupsDir || path.join(process.cwd(), 'data', 'backups');
    const freq = normalizeBackupFrequency(req.body?.frequency);
    db.prepare(
      `INSERT INTO site_settings (key, value) VALUES ('auto_backup_frequency', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    ).run(freq);
    const prefix = getBackupPrefix(db);
    let backups = listRollingBackups(dir, prefix);
    if (freq !== 'off') {
      const latest = backups[0];
      const hasRecentTimestamped =
        latest &&
        /-\d{6}\.db$/.test(latest.filename) &&
        Date.now() - new Date(latest.created_at).getTime() < 10 * 60 * 1000;
      if (!hasRecentTimestamped) {
        const result = runRollingDatabaseBackup(db, dir, { force: true, keepCount: 7, frequency: freq });
        backups = result.backups;
      }
    }
    logAudit(db, req, {
      action: 'backup.frequency',
      targetType: 'database',
      targetLabel: `auto_backup_frequency=${freq}`,
    });
    res.json({ frequency: freq, backups });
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

  const resolveSafeBackupFile = (rawName: string): { filename: string; fullPath: string } | null => {
    const base = path.basename(String(rawName || '').trim());
    const prefix = getBrandConfig(db).filePrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`^(?:${prefix}|portal)-auto-\\d{4}-\\d{2}-\\d{2}(?:-\\d{6})?\\.db$`);
    if (!re.test(base)) {
      return null;
    }
    const dir = backupsDir || path.join(process.cwd(), 'data', 'backups');
    return { filename: base, fullPath: path.join(dir, base) };
  };

  // Download a specific rolling snapshot
  router.get('/backup/download/:filename', requireAdminRole, (req, res) => {
    const resolved = resolveSafeBackupFile(String(req.params.filename || ''));
    if (!resolved) {
      res.status(400).json({ error: 'Invalid backup filename' });
      return;
    }
    if (!fs.existsSync(resolved.fullPath)) {
      res.status(404).json({ error: 'Snapshot not found' });
      return;
    }
    logAudit(db, req, {
      action: 'backup.download_snapshot',
      targetType: 'database',
      targetLabel: resolved.filename,
    });
    res.setHeader('Content-Type', 'application/x-sqlite3');
    res.setHeader('Content-Disposition', `attachment; filename="${resolved.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(resolved.fullPath).pipe(res);
  });

  // Delete a specific rolling snapshot
  router.delete('/backup/:filename', requireAdminRole, (req, res) => {
    const resolved = resolveSafeBackupFile(String(req.params.filename || ''));
    if (!resolved) {
      res.status(400).json({ error: 'Invalid backup filename' });
      return;
    }
    if (!fs.existsSync(resolved.fullPath)) {
      res.status(404).json({ error: 'Snapshot not found' });
      return;
    }
    fs.unlinkSync(resolved.fullPath);
    logAudit(db, req, {
      action: 'backup.delete_snapshot',
      targetType: 'database',
      targetLabel: resolved.filename,
    });
    const dir = backupsDir || path.join(process.cwd(), 'data', 'backups');
    res.json({ ok: true, backups: listRollingBackups(dir) });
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

    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const statsRow = db
      .prepare(
        `SELECT
           COUNT(*) AS totalEvents,
           SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS last24h,
           SUM(CASE WHEN action LIKE '%delete%' OR action LIKE 'auth.%' OR action LIKE 'security.%' OR action LIKE '%mfa%' THEN 1 ELSE 0 END) AS securityEvents
         FROM audit_logs`
      )
      .get(since24h) as { totalEvents: number; last24h: number | null; securityEvents: number | null };

    res.json({
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      actors,
      stats: {
        totalEvents: Number(statsRow?.totalEvents || 0),
        last24h: Number(statsRow?.last24h || 0),
        uniqueActors: actors.length,
        securityEvents: Number(statsRow?.securityEvents || 0),
      },
    });
  });

  // 1-Click Auto-Translate helper for Site Settings (admin role only)
  router.post('/translate', requireAdminRole, async (req, res) => {
    const rawTarget = String(req.body?.targetLang || 'zh').trim().toLowerCase();
    const targetMap: Record<string, { gtx: string; deepl: string; mymemory: string }> = {
      zh: { gtx: 'zh-CN', deepl: 'ZH', mymemory: 'zh-CN' },
      fr: { gtx: 'fr', deepl: 'FR', mymemory: 'fr' },
      es: { gtx: 'es', deepl: 'ES', mymemory: 'es' },
      de: { gtx: 'de', deepl: 'DE', mymemory: 'de' },
    };
    const target = targetMap[rawTarget] || targetMap.zh;
    const rawTexts = req.body?.texts;
    if (!rawTexts || typeof rawTexts !== 'object' || Array.isArray(rawTexts)) {
      res.status(400).json({ error: 'texts object is required' });
      return;
    }

    const entries = Object.entries(rawTexts as Record<string, unknown>)
      .map(([k, v]) => [k, String(v ?? '').trim()] as const)
      .filter(([, v]) => v.length > 0)
      .slice(0, 20);

    if (entries.length === 0) {
      res.json({ translations: {}, provider: 'none' });
      return;
    }

    const deeplKey = String(process.env.DEEPL_API_KEY || '').trim();
    const translations: Record<string, string> = {};
    let provider = 'gtx';

    try {
      if (deeplKey) {
        provider = 'deepl';
        const base = deeplKey.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
        const resp = await fetch(`${base}/v2/translate`, {
          method: 'POST',
          headers: {
            Authorization: `DeepL-Auth-Key ${deeplKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text: entries.map(([, v]) => v),
            source_lang: 'EN',
            target_lang: target.deepl,
          }),
          signal: AbortSignal.timeout(12000),
        });
        if (!resp.ok) throw new Error(`DeepL HTTP ${resp.status}`);
        const json = (await resp.json()) as { translations?: Array<{ text: string }> };
        entries.forEach(([k], idx) => {
          const out = json.translations?.[idx]?.text?.trim();
          if (out) translations[k] = out;
        });
      } else {
        for (const [k, text] of entries) {
          let translated = '';
          try {
            const gUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(target.gtx)}&dt=t&q=${encodeURIComponent(text)}`;
            const gRes = await fetch(gUrl, { signal: AbortSignal.timeout(8000) });
            if (gRes.ok) {
              const gJson = (await gRes.json()) as unknown[];
              const segs = Array.isArray(gJson[0]) ? (gJson[0] as Array<unknown[]>) : [];
              translated = segs.map((s) => String(s?.[0] ?? '')).join('').trim();
            }
          } catch {
            // fall through to MyMemory
          }
          if (!translated) {
            provider = 'mymemory';
            const mUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${encodeURIComponent(target.mymemory)}`;
            const mRes = await fetch(mUrl, { signal: AbortSignal.timeout(8000) });
            if (mRes.ok) {
              const mJson = (await mRes.json()) as { responseData?: { translatedText?: string } };
              translated = String(mJson.responseData?.translatedText || '').trim();
            }
          }
          if (translated) translations[k] = translated;
        }
      }

      if (Object.keys(translations).length === 0) {
        res.status(502).json({ error: 'Translation service did not return any results. Please try again or enter manually.' });
        return;
      }

      res.json({ translations, provider });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Translation request failed' });
    }
  });

  return router;
}
