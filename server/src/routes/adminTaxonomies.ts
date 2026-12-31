import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireNonEventMgrRole } from '../auth.js';
import { slugify } from '../db.js';

export function createAdminTaxonomiesRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use('/categories', requireNonEventMgrRole);
  router.use('/tags', requireNonEventMgrRole);

  // --- Categories ---
  router.get('/categories', (_req, res) => {
    const items = db
      .prepare(
        `SELECT c.id, c.name, c.slug, c.description, COUNT(p.id) AS post_count
         FROM categories c
         LEFT JOIN post_categories pc ON pc.category_id = c.id
         LEFT JOIN posts p ON p.id = pc.post_id AND p.type = 'post'
         GROUP BY c.id
         ORDER BY c.name ASC`
      )
      .all();
    res.json({ items });
  });

  router.post('/categories', (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Category name is required' });
      return;
    }
    const slug = slugify(String(req.body?.slug || name), `cat-${Date.now()}`);
    const description = String(req.body?.description || '').trim();
    try {
      const info = db
        .prepare('INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)')
        .run(name, slug, description);
      const item = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(info.lastInsertRowid));
      res.status(201).json({ item });
    } catch {
      res.status(409).json({ error: 'Category name or slug already exists' });
    }
  });

  router.put('/categories/:id', (req, res) => {
    const id = Number(req.params.id);
    const name = String(req.body?.name || '').trim();
    if (!Number.isInteger(id) || !name) {
      res.status(400).json({ error: 'Valid ID and name are required' });
      return;
    }
    const slug = slugify(String(req.body?.slug || name), `cat-${id}`);
    const description = String(req.body?.description || '').trim();
    try {
      const info = db
        .prepare('UPDATE categories SET name = ?, slug = ?, description = ? WHERE id = ?')
        .run(name, slug, description, id);
      if (info.changes === 0) {
        res.status(404).json({ error: 'Category not found' });
        return;
      }
      res.json({ item: db.prepare('SELECT * FROM categories WHERE id = ?').get(id) });
    } catch {
      res.status(409).json({ error: 'Category name or slug already exists' });
    }
  });

  router.delete('/categories/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Tags ---
  router.get('/tags', (_req, res) => {
    const items = db
      .prepare(
        `SELECT t.id, t.name, t.slug, COUNT(pt.post_id) AS post_count
         FROM tags t
         LEFT JOIN post_tags pt ON pt.tag_id = t.id
         GROUP BY t.id
         ORDER BY t.name ASC`
      )
      .all();
    res.json({ items });
  });

  router.post('/tags', (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Tag name is required' });
      return;
    }
    const slug = slugify(String(req.body?.slug || name), `tag-${Date.now()}`);
    try {
      const info = db.prepare('INSERT INTO tags (name, slug) VALUES (?, ?)').run(name, slug);
      res.status(201).json({ item: db.prepare('SELECT * FROM tags WHERE id = ?').get(Number(info.lastInsertRowid)) });
    } catch {
      res.status(409).json({ error: 'Tag name or slug already exists' });
    }
  });

  router.put('/tags/:id', (req, res) => {
    const id = Number(req.params.id);
    const name = String(req.body?.name || '').trim();
    if (!Number.isInteger(id) || !name) {
      res.status(400).json({ error: 'Valid ID and name are required' });
      return;
    }
    const slug = slugify(String(req.body?.slug || name), `tag-${id}`);
    try {
      const info = db.prepare('UPDATE tags SET name = ?, slug = ? WHERE id = ?').run(name, slug, id);
      if (info.changes === 0) {
        res.status(404).json({ error: 'Tag not found' });
        return;
      }
      res.json({ item: db.prepare('SELECT * FROM tags WHERE id = ?').get(id) });
    } catch {
      res.status(409).json({ error: 'Tag name or slug already exists' });
    }
  });

  router.delete('/tags/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM tags WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Tag not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Comments ---
  router.get('/comments', (_req, res) => {
    const items = db
      .prepare(
        `SELECT cm.*, p.title AS post_title, p.slug AS post_slug
         FROM comments cm
         JOIN posts p ON p.id = cm.post_id
         ORDER BY cm.created_at DESC`
      )
      .all();
    res.json({ items });
  });

  router.patch('/comments/:id', (req, res) => {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '');
    if (!Number.isInteger(id) || !['approved', 'pending', 'spam'].includes(status)) {
      res.status(400).json({ error: 'Invalid comment ID or status' });
      return;
    }
    const info = db.prepare('UPDATE comments SET status = ? WHERE id = ?').run(status, id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Comment not found' });
      return;
    }
    res.json({ item: db.prepare('SELECT * FROM comments WHERE id = ?').get(id) });
  });

  router.delete('/comments/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM comments WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Comment not found' });
      return;
    }
    res.json({ ok: true });
  });

  return router;
}
