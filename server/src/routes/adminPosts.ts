import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireNonEventMgrRole, type AuthedRequest } from '../auth.js';
import {
  ensureUniqueSlug,
  estimateReadingMinutes,
  extractFirstImage,
  makeExcerpt,
  stripHtml,
} from '../db.js';
import { sanitizeRichHtml } from '../sanitize.js';
import { generateAutoCoverAsync } from '../coverGenerator.js';
import { logAudit } from '../audit.js';
import { getBrandConfig } from '../brand.js';

interface AdminPostPayload {
  type?: 'post' | 'page';
  title?: string;
  slug?: string;
  excerpt?: string;
  content_html?: string;
  status?: 'published' | 'draft' | 'archived';
  featured_image?: string;
  author_name?: string;
  published_at?: string;
  is_featured?: boolean;
  category_ids?: number[];
  tag_ids?: number[];
  page_config?: Record<string, unknown> | null;
}

function parsePageConfig(raw: unknown): Record<string, unknown> | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function getPostWithTaxonomies(db: DatabaseSync, id: number) {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!post) return null;
  const categories = db
    .prepare(
      `SELECT c.id, c.name, c.slug
       FROM post_categories pc JOIN categories c ON c.id = pc.category_id
       WHERE pc.post_id = ? ORDER BY c.name ASC`
    )
    .all(id);
  const tags = db
    .prepare(
      `SELECT t.id, t.name, t.slug
       FROM post_tags pt JOIN tags t ON t.id = pt.tag_id
       WHERE pt.post_id = ? ORDER BY t.name ASC`
    )
    .all(id);
  const { page_config_json, ...rest } = post;
  return {
    ...rest,
    is_featured: Boolean(post.is_featured),
    page_config: parsePageConfig(page_config_json),
    categories,
    tags,
  };
}

export function createAdminPostsRouter(db: DatabaseSync, mediaDir?: string): Router {
  const router = Router();
  router.use(requireNonEventMgrRole);

  router.get('/', (req: AuthedRequest, res) => {
    const isAdminRole = req.user?.role === 'admin';
    const type = String(req.query.type || 'post') === 'page' ? 'page' : 'post';
    const status = String(req.query.status || '').trim();
    const category = String(req.query.category || '').trim();
    const q = String(req.query.q || '').trim();
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25) || 25));
    const offset = (page - 1) * limit;

    const where: string[] = ['p.type = ?'];
    const params: Array<string | number> = [type];

    // Base filters without status (for live status facet counts)
    const whereNoStatus: string[] = ['p.type = ?'];
    const paramsNoStatus: Array<string | number> = [type];

    // Base filters without category (for live category facet counts)
    const whereNoCategory: string[] = ['p.type = ?'];
    const paramsNoCategory: Array<string | number> = [type];

    // Hide the restricted Internal Archive (internalarchive) page from editor-role accounts
    if (type === 'page' && !isAdminRole) {
      where.push("p.slug != 'internalarchive'");
      whereNoStatus.push("p.slug != 'internalarchive'");
      whereNoCategory.push("p.slug != 'internalarchive'");
    }

    if (status && ['published', 'draft', 'archived'].includes(status)) {
      where.push('p.status = ?');
      params.push(status);
      whereNoCategory.push('p.status = ?');
      paramsNoCategory.push(status);
    }
    if (category === '__none__') {
      const noCatClause = 'NOT EXISTS (SELECT 1 FROM post_categories pc WHERE pc.post_id = p.id)';
      where.push(noCatClause);
      whereNoStatus.push(noCatClause);
    } else if (category) {
      const catClause =
        'EXISTS (SELECT 1 FROM post_categories pc JOIN categories c ON c.id = pc.category_id WHERE pc.post_id = p.id AND c.slug = ?)';
      where.push(catClause);
      params.push(category);
      whereNoStatus.push(catClause);
      paramsNoStatus.push(category);
    }
    if (q) {
      const like = `%${q}%`;
      const qClause = '(p.title LIKE ? OR p.slug LIKE ? OR p.plain_text LIKE ?)';
      where.push(qClause);
      params.push(like, like, like);
      whereNoStatus.push(qClause);
      paramsNoStatus.push(like, like, like);
      whereNoCategory.push(qClause);
      paramsNoCategory.push(like, like, like);
    }

    const whereSql = where.join(' AND ');
    const total = Number(
      (db.prepare(`SELECT COUNT(*) AS c FROM posts p WHERE ${whereSql}`).get(...params) as { c: number }).c
    );

    const statusRows = db
      .prepare(
        `SELECT p.status, COUNT(*) AS c FROM posts p WHERE ${whereNoStatus.join(' AND ')} GROUP BY p.status`
      )
      .all(...paramsNoStatus) as Array<{ status: string; c: number }>;
    const statusCounts = { all: 0, published: 0, draft: 0, archived: 0 };
    for (const r of statusRows) {
      const cnt = Number(r.c || 0);
      statusCounts.all += cnt;
      if (r.status === 'published' || r.status === 'draft' || r.status === 'archived') {
        statusCounts[r.status] = cnt;
      }
    }

    const categoryCounts: Record<string, number> = {};
    if (type === 'post') {
      const catRows = db
        .prepare(
          `SELECT c.slug, COUNT(DISTINCT p.id) AS c
           FROM categories c
           LEFT JOIN post_categories pc ON pc.category_id = c.id
           LEFT JOIN posts p ON p.id = pc.post_id AND ${whereNoCategory.join(' AND ')}
           GROUP BY c.id`
        )
        .all(...paramsNoCategory) as Array<{ slug: string; c: number }>;
      for (const r of catRows) {
        categoryCounts[r.slug] = Number(r.c || 0);
      }
      const uncatRow = db
        .prepare(
          `SELECT COUNT(*) AS c FROM posts p
           WHERE ${whereNoCategory.join(' AND ')}
             AND NOT EXISTS (SELECT 1 FROM post_categories pc WHERE pc.post_id = p.id)`
        )
        .get(...paramsNoCategory) as { c: number };
      categoryCounts.__none__ = Number(uncatRow?.c || 0);
    }

    const orderBySql =
      type === 'page'
        ? 'ORDER BY CASE WHEN p.sort_order > 0 THEN p.sort_order ELSE 999 END ASC, p.id ASC'
        : 'ORDER BY p.published_at DESC, p.id DESC';

    const rows = db
      .prepare(
        `SELECT p.id, p.type, p.slug, p.title, p.status, p.cover_image, p.featured_image,
                p.author_name, p.published_at, p.updated_at, p.is_featured, p.reading_minutes, p.sort_order
         FROM posts p
         WHERE ${whereSql}
         ${orderBySql}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as Array<Record<string, unknown>>;

    const items = rows.map((r) => {
      const cats = db
        .prepare(
          `SELECT c.id, c.name, c.slug FROM post_categories pc JOIN categories c ON c.id = pc.category_id WHERE pc.post_id = ?`
        )
        .all(Number(r.id));
      return { ...r, is_featured: Boolean(r.is_featured), categories: cats };
    });

    res.json({
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      statusCounts,
      categoryCounts,
    });
  });

  router.put('/reorder', (req, res) => {
    const rawIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
    const orderedIds = rawIds
      .map((v: unknown) => Number(v))
      .filter((n: number) => Number.isInteger(n) && n > 0);
    if (orderedIds.length === 0) {
      res.status(400).json({ error: 'orderedIds must be a non-empty array of page IDs' });
      return;
    }

    db.exec('BEGIN;');
    try {
      const upd = db.prepare("UPDATE posts SET sort_order = ? WHERE id = ? AND type = 'page'");
      orderedIds.forEach((id: number, idx: number) => {
        upd.run(idx + 1, id);
      });
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    logAudit(db, req, {
      action: 'page.reorder',
      targetType: 'page',
      targetLabel: `${orderedIds.length} pages`,
    });
    res.json({ ok: true, orderedIds });
  });

  router.get('/:id', (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const post = getPostWithTaxonomies(db, id);
    if (!post) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const postRecord = post as Record<string, unknown>;
    if (postRecord.type === 'page' && postRecord.slug === 'internalarchive' && req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required to access the Internal Archive page.' });
      return;
    }
    res.json({ post });
  });

  router.post('/', async (req, res) => {
    const body = (req.body || {}) as AdminPostPayload;
    const type: 'post' | 'page' = body.type === 'page' ? 'page' : 'post';
    const title = String(body.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Title is required' });
      return;
    }

    const status = ['published', 'draft', 'archived'].includes(String(body.status))
      ? (body.status as 'published' | 'draft' | 'archived')
      : 'draft';
    const slug = ensureUniqueSlug(db, type, body.slug || title);
    const contentHtml = sanitizeRichHtml(String(body.content_html || ''));
    const plainText = stripHtml(contentHtml);
    const excerpt = String(body.excerpt || '').trim() || makeExcerpt(plainText, 180);
    const featuredImage = String(body.featured_image || '').trim();
    const coverImage = featuredImage || extractFirstImage(contentHtml);
    const readingMinutes = estimateReadingMinutes(plainText);
    const now = new Date().toISOString();
    const publishedAt = String(body.published_at || '').trim() || now;
    const authorName = String(body.author_name || '').trim() || getBrandConfig(db).defaultAuthor;
    const isFeatured = body.is_featured ? 1 : 0;

    let newId = 0;
    db.exec('BEGIN;');
    try {
      if (isFeatured && type === 'post') {
        db.prepare("UPDATE posts SET is_featured = 0 WHERE type = 'post'").run();
      }
      const nextSortOrder =
        type === 'page'
          ? Number(
              (
                db
                  .prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM posts WHERE type = 'page'")
                  .get() as { m: number }
              ).m
            ) + 1
          : 0;
      const result = db
        .prepare(
          `INSERT INTO posts (
            type, slug, title, excerpt, content_html, plain_text, status,
            featured_image, cover_image, author_name, published_at, updated_at,
            original_url, is_featured, reading_minutes, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?)`
        )
        .run(
          type,
          slug,
          title,
          excerpt,
          contentHtml,
          plainText,
          status,
          featuredImage,
          coverImage,
          authorName,
          publishedAt,
          now,
          isFeatured,
          readingMinutes,
          nextSortOrder
        );
      newId = Number(result.lastInsertRowid);

      const linkCat = db.prepare('INSERT OR IGNORE INTO post_categories (post_id, category_id) VALUES (?, ?)');
      for (const cid of body.category_ids || []) {
        if (Number.isInteger(Number(cid))) linkCat.run(newId, Number(cid));
      }
      const linkTag = db.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)');
      for (const tid of body.tag_ids || []) {
        if (Number.isInteger(Number(tid))) linkTag.run(newId, Number(tid));
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    // Automatically generate a cover (YouTube snapshot or editorial SVG card) for posts without a photo
    if (type === 'post' && !coverImage && mediaDir) {
      try {
        const catRow =
          (body.category_ids || []).length > 0
            ? (db
                .prepare('SELECT name FROM categories WHERE id = ?')
                .get(Number(body.category_ids![0])) as { name: string } | undefined)
            : undefined;
        const autoCover = await generateAutoCoverAsync(
          {
            postId: newId,
            title,
            excerpt,
            contentHtml,
            publishedAt,
            categoryLabel: catRow?.name,
          },
          mediaDir
        );
        db.prepare('UPDATE posts SET cover_image = ? WHERE id = ?').run(autoCover, newId);
      } catch {
        // non-fatal fallback
      }
    }

    logAudit(db, req, {
      action: `${type}.create`,
      targetType: type,
      targetLabel: `#${newId} ${title}`,
    });
    res.status(201).json({ post: getPostWithTaxonomies(db, newId) });
  });

  router.put('/:id', async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const existing = db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    if (existing.type === 'page' && existing.slug === 'internalarchive' && req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required to modify the Internal Archive page.' });
      return;
    }

    const body = (req.body || {}) as AdminPostPayload;
    const type: 'post' | 'page' = existing.type === 'page' ? 'page' : 'post';
    const title = body.title !== undefined ? String(body.title).trim() : String(existing.title);
    if (!title) {
      res.status(400).json({ error: 'Title is required' });
      return;
    }

    const status =
      body.status && ['published', 'draft', 'archived'].includes(body.status)
        ? body.status
        : String(existing.status);
    const slug =
      body.slug !== undefined
        ? ensureUniqueSlug(db, type, body.slug || title, id)
        : String(existing.slug);
    const contentHtml =
      body.content_html !== undefined
        ? sanitizeRichHtml(String(body.content_html))
        : String(existing.content_html);
    const stripped = stripHtml(contentHtml);
    const excerpt =
      body.excerpt !== undefined
        ? String(body.excerpt).trim() || makeExcerpt(stripped, 180)
        : String(existing.excerpt);
    const plainText = stripped || excerpt;
    const featuredImage =
      body.featured_image !== undefined
        ? String(body.featured_image).trim()
        : String(existing.featured_image);
    const coverImage = featuredImage || extractFirstImage(contentHtml);
    const readingMinutes = estimateReadingMinutes(plainText);
    const publishedAt =
      body.published_at !== undefined && String(body.published_at).trim()
        ? String(body.published_at).trim()
        : String(existing.published_at);
    const authorName =
      body.author_name !== undefined && String(body.author_name).trim()
        ? String(body.author_name).trim()
        : String(existing.author_name);
    const isFeatured =
      body.is_featured !== undefined ? (body.is_featured ? 1 : 0) : Number(existing.is_featured);
    let pageConfigJson = String(existing.page_config_json || '');
    if (body.page_config !== undefined) {
      if (body.page_config === null) {
        pageConfigJson = '';
      } else if (typeof body.page_config === 'object' && !Array.isArray(body.page_config)) {
        const serialized = JSON.stringify(body.page_config);
        if (serialized.length > 200_000) {
          res.status(400).json({ error: 'Page configuration payload is too large' });
          return;
        }
        pageConfigJson = serialized;
      }
    }
    const now = new Date().toISOString();

    db.exec('BEGIN;');
    try {
      if (isFeatured && type === 'post' && !existing.is_featured) {
        db.prepare("UPDATE posts SET is_featured = 0 WHERE type = 'post' AND id != ?").run(id);
      }
      db.prepare(
        `UPDATE posts SET
          slug = ?, title = ?, excerpt = ?, content_html = ?, plain_text = ?,
          status = ?, featured_image = ?, cover_image = ?, author_name = ?,
          published_at = ?, updated_at = ?, is_featured = ?, reading_minutes = ?,
          page_config_json = ?
         WHERE id = ?`
      ).run(
        slug,
        title,
        excerpt,
        contentHtml,
        plainText,
        status,
        featuredImage,
        coverImage,
        authorName,
        publishedAt,
        now,
        isFeatured,
        readingMinutes,
        pageConfigJson,
        id
      );

      if (Array.isArray(body.category_ids)) {
        db.prepare('DELETE FROM post_categories WHERE post_id = ?').run(id);
        const linkCat = db.prepare('INSERT OR IGNORE INTO post_categories (post_id, category_id) VALUES (?, ?)');
        for (const cid of body.category_ids) {
          if (Number.isInteger(Number(cid))) linkCat.run(id, Number(cid));
        }
      }
      if (Array.isArray(body.tag_ids)) {
        db.prepare('DELETE FROM post_tags WHERE post_id = ?').run(id);
        const linkTag = db.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)');
        for (const tid of body.tag_ids) {
          if (Number.isInteger(Number(tid))) linkTag.run(id, Number(tid));
        }
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    if (type === 'post' && !coverImage && mediaDir) {
      try {
        const catRow = db
          .prepare(
            'SELECT c.name FROM post_categories pc JOIN categories c ON c.id = pc.category_id WHERE pc.post_id = ? LIMIT 1'
          )
          .get(id) as { name: string } | undefined;
        const autoCover = await generateAutoCoverAsync(
          {
            postId: id,
            title,
            excerpt,
            contentHtml,
            publishedAt,
            categoryLabel: catRow?.name,
          },
          mediaDir
        );
        db.prepare('UPDATE posts SET cover_image = ? WHERE id = ?').run(autoCover, id);
      } catch {
        // non-fatal fallback
      }
    }

    logAudit(db, req, {
      action: `${type}.update`,
      targetType: type,
      targetLabel: `#${id} ${title}`,
    });
    res.json({ post: getPostWithTaxonomies(db, id) });
  });

  router.delete('/:id', (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const existing = db.prepare('SELECT type, slug FROM posts WHERE id = ?').get(id) as
      | { type: string; slug: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    if (existing.type === 'page' && existing.slug === 'internalarchive' && req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required to delete the Internal Archive page.' });
      return;
    }
    db.prepare('DELETE FROM posts WHERE id = ?').run(id);
    logAudit(db, req, {
      action: `${existing.type}.delete`,
      targetType: existing.type,
      targetLabel: `#${id} ${existing.slug}`,
    });
    res.json({ ok: true });
  });

  return router;
}
