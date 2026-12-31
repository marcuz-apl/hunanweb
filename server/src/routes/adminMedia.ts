import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import type { DatabaseSync } from 'node:sqlite';
import { inferMediaKind, inferMimeType, syncMediaFromDisk } from '../seed.js';
import { generateVideoPosterAsync } from '../coverGenerator.js';
import { logAudit } from '../audit.js';
import type { AuthedRequest } from '../auth.js';
import { getBrandConfig } from '../brand.js';

const ALLOWED_EXTS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg',
  '.mp4', '.mov', '.m4v', '.webm',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
]);

function safeDiskFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  const base = path
    .basename(originalName, path.extname(originalName))
    .toLowerCase()
    .replace(/[<>:"/\\|?*\x00-\x1f\s\-]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return `${base || 'upload'}_${Date.now().toString(36)}${ext}`;
}

export function createAdminMediaRouter(db: DatabaseSync, mediaDir: string): Router {
  const router = Router();
  const resolvedMediaRoot = path.resolve(mediaDir);

  const storage = multer.diskStorage({
    destination: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const kind = inferMediaKind(ext);
      const now = new Date();
      const yyyy = String(now.getFullYear());
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const bucket = kind === 'video' ? 'video' : 'images';
      const targetDir = path.join(resolvedMediaRoot, bucket, yyyy, mm);
      fs.mkdirSync(targetDir, { recursive: true });
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      cb(null, safeDiskFilename(file.originalname));
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 250 * 1024 * 1024, files: 20 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!ALLOWED_EXTS.has(ext)) {
        cb(new Error(`Unsupported file type: ${ext}`));
        return;
      }
      cb(null, true);
    },
  });

  router.get('/', (req, res) => {
    const kind = String(req.query.kind || '').trim();
    const q = String(req.query.q || '').trim();
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 36) || 36));
    const offset = (page - 1) * limit;

    const where: string[] = ["file_path NOT LIKE '/media/docs/%'"];
    const params: Array<string | number> = [];

    if (kind && ['image', 'video', 'document'].includes(kind)) {
      where.push('media_kind = ?');
      params.push(kind);
    }
    if (q) {
      const like = `%${q}%`;
      where.push('(filename LIKE ? OR title LIKE ? OR alt_text LIKE ? OR file_path LIKE ?)');
      params.push(like, like, like, like);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const total = Number(
      (db.prepare(`SELECT COUNT(*) AS c FROM media ${whereSql}`).get(...params) as { c: number }).c
    );

    const items = db
      .prepare(
        `SELECT * FROM media ${whereSql}
         ORDER BY uploaded_at DESC, id DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    res.json({ items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
  });

  router.post('/upload', upload.array('files', 20), async (req, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) || [];
    if (files.length === 0) {
      res.status(400).json({ error: 'No files uploaded' });
      return;
    }

    const insertStmt = db.prepare(`
      INSERT INTO media (file_path, filename, mime_type, media_kind, size_bytes, poster_path, title, alt_text, uploaded_by, uploaded_by_username, uploaded_at)
      VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?)
    `);

    const created = [];
    const now = new Date().toISOString();
    const authedUser = (req as AuthedRequest).user;
    const uploadedBy = authedUser?.id ?? null;
    const uploadedByUsername = authedUser?.username ?? '';

    for (const f of files) {
      const relFromMedia = path.relative(resolvedMediaRoot, path.resolve(f.path)).replace(/\\/g, '/');
      if (relFromMedia.startsWith('..') || path.isAbsolute(relFromMedia)) {
        res.status(400).json({ error: 'Invalid upload path' });
        return;
      }
      const ext = path.extname(f.filename).toLowerCase();
      const kind = inferMediaKind(ext);
      const mime = f.mimetype && f.mimetype !== 'application/octet-stream' ? f.mimetype : inferMimeType(ext);
      const fileUrl = '/media/' + relFromMedia.split('/').map((s) => encodeURIComponent(s)).join('/');
      const title = path.basename(f.originalname, path.extname(f.originalname));

      const info = insertStmt.run(
        fileUrl,
        f.filename,
        mime,
        kind,
        f.size,
        title,
        title,
        uploadedBy,
        uploadedByUsername,
        now
      );
      const mediaId = Number(info.lastInsertRowid);

      if (kind === 'video') {
        try {
          const brand = getBrandConfig(db);
          const signature = `${brand.siteName.toUpperCase()}${brand.siteNameZh ? ` · ${brand.siteNameZh}` : ''}`;
          const excerpt = `Community Video Archive${brand.siteNameZh ? ` · ${brand.siteNameZh}影像记录` : ''}`;
          const posterUrl = await generateVideoPosterAsync(mediaId, path.resolve(f.path), title, now, mediaDir, {
            signature,
            videoArchiveExcerpt: excerpt,
          });
          db.prepare('UPDATE media SET poster_path = ? WHERE id = ?').run(posterUrl, mediaId);
        } catch {
          // non-fatal fallback
        }
      }

      const row = db.prepare('SELECT * FROM media WHERE id = ?').get(mediaId);
      created.push(row);
    }

    logAudit(db, req, {
      action: 'media.upload',
      targetType: 'media',
      targetLabel: `${created.length} file${created.length === 1 ? '' : 's'}`,
    });
    res.status(201).json({ items: created });
  });

  router.patch('/:id', (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const existing = db.prepare('SELECT * FROM media WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing || String(existing.file_path || '').startsWith('/media/docs/')) {
      res.status(404).json({ error: 'Media item not found' });
      return;
    }
    if (req.user?.role === 'eventmgr' && Number(existing.uploaded_by) !== Number(req.user.id)) {
      res.status(403).json({ error: 'Event Manager accounts can only rename media files they uploaded.' });
      return;
    }

    const title = req.body?.title !== undefined ? String(req.body.title).trim() : String(existing.title);
    const altText = req.body?.alt_text !== undefined ? String(req.body.alt_text).trim() : String(existing.alt_text);

    db.prepare('UPDATE media SET title = ?, alt_text = ? WHERE id = ?').run(title, altText, id);
    res.json({ item: db.prepare('SELECT * FROM media WHERE id = ?').get(id) });
  });

  router.delete('/:id', (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const existing = db.prepare('SELECT file_path, uploaded_by FROM media WHERE id = ?').get(id) as
      | { file_path: string; uploaded_by: number | null }
      | undefined;
    if (!existing || existing.file_path.startsWith('/media/docs/')) {
      res.status(404).json({ error: 'Media item not found' });
      return;
    }
    if (req.user?.role === 'eventmgr' && Number(existing.uploaded_by) !== Number(req.user.id)) {
      res.status(403).json({ error: 'Event Manager accounts can only delete media files they uploaded.' });
      return;
    }

    // Strict containment check before deleting file on disk
    if (existing.file_path.startsWith('/media/')) {
      const rel = existing.file_path
        .slice('/media/'.length)
        .split('/')
        .map((s) => decodeURIComponent(s));
      const fullPath = path.resolve(resolvedMediaRoot, ...rel);
      const isContained =
        fullPath.startsWith(path.join(resolvedMediaRoot, 'images') + path.sep) ||
        fullPath.startsWith(path.join(resolvedMediaRoot, 'video') + path.sep);
      if (isContained && fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        fs.unlinkSync(fullPath);
      }
    }

    db.prepare('DELETE FROM media WHERE id = ?').run(id);
    logAudit(db, req, {
      action: 'media.delete',
      targetType: 'media',
      targetLabel: existing.file_path,
    });
    res.json({ ok: true });
  });

  router.post('/sync', (_req, res) => {
    const synced = syncMediaFromDisk(db, resolvedMediaRoot);
    res.json({ ok: true, synced });
  });

  return router;
}
