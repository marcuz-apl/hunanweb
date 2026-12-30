import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../src/db.js';
import { seedDatabase } from '../src/seed.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rawDir = path.join(rootDir, 'server', 'seed-data');
const mediaDir = path.join(rootDir, 'media');

describe('SQLite3 archive seeder', () => {
  it('imports all 120 posts, 5 pages, timestamps, rewritten media URLs, and VideoPress videos cleanly', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunanweb-seed-'));
    const dbPath = path.join(tmpDir, 'test.db');
    const coversDir = path.join(mediaDir, 'images', 'covers');
    const coversBefore = new Set(fs.existsSync(coversDir) ? fs.readdirSync(coversDir) : []);

    try {
      const summary = seedDatabase({ dbPath, rawDir, mediaDir, adminPassword: 'test-password' });
      assert.equal(summary.posts, 120);
      assert.equal(summary.pages, 5);
      assert.equal(summary.categories, 4);
      assert.equal(summary.tags, 3);
      assert.equal(summary.comments, 1);
      assert.ok(summary.media >= 470, `Expected >= 470 media files, got ${summary.media}`);
      assert.ok(summary.videos >= 22, `Expected >= 22 video files, got ${summary.videos}`);

      // Verify idempotency: running seed twice keeps counts identical
      const second = seedDatabase({ dbPath, rawDir, mediaDir, adminPassword: 'ignored-second-run' });
      assert.equal(second.posts, 120);
      assert.equal(second.pages, 5);

      const db = openDatabase(dbPath);
      try {
        // Exact timestamps preserved
        const p2263 = db.prepare('SELECT title, published_at, content_html, cover_image FROM posts WHERE id = 2263').get() as {
          title: string;
          published_at: string;
          content_html: string;
          cover_image: string;
        };
        assert.equal(p2263.published_at, '2024-12-18T20:40:37-07:00');
        assert.ok(p2263.cover_image.startsWith('/media/images/2024/12/'));
        assert.ok(!p2263.content_html.includes('hunan.ca/wp-content'));

        const p469 = db.prepare('SELECT title, published_at FROM posts WHERE id = 469').get() as {
          title: string;
          published_at: string;
        };
        assert.equal(p469.published_at, '2017-10-06T13:46:51+00:00');
        assert.ok(p469.title.includes('Bill Smith'));

        // VideoPress embed rewritten to local /media/video/YYYY/MM/
        const p698 = db.prepare('SELECT content_html FROM posts WHERE id = 698').get() as { content_html: string };
        assert.ok(p698.content_html.includes('/media/video/2018/03/mom_far_away_part_2.mp4'));
        assert.ok(p698.content_html.includes('/media/video/2018/03/mom_far_away_part_1.mp4'));
        assert.ok(!p698.content_html.includes('videos.files.wordpress.com'));

        // Zero leftover wp-content/uploads or videos.files.wordpress.com across all posts
        const badMedia = db
          .prepare(
            "SELECT id FROM posts WHERE content_html LIKE '%wp-content/uploads%' OR content_html LIKE '%videos.files.wordpress.com%' OR content_html LIKE '%video.wordpress.com%'"
          )
          .all();
        assert.equal(badMedia.length, 0, `Found leftover remote media URLs in posts: ${JSON.stringify(badMedia)}`);

        // Zero leftover WordPress / Jetpack / Swiper classes across all posts
        const wpClasses = db
          .prepare(
            "SELECT id FROM posts WHERE content_html LIKE '%wp-block-%' OR content_html LIKE '%tiled-gallery%' OR content_html LIKE '%swiper-%' OR content_html LIKE '%aligncenter%'"
          )
          .all();
        assert.equal(wpClasses.length, 0, `Found leftover WordPress classes in posts: ${JSON.stringify(wpClasses)}`);

        // Legacy galleries & slideshows converted cleanly to native hawc-gallery without losing images
        const p2242 = db.prepare('SELECT content_html FROM posts WHERE id = 2242').get() as { content_html: string };
        assert.ok(p2242.content_html.includes('class="hawc-gallery"'));
        assert.ok((p2242.content_html.match(/<img\b/g) || []).length >= 8);

        const p2003 = db.prepare('SELECT content_html FROM posts WHERE id = 2003').get() as { content_html: string };
        assert.ok(p2003.content_html.includes('class="hawc-gallery"'));
        assert.ok((p2003.content_html.match(/<img\b/g) || []).length >= 3);

        // Every published post now has a cover_image (real photo, YouTube snapshot, or auto editorial SVG)
        const missingCovers = db
          .prepare("SELECT id FROM posts WHERE type = 'post' AND status = 'published' AND (cover_image = '' OR cover_image IS NULL)")
          .all();
        assert.equal(missingCovers.length, 0, `Posts missing cover_image: ${JSON.stringify(missingCovers)}`);

        // Logo setting points to ./public banner (/hawc_banner.png)
        const logo = db.prepare("SELECT value FROM site_settings WHERE key = 'logo_path'").get() as { value: string };
        assert.equal(logo.value, '/hawc_banner.png');

        // Modern interactive Association pages have legacy WordPress HTML purged
        const legacyPages = db
          .prepare(
            "SELECT slug FROM posts WHERE type = 'page' AND slug IN ('about','councildir','members','partners','support','internalarchive') AND content_html != ''"
          )
          .all();
        assert.equal(legacyPages.length, 0, `Legacy HTML still present on pages: ${JSON.stringify(legacyPages)}`);
      } finally {
        db.close();
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      if (fs.existsSync(coversDir)) {
        for (const f of fs.readdirSync(coversDir)) {
          if (!coversBefore.has(f)) {
            fs.rmSync(path.join(coversDir, f), { force: true });
          }
        }
      }
    }
  });
});
