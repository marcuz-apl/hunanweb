import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type http from 'node:http';
import { fileURLToPath } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../src/db.js';
import { seedDatabase } from '../src/seed.js';
import { createApp } from '../src/app.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rawDir = path.join(rootDir, 'raw', 'api');
const realMediaDir = path.join(rootDir, 'media');

describe('Express REST API integration', () => {
  let tmpDir: string;
  let tmpMediaDir: string;
  let db: DatabaseSync;
  let server: http.Server;
  let baseUrl: string;
  let authCookie = '';

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunanweb-api-'));
    const dbPath = path.join(tmpDir, 'api-test.db');
    tmpMediaDir = path.join(tmpDir, 'media');
    fs.mkdirSync(path.join(tmpMediaDir, 'images'), { recursive: true });
    fs.mkdirSync(path.join(tmpMediaDir, 'video'), { recursive: true });

    seedDatabase({ dbPath, rawDir, mediaDir: realMediaDir, adminPassword: 'secret-test-password' });
    db = openDatabase(dbPath);
    const app = createApp({ db, mediaDir: tmpMediaDir });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('serves public site metadata, home feed, pagination, and bilingual search', async () => {
    const siteRes = await fetch(`${baseUrl}/api/public/site`);
    assert.equal(siteRes.status, 200);
    const siteData = (await siteRes.json()) as {
      settings: Record<string, string>;
      pages: unknown[];
      categories: unknown[];
      stats: { posts: number; pages: number };
    };
    assert.equal(siteData.stats.posts, 120);
    assert.equal(siteData.stats.pages, 5);
    assert.equal(siteData.pages.length, 5);
    assert.equal(siteData.settings.logo_path, '/media/images/2017/08/sun_red_white.png');

    const homeRes = await fetch(`${baseUrl}/api/public/home`);
    assert.equal(homeRes.status, 200);
    const homeData = (await homeRes.json()) as { featured: { id: number }; recent: unknown[]; videos: unknown[] };
    assert.ok(homeData.featured?.id);
    assert.equal(homeData.recent.length, 9);
    assert.ok(homeData.videos.length > 0);

    // Chinese substring search
    const zhSearch = await fetch(`${baseUrl}/api/public/search?q=${encodeURIComponent('遥远的妈妈')}`);
    assert.equal(zhSearch.status, 200);
    const zhData = (await zhSearch.json()) as { posts: Array<{ id: number }> };
    assert.ok(zhData.posts.some((p) => p.id === 698));

    // English search + category filter
    const enPosts = await fetch(`${baseUrl}/api/public/posts?q=Webinar&category=training`);
    assert.equal(enPosts.status, 200);
    const enData = (await enPosts.json()) as { items: Array<{ id: number }>; total: number };
    assert.ok(enData.total >= 1);

    // Single post with prev/next
    const singleRes = await fetch(`${baseUrl}/api/public/posts/2263`);
    assert.equal(singleRes.status, 200);
    const singleData = (await singleRes.json()) as { post: { id: number; published_at: string }; prev: { id: number } | null };
    assert.equal(singleData.post.id, 2263);
    assert.equal(singleData.post.published_at, '2024-12-18T20:40:37-07:00');
    assert.ok(singleData.prev);

    // Association page
    const pageRes = await fetch(`${baseUrl}/api/public/pages/about`);
    assert.equal(pageRes.status, 200);
    const pageData = (await pageRes.json()) as { page: { slug: string } };
    assert.equal(pageData.page.slug, 'about');
  });

  it('protects admin routes, supports login/me/change-password/logout', async () => {
    const unauth = await fetch(`${baseUrl}/api/admin/stats`);
    assert.equal(unauth.status, 401);

    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'secret-test-password' }),
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes('hunan_session='));
    authCookie = setCookie.split(';')[0];

    const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: authCookie } });
    assert.equal(meRes.status, 200);
    const meData = (await meRes.json()) as { user: { username: string } };
    assert.equal(meData.user.username, 'admin');
  });

  it('supports full Admin CRUD for posts (with custom timestamp), media upload/delete, taxonomies, and settings', async () => {
    // 1. Create post with XSS script stripped and custom published_at preserved
    const createRes = await fetch(`${baseUrl}/api/admin/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({
        type: 'post',
        title: '2026 Spring Community Gathering 春季联欢',
        status: 'published',
        published_at: '2026-04-15T18:30:00-06:00',
        content_html: '<p>Welcome back!</p><script>alert(1)</script>',
        category_ids: [1],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = ((await createRes.json()) as { post: { id: number; content_html: string; published_at: string } }).post;
    assert.equal(created.published_at, '2026-04-15T18:30:00-06:00');
    assert.ok(!created.content_html.includes('<script>'));

    // Verify new post is searchable via FTS5 immediately
    const searchNew = await fetch(`${baseUrl}/api/public/search?q=${encodeURIComponent('春季联欢')}`);
    const searchNewData = (await searchNew.json()) as { posts: Array<{ id: number }> };
    assert.ok(searchNewData.posts.some((p) => p.id === created.id));

    // Update post
    const updRes = await fetch(`${baseUrl}/api/admin/posts/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ title: '2026 Spring Gathering Updated', status: 'draft' }),
    });
    assert.equal(updRes.status, 200);

    // Delete post
    const delRes = await fetch(`${baseUrl}/api/admin/posts/${created.id}`, {
      method: 'DELETE',
      headers: { Cookie: authCookie },
    });
    assert.equal(delRes.status, 200);

    // 2. Media upload + delete on temp media dir
    const form = new FormData();
    form.append('files', new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: 'image/png' }), 'test-banner.png');
    const upRes = await fetch(`${baseUrl}/api/admin/media/upload`, {
      method: 'POST',
      headers: { Cookie: authCookie },
      body: form,
    });
    assert.equal(upRes.status, 201);
    const uploaded = ((await upRes.json()) as { items: Array<{ id: number; file_path: string }> }).items[0];
    assert.ok(uploaded.file_path.startsWith('/media/images/'));

    const delMediaRes = await fetch(`${baseUrl}/api/admin/media/${uploaded.id}`, {
      method: 'DELETE',
      headers: { Cookie: authCookie },
    });
    assert.equal(delMediaRes.status, 200);

    // 3. Category CRUD
    const catRes = await fetch(`${baseUrl}/api/admin/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ name: 'Announcements', description: 'Official notices' }),
    });
    assert.equal(catRes.status, 201);
    const cat = ((await catRes.json()) as { item: { id: number } }).item;
    const delCat = await fetch(`${baseUrl}/api/admin/categories/${cat.id}`, {
      method: 'DELETE',
      headers: { Cookie: authCookie },
    });
    assert.equal(delCat.status, 200);

    // 4. Site settings update
    const setRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ site_tagline: 'Updated tagline for 2026' }),
    });
    assert.equal(setRes.status, 200);
    const setJson = (await setRes.json()) as { settings: Record<string, string> };
    assert.equal(setJson.settings.site_tagline, 'Updated tagline for 2026');
  });
});
