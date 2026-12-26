import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function openDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  return db;
}

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('post', 'page')) DEFAULT 'post',
      slug TEXT NOT NULL,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL DEFAULT '',
      content_html TEXT NOT NULL DEFAULT '',
      plain_text TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('published', 'draft', 'archived')) DEFAULT 'published',
      featured_image TEXT NOT NULL DEFAULT '',
      cover_image TEXT NOT NULL DEFAULT '',
      author_name TEXT NOT NULL DEFAULT 'Western Canada Hunan Association',
      published_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      original_url TEXT NOT NULL DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      reading_minutes INTEGER NOT NULL DEFAULT 1,
      UNIQUE(type, slug)
    );

    CREATE INDEX IF NOT EXISTS idx_posts_type_status_date
      ON posts(type, status, published_at DESC);

    CREATE VIRTUAL TABLE IF NOT EXISTS posts_fts USING fts5(
      title,
      excerpt,
      plain_text,
      content='posts',
      content_rowid='id',
      tokenize='unicode61'
    );

    CREATE TRIGGER IF NOT EXISTS posts_ai AFTER INSERT ON posts BEGIN
      INSERT INTO posts_fts(rowid, title, excerpt, plain_text)
      VALUES (new.id, new.title, new.excerpt, new.plain_text);
    END;

    CREATE TRIGGER IF NOT EXISTS posts_ad AFTER DELETE ON posts BEGIN
      INSERT INTO posts_fts(posts_fts, rowid, title, excerpt, plain_text)
      VALUES ('delete', old.id, old.title, old.excerpt, old.plain_text);
    END;

    CREATE TRIGGER IF NOT EXISTS posts_au AFTER UPDATE ON posts BEGIN
      INSERT INTO posts_fts(posts_fts, rowid, title, excerpt, plain_text)
      VALUES ('delete', old.id, old.title, old.excerpt, old.plain_text);
      INSERT INTO posts_fts(rowid, title, excerpt, plain_text)
      VALUES (new.id, new.title, new.excerpt, new.plain_text);
    END;

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS post_categories (
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      PRIMARY KEY (post_id, category_id)
    );

    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS post_tags (
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (post_id, tag_id)
    );

    CREATE TABLE IF NOT EXISTS media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_path TEXT NOT NULL UNIQUE,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      media_kind TEXT NOT NULL CHECK(media_kind IN ('image', 'video', 'document')),
      size_bytes INTEGER NOT NULL DEFAULT 0,
      poster_path TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      alt_text TEXT NOT NULL DEFAULT '',
      post_id INTEGER REFERENCES posts(id) ON DELETE SET NULL,
      uploaded_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_media_kind_date
      ON media(media_kind, uploaded_at DESC);

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      content_html TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('approved', 'pending', 'spam')) DEFAULT 'approved',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'");
}

export function stripHtml(html: string): string {
  if (!html) return '';
  const withoutScripts = html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  const text = withoutScripts.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(text).replace(/\s+/g, ' ').trim();
}

export function makeExcerpt(plainText: string, maxLen = 180): string {
  const clean = plainText.trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen).replace(/\s+\S*$/, '').trim() + '…';
}

export function extractFirstImage(html: string): string {
  if (!html) return '';
  const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && imgMatch[1] && imgMatch[1].startsWith('/media/')) {
    return imgMatch[1];
  }
  const posterMatch = html.match(/<video[^>]+poster=["']([^"']+)["']/i);
  if (posterMatch && posterMatch[1] && posterMatch[1].startsWith('/media/')) {
    return posterMatch[1];
  }
  return '';
}

export function estimateReadingMinutes(plainText: string): number {
  if (!plainText) return 1;
  const cjkCount = (plainText.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
  const latinWords = plainText
    .replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = cjkCount / 320 + latinWords / 200;
  return Math.max(1, Math.round(minutes));
}

export function slugify(input: string, fallback = 'item'): string {
  let decoded = input;
  try {
    decoded = decodeURIComponent(input);
  } catch {
    decoded = input;
  }
  const cleaned = decoded
    .trim()
    .toLowerCase()
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
  return cleaned || fallback;
}

export function ensureUniqueSlug(
  db: DatabaseSync,
  type: 'post' | 'page',
  desiredSlug: string,
  excludeId?: number
): string {
  const base = slugify(desiredSlug, `${type}-${Date.now()}`);
  let candidate = base;
  let counter = 2;
  const checkStmt = excludeId
    ? db.prepare('SELECT id FROM posts WHERE type = ? AND slug = ? AND id != ?')
    : db.prepare('SELECT id FROM posts WHERE type = ? AND slug = ?');

  while (true) {
    const existing = excludeId
      ? checkStmt.get(type, candidate, excludeId)
      : checkStmt.get(type, candidate);
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}
