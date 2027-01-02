import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { hasCouncilAccess } from '../auth.js';
import { LEGACY_EXCLUDED_GALLERY_PREFIXES } from '../seedPresets.js';

function readAppVersion(): string {
  try {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const versionPath = path.resolve(dir, '..', '..', '..', 'VERSION');
    if (fs.existsSync(versionPath)) {
      const raw = fs.readFileSync(versionPath, 'utf8').trim();
      if (raw) return raw;
    }
  } catch {
    // ignore
  }
  return 'v0.5.8';
}

const APP_VERSION = readAppVersion();

interface PostRow {
  id: number;
  type: 'post' | 'page';
  slug: string;
  title: string;
  excerpt: string;
  content_html?: string;
  status: string;
  featured_image: string;
  cover_image: string;
  author_name: string;
  published_at: string;
  updated_at: string;
  original_url: string;
  is_featured: number;
  reading_minutes: number;
}

function hydrateTaxonomies(db: DatabaseSync, posts: PostRow[]) {
  if (posts.length === 0) return [];
  const ids = posts.map((p) => p.id);
  const placeholders = ids.map(() => '?').join(',');

  const catRows = db
    .prepare(
      `SELECT pc.post_id, c.id, c.name, c.slug
       FROM post_categories pc
       JOIN categories c ON c.id = pc.category_id
       WHERE pc.post_id IN (${placeholders})
       ORDER BY c.name ASC`
    )
    .all(...ids) as Array<{ post_id: number; id: number; name: string; slug: string }>;

  const tagRows = db
    .prepare(
      `SELECT pt.post_id, t.id, t.name, t.slug
       FROM post_tags pt
       JOIN tags t ON t.id = pt.tag_id
       WHERE pt.post_id IN (${placeholders})
       ORDER BY t.name ASC`
    )
    .all(...ids) as Array<{ post_id: number; id: number; name: string; slug: string }>;

  const catsByPost = new Map<number, Array<{ id: number; name: string; slug: string }>>();
  for (const r of catRows) {
    const arr = catsByPost.get(r.post_id) || [];
    arr.push({ id: r.id, name: r.name, slug: r.slug });
    catsByPost.set(r.post_id, arr);
  }

  const tagsByPost = new Map<number, Array<{ id: number; name: string; slug: string }>>();
  for (const r of tagRows) {
    const arr = tagsByPost.get(r.post_id) || [];
    arr.push({ id: r.id, name: r.name, slug: r.slug });
    tagsByPost.set(r.post_id, arr);
  }

  return posts.map((p) => ({
    ...p,
    is_featured: Boolean(p.is_featured),
    categories: catsByPost.get(p.id) || [],
    tags: tagsByPost.get(p.id) || [],
  }));
}

export function createPublicRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/site', (_req, res) => {
    const settingsRows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{
      key: string;
      value: string;
    }>;
    const settings: Record<string, string> = {};
    for (const r of settingsRows) {
      if (r.key.startsWith('council_') || r.key.startsWith('mail_') || r.key.startsWith('payment_secret_')) continue;
      settings[r.key] = r.value;
    }

    const pages = db
      .prepare(
        `SELECT id, slug, title, published_at, sort_order
         FROM posts
         WHERE type = 'page' AND status = 'published'
         ORDER BY CASE WHEN sort_order > 0 THEN sort_order ELSE 999 END ASC, id ASC`
      )
      .all();

    const categories = db
      .prepare(
        `SELECT c.id, c.name, c.slug, c.description,
                COUNT(p.id) AS post_count
         FROM categories c
         LEFT JOIN post_categories pc ON pc.category_id = c.id
         LEFT JOIN posts p ON p.id = pc.post_id AND p.type = 'post' AND p.status = 'published'
         GROUP BY c.id
         ORDER BY post_count DESC, c.name ASC`
      )
      .all();

    const tags = db
      .prepare(
        `SELECT t.id, t.name, t.slug,
                COUNT(p.id) AS post_count
         FROM tags t
         LEFT JOIN post_tags pt ON pt.tag_id = t.id
         LEFT JOIN posts p ON p.id = pt.post_id AND p.type = 'post' AND p.status = 'published'
         GROUP BY t.id
         ORDER BY post_count DESC, t.name ASC`
      )
      .all();

    const years = db
      .prepare(
        `SELECT substr(published_at, 1, 4) AS year, COUNT(*) AS post_count
         FROM posts
         WHERE type = 'post' AND status = 'published'
         GROUP BY year
         ORDER BY year DESC`
      )
      .all();

    const stats = {
      posts: Number(
        (db.prepare("SELECT COUNT(*) AS c FROM posts WHERE type = 'post' AND status = 'published'").get() as { c: number }).c
      ),
      pages: Number(
        (db.prepare("SELECT COUNT(*) AS c FROM posts WHERE type = 'page' AND status = 'published'").get() as { c: number }).c
      ),
      images: Number((db.prepare("SELECT COUNT(*) AS c FROM media WHERE media_kind = 'image'").get() as { c: number }).c),
      videos: Number(
        (db.prepare("SELECT COUNT(*) AS c FROM media WHERE media_kind = 'video' AND file_path LIKE '/media/video/%'").get() as { c: number }).c
      ),
    };

    res.json({ version: APP_VERSION, settings, pages, categories, tags, years, stats });
  });

  router.get('/home', (_req, res) => {
    const featuredRow = db
      .prepare(
        `SELECT id, type, slug, title, excerpt, status, featured_image, cover_image,
                author_name, published_at, updated_at, original_url, is_featured, reading_minutes
         FROM posts
         WHERE type = 'post' AND status = 'published'
         ORDER BY is_featured DESC, (cover_image != '') DESC, published_at DESC
         LIMIT 1`
      )
      .get() as PostRow | undefined;

    const featured = featuredRow ? hydrateTaxonomies(db, [featuredRow])[0] : null;
    const excludeId = featured ? featured.id : -1;

    const recentRows = db
      .prepare(
        `SELECT id, type, slug, title, excerpt, status, featured_image, cover_image,
                author_name, published_at, updated_at, original_url, is_featured, reading_minutes
         FROM posts
         WHERE type = 'post' AND status = 'published' AND id != ?
         ORDER BY published_at DESC
         LIMIT 9`
      )
      .all(excludeId) as unknown as PostRow[];

    const byCat = (catSlug: string, limit: number) => {
      const rows = db
        .prepare(
          `SELECT p.id, p.type, p.slug, p.title, p.excerpt, p.status, p.featured_image, p.cover_image,
                  p.author_name, p.published_at, p.updated_at, p.original_url, p.is_featured, p.reading_minutes
           FROM posts p
           JOIN post_categories pc ON pc.post_id = p.id
           JOIN categories c ON c.id = pc.category_id
           WHERE p.type = 'post' AND p.status = 'published' AND c.slug = ?
           ORDER BY p.published_at DESC
           LIMIT ?`
        )
        .all(catSlug, limit) as unknown as PostRow[];
      return hydrateTaxonomies(db, rows);
    };

    const videos = db
      .prepare(
        `SELECT m.id, m.file_path, m.filename, m.mime_type, m.size_bytes, m.poster_path,
                m.title, m.alt_text, m.post_id, m.uploaded_at,
                p.title AS post_title, p.slug AS post_slug, p.published_at AS post_date
         FROM media m
         LEFT JOIN posts p ON p.id = m.post_id
         WHERE m.media_kind = 'video' AND m.file_path LIKE '/media/video/%' AND m.file_path LIKE '%.mp4'
         ORDER BY COALESCE(p.published_at, m.uploaded_at) DESC
         LIMIT 6`
      )
      .all();

    const years = db
      .prepare(
        `SELECT substr(published_at, 1, 4) AS year, COUNT(*) AS post_count
         FROM posts
         WHERE type = 'post' AND status = 'published'
         GROUP BY year
         ORDER BY year DESC`
      )
      .all();

    // Resolve Homepage Hero Slideshow (Dynamic Random Pick or Manual Selection)
    const heroRows = db
      .prepare("SELECT key, value FROM site_settings WHERE key IN ('hero_slides_mode', 'hero_random_count', 'hero_slides_json')")
      .all() as Array<{ key: string; value: string }>;
    const heroCfg = Object.fromEntries(heroRows.map((r) => [r.key, r.value]));
    const requestedMode = heroCfg.hero_slides_mode === 'manual' ? 'manual' : 'random';
    const parsedCount = Number(heroCfg.hero_random_count);
    const randomCount = Number.isFinite(parsedCount) ? Math.min(12, Math.max(3, Math.round(parsedCount))) : 6;

    type HeroPosition = 'object-center' | 'object-top' | 'object-bottom';
    interface ResolvedHeroSlide {
      src: string;
      captionEn: string;
      captionZh: string;
      position: HeroPosition;
    }

    const normalizePos = (raw: unknown): HeroPosition =>
      raw === 'object-top' || raw === 'object-bottom' ? raw : 'object-center';

    let heroSlides: ResolvedHeroSlide[] = [];
    let resolvedMode: 'random' | 'manual' = requestedMode;

    if (requestedMode === 'manual' && heroCfg.hero_slides_json) {
      try {
        const parsed = JSON.parse(heroCfg.hero_slides_json);
        if (Array.isArray(parsed)) {
          heroSlides = parsed
            .filter(
              (item): item is Record<string, unknown> =>
                Boolean(
                  item &&
                    typeof item === 'object' &&
                    typeof (item as Record<string, unknown>).src === 'string' &&
                    String((item as Record<string, unknown>).src).trim()
                )
            )
            .slice(0, 20)
            .map((item) => ({
              src: String(item.src).trim(),
              captionEn: String(item.captionEn || '').trim(),
              captionZh: String(item.captionZh || '').trim(),
              position: normalizePos(item.position),
            }));
        }
      } catch {
        heroSlides = [];
      }
    }

    if (heroSlides.length === 0) {
      resolvedMode = 'random';
      const excludeClauses = [
        "media_kind = 'image'",
        "file_path NOT LIKE '/media/docs/%'",
        "file_path NOT LIKE '/media/images/covers/%'",
        "lower(file_path) NOT LIKE '%.svg'",
        "lower(file_path) NOT LIKE '%.poster.%'",
        "lower(filename) NOT LIKE '%icon%'",
        "lower(filename) NOT LIKE '%logo%'",
      ];
      const excludeParams: Array<string | number> = [];
      for (const prefix of LEGACY_EXCLUDED_GALLERY_PREFIXES) {
        excludeClauses.push('filename NOT LIKE ?');
        excludeParams.push(prefix);
      }
      const randomPhotos = db
        .prepare(
          `SELECT file_path, title
           FROM media
           WHERE ${excludeClauses.join(' AND ')}
           ORDER BY RANDOM()
           LIMIT ?`
        )
        .all(...excludeParams, randomCount) as Array<{ file_path: string; title: string }>;

      heroSlides = randomPhotos.map((p) => ({
        src: p.file_path,
        captionEn: String(p.title || '').trim(),
        captionZh: String(p.title || '').trim(),
        position: 'object-center' as HeroPosition,
      }));
    }

    res.json({
      featured,
      recent: hydrateTaxonomies(db, recentRows),
      events: byCat('events', 4),
      training: byCat('training', 4),
      videos,
      years,
      heroSlides,
      heroSlidesMode: resolvedMode,
    });
  });

  router.get('/posts', (req, res) => {
    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim();
    const tag = String(req.query.tag || '').trim();
    const year = String(req.query.year || '').trim();
    const sort = String(req.query.sort || 'newest') === 'oldest' ? 'ASC' : 'DESC';
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(48, Math.max(1, Number(req.query.limit || 12) || 12));
    const offset = (page - 1) * limit;

    const where: string[] = ["p.type = 'post'", "p.status = 'published'"];
    const params: Array<string | number> = [];

    if (category) {
      where.push(
        'EXISTS (SELECT 1 FROM post_categories pc JOIN categories c ON c.id = pc.category_id WHERE pc.post_id = p.id AND c.slug = ?)'
      );
      params.push(category);
    }
    if (tag) {
      where.push(
        'EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id AND t.slug = ?)'
      );
      params.push(tag);
    }
    if (year && /^\d{4}$/.test(year)) {
      where.push("substr(p.published_at, 1, 4) = ?");
      params.push(year);
    }
    if (q) {
      const safeFts = q
        .replace(/["'*():^]/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .map((tok) => `"${tok}"*`)
        .join(' AND ');
      const like = `%${q}%`;
      if (safeFts) {
        where.push(
          '(p.id IN (SELECT rowid FROM posts_fts WHERE posts_fts MATCH ?) OR p.title LIKE ? OR p.plain_text LIKE ?)'
        );
        params.push(safeFts, like, like);
      } else {
        where.push('(p.title LIKE ? OR p.plain_text LIKE ?)');
        params.push(like, like);
      }
    }

    const whereSql = where.join(' AND ');
    const total = Number(
      (db.prepare(`SELECT COUNT(*) AS c FROM posts p WHERE ${whereSql}`).get(...params) as { c: number }).c
    );

    const rows = db
      .prepare(
        `SELECT p.id, p.type, p.slug, p.title, p.excerpt, p.status, p.featured_image, p.cover_image,
                p.author_name, p.published_at, p.updated_at, p.original_url, p.is_featured, p.reading_minutes
         FROM posts p
         WHERE ${whereSql}
         ORDER BY p.published_at ${sort}, p.id ${sort}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as unknown as PostRow[];

    res.json({
      items: hydrateTaxonomies(db, rows),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  });

  router.get('/posts/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid post ID' });
      return;
    }

    const row = db
      .prepare(
        `SELECT id, type, slug, title, excerpt, content_html, status, featured_image, cover_image,
                author_name, published_at, updated_at, original_url, is_featured, reading_minutes
         FROM posts
         WHERE id = ? AND type = 'post' AND status = 'published'`
      )
      .get(id) as PostRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }

    const [post] = hydrateTaxonomies(db, [row]);

    const comments = db
      .prepare(
        `SELECT id, author_name, content_html, created_at
         FROM comments
         WHERE post_id = ? AND status = 'approved'
         ORDER BY created_at ASC`
      )
      .all(id);

    const prev = db
      .prepare(
        `SELECT id, slug, title, published_at, cover_image
         FROM posts
         WHERE type = 'post' AND status = 'published'
           AND (published_at < ? OR (published_at = ? AND id < ?))
         ORDER BY published_at DESC, id DESC
         LIMIT 1`
      )
      .get(row.published_at, row.published_at, row.id) || null;

    const next = db
      .prepare(
        `SELECT id, slug, title, published_at, cover_image
         FROM posts
         WHERE type = 'post' AND status = 'published'
           AND (published_at > ? OR (published_at = ? AND id > ?))
         ORDER BY published_at ASC, id ASC
         LIMIT 1`
      )
      .get(row.published_at, row.published_at, row.id) || null;

    res.json({ post, comments, prev, next });
  });

  router.get('/pages/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const row = db
      .prepare(
        `SELECT id, type, slug, title, excerpt, content_html, status, featured_image, cover_image,
                author_name, published_at, updated_at, original_url, is_featured, reading_minutes,
                page_config_json
         FROM posts
         WHERE type = 'page' AND status = 'published' AND lower(slug) = ?`
      )
      .get(slug) as (PostRow & { page_config_json?: string }) | undefined;

    if (!row) {
      res.status(404).json({ error: 'Page not found' });
      return;
    }

    let pageConfig: Record<string, unknown> | null = null;
    if (row.page_config_json) {
      try {
        const parsed = JSON.parse(row.page_config_json);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          pageConfig = parsed as Record<string, unknown>;
        }
      } catch {
        pageConfig = null;
      }
    }
    const { page_config_json: _ignoredConfig, ...cleanRow } = row;

    const allPages = db
      .prepare(
        `SELECT id, slug, title, sort_order
         FROM posts
         WHERE type = 'page' AND status = 'published'
         ORDER BY CASE WHEN sort_order > 0 THEN sort_order ELSE 999 END ASC, id ASC`
      )
      .all();

    if (slug === 'internalarchive') {
      const access = hasCouncilAccess(db, req);
      const reqRow = db
        .prepare("SELECT value FROM site_settings WHERE key = 'council_require_passcode'")
        .get() as { value: string } | undefined;
      if (!access.authorized) {
        res.json({
          page: {
            ...cleanRow,
            content_html: '',
            excerpt: '',
            page_config: null,
            is_featured: Boolean(cleanRow.is_featured),
            locked: true,
          },
          pages: allPages,
          councilAccess: {
            authorized: false,
            isAdmin: false,
            email: null,
            requirePasscode: reqRow?.value === 'true',
          },
        });
        return;
      }
      res.json({
        page: { ...cleanRow, page_config: pageConfig, is_featured: Boolean(cleanRow.is_featured), locked: false },
        pages: allPages,
        councilAccess: {
          authorized: true,
          isAdmin: access.isAdmin,
          email: access.email,
          requirePasscode: reqRow?.value === 'true',
        },
      });
      return;
    }

    res.json({
      page: { ...cleanRow, page_config: pageConfig, is_featured: Boolean(cleanRow.is_featured), locked: false },
      pages: allPages,
    });
  });

  router.get('/gallery', (req, res) => {
    const kind = String(req.query.kind || 'video') === 'image' ? 'image' : 'video';
    const year = String(req.query.year || '').trim();
    const scope = String(req.query.scope || 'all').trim();
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(60, Math.max(1, Number(req.query.limit || 24) || 24));
    const offset = (page - 1) * limit;

    const where: string[] = ['m.media_kind = ?'];
    const params: Array<string | number> = [kind];

    if (kind === 'video') {
      // Show canonical MP4 videos under /media/video/ (avoids duplicate /media/images/*.mp4 copies without posters)
      where.push("m.file_path LIKE '/media/video/%' AND m.file_path LIKE '%.mp4'");
    } else {
      // Exclude tiny site icon/logo duplicates from community photo wall
      for (const prefix of LEGACY_EXCLUDED_GALLERY_PREFIXES) {
        where.push('m.filename NOT LIKE ?');
        params.push(prefix);
      }
    }

    if (scope === 'quoted') {
      where.push(
        "EXISTS (SELECT 1 FROM posts p2 WHERE p2.content_html LIKE '%' || m.file_path || '%' OR p2.featured_image = m.file_path OR p2.cover_image = m.file_path)"
      );
    } else if (scope === 'unquoted') {
      where.push(
        "NOT EXISTS (SELECT 1 FROM posts p2 WHERE p2.content_html LIKE '%' || m.file_path || '%' OR p2.featured_image = m.file_path OR p2.cover_image = m.file_path)"
      );
    }

    const yearExpr = `CASE
      WHEN m.file_path GLOB '/media/images/[12][0-9][0-9][0-9]/*' THEN substr(m.file_path, 15, 4)
      WHEN m.file_path GLOB '/media/video/[12][0-9][0-9][0-9]/*' THEN substr(m.file_path, 14, 4)
      ELSE substr(COALESCE(p.published_at, m.uploaded_at), 1, 4)
    END`;

    const baseWhereSql = where.join(' AND ');
    const availableYears = (
      db
        .prepare(
          `SELECT DISTINCT (${yearExpr}) AS year
           FROM media m
           LEFT JOIN posts p ON p.id = m.post_id
           WHERE ${baseWhereSql}
           ORDER BY year DESC`
        )
        .all(...params) as Array<{ year: string | null }>
    )
      .map((r) => String(r.year || '').trim())
      .filter((y) => /^\d{4}$/.test(y));

    if (year && /^\d{4}$/.test(year)) {
      where.push(`(${yearExpr}) = ?`);
      params.push(year);
    }

    const whereSql = where.join(' AND ');
    const total = Number(
      (
        db
          .prepare(`SELECT COUNT(*) AS c FROM media m LEFT JOIN posts p ON p.id = m.post_id WHERE ${whereSql}`)
          .get(...params) as { c: number }
      ).c
    );

    const items = db
      .prepare(
        `SELECT m.id, m.file_path, m.filename, m.mime_type, m.media_kind, m.size_bytes,
                m.poster_path, m.title, m.alt_text, m.post_id, m.uploaded_at,
                p.title AS post_title, p.slug AS post_slug, p.published_at AS post_date
         FROM media m
         LEFT JOIN posts p ON p.id = m.post_id
         WHERE ${whereSql}
         ORDER BY (${yearExpr}) DESC, COALESCE(p.published_at, m.uploaded_at) DESC, m.id DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    res.json({
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      years: availableYears,
    });
  });

  router.get('/search', (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.json({ posts: [], pages: [], videos: [] });
      return;
    }
    const like = `%${q}%`;
    const safeFts = q
      .replace(/["'*():^]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .map((tok) => `"${tok}"*`)
      .join(' AND ');

    const posts = safeFts
      ? db
          .prepare(
            `SELECT id, slug, title, excerpt, published_at, cover_image
             FROM posts
             WHERE type = 'post' AND status = 'published'
               AND (id IN (SELECT rowid FROM posts_fts WHERE posts_fts MATCH ?) OR title LIKE ? OR plain_text LIKE ?)
             ORDER BY published_at DESC
             LIMIT 8`
          )
          .all(safeFts, like, like)
      : db
          .prepare(
            `SELECT id, slug, title, excerpt, published_at, cover_image
             FROM posts
             WHERE type = 'post' AND status = 'published' AND (title LIKE ? OR plain_text LIKE ?)
             ORDER BY published_at DESC
             LIMIT 8`
          )
          .all(like, like);

    const pages = db
      .prepare(
        `SELECT id, slug, title, excerpt
         FROM posts
         WHERE type = 'page' AND status = 'published' AND (title LIKE ? OR plain_text LIKE ?)
         LIMIT 5`
      )
      .all(like, like);

    const videos = db
      .prepare(
        `SELECT m.id, m.title, m.file_path, m.poster_path, m.post_id, p.title AS post_title, p.slug AS post_slug
         FROM media m
         LEFT JOIN posts p ON p.id = m.post_id
         WHERE m.media_kind = 'video' AND m.file_path LIKE '%.mp4'
           AND (m.title LIKE ? OR m.filename LIKE ? OR p.title LIKE ?)
         LIMIT 5`
      )
      .all(like, like, like);

    res.json({ posts, pages, videos });
  });

  return router;
}
