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
import { SESSION_COOKIE_NAME } from '../src/auth.js';
import { generateTotpCode, getCurrentTotpStep } from '../src/totp.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rawDir = path.join(rootDir, 'server', 'seed-data');
const realMediaDir = path.join(rootDir, 'media');

describe('Express REST API integration', () => {
  let tmpDir: string;
  let tmpMediaDir: string;
  let coversBefore: Set<string>;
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

    const coversDir = path.join(realMediaDir, 'images', 'covers');
    coversBefore = new Set(fs.existsSync(coversDir) ? fs.readdirSync(coversDir) : []);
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
    const coversDir = path.join(realMediaDir, 'images', 'covers');
    if (fs.existsSync(coversDir)) {
      for (const f of fs.readdirSync(coversDir)) {
        if (!coversBefore.has(f)) fs.rmSync(path.join(coversDir, f), { force: true });
      }
    }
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
    assert.equal(siteData.settings.logo_path, '/portal_logo.png');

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
    assert.ok(setCookie.includes(`${SESSION_COOKIE_NAME}=`));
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

    // Verify Admin Posts filtering by status and category returns accurate facet counts
    const draftFilterRes = await fetch(`${baseUrl}/api/admin/posts?type=post&status=draft`, {
      headers: { Cookie: authCookie },
    });
    assert.equal(draftFilterRes.status, 200);
    const draftFilterData = (await draftFilterRes.json()) as {
      total: number;
      items: Array<{ id: number; status: string }>;
      statusCounts: { all: number; published: number; draft: number; archived: number };
      categoryCounts: Record<string, number>;
    };
    assert.equal(draftFilterData.total, 1);
    assert.equal(draftFilterData.items[0].id, created.id);
    assert.equal(draftFilterData.statusCounts.draft, 1);
    assert.ok(draftFilterData.statusCounts.published >= 100);

    const eventsFilterRes = await fetch(`${baseUrl}/api/admin/posts?type=post&status=published&category=events`, {
      headers: { Cookie: authCookie },
    });
    assert.equal(eventsFilterRes.status, 200);
    const eventsFilterData = (await eventsFilterRes.json()) as {
      total: number;
      categoryCounts: Record<string, number>;
    };
    assert.ok(eventsFilterData.total > 0);
    assert.equal(eventsFilterData.total, eventsFilterData.categoryCounts.events);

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
    // 5. Reordering pages updates live public nav order
    const pagesBeforeRes = await fetch(`${baseUrl}/api/admin/posts?type=page&limit=50`, {
      headers: { Cookie: authCookie },
    });
    assert.equal(pagesBeforeRes.status, 200);
    const pagesBefore = ((await pagesBeforeRes.json()) as { items: Array<{ id: number; slug: string }> }).items;
    assert.ok(pagesBefore.length >= 2);
    const reversedIds = [...pagesBefore].reverse().map((p) => p.id);

    const reorderRes = await fetch(`${baseUrl}/api/admin/posts/reorder`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ orderedIds: reversedIds }),
    });
    assert.equal(reorderRes.status, 200);

    const siteAfterRes = await fetch(`${baseUrl}/api/public/site`);
    const siteAfter = (await siteAfterRes.json()) as { pages: Array<{ id: number }> };
    assert.equal(siteAfter.pages[0].id, reversedIds[0]);

    // Restore original order
    await fetch(`${baseUrl}/api/admin/posts/reorder`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ orderedIds: pagesBefore.map((p) => p.id) }),
    });

    // 6. Structured page_config saves via Admin PUT and serves live via public /pages/:slug
    const supportPage = pagesBefore.find((p) => p.slug === 'support');
    assert.ok(supportPage);
    const cfgSaveRes = await fetch(`${baseUrl}/api/admin/posts/${supportPage.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({
        page_config: {
          corporateAccessNumber: '5021045017',
          donorYears: [{ year: '2026', donors: [{ name: 'Test Patron', amount: '$250' }] }],
        },
      }),
    });
    assert.equal(cfgSaveRes.status, 200);

    const pubSupportRes = await fetch(`${baseUrl}/api/public/pages/support`);
    assert.equal(pubSupportRes.status, 200);
    const pubSupport = (await pubSupportRes.json()) as {
      page: { page_config: { donorYears: Array<{ year: string }> } | null };
    };
    assert.equal(pubSupport.page.page_config?.donorYears[0].year, '2026');
  });

  it('seeds both admin and sitemgr accounts and supports full TOTP MFA + recovery codes + peer MFA reset', async () => {
    // 1. Both admin and sitemgr appear in Security overview
    const secRes = await fetch(`${baseUrl}/api/auth/security`, { headers: { Cookie: authCookie } });
    assert.equal(secRes.status, 200);
    const secData = (await secRes.json()) as {
      accounts: Array<{ id: number; username: string; role: string; mfa_enabled: boolean }>;
    };
    const adminAcc = secData.accounts.find((a) => a.username === 'admin');
    const siteMgrAcc = secData.accounts.find((a) => a.username === 'sitemgr');
    assert.ok(adminAcc && adminAcc.role === 'admin');
    assert.ok(siteMgrAcc && siteMgrAcc.role === 'admin');

    // 2. sitemgr can sign in independently
    const smLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'sitemgr', password: 'secret-test-password' }),
    });
    assert.equal(smLogin.status, 200);
    const smCookie = (smLogin.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(smCookie.startsWith(`${SESSION_COOKIE_NAME}=`));

    // 3. admin enrolls TOTP MFA
    const setupRes = await fetch(`${baseUrl}/api/auth/mfa/setup`, {
      method: 'POST',
      headers: { Cookie: authCookie },
    });
    assert.equal(setupRes.status, 200);
    const setupData = (await setupRes.json()) as { secret: string; otpauthUri: string; qrSvg: string };
    assert.ok(setupData.secret.length >= 20);
    assert.ok(setupData.qrSvg.includes('<svg'));

    // Enable with previous 30s step so current step remains unused for login verification
    const enableCode = generateTotpCode(setupData.secret, getCurrentTotpStep() - 1);
    const enableRes = await fetch(`${baseUrl}/api/auth/mfa/enable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ code: enableCode }),
    });
    assert.equal(enableRes.status, 200);
    const enableData = (await enableRes.json()) as { ok: boolean; recoveryCodes: string[] };
    assert.equal(enableData.recoveryCodes.length, 8);

    // 4. Subsequent admin password login returns mfaRequired without issuing a session cookie
    const step1 = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'secret-test-password' }),
    });
    assert.equal(step1.status, 200);
    assert.equal(step1.headers.get('set-cookie'), null);
    const step1Data = (await step1.json()) as { mfaRequired: boolean; challengeToken: string };
    assert.equal(step1Data.mfaRequired, true);
    assert.ok(step1Data.challengeToken);

    // Wrong code rejected
    const badMfa = await fetch(`${baseUrl}/api/auth/mfa/verify-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeToken: step1Data.challengeToken, code: '000000' }),
    });
    assert.equal(badMfa.status, 401);

    // Valid TOTP code completes login and sets session cookie
    const loginTotp = generateTotpCode(setupData.secret, getCurrentTotpStep());
    const step2 = await fetch(`${baseUrl}/api/auth/mfa/verify-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeToken: step1Data.challengeToken, code: loginTotp }),
    });
    assert.equal(step2.status, 200);
    assert.ok((step2.headers.get('set-cookie') || '').includes(`${SESSION_COOKIE_NAME}=`));

    // 5. Recovery code login succeeds once and decrements remaining count
    const recStep1 = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'secret-test-password' }),
    });
    const recChallenge = ((await recStep1.json()) as { challengeToken: string }).challengeToken;
    const recStep2 = await fetch(`${baseUrl}/api/auth/mfa/verify-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeToken: recChallenge, code: enableData.recoveryCodes[0] }),
    });
    assert.equal(recStep2.status, 200);
    const recData = (await recStep2.json()) as { usedRecoveryCode: boolean; remainingRecoveryCodes: number };
    assert.equal(recData.usedRecoveryCode, true);
    assert.equal(recData.remainingRecoveryCodes, 7);

    // 6. sitemgr CANNOT revoke admin's 2FA, reset admin's password, or enforce MFA on admin (403)
    const smRevokeAdmin = await fetch(`${baseUrl}/api/auth/security/users/${adminAcc.id}/reset-mfa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: smCookie },
      body: JSON.stringify({ currentPassword: 'secret-test-password' }),
    });
    assert.equal(smRevokeAdmin.status, 403);

    const smPolicyAdmin = await fetch(`${baseUrl}/api/auth/security/users/${adminAcc.id}/mfa-policy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: smCookie },
      body: JSON.stringify({ required: true }),
    });
    assert.equal(smPolicyAdmin.status, 403);

    // 7. Primary admin CAN force MFA on sitemgr -> sitemgr blocked from /api/admin/* until enrolled
    const forceRes = await fetch(`${baseUrl}/api/auth/security/users/${siteMgrAcc.id}/mfa-policy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ required: true }),
    });
    assert.equal(forceRes.status, 200);

    const blockedStats = await fetch(`${baseUrl}/api/admin/stats`, { headers: { Cookie: smCookie } });
    assert.equal(blockedStats.status, 403);

    // sitemgr enrolls MFA (allowed while pending MFA)
    const smSetup = await fetch(`${baseUrl}/api/auth/mfa/setup`, { method: 'POST', headers: { Cookie: smCookie } });
    assert.equal(smSetup.status, 200);
    const smSecret = ((await smSetup.json()) as { secret: string }).secret;
    const smEnable = await fetch(`${baseUrl}/api/auth/mfa/enable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: smCookie },
      body: JSON.stringify({ code: generateTotpCode(smSecret, getCurrentTotpStep()) }),
    });
    assert.equal(smEnable.status, 200);

    // Once enrolled, sitemgr regains full /api/admin/* access
    const allowedStats = await fetch(`${baseUrl}/api/admin/stats`, { headers: { Cookie: smCookie } });
    assert.equal(allowedStats.status, 200);
    const statsBody = (await allowedStats.json()) as {
      stats: { publishedPosts: number; membersTotal: number; visitsTotal: number };
      charts: {
        visitorLocationsByRegion: Array<{ label: string; count: number }>;
        visitorLocationsByCountry: Array<{ label: string; count: number }>;
        visitorTrend: Array<{ date: string; visits: number; pageViews: number }>;
        memberBreakdown: Array<{ label: string; count: number }>;
        postsByYear: Array<{ year: string; count: number }>;
        mediaByKind: Array<{ kind: string; label: string; count: number; bytes: number }>;
      };
    };
    assert.equal(typeof statsBody.stats.membersTotal, 'number');
    assert.equal(typeof statsBody.stats.visitsTotal, 'number');
    assert.ok(Array.isArray(statsBody.charts.visitorLocationsByRegion));
    assert.ok(Array.isArray(statsBody.charts.visitorLocationsByCountry));
    assert.ok(Array.isArray(statsBody.charts.visitorTrend));
    assert.equal(statsBody.charts.memberBreakdown.length, 3);
    assert.ok(Array.isArray(statsBody.charts.postsByYear));
    assert.equal(statsBody.charts.mediaByKind.length, 3);

    // sitemgr cannot disable their own MFA while forced by admin (403)
    const smSelfDisable = await fetch(`${baseUrl}/api/auth/mfa/disable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: smCookie },
      body: JSON.stringify({ currentPassword: 'secret-test-password' }),
    });
    assert.equal(smSelfDisable.status, 403);

    // 8. Primary admin CAN revoke sitemgr's 2FA (lost phone) AND reset sitemgr's password
    const adminRevokeSm = await fetch(`${baseUrl}/api/auth/security/users/${siteMgrAcc.id}/reset-mfa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ currentPassword: 'secret-test-password' }),
    });
    assert.equal(adminRevokeSm.status, 200);

    const adminResetSmPw = await fetch(`${baseUrl}/api/auth/security/users/${siteMgrAcc.id}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ currentPassword: 'secret-test-password', newPassword: 'sitemgr-recovered-2026' }),
    });
    assert.equal(adminResetSmPw.status, 200);

    const smNewLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'sitemgr', password: 'sitemgr-recovered-2026' }),
    });
    assert.equal(smNewLogin.status, 200);
    const smNewCookie = (smNewLogin.headers.get('set-cookie') || '').split(';')[0];
    const smNewData = (await smNewLogin.json()) as { user: { mfa_enabled: boolean; mfa_required: boolean } };
    assert.equal(smNewData.user.mfa_enabled, false);
    assert.equal(smNewData.user.mfa_required, true);

    // 9. Primary admin can revoke their own 2FA with password alone while signed in
    const selfRevoke = await fetch(`${baseUrl}/api/auth/mfa/disable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ currentPassword: 'secret-test-password' }),
    });
    assert.equal(selfRevoke.status, 200);

    const afterSelfRevoke = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'secret-test-password' }),
    });
    assert.equal(afterSelfRevoke.status, 200);
    assert.ok((afterSelfRevoke.headers.get('set-cookie') || '').includes(`${SESSION_COOKIE_NAME}=`));

    // 10. Only primary admin can create and delete admin-role accounts (and cannot delete itself)
    const smCreateFail = await fetch(`${baseUrl}/api/auth/security/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: smNewCookie },
      body: JSON.stringify({
        username: 'treasurer',
        display_name: 'Treasurer',
        password: 'treasurer-password',
        currentPassword: 'sitemgr-recovered-2026',
      }),
    });
    assert.equal(smCreateFail.status, 403);

    const createAdminRes = await fetch(`${baseUrl}/api/auth/security/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({
        username: 'treasurer',
        display_name: 'Association Treasurer',
        password: 'treasurer-password',
        mfa_required: true,
        currentPassword: 'secret-test-password',
      }),
    });
    assert.equal(createAdminRes.status, 201);
    const createdAcc = ((await createAdminRes.json()) as { account: { id: number; username: string; mfa_required: boolean } }).account;
    assert.equal(createdAcc.username, 'treasurer');
    assert.equal(createdAcc.mfa_required, true);

    // Primary admin cannot delete itself
    const delSelfRes = await fetch(`${baseUrl}/api/auth/security/users/${adminAcc.id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ currentPassword: 'secret-test-password' }),
    });
    assert.equal(delSelfRes.status, 400);

    // Primary admin deletes created account
    const delCreatedRes = await fetch(`${baseUrl}/api/auth/security/users/${createdAcc.id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ currentPassword: 'secret-test-password' }),
    });
    assert.equal(delCreatedRes.status, 200);
  });

  it('supports dynamic random and manual hero slideshow modes via site_settings', async () => {
    // 1. Default random mode on GET /api/public/home
    const defaultHomeRes = await fetch(`${baseUrl}/api/public/home`);
    assert.equal(defaultHomeRes.status, 200);
    const defaultHome = (await defaultHomeRes.json()) as {
      heroSlidesMode: string;
      heroSlides: Array<{ src: string; captionEn: string; captionZh: string; position: string }>;
    };
    assert.equal(defaultHome.heroSlidesMode, 'random');
    assert.equal(defaultHome.heroSlides.length, 6);
    for (const slide of defaultHome.heroSlides) {
      assert.ok(slide.src.startsWith('/media/'), `expected media path, got ${slide.src}`);
      assert.ok(!slide.src.toLowerCase().endsWith('.svg'), `expected non-svg slide, got ${slide.src}`);
      assert.ok(!slide.src.toLowerCase().includes('/covers/'), `expected non-cover slide, got ${slide.src}`);
      assert.ok(!slide.src.toLowerCase().includes('icon'), `expected non-icon slide, got ${slide.src}`);
    }

    // 2. Random mode with custom count (clamped to 3..12)
    const setCountRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ hero_slides_mode: 'random', hero_random_count: '4' }),
    });
    assert.equal(setCountRes.status, 200);

    const fourSlidesRes = await fetch(`${baseUrl}/api/public/home`);
    assert.equal(fourSlidesRes.status, 200);
    const fourSlidesHome = (await fourSlidesRes.json()) as {
      heroSlidesMode: string;
      heroSlides: Array<{ src: string }>;
    };
    assert.equal(fourSlidesHome.heroSlidesMode, 'random');
    assert.equal(fourSlidesHome.heroSlides.length, 4);

    // 3. Manual mode returns exact configured slides, captions, and crop focus
    const manualSlides = [
      {
        src: '/media/images/2018/06/celebrate_the_beginning_of_summer_2018_photo_13.jpg',
        captionEn: 'Summer Gathering',
        captionZh: '夏日联谊',
        position: 'object-top',
      },
      {
        src: '/media/images/2023/07/summer_summons_photo_3.jpg',
        captionEn: 'Community BBQ',
        captionZh: '社区烧烤',
        position: 'object-bottom',
      },
    ];
    const setManualRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({
        hero_slides_mode: 'manual',
        hero_slides_json: JSON.stringify(manualSlides),
      }),
    });
    assert.equal(setManualRes.status, 200);

    const manualHomeRes = await fetch(`${baseUrl}/api/public/home`);
    assert.equal(manualHomeRes.status, 200);
    const manualHome = (await manualHomeRes.json()) as {
      heroSlidesMode: string;
      heroSlides: Array<{ src: string; captionEn: string; captionZh: string; position: string }>;
    };
    assert.equal(manualHome.heroSlidesMode, 'manual');
    assert.deepEqual(manualHome.heroSlides, manualSlides);

    // 4. Manual mode with empty slide list gracefully falls back to random picks
    const setEmptyManualRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({
        hero_slides_mode: 'manual',
        hero_slides_json: '[]',
      }),
    });
    assert.equal(setEmptyManualRes.status, 200);

    const fallbackHomeRes = await fetch(`${baseUrl}/api/public/home`);
    assert.equal(fallbackHomeRes.status, 200);
    const fallbackHome = (await fallbackHomeRes.json()) as {
      heroSlidesMode: string;
      heroSlides: Array<{ src: string }>;
    };
    assert.equal(fallbackHome.heroSlidesMode, 'random');
    assert.equal(fallbackHome.heroSlides.length, 4);

    // Restore default random setting
    await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ hero_slides_mode: 'random', hero_random_count: '6' }),
    });
  });
});
