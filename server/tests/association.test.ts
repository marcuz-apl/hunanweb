import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type http from 'node:http';
import { fileURLToPath } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import * as XLSX from 'xlsx';
import { openDatabase } from '../src/db.js';
import { seedDatabase } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { SESSION_COOKIE_NAME } from '../src/auth.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const rawDir = path.join(rootDir, 'server', 'seed-data');
const realMediaDir = path.join(rootDir, 'media');

describe('Association modules: Council cards, Member Registrations, and Council Portal Access', () => {
  let tmpDir: string;
  let tmpMediaDir: string;
  let tmpEnvPath: string;
  let coversBefore: Set<string>;
  let db: DatabaseSync;
  let server: http.Server;
  let baseUrl: string;
  let adminCookie = '';

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunanweb-assoc-'));
    const dbPath = path.join(tmpDir, 'assoc.db');
    tmpMediaDir = path.join(tmpDir, 'media');
    tmpEnvPath = path.join(tmpDir, '.env');
    fs.writeFileSync(tmpEnvPath, 'HOST=127.0.0.1\nPORT=6010\nMAIL_PROVIDER=none\n', 'utf8');
    fs.mkdirSync(path.join(tmpMediaDir, 'docs', 'drive', '0_Admin'), { recursive: true });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['Name', 'Role'],
      ['Rena Hu', 'President'],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Roster');
    const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    fs.writeFileSync(path.join(tmpMediaDir, 'docs', 'drive', '0_Admin', 'roster.xlsx'), xlsxBuf);
    fs.writeFileSync(path.join(tmpMediaDir, 'docs', 'drive', '0_Admin', 'notes.txt'), 'Hello Council');
    fs.writeFileSync(path.join(tmpMediaDir, 'docs', 'drive', '0_Admin', 'slides.pptx'), 'PPTX-BYTES');
    fs.mkdirSync(path.join(tmpMediaDir, 'docs', 'drive', '1_Reg-n-Annual-Return'), { recursive: true });
    fs.writeFileSync(path.join(tmpMediaDir, 'docs', 'drive', '1_Reg-n-Annual-Return', 'secret.pdf'), '%PDF-1.7\nnormal');
    fs.writeFileSync(
      path.join(tmpMediaDir, 'docs', 'drive', '1_Reg-n-Annual-Return', 'xfa.pdf'),
      '%PDF-1.7\n/NeedsRendering true\n'
    );

    const coversDir = path.join(realMediaDir, 'images', 'covers');
    coversBefore = new Set(fs.existsSync(coversDir) ? fs.readdirSync(coversDir) : []);
    seedDatabase({ dbPath, rawDir, mediaDir: realMediaDir, adminPassword: 'admin-test-password' });
    db = openDatabase(dbPath);
    // Insert internalarchive page for testing gating
    db.prepare(`
      INSERT OR IGNORE INTO posts (id, type, slug, title, excerpt, content_html, plain_text, status, published_at, updated_at)
      VALUES (1960, 'page', 'internalarchive', 'Internal Archive', 'Internal', '<p>Secret Council Content</p>', 'Secret Council Content', 'published', '2021-01-13T00:00:00Z', '2021-01-13T00:00:00Z')
    `).run();

    const app = createApp({ db, mediaDir: tmpMediaDir, envFilePath: tmpEnvPath });
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin-test-password' }),
    });
    assert.equal(loginRes.status, 200);
    adminCookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];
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

  it('seeds 4 default Council cards and supports Admin CRUD', async () => {
    const pubRes = await fetch(`${baseUrl}/api/public/council-terms`);
    assert.equal(pubRes.status, 200);
    const pubData = (await pubRes.json()) as { items: Array<{ id: number; title: string; roles: unknown[] }> };
    assert.equal(pubData.items.length, 4);
    assert.ok(pubData.items[0].roles.length >= 10);

    // Create 5th term
    const createRes = await fetch(`${baseUrl}/api/admin/council-terms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        title: 'The 11th Council',
        period: '2027.1 ~ 2029.1',
        note: 'Future term',
        is_current: false,
        sort_order: 0,
        roles: [{ role: 'President', members: 'Test Leader' }],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = ((await createRes.json()) as { item: { id: number } }).item;

    // Update
    const updRes = await fetch(`${baseUrl}/api/admin/council-terms/${created.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ note: 'Updated note' }),
    });
    assert.equal(updRes.status, 200);

    // Delete
    const delRes = await fetch(`${baseUrl}/api/admin/council-terms/${created.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(delRes.status, 200);
  });

  it('accepts public Join Us registration, lists in Admin, updates payment status, and exports CSV', async () => {
    const subRes = await fetch(`${baseUrl}/api/public/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '张伟 Wei Zhang',
        email: 'wei@example.com',
        phone: '403-555-0199',
        wechat_id: 'weizhang_yyc',
        hometown: 'Changsha, Hunan',
        address: 'Calgary, AB',
        payment_method: 'E-transfer to finance@hunan.ca',
      }),
    });
    assert.equal(subRes.status, 201);
    const subData = (await subRes.json()) as { id: number };

    const listRes = await fetch(`${baseUrl}/api/admin/registrations`, { headers: { Cookie: adminCookie } });
    assert.equal(listRes.status, 200);
    const listData = (await listRes.json()) as { items: Array<{ id: number; name: string; payment_status: string }> };
    assert.ok(listData.items.some((r) => r.id === subData.id && r.payment_status === 'pending'));

    const patchRes = await fetch(`${baseUrl}/api/admin/registrations/${subData.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ payment_status: 'paid', member_status: 'registered' }),
    });
    assert.equal(patchRes.status, 200);
    const patched = ((await patchRes.json()) as { item: { payment_status: string; member_status: string } }).item;
    assert.equal(patched.payment_status, 'paid');
    assert.equal(patched.member_status, 'registered');

    // Demote to observer and reinstate back to registered
    const obsRes = await fetch(`${baseUrl}/api/admin/registrations/${subData.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ member_status: 'observer' }),
    });
    assert.equal(obsRes.status, 200);
    assert.equal(((await obsRes.json()) as { item: { member_status: string } }).item.member_status, 'observer');

    const reinstateRes = await fetch(`${baseUrl}/api/admin/registrations/${subData.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ member_status: 'registered' }),
    });
    assert.equal(reinstateRes.status, 200);

    // Admin manual Add Member
    const addRes = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'Li Hua',
        phone: '403-555-0200',
        wechat_id: 'lihua_ab',
        whatsapp_id: '403-555-0200',
        hometown: 'Zhuzhou, Hunan',
        payment_status: 'volunteer',
        member_status: 'registered',
      }),
    });
    assert.equal(addRes.status, 201);

    const csvRes = await fetch(`${baseUrl}/api/admin/registrations/export.csv`, { headers: { Cookie: adminCookie } });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Phone#,WeChat,WhatsApp,Hometown'));
    assert.ok(csvText.includes('Wei Zhang'));
    assert.ok(csvText.includes('Li Hua'));
  });

  it('gates Council Portal page and /media/docs/* behind Admin-managed email pool + optional passcode', async () => {
    // 1. Unauthenticated caller gets locked page (no content_html leaked) and 401 on protected docs
    const lockedPage = await fetch(`${baseUrl}/api/public/pages/internalarchive`);
    assert.equal(lockedPage.status, 200);
    const lockedJson = (await lockedPage.json()) as { page: { locked: boolean; content_html: string } };
    assert.equal(lockedJson.page.locked, true);
    assert.equal(lockedJson.page.content_html, '');

    const lockedPdf = await fetch(`${baseUrl}/media/docs/drive/1_Reg-n-Annual-Return/secret.pdf`);
    assert.equal(lockedPdf.status, 401);
    const lockedDriveFiles = await fetch(`${baseUrl}/api/public/council-portal/files`);
    assert.equal(lockedDriveFiles.status, 401);
    const lockedDriveFile = await fetch(`${baseUrl}/media/docs/drive/0_Admin/roster.xlsx`);
    assert.equal(lockedDriveFile.status, 401);

    // 2. Unlisted email rejected
    const badUnlock = await fetch(`${baseUrl}/api/public/council-portal/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'stranger@example.com' }),
    });
    assert.equal(badUnlock.status, 403);

    // 3. Admin adds council email to allowlist
    const addEmail = await fetch(`${baseUrl}/api/admin/council-access`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ email: 'member@hunan.ca', member_name: 'Rena Hu' }),
    });
    assert.equal(addEmail.status, 201);
    const added = ((await addEmail.json()) as { item: { id: number } }).item;

    // 4. Council member unlocks with email alone (when requirePasscode=false)
    const unlockRes = await fetch(`${baseUrl}/api/public/council-portal/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'member@hunan.ca' }),
    });
    assert.equal(unlockRes.status, 200);
    const councilCookie = (unlockRes.headers.get('set-cookie') || '').split(';')[0];

    const unlockedPage = await fetch(`${baseUrl}/api/public/pages/internalarchive`, {
      headers: { Cookie: councilCookie },
    });
    const unlockedJson = (await unlockedPage.json()) as { page: { locked: boolean; content_html: string } };
    assert.equal(unlockedJson.page.locked, false);
    assert.ok(unlockedJson.page.content_html.includes('Secret Council Content'));

    const unlockedPdf = await fetch(`${baseUrl}/media/docs/drive/1_Reg-n-Annual-Return/secret.pdf`, {
      headers: { Cookie: councilCookie },
    });
    assert.equal(unlockedPdf.status, 200);
    const unlockedDriveTree = await fetch(`${baseUrl}/api/public/council-portal/files`, {
      headers: { Cookie: councilCookie },
    });
    assert.equal(unlockedDriveTree.status, 200);
    const treeJson = (await unlockedDriveTree.json()) as {
      items: Array<{ name: string }>;
      docsSource: string;
      driveUrl: string;
      driveAccount: string;
    };
    assert.equal(treeJson.items[0].name, '0_Admin');
    assert.equal(treeJson.docsSource, 'both');
    assert.equal(treeJson.driveAccount, 'HunanAsso@gmail.com');
    assert.ok(treeJson.driveUrl.includes('1gy9hTs3xrxR3RGJSKbV3p3WnOMrW4hD0'));
    const unlockedDriveFile = await fetch(`${baseUrl}/media/docs/drive/0_Admin/roster.xlsx`, {
      headers: { Cookie: councilCookie },
    });
    assert.equal(unlockedDriveFile.status, 200);

    // 4b. Admin can switch document storage mode between local, drive, and both, and private council_* settings are never leaked on /api/public/site
    const adminAccessRes = await fetch(`${baseUrl}/api/admin/council-access`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(adminAccessRes.status, 200);
    const adminAccessJson = (await adminAccessRes.json()) as {
      docsSource: string;
      driveUrl: string;
      driveAccount: string;
      localFileCount: number;
    };
    assert.equal(adminAccessJson.docsSource, 'both');
    assert.equal(adminAccessJson.driveAccount, 'HunanAsso@gmail.com');
    assert.equal(adminAccessJson.localFileCount, 5);

    const switchDriveRes = await fetch(`${baseUrl}/api/admin/council-access/docs-settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        docsSource: 'drive',
        driveUrl: 'https://drive.google.com/drive/folders/1gy9hTs3xrxR3RGJSKbV3p3WnOMrW4hD0',
        driveAccount: 'HunanAsso@gmail.com',
      }),
    });
    assert.equal(switchDriveRes.status, 200);

    const driveModeTree = await fetch(`${baseUrl}/api/public/council-portal/files`, {
      headers: { Cookie: councilCookie },
    });
    const driveModeJson = (await driveModeTree.json()) as { items: unknown[]; docsSource: string };
    assert.equal(driveModeJson.docsSource, 'drive');
    assert.equal(driveModeJson.items.length, 0);

    const publicSiteRes = await fetch(`${baseUrl}/api/public/site`);
    const publicSiteJson = (await publicSiteRes.json()) as { settings: Record<string, string> };
    assert.equal(publicSiteJson.settings.council_drive_url, undefined);
    assert.equal(publicSiteJson.settings.council_drive_account, undefined);
    assert.equal(publicSiteJson.settings.council_passcode, undefined);

    // 5. Admin revokes email -> existing council session immediately loses access!
    const revokeRes = await fetch(`${baseUrl}/api/admin/council-access/${added.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ is_active: false }),
    });
    assert.equal(revokeRes.status, 200);

    const revokedPdf = await fetch(`${baseUrl}/media/docs/drive/1_Reg-n-Annual-Return/secret.pdf`, {
      headers: { Cookie: councilCookie },
    });
    assert.equal(revokedPdf.status, 401);

    // 6. Logged-in Admin always has access automatically
    const adminPdf = await fetch(`${baseUrl}/media/docs/drive/1_Reg-n-Annual-Return/secret.pdf`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(adminPdf.status, 200);

    // 7. Inline Document Preview API enforces auth, blocks traversal, parses XLSX/TXT/PDF(XFA), and falls back for PPTX
    const unauthPreview = await fetch(`${baseUrl}/api/public/council-portal/preview?path=0_Admin/roster.xlsx`);
    assert.equal(unauthPreview.status, 401);

    const traversalPreview = await fetch(`${baseUrl}/api/public/council-portal/preview?path=../secret.txt`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(traversalPreview.status, 400);

    const xlsxPreview = await fetch(`${baseUrl}/api/public/council-portal/preview?path=0_Admin/roster.xlsx`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(xlsxPreview.status, 200);
    const xlsxJson = (await xlsxPreview.json()) as {
      kind: string;
      sheets: Array<{ name: string; rows: string[][] }>;
    };
    assert.equal(xlsxJson.kind, 'sheet');
    assert.equal(xlsxJson.sheets[0].name, 'Roster');
    assert.equal(xlsxJson.sheets[0].rows[1][0], 'Rena Hu');

    const txtPreview = await fetch(`${baseUrl}/api/public/council-portal/preview?path=0_Admin/notes.txt`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(txtPreview.status, 200);
    const txtJson = (await txtPreview.json()) as { kind: string; text: string };
    assert.equal(txtJson.kind, 'text');
    assert.equal(txtJson.text, 'Hello Council');

    const xfaPreview = await fetch(`${baseUrl}/api/public/council-portal/preview?path=1_Reg-n-Annual-Return/xfa.pdf`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(xfaPreview.status, 200);
    const xfaJson = (await xfaPreview.json()) as { kind: string; xfaWarning: boolean };
    assert.equal(xfaJson.kind, 'pdf');
    assert.equal(xfaJson.xfaWarning, true);

    const pptxPreview = await fetch(`${baseUrl}/api/public/council-portal/preview?path=0_Admin/slides.pptx`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(pptxPreview.status, 200);
    const pptxJson = (await pptxPreview.json()) as { kind: string };
    assert.equal(pptxJson.kind, 'unsupported');
  });

  it('accepts public Contact Us messages and manages them in Admin Messages inbox', async () => {
    const unauth = await fetch(`${baseUrl}/api/admin/messages`);
    assert.equal(unauth.status, 401);

    const submitRes = await fetch(`${baseUrl}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Li Ming',
        email: 'liming@example.com',
        subject: 'Summer Picnic Inquiry',
        message: 'Hello, when is the next summer gathering in Calgary?',
      }),
    });
    assert.equal(submitRes.status, 201);
    const created = (await submitRes.json()) as { id: number };

    const listRes = await fetch(`${baseUrl}/api/admin/messages`, { headers: { Cookie: adminCookie } });
    assert.equal(listRes.status, 200);
    const listData = (await listRes.json()) as {
      items: Array<{ id: number; status: string; subject: string }>;
      unreadCount: number;
    };
    assert.equal(listData.unreadCount, 1);
    assert.ok(listData.items.some((m) => m.id === created.id && m.status === 'unread'));

    const markRes = await fetch(`${baseUrl}/api/admin/messages/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'resolved' }),
    });
    assert.equal(markRes.status, 200);

    const delRes = await fetch(`${baseUrl}/api/admin/messages/${created.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(delRes.status, 200);

    // Optional Contact Us email backup settings (default SQLite-only, secrets never leaked)
    const mailGet = await fetch(`${baseUrl}/api/admin/messages/mail-settings`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(mailGet.status, 200);
    const mailDefault = ((await mailGet.json()) as { settings: { provider: string; mailTo: string; hasResendKey: boolean } }).settings;
    assert.equal(mailDefault.provider, 'none');
    assert.equal(mailDefault.mailTo, 'info@hunan.ca');

    const mailSave = await fetch(`${baseUrl}/api/admin/messages/mail-settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        provider: 'resend',
        mailTo: 'info@hunan.ca',
        resendApiKey: 're_test_secret_12345',
      }),
    });
    assert.equal(mailSave.status, 200);
    const mailSaved = ((await mailSave.json()) as { settings: Record<string, unknown> }).settings;
    assert.equal(mailSaved.provider, 'resend');
    assert.equal(mailSaved.hasResendKey, true);
    assert.equal(mailSaved.resendApiKey, undefined);

    // Verify .env write-back synced mail settings while preserving unrelated keys
    const envContent = fs.readFileSync(tmpEnvPath, 'utf8');
    assert.ok(envContent.includes('HOST=127.0.0.1'));
    assert.ok(envContent.includes('MAIL_PROVIDER=resend'));
    assert.ok(envContent.includes('RESEND_API_KEY=re_test_secret_12345'));

    // Verify secrets are filtered out of both /api/public/site and /api/admin/settings
    const pubSite = (await (await fetch(`${baseUrl}/api/public/site`)).json()) as { settings: Record<string, string> };
    assert.equal(pubSite.settings.mail_resend_api_key, undefined);
    const admSite = (await (await fetch(`${baseUrl}/api/admin/settings`, { headers: { Cookie: adminCookie } })).json()) as {
      settings: Record<string, string>;
    };
    assert.equal(admSite.settings.mail_resend_api_key, undefined);

    // Switch back to SQLite Only default
    const mailReset = await fetch(`${baseUrl}/api/admin/messages/mail-settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ provider: 'none', clearResendKey: true }),
    });
    assert.equal(mailReset.status, 200);
  });

  it('manages Events & Notices with Public vs Council Only privacy, expiry, and banner flags', async () => {
    // 1. Reject unsafe javascript: URL
    const badLink = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        category: 'event',
        audience: 'public',
        title: 'Bad Link Test',
        link_url: 'javascript:alert(1)',
      }),
    });
    assert.equal(badLink.status, 400);

    // 2. Create Public Event entry (banner pinned + Venue/GPS)
    const pubCreate = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        category: 'event',
        audience: 'public',
        title: '2026 Summer BBQ',
        title_zh: '2026 夏日烧烤',
        body: 'Bowness Park Picnic Site #2',
        event_date: 'Jul 18, 2026',
        venue: 'Bowness Park Picnic Site #2',
        venue_address: '8900 48 Ave NW, Calgary, AB T3B 2V2',
        link_url: '/page/members',
        is_banner: true,
        is_active: true,
      }),
    });
    assert.equal(pubCreate.status, 201);
    const pubItem = ((await pubCreate.json()) as { item: { id: number; venue: string; venue_address: string } }).item;
    assert.equal(pubItem.venue, 'Bowness Park Picnic Site #2');
    assert.equal(pubItem.venue_address, '8900 48 Ave NW, Calgary, AB T3B 2V2');

    // 3. Create Council Only Committee Meeting entry
    const councilCreate = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        category: 'meeting',
        audience: 'council',
        title: 'Q3 Board Zoom Meeting',
        body: 'Private Zoom link for council officers',
        is_active: true,
      }),
    });
    assert.equal(councilCreate.status, 201);
    const councilItem = ((await councilCreate.json()) as { item: { id: number } }).item;

    // 4. Create an expired entry (must not appear in public API)
    const expiredCreate = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        category: 'training',
        audience: 'public',
        title: 'Past Seminar',
        expires_at: '2020-01-01T00:00:00.000Z',
        is_active: true,
      }),
    });
    assert.equal(expiredCreate.status, 201);
    const expiredItem = ((await expiredCreate.json()) as { item: { id: number } }).item;

    // 5. Unauthenticated public visitor sees ONLY the active Public Event (not Council Only, not Expired)
    const anonRes = await fetch(`${baseUrl}/api/public/events-notices`);
    assert.equal(anonRes.status, 200);
    const anonData = (await anonRes.json()) as {
      items: Array<{ id: number; audience: string; is_banner: boolean; venue: string; venue_address: string }>;
      councilAuthorized: boolean;
    };
    assert.equal(anonData.councilAuthorized, false);
    assert.equal(anonData.items.length, 1);
    assert.equal(anonData.items[0].id, pubItem.id);
    assert.equal(anonData.items[0].is_banner, true);
    assert.equal(anonData.items[0].venue, 'Bowness Park Picnic Site #2');
    assert.equal(anonData.items[0].venue_address, '8900 48 Ave NW, Calgary, AB T3B 2V2');

    // 6. Logged-in Admin sees BOTH Public Event AND Council Only Committee Meeting (still excludes Expired)
    const authRes = await fetch(`${baseUrl}/api/public/events-notices`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(authRes.status, 200);
    const authData = (await authRes.json()) as {
      items: Array<{ id: number; audience: string }>;
      councilAuthorized: boolean;
    };
    assert.equal(authData.councilAuthorized, true);
    assert.equal(authData.items.length, 2);
    assert.ok(authData.items.some((i) => i.id === councilItem.id));

    // 7. Pause Public entry -> unauthenticated sees 0
    const pauseRes = await fetch(`${baseUrl}/api/admin/events-notices/${pubItem.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ is_active: false }),
    });
    assert.equal(pauseRes.status, 200);
    const anonAfterPause = (await (await fetch(`${baseUrl}/api/public/events-notices`)).json()) as {
      items: unknown[];
    };
    assert.equal(anonAfterPause.items.length, 0);

    // 8. Delete test records
    for (const delId of [pubItem.id, councilItem.id, expiredItem.id]) {
      const del = await fetch(`${baseUrl}/api/admin/events-notices/${delId}`, {
        method: 'DELETE',
        headers: { Cookie: adminCookie },
      });
      assert.equal(del.status, 200);
    }
  });

  it('enforces scoped Content Editor (editor) RBAC across content, admin-only, and Council endpoints', async () => {
    // 1. Seeded `editor` account signs in with role = 'editor'
    const edLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'editor', password: 'admin-test-password' }),
    });
    assert.equal(edLogin.status, 200);
    const edLoginData = (await edLogin.json()) as { user: { username: string; role: string } };
    assert.equal(edLoginData.user.username, 'editor');
    assert.equal(edLoginData.user.role, 'editor');
    const editorCookie = (edLogin.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(editorCookie.startsWith(`${SESSION_COOKIE_NAME}=`));

    // 2. Editor CAN access day-to-day content endpoints
    assert.equal((await fetch(`${baseUrl}/api/admin/stats`, { headers: { Cookie: editorCookie } })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/posts`, { headers: { Cookie: editorCookie } })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/media`, { headers: { Cookie: editorCookie } })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/categories`, { headers: { Cookie: editorCookie } })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/admin/council-terms`, { headers: { Cookie: editorCookie } })).status, 200);

    // 3. Editor security overview returns ONLY its own account row
    const secRes = await fetch(`${baseUrl}/api/auth/security`, { headers: { Cookie: editorCookie } });
    assert.equal(secRes.status, 200);
    const secData = (await secRes.json()) as {
      canManageOtherAdmins: boolean;
      accounts: Array<{ username: string; role: string }>;
    };
    assert.equal(secData.canManageOtherAdmins, false);
    assert.equal(secData.accounts.length, 1);
    assert.equal(secData.accounts[0].username, 'editor');

    // 4. Editor is BLOCKED (403) from admin-only sections
    assert.equal((await fetch(`${baseUrl}/api/admin/settings`, { headers: { Cookie: editorCookie } })).status, 403);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/settings`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Cookie: editorCookie },
          body: JSON.stringify({ settings: { site_name: 'Hacked' } }),
        })
      ).status,
      403
    );
    assert.equal((await fetch(`${baseUrl}/api/admin/registrations`, { headers: { Cookie: editorCookie } })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/admin/messages`, { headers: { Cookie: editorCookie } })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/admin/council-access`, { headers: { Cookie: editorCookie } })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/admin/posts/1960`, { headers: { Cookie: editorCookie } })).status, 403);
    const edPages = (await (
      await fetch(`${baseUrl}/api/admin/posts?type=page`, { headers: { Cookie: editorCookie } })
    ).json()) as { items: Array<{ slug: string }> };
    assert.ok(!edPages.items.some((p) => p.slug === 'internalarchive'));

    // 5. Editor does NOT auto-unlock confidential Council Portal docs
    const edDoc = await fetch(`${baseUrl}/media/docs/drive/1_Reg-n-Annual-Return/secret.pdf`, {
      headers: { Cookie: editorCookie },
    });
    assert.equal(edDoc.status, 401);

    // 6. Editor can manage Public events/notices, but CANNOT create/see/modify Council Only entries
    const edCouncilAttempt = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: editorCookie },
      body: JSON.stringify({ category: 'meeting', audience: 'council', title: 'Forbidden Council Note' }),
    });
    assert.equal(edCouncilAttempt.status, 403);

    const adminCouncil = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ category: 'meeting', audience: 'council', title: 'Private Council Note' }),
    });
    assert.equal(adminCouncil.status, 201);
    const adminCouncilId = ((await adminCouncil.json()) as { item: { id: number } }).item.id;

    const edPubCreate = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: editorCookie },
      body: JSON.stringify({ category: 'event', audience: 'public', title: 'Editor Public Event' }),
    });
    assert.equal(edPubCreate.status, 201);
    const edPubId = ((await edPubCreate.json()) as { item: { id: number } }).item.id;

    const edList = (await (
      await fetch(`${baseUrl}/api/admin/events-notices`, { headers: { Cookie: editorCookie } })
    ).json()) as { items: Array<{ id: number; audience: string }> };
    assert.ok(edList.items.some((i) => i.id === edPubId));
    assert.ok(!edList.items.some((i) => i.id === adminCouncilId));

    assert.equal(
      (await fetch(`${baseUrl}/api/admin/events-notices/${adminCouncilId}`, {
        method: 'DELETE',
        headers: { Cookie: editorCookie },
      })).status,
      403
    );

    // Cleanup entries
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/events-notices/${edPubId}`, {
        method: 'DELETE',
        headers: { Cookie: editorCookie },
      })).status,
      200
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/events-notices/${adminCouncilId}`, {
        method: 'DELETE',
        headers: { Cookie: adminCookie },
      })).status,
      200
    );

    // 7. Primary admin can create another `editor` role account and delete it
    const createEd = await fetch(`${baseUrl}/api/auth/security/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        username: 'press_ed',
        display_name: 'Press Editor',
        role: 'editor',
        password: 'PressPassword123!',
        mfa_required: false,
        currentPassword: 'admin-test-password',
      }),
    });
    assert.equal(createEd.status, 201);
    const createdAccount = ((await createEd.json()) as { account: { id: number; role: string } }).account;
    assert.equal(createdAccount.role, 'editor');

    const delEd = await fetch(`${baseUrl}/api/auth/security/users/${createdAccount.id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ currentPassword: 'admin-test-password' }),
    });
    assert.equal(delEd.status, 200);
  });

  it('tracks public portal visits with shortened GUID, GeoIP cache, stay duration, 10/page pagination, search, and 0s cleanup', async () => {
    process.env.DISABLE_GEOIP_LOOKUP = '1';

    // Pre-populate ip_geo_cache for deterministic public IP geolocation assertions
    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT OR REPLACE INTO ip_geo_cache (ip_address, country, country_code, region, city, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run('203.0.113.42', 'Canada', 'CA', 'Alberta', 'Calgary', nowIso);

    // 1. Seed 12 visits: 11 zero-stay visits + 1 active-stay visit (tests 10/page pagination + 0s cleanup)
    let activeGuid = '';
    for (let i = 0; i < 12; i++) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (i === 0) headers['X-Forwarded-For'] = '203.0.113.42, 10.0.0.1';
      const vRes = await fetch(`${baseUrl}/api/public/visit`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ path: i === 0 ? '/gallery' : '/' }),
      });
      assert.equal(vRes.status, 201);
      const vData = (await vRes.json()) as { guid: string; shortGuid: string };
      assert.equal(vData.shortGuid.length, 8);
      if (i === 0) activeGuid = vData.guid;
    }

    // Backdate active visit by 90s so ping duration clamping accepts 45s stay
    const ninetySecAgo = new Date(Date.now() - 90_000).toISOString();
    db.prepare('UPDATE visitor_logs SET visited_at = ? WHERE guid = ?').run(ninetySecAgo, activeGuid);

    const pingRes = await fetch(`${baseUrl}/api/public/visit/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guid: activeGuid, path: '/page/about', durationSeconds: 45 }),
    });
    assert.equal(pingRes.status, 200);
    const pingData = (await pingRes.json()) as { ok: boolean; duration_seconds: number };
    assert.equal(pingData.duration_seconds, 45);

    // 2. Editor role is blocked (403) from /api/admin/visitors
    const edLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'editor', password: 'admin-test-password' }),
    });
    const edCookie = (edLogin.headers.get('set-cookie') || '').split(';')[0];
    assert.equal((await fetch(`${baseUrl}/api/admin/visitors`, { headers: { Cookie: edCookie } })).status, 403);

    // 3. Admin fetches Page 1 (10 per page) and Page 2 (2 remaining)
    const p1Res = await fetch(`${baseUrl}/api/admin/visitors?page=1&limit=10`, { headers: { Cookie: adminCookie } });
    assert.equal(p1Res.status, 200);
    const p1 = (await p1Res.json()) as {
      items: Array<{ id: number; guid: string; short_guid: string; ip_address: string; country: string; region: string; duration_seconds: number }>;
      total: number;
      totalPages: number;
      stats: { totalVisits: number; zeroStayCount: number; uniqueCountries: number; uniqueRegions: number };
    };
    assert.equal(p1.items.length, 10);
    assert.equal(p1.total, 12);
    assert.equal(p1.totalPages, 2);
    assert.equal(p1.stats.zeroStayCount, 11);
    assert.equal(p1.stats.uniqueCountries, 1);
    assert.equal(p1.stats.uniqueRegions, 1);

    // 4. Search finds the Alberta/Canada visit cleanly
    const searchRes = await fetch(`${baseUrl}/api/admin/visitors?q=Alberta`, { headers: { Cookie: adminCookie } });
    assert.equal(searchRes.status, 200);
    const searchData = (await searchRes.json()) as {
      items: Array<{ id: number; guid: string; ip_address: string; country: string; region: string; duration_seconds: number }>;
    };
    assert.equal(searchData.items.length, 1);
    assert.equal(searchData.items[0].guid, activeGuid);
    assert.equal(searchData.items[0].ip_address, '203.0.113.42');
    assert.equal(searchData.items[0].country, 'Canada');
    assert.equal(searchData.items[0].region, 'Alberta');
    assert.equal(searchData.items[0].duration_seconds, 45);

    // 5. Delete all 0s stay records -> 11 deleted, 1 active visit preserved
    const cleanRes = await fetch(`${baseUrl}/api/admin/visitors/zero-stay`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(cleanRes.status, 200);
    const cleanData = (await cleanRes.json()) as { ok: boolean; deleted: number };
    assert.equal(cleanData.deleted, 11);

    const afterClean = (await (
      await fetch(`${baseUrl}/api/admin/visitors`, { headers: { Cookie: adminCookie } })
    ).json()) as { total: number; items: Array<{ id: number; guid: string }>; stats: { zeroStayCount: number } };
    assert.equal(afterClean.total, 1);
    assert.equal(afterClean.items[0].guid, activeGuid);
    assert.equal(afterClean.stats.zeroStayCount, 0);

    // 6. Single-row delete cleans up the remaining visit
    const delRow = await fetch(`${baseUrl}/api/admin/visitors/${afterClean.items[0].id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(delRow.status, 200);
  });

  it('serves /robots.txt, /sitemap.xml, one-click SQLite DB backup, and Admin Audit Log with RBAC', async () => {
    // 1. /robots.txt disallows /admin & /page/internalarchive and points to /sitemap.xml
    const robotsRes = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    const robotsTxt = await robotsRes.text();
    assert.ok(robotsTxt.includes('Disallow: /admin'));
    assert.ok(robotsTxt.includes('Disallow: /page/internalarchive'));
    assert.ok(robotsTxt.includes('Sitemap:'));

    // 2. /sitemap.xml includes public stories & pages and excludes private internalarchive page
    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    const sitemapXml = await sitemapRes.text();
    assert.ok(sitemapXml.includes('<urlset'));
    assert.ok(sitemapXml.includes('/post/'));
    assert.ok(!sitemapXml.includes('/page/internalarchive'));

    // 3. Editor role is blocked (403) from DB backup and Audit Log
    const edLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'editor', password: 'admin-test-password' }),
    });
    const edCookie = (edLogin.headers.get('set-cookie') || '').split(';')[0];
    assert.equal((await fetch(`${baseUrl}/api/admin/backup/db`, { headers: { Cookie: edCookie } })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/admin/audit-logs`, { headers: { Cookie: edCookie } })).status, 403);

    // 4. Admin downloads a valid compacted SQLite backup snapshot (.db)
    const backupRes = await fetch(`${baseUrl}/api/admin/backup/db`, { headers: { Cookie: adminCookie } });
    assert.equal(backupRes.status, 200);
    assert.ok((backupRes.headers.get('content-disposition') || '').includes('hunanweb-backup-'));
    const buf = Buffer.from(await backupRes.arrayBuffer());
    assert.equal(buf.subarray(0, 16).toString('utf8'), 'SQLite format 3\0');

    // 5. Audit Log captured login + backup.download and supports actor filter + search
    const auditRes = await fetch(`${baseUrl}/api/admin/audit-logs?actor=admin`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(auditRes.status, 200);
    const auditData = (await auditRes.json()) as {
      items: Array<{ actor_username: string; action: string; target_label: string }>;
      total: number;
      actors: string[];
    };
    assert.ok(auditData.total >= 1);
    assert.ok(auditData.items.some((i) => i.action === 'backup.download' && i.actor_username === 'admin'));
    assert.ok(auditData.actors.includes('admin'));
  });

  it('supports Event RSVP sign-up sheets with capacity enforcement, CSV export, and Visitor Log CSV + topLocations', async () => {
    // 1. Visitor Log topLocations + CSV export
    const vCsv = await fetch(`${baseUrl}/api/admin/visitors/export.csv`, { headers: { Cookie: adminCookie } });
    assert.equal(vCsv.status, 200);
    const vCsvText = await vCsv.text();
    assert.ok(vCsvText.includes('Short GUID'));
    assert.ok(vCsvText.includes('Stay (Seconds)'));

    const vList = (await (
      await fetch(`${baseUrl}/api/admin/visitors`, { headers: { Cookie: adminCookie } })
    ).json()) as { topLocations: unknown[] };
    assert.ok(Array.isArray(vList.topLocations));

    // 2. Create an Event entry with RSVP enabled and capacity = 5
    const evCreate = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        category: 'event',
        audience: 'public',
        title: '2027 Spring Picnic at Bowness Park',
        title_zh: '2027 春季 Bowness 公园野餐聚会',
        event_date: 'May 18, 2027 · 11:00 AM',
        venue: 'Bowness Park',
        venue_address: '51.0972, -114.2185',
        rsvp_enabled: true,
        rsvp_capacity: 5,
        is_active: true,
      }),
    });
    assert.equal(evCreate.status, 201);
    const ev = ((await evCreate.json()) as { item: { id: number; rsvp_enabled: boolean; rsvp_capacity: number } }).item;
    assert.equal(ev.rsvp_enabled, true);
    assert.equal(ev.rsvp_capacity, 5);

    // 3. Public visitor checks RSVP page info & submits 3 guests
    const rsvpInfo = (await (await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/rsvp`)).json()) as {
      event: { venue: string; venue_address: string };
      attendingGuests: number;
      spotsRemaining: number;
    };
    assert.equal(rsvpInfo.attendingGuests, 0);
    assert.equal(rsvpInfo.spotsRemaining, 5);
    assert.equal(rsvpInfo.event.venue, 'Bowness Park');
    assert.equal(rsvpInfo.event.venue_address, '51.0972, -114.2185');

    const sub1 = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/rsvp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Zhang Wei',
        guests: 3,
        wechat_id: 'zhang_yyc',
        whatsapp_id: '+14035551234',
        note: 'Bringing spicy tofu',
      }),
    });
    assert.equal(sub1.status, 201);
    const sub1Data = (await sub1.json()) as { id: number; attendingGuests: number; spotsRemaining: number };
    assert.equal(sub1Data.attendingGuests, 3);
    assert.equal(sub1Data.spotsRemaining, 2);

    // 4. Exceeding remaining capacity (requesting 4 when 2 left) returns 409
    const overBook = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/rsvp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Overbooker', guests: 4 }),
    });
    assert.equal(overBook.status, 409);

    // 5. Editor role is blocked (403) from private RSVP attendee list & CSV
    const edLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'editor', password: 'admin-test-password' }),
    });
    const edCookie = (edLogin.headers.get('set-cookie') || '').split(';')[0];
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/events-notices/${ev.id}/rsvps`, { headers: { Cookie: edCookie } })).status,
      403
    );

    // 6. Admin views RSVPs, exports CSV, cancels RSVP, and cleans up
    const adminRsvps = (await (
      await fetch(`${baseUrl}/api/admin/events-notices/${ev.id}/rsvps`, { headers: { Cookie: adminCookie } })
    ).json()) as { items: Array<{ id: number; name: string; guests: number }>; summary: { attendingGuests: number } };
    assert.equal(adminRsvps.items.length, 1);
    assert.equal(adminRsvps.summary.attendingGuests, 3);

    const rsvpCsv = await fetch(`${baseUrl}/api/admin/events-notices/${ev.id}/rsvps/export.csv`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(rsvpCsv.status, 200);
    const rsvpCsvText = await rsvpCsv.text();
    assert.ok(rsvpCsvText.includes('Zhang Wei'));
    assert.ok(rsvpCsvText.includes('zhang_yyc'));
    assert.ok(rsvpCsvText.includes('+14035551234'));

    const cancelRes = await fetch(`${baseUrl}/api/admin/rsvps/${sub1Data.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ status: 'cancelled' }),
    });
    assert.equal(cancelRes.status, 200);

    // Cleanup entry (cascades event_rsvps)
    const delEv = await fetch(`${baseUrl}/api/admin/events-notices/${ev.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(delEv.status, 200);
  });

  it('supports custom Events & Notices categories, Venue + GPS fields, and admin-only category RBAC', async () => {
    // 1. Built-in 4 categories are seeded
    const catList = (await (
      await fetch(`${baseUrl}/api/admin/events-notices/categories`, { headers: { Cookie: adminCookie } })
    ).json()) as { items: Array<{ id: number; slug: string; is_system: boolean; has_venue: boolean }> };
    assert.equal(catList.items.length, 4);
    const eventCat = catList.items.find((c) => c.slug === 'event');
    assert.ok(eventCat && eventCat.is_system && eventCat.has_venue);

    // 2. Editor is blocked (403) from creating custom categories
    const edLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'editor', password: 'admin-test-password' }),
    });
    const edCookie = (edLogin.headers.get('set-cookie') || '').split(';')[0];
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/events-notices/categories`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: edCookie },
          body: JSON.stringify({ label_en: 'Forbidden Cat' }),
        })
      ).status,
      403
    );

    // 3. Admin creates a custom category ("Sports & Recreation") with Venue/GPS enabled
    const createCat = await fetch(`${baseUrl}/api/admin/events-notices/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        label_en: 'Sports & Recreation',
        label_zh: '文体活动',
        color: 'emerald',
        has_venue: true,
      }),
    });
    assert.equal(createCat.status, 201);
    const customCat = (
      (await createCat.json()) as {
        item: { id: number; slug: string; label_en: string; label_zh: string; color: string; has_venue: boolean };
      }
    ).item;
    assert.equal(customCat.slug, 'sports-recreation');
    assert.equal(customCat.color, 'emerald');
    assert.equal(customCat.has_venue, true);

    // 4. Duplicate slug returns 409; deleting built-in category returns 400
    const dupCat = await fetch(`${baseUrl}/api/admin/events-notices/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ label_en: 'Sports & Recreation' }),
    });
    assert.equal(dupCat.status, 409);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/events-notices/categories/${eventCat!.id}`, {
          method: 'DELETE',
          headers: { Cookie: adminCookie },
        })
      ).status,
      400
    );

    // 5. Create entry using custom category + GPS venue & verify enriched public output
    const customEntryRes = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        category: customCat.slug,
        audience: 'public',
        title: 'Badminton Open Night',
        title_zh: '羽毛球交流赛',
        venue: 'Calgary Badminton Center',
        venue_address: '4215 80 Ave NE, Calgary, AB',
        is_active: true,
      }),
    });
    assert.equal(customEntryRes.status, 201);
    const customEntry = (
      (await customEntryRes.json()) as {
        item: {
          id: number;
          category: string;
          category_label_en: string;
          category_label_zh: string;
          category_color: string;
          venue: string;
          venue_address: string;
        };
      }
    ).item;
    assert.equal(customEntry.category, 'sports-recreation');
    assert.equal(customEntry.category_label_en, 'Sports & Recreation');
    assert.equal(customEntry.category_label_zh, '文体活动');
    assert.equal(customEntry.category_color, 'emerald');
    assert.equal(customEntry.venue, 'Calgary Badminton Center');

    // 6. Deleting custom category reassigns its entries cleanly to 'notice'
    const delCat = await fetch(`${baseUrl}/api/admin/events-notices/categories/${customCat.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
    assert.equal(delCat.status, 200);

    const afterDelList = (await (
      await fetch(`${baseUrl}/api/admin/events-notices`, { headers: { Cookie: adminCookie } })
    ).json()) as { items: Array<{ id: number; category: string }> };
    const reassigned = afterDelList.items.find((i) => i.id === customEntry.id);
    assert.equal(reassigned?.category, 'notice');

    // Cleanup entry
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/events-notices/${customEntry.id}`, {
          method: 'DELETE',
          headers: { Cookie: adminCookie },
        })
      ).status,
      200
    );
  });

  it('supports Public & Council-Only Polls, 1-click WeChat/WhatsApp/Email ballots, QR SVG, live Poll Posts, and RBAC', async () => {
    const edLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'editor', password: 'admin-test-password' }),
    });
    const edCookie = (edLogin.headers.get('set-cookie') || '').split(';')[0];

    // 1. Editor is blocked (403) from creating Council-Only polls
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/polls`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: edCookie },
          body: JSON.stringify({
            audience: 'council',
            title: 'Forbidden Council Poll',
            options: [{ label: 'Yes' }, { label: 'No' }],
          }),
        })
      ).status,
      403
    );

    // 2. Admin creates a Public Multi-Choice Poll (max 2 choices) with deadline
    const futureIso = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
    const pubPollRes = await fetch(`${baseUrl}/api/admin/polls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        audience: 'public',
        title: 'Best Park for 2027 Summer BBQ?',
        title_zh: '2027 夏日烧烤最佳公园投票',
        allow_multiple: true,
        expires_at: futureIso,
        options: [
          { label: 'Bowness Park', label_zh: '鲍内斯公园' },
          { label: 'Edworthy Park', label_zh: '埃德沃西公园' },
          { label: 'Fish Creek Park', label_zh: '鱼溪公园' },
        ],
      }),
    });
    assert.equal(pubPollRes.status, 201);
    const pubPoll = (
      (await pubPollRes.json()) as {
        item: { id: number; options: Array<{ id: number; label: string }> };
      }
    ).item;
    assert.equal(pubPoll.options.length, 3);

    // 3a. Multi-choice rejects 3 choices (400) — max is 2
    const tooMany = await fetch(`${baseUrl}/api/public/polls/${pubPoll.id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        option_ids: [pubPoll.options[0].id, pubPoll.options[1].id, pubPoll.options[2].id],
        voter_token: 'test-public-voter-1',
      }),
    });
    assert.equal(tooMany.status, 400);

    // 3b. Public visitor votes with 2 choices, sees live tally, and cannot double-vote (409)
    const vote1 = await fetch(`${baseUrl}/api/public/polls/${pubPoll.id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        option_ids: [pubPoll.options[0].id, pubPoll.options[1].id],
        voter_token: 'test-public-voter-1',
        channel: 'post',
      }),
    });
    assert.equal(vote1.status, 201);
    const vote1Data = (await vote1.json()) as { poll: { totalVoters: number; options: Array<{ votes: number; percent: number }> } };
    assert.equal(vote1Data.poll.totalVoters, 1);
    assert.equal(vote1Data.poll.options[0].votes, 1);
    assert.equal(vote1Data.poll.options[1].votes, 1);
    assert.equal(vote1Data.poll.options[0].percent, 100);

    const dupVote = await fetch(`${baseUrl}/api/public/polls/${pubPoll.id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        option_ids: [pubPoll.options[1].id],
        voter_token: 'test-public-voter-1',
      }),
    });
    assert.equal(dupVote.status, 409);

    // 4. QR code SVG & PNG & 1-click Create Live Poll Post
    const qrRes = await fetch(`${baseUrl}/api/public/polls/${pubPoll.id}/qr.svg`);
    assert.equal(qrRes.status, 200);
    assert.ok((await qrRes.text()).includes('<svg'));
    const qrPngRes = await fetch(`${baseUrl}/api/public/polls/${pubPoll.id}/qr.png`);
    assert.equal(qrPngRes.status, 200);
    assert.equal(qrPngRes.headers.get('content-type'), 'image/png');

    const postCreateRes = await fetch(`${baseUrl}/api/admin/polls/${pubPoll.id}/create-post`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        featured_image: '/media/images/covers/custom-poll-pic.jpg',
        is_featured: true,
      }),
    });
    assert.equal(postCreateRes.status, 201);
    const linkedPost = ((await postCreateRes.json()) as { post: { id: number; slug: string } }).post;
    const fetchedPost = (await (await fetch(`${baseUrl}/api/public/posts/${linkedPost.id}`)).json()) as {
      post: { content_html: string; cover_image: string; featured_image: string; is_featured: boolean };
    };
    assert.ok(fetchedPost.post.content_html.includes(`[[poll:${pubPoll.id}]]`));
    assert.equal(fetchedPost.post.featured_image, '/media/images/covers/custom-poll-pic.jpg');
    assert.equal(fetchedPost.post.cover_image, '/media/images/covers/custom-poll-pic.jpg');
    assert.equal(fetchedPost.post.is_featured, true);

    // 4b. Disabling poll hides linked post; re-enabling restores it
    const disableRes = await fetch(`${baseUrl}/api/admin/polls/${pubPoll.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ is_active: false }),
    });
    assert.equal(disableRes.status, 200);
    assert.equal((await fetch(`${baseUrl}/api/public/posts/${linkedPost.id}`)).status, 404);

    const enableRes = await fetch(`${baseUrl}/api/admin/polls/${pubPoll.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ is_active: true }),
    });
    assert.equal(enableRes.status, 200);
    assert.equal((await fetch(`${baseUrl}/api/public/posts/${linkedPost.id}`)).status, 200);

    // 5. Council-Only Private Poll: anonymous blocked (401), personal WeChat/WhatsApp ballot authenticates & casts 1 vote
    const councilPollRes = await fetch(`${baseUrl}/api/admin/polls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        audience: 'council',
        title: 'Approve 2027 AGM Budget?',
        title_zh: '是否批准 2027 年会预算？',
        options: [
          { label: 'Approve', label_zh: '赞成' },
          { label: 'Revise', label_zh: '修改后再议' },
        ],
      }),
    });
    assert.equal(councilPollRes.status, 201);
    const councilPoll = (
      (await councilPollRes.json()) as { item: { id: number; options: Array<{ id: number }> } }
    ).item;

    // Anonymous cannot view Council poll or create public post for it
    assert.equal((await fetch(`${baseUrl}/api/public/polls/${councilPoll.id}`)).status, 401);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/polls/${councilPoll.id}/create-post`, {
          method: 'POST',
          headers: { Cookie: adminCookie },
        })
      ).status,
      400
    );

    // Mint a personal 1-click WeChat/WhatsApp ballot link for a Council member
    const ballotRes = await fetch(`${baseUrl}/api/admin/polls/${councilPoll.id}/ballot-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ email: 'board.member@example.com', member_name: 'Director Li' }),
    });
    assert.equal(ballotRes.status, 200);
    const ballotData = (await ballotRes.json()) as { ballotUrl: string; whatsappUrl: string; shareMessage: string };
    assert.ok(ballotData.whatsappUrl.startsWith('https://wa.me/?text='));
    const rawToken = new URL(ballotData.ballotUrl).searchParams.get('ballot') || '';
    assert.ok(rawToken.length >= 32);

    // Council member views & votes via personal ballot token without logging in
    const ballotView = await fetch(`${baseUrl}/api/public/polls/${councilPoll.id}?ballot=${encodeURIComponent(rawToken)}`);
    assert.equal(ballotView.status, 200);
    const ballotVote = await fetch(`${baseUrl}/api/public/polls/${councilPoll.id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ option_ids: [councilPoll.options[0].id], ballot: rawToken, channel: 'email' }),
    });
    assert.equal(ballotVote.status, 201);

    // Reusing the same ballot returns 409
    const reuseBallot = await fetch(`${baseUrl}/api/public/polls/${councilPoll.id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ option_ids: [councilPoll.options[1].id], ballot: rawToken }),
    });
    assert.equal(reuseBallot.status, 409);

    // Export CSV includes the named Council vote
    const csvRes = await fetch(`${baseUrl}/api/admin/polls/${councilPoll.id}/results.csv`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Approve'));
    assert.ok(csvText.includes('board.member@example.com'));

    // 4c. Editing poll title auto-syncs linked post title
    const renamePollRes = await fetch(`${baseUrl}/api/admin/polls/${pubPoll.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ title: 'Best Park for 2027 Summer BBQ (Updated)?' }),
    });
    assert.equal(renamePollRes.status, 200);
    const syncedPost = (await (await fetch(`${baseUrl}/api/public/posts/${linkedPost.id}`)).json()) as {
      post: { title: string };
    };
    assert.equal(syncedPost.post.title, 'Best Park for 2027 Summer BBQ (Updated)?');

    // 4d. Registered Members personal WeChat / WhatsApp ballot links (even without email)
    const regCreate = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'Member Chen',
        wechat_id: 'chen_wechat',
        whatsapp_id: '+1 403-555-9876',
        member_status: 'registered',
      }),
    });
    assert.equal(regCreate.status, 201);
    const regItem = ((await regCreate.json()) as { item: { id: number } }).item;

    const regBallotsRes = await fetch(
      `${baseUrl}/api/admin/polls/${pubPoll.id}/council-ballots?group=members&q=chen_wechat`,
      { headers: { Cookie: adminCookie } }
    );
    assert.equal(regBallotsRes.status, 200);
    const regBallotsData = (await regBallotsRes.json()) as {
      items: Array<{ id: number; member_id: number; wechat_id: string; hasVoted: boolean }>;
    };
    assert.ok(regBallotsData.items.some((m) => m.member_id === regItem.id && m.wechat_id === 'chen_wechat' && !m.hasVoted));

    const mintRegRes = await fetch(`${baseUrl}/api/admin/polls/${pubPoll.id}/ballot-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ member_id: regItem.id }),
    });
    assert.equal(mintRegRes.status, 200);
    const mintRegData = (await mintRegRes.json()) as { whatsappUrl: string; ballotUrl: string };
    assert.ok(mintRegData.whatsappUrl.startsWith('https://wa.me/14035559876?text='));
    const regToken = new URL(mintRegData.ballotUrl).searchParams.get('ballot') || '';
    const regVoteRes = await fetch(`${baseUrl}/api/public/polls/${pubPoll.id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ option_ids: [pubPoll.options[0].id], ballot: regToken, channel: 'email' }),
    });
    assert.equal(regVoteRes.status, 201);

    const regBallotsAfter = (await (
      await fetch(`${baseUrl}/api/admin/polls/${pubPoll.id}/council-ballots?group=members&q=chen_wechat`, {
        headers: { Cookie: adminCookie },
      })
    ).json()) as { items: Array<{ member_id: number; hasVoted: boolean }> };
    assert.equal(regBallotsAfter.items.find((m) => m.member_id === regItem.id)?.hasVoted, true);
    await fetch(`${baseUrl}/api/admin/registrations/${regItem.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });

    // Cleanup polls (deleting pubPoll must also auto-delete its linkedPost!)
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/polls/${pubPoll.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } })).status,
      200
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/posts/${linkedPost.id}`, { headers: { Cookie: adminCookie } })).status,
      404
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/polls/${councilPoll.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } })).status,
      200
    );
  });

  it('supports Other write-in option on Polls (max-2 cap, public privacy, admin review & promote to option)', async () => {
    // 1. Poll with allow_other=false rejects write-in
    const noOtherRes = await fetch(`${baseUrl}/api/admin/polls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        audience: 'public',
        title: 'Strict Options Only',
        allow_other: false,
        options: [{ label: 'A' }, { label: 'B' }],
      }),
    });
    assert.equal(noOtherRes.status, 201);
    const noOtherPoll = ((await noOtherRes.json()) as { item: { id: number } }).item;
    assert.equal(
      (
        await fetch(`${baseUrl}/api/public/polls/${noOtherPoll.id}/vote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ option_ids: [], other_text: 'Custom', voter_token: 'v-strict' }),
        })
      ).status,
      400
    );
    await fetch(`${baseUrl}/api/admin/polls/${noOtherPoll.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });

    // 2. Poll with allow_multiple=true + allow_other=true
    const otherPollRes = await fetch(`${baseUrl}/api/admin/polls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        audience: 'public',
        title: 'Workshop Topic?',
        allow_multiple: true,
        allow_other: true,
        options: [{ label: 'Tax Planning' }, { label: 'AI Tools' }, { label: 'Gardening' }],
      }),
    });
    assert.equal(otherPollRes.status, 201);
    const otherPoll = (
      (await otherPollRes.json()) as { item: { id: number; allow_other: boolean; options: Array<{ id: number }> } }
    ).item;
    assert.equal(otherPoll.allow_other, true);

    // 3. 2 preset options + Other write-in = 3 selections -> 400
    assert.equal(
      (
        await fetch(`${baseUrl}/api/public/polls/${otherPoll.id}/vote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            option_ids: [otherPoll.options[0].id, otherPoll.options[1].id],
            other_text: 'Home Renovation',
            voter_token: 'v-too-many',
          }),
        })
      ).status,
      400
    );

    // 4. 1 preset option + Other write-in = 2 selections -> 201, public never sees otherResponses list
    const voteOtherRes = await fetch(`${baseUrl}/api/public/polls/${otherPoll.id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        option_ids: [otherPoll.options[0].id],
        other_text: 'Home Renovation',
        voter_token: 'v-other-1',
      }),
    });
    assert.equal(voteOtherRes.status, 201);
    const voteOtherData = (await voteOtherRes.json()) as {
      poll: { totalVoters: number; otherVotes: number; otherPercent: number; otherResponses?: unknown };
    };
    assert.equal(voteOtherData.poll.totalVoters, 1);
    assert.equal(voteOtherData.poll.otherVotes, 1);
    assert.equal(voteOtherData.poll.otherPercent, 100);
    assert.equal(voteOtherData.poll.otherResponses, undefined);

    // 5. Admin sees grouped write-ins and promotes "Home Renovation" to a real option
    const adminList = (await (
      await fetch(`${baseUrl}/api/admin/polls`, { headers: { Cookie: adminCookie } })
    ).json()) as { items: Array<{ id: number; otherResponses?: Array<{ text: string; count: number }> }> };
    const found = adminList.items.find((p) => p.id === otherPoll.id);
    assert.equal(found?.otherResponses?.[0].text, 'Home Renovation');
    assert.equal(found?.otherResponses?.[0].count, 1);

    const promoteRes = await fetch(`${baseUrl}/api/admin/polls/${otherPoll.id}/promote-other`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ text: 'Home Renovation', label_zh: '房屋装修' }),
    });
    assert.equal(promoteRes.status, 200);
    const promoted = (await promoteRes.json()) as {
      item: {
        otherVotes: number;
        options: Array<{ label: string; votes: number }>;
        otherResponses?: unknown[];
      };
    };
    assert.equal(promoted.item.otherVotes, 0);
    assert.equal(promoted.item.otherResponses?.length || 0, 0);
    const newOpt = promoted.item.options.find((o) => o.label === 'Home Renovation');
    assert.equal(newOpt?.votes, 1);

    await fetch(`${baseUrl}/api/admin/polls/${otherPoll.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
  });

  it('supports member 2-of-5 self-verification, profile update, and admin 1-click update link', async () => {
    // 1. Create a member with Name + Phone# (missing WeChat ID & Email)
    const createRes = await fetch(`${baseUrl}/api/public/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Li Wei',
        phone: '403-555-2468',
        hometown: 'Changsha',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { id: number };

    // 2. Less than 2 fields must be rejected
    const badVerify = await fetch(`${baseUrl}/api/public/registrations/verify-self`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Li Wei' }),
    });
    assert.equal(badVerify.status, 400);

    // 3. 2-of-5 verification (case-insensitive name + digits-normalized phone) succeeds
    const okVerify = await fetch(`${baseUrl}/api/public/registrations/verify-self`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'li wei', phone: '4035552468' }),
    });
    assert.equal(okVerify.status, 200);
    const verified = (await okVerify.json()) as {
      token: string;
      member: { id: number; name: string; wechat_id: string };
    };
    assert.equal(verified.member.id, created.id);
    assert.equal(verified.member.wechat_id, '');

    // 4. Member updates WeChat ID & Email via verified token
    const patchRes = await fetch(`${baseUrl}/api/public/registrations/self-update`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: verified.token,
        name: 'Li Wei',
        email: 'liwei@example.com',
        phone: '403-555-2468',
        wechat_id: 'liwei_wx',
        whatsapp_id: '',
        hometown: 'Changsha, Hunan',
      }),
    });
    assert.equal(patchRes.status, 200);
    const patched = (await patchRes.json()) as {
      ok: boolean;
      member: { wechat_id: string; email: string; hometown: string };
    };
    assert.equal(patched.ok, true);
    assert.equal(patched.member.wechat_id, 'liwei_wx');
    assert.equal(patched.member.email, 'liwei@example.com');

    // 5. Admin missing filter & 1-click update link work
    const linkRes = await fetch(`${baseUrl}/api/admin/registrations/${created.id}/update-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ send_email: false }),
    });
    assert.equal(linkRes.status, 200);
    const linkData = (await linkRes.json()) as { url: string; wechat_text: string };
    assert.ok(linkData.url.includes('/page/members?update_token='));
    assert.ok(linkData.wechat_text.includes('Li Wei'));

    const tokenParam = new URL(linkData.url).searchParams.get('update_token') || '';
    const fetchByLink = await fetch(
      `${baseUrl}/api/public/registrations/self-update?token=${encodeURIComponent(tokenParam)}`
    );
    assert.equal(fetchByLink.status, 200);
    const byLink = (await fetchByLink.json()) as { member: { wechat_id: string } };
    assert.equal(byLink.member.wechat_id, 'liwei_wx');

    await fetch(`${baseUrl}/api/admin/registrations/${created.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });
  });

  it('supports Digital Member Card QR, Event Door Check-In, Batch Member Reminders, and Rolling SQLite Backups', async () => {
    // 1. Digital Member Card QR PNG via verified self-update token
    const mRes = await fetch(`${baseUrl}/api/public/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Card Member', phone: '403-555-7788' }),
    });
    assert.equal(mRes.status, 201);
    const createdMember = (await mRes.json()) as { id: number };
    const vRes = await fetch(`${baseUrl}/api/public/registrations/verify-self`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Card Member', phone: '4035557788' }),
    });
    assert.equal(vRes.status, 200);
    const verified = (await vRes.json()) as {
      token: string;
      member: { payment_status: string; registered_at: string };
    };
    assert.equal(verified.member.payment_status, 'pending');
    assert.ok(verified.member.registered_at.length >= 10);

    const qrRes = await fetch(
      `${baseUrl}/api/public/registrations/card-qr.png?token=${encodeURIComponent(verified.token)}`
    );
    assert.equal(qrRes.status, 200);
    assert.equal(qrRes.headers.get('content-type'), 'image/png');
    const qrBuf = Buffer.from(await qrRes.arrayBuffer());
    assert.ok(qrBuf.length > 200);

    // 2. Batch Member Reminders (with MAIL_PROVIDER=none, reports skippedNoEmail cleanly)
    const batchRes = await fetch(`${baseUrl}/api/admin/registrations/batch-update-links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ missing: 'wechat' }),
    });
    assert.equal(batchRes.status, 200);
    const batchData = (await batchRes.json()) as {
      totalMatched: number;
      skippedNoEmail: number;
      sent: number;
    };
    assert.ok(batchData.totalMatched >= 1);
    assert.ok(batchData.skippedNoEmail >= 1);

    await fetch(`${baseUrl}/api/admin/registrations/${createdMember.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });

    // 3. Event Door Check-In on RSVP
    const evRes = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        category: 'event',
        audience: 'public',
        title: 'Check-In Picnic',
        rsvp_enabled: true,
        rsvp_capacity: 50,
      }),
    });
    assert.equal(evRes.status, 201);
    const ev = ((await evRes.json()) as { item: { id: number } }).item;

    const rsvpRes = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/rsvp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Door Guest', guests: 3, wechat_id: 'door_wx' }),
    });
    assert.equal(rsvpRes.status, 201);
    const rsvpId = ((await rsvpRes.json()) as { id: number }).id;

    const checkInRes = await fetch(`${baseUrl}/api/admin/rsvps/${rsvpId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ checked_in: true }),
    });
    assert.equal(checkInRes.status, 200);
    const checked = ((await checkInRes.json()) as { item: { checked_in: boolean; checked_in_at: string } }).item;
    assert.equal(checked.checked_in, true);
    assert.ok(checked.checked_in_at.length > 10);

    const listRsvpRes = await fetch(`${baseUrl}/api/admin/events-notices/${ev.id}/rsvps`, {
      headers: { Cookie: adminCookie },
    });
    const listRsvp = (await listRsvpRes.json()) as {
      summary: { checkedInResponses: number; checkedInGuests: number };
    };
    assert.equal(listRsvp.summary.checkedInResponses, 1);
    assert.equal(listRsvp.summary.checkedInGuests, 3);

    const csvRes = await fetch(`${baseUrl}/api/admin/events-notices/${ev.id}/rsvps/export.csv`, {
      headers: { Cookie: adminCookie },
    });
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Checked In'));
    assert.ok(csvText.includes('Door Guest'));

    // Venue Door Check-In QR PNG & self check-in by WeChat / Phone
    const doorQrRes = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/checkin-qr.png`);
    assert.equal(doorQrRes.status, 200);
    assert.equal(doorQrRes.headers.get('content-type'), 'image/png');
    assert.ok(Buffer.from(await doorQrRes.arrayBuffer()).length > 200);

    // Inactive event: public gets 404, authenticated admin still gets 200 PNG to print poster ahead of time
    const pauseEvRes = await fetch(`${baseUrl}/api/admin/events-notices/${ev.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ is_active: false }),
    });
    assert.equal(pauseEvRes.status, 200);

    const inactivePublicQr = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/checkin-qr.png`);
    assert.equal(inactivePublicQr.status, 404);

    const inactiveAdminQr = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/checkin-qr.png`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(inactiveAdminQr.status, 200);
    assert.equal(inactiveAdminQr.headers.get('content-type'), 'image/png');
    assert.ok(Buffer.from(await inactiveAdminQr.arrayBuffer()).length > 200);

    // Re-activate event and verify public QR works again
    const reactivateEvRes = await fetch(`${baseUrl}/api/admin/events-notices/${ev.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ is_active: true }),
    });
    assert.equal(reactivateEvRes.status, 200);

    const reactivatedPublicQr = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/checkin-qr.png`);
    assert.equal(reactivatedPublicQr.status, 200);
    assert.equal(reactivatedPublicQr.headers.get('content-type'), 'image/png');

    const rsvp2Res = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/rsvp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Self Guest', guests: 2, phone: '403-555-8899', wechat_id: 'self_wx' }),
    });
    assert.equal(rsvp2Res.status, 201);

    const selfCheckRes = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '4035558899' }),
    });
    assert.equal(selfCheckRes.status, 200);
    const selfChecked = (await selfCheckRes.json()) as {
      ok: boolean;
      alreadyCheckedIn: boolean;
      item: { name: string; guests: number; checked_in: boolean };
    };
    assert.equal(selfChecked.ok, true);
    assert.equal(selfChecked.alreadyCheckedIn, false);
    assert.equal(selfChecked.item.name, 'Self Guest');
    assert.equal(selfChecked.item.guests, 2);

    const repeatCheckRes = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'self_wx' }),
    });
    assert.equal(repeatCheckRes.status, 200);
    assert.equal(((await repeatCheckRes.json()) as { alreadyCheckedIn: boolean }).alreadyCheckedIn, true);

    // Guest checks in with actual arriving count (4 instead of original 2) -> system auto-adjusts
    const adjustCheckRes = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'self_wx', guests: 4 }),
    });
    assert.equal(adjustCheckRes.status, 200);
    const adjustedData = (await adjustCheckRes.json()) as {
      adjusted: boolean;
      previousGuests: number;
      item: { guests: number };
    };
    assert.equal(adjustedData.adjusted, true);
    assert.equal(adjustedData.previousGuests, 2);
    assert.equal(adjustedData.item.guests, 4);

    // Non-member Self Guest is recorded in /api/admin/guests (no Membership ID) and can be promoted
    const guestsList = (await (
      await fetch(`${baseUrl}/api/admin/guests?q=self_wx`, { headers: { Cookie: adminCookie } })
    ).json()) as { items: Array<{ id: number; name: string; events_attended: number; wechat_id: string }> };
    assert.equal(guestsList.items.length, 1);
    assert.equal(guestsList.items[0].name, 'Self Guest');
    assert.equal(guestsList.items[0].events_attended, 1);

    const promoteRes = await fetch(`${baseUrl}/api/admin/guests/${guestsList.items[0].id}/promote`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
    });
    assert.equal(promoteRes.status, 201);
    const promoted = ((await promoteRes.json()) as {
      member: { id: number; membership_id: string; name: string; tier: number; payment_status: string };
    }).member;
    assert.ok(promoted.membership_id.length >= 7);
    assert.equal(promoted.name, 'Self Guest');
    assert.equal(promoted.payment_status, 'pending');
    assert.equal(promoted.tier, 2);

    // Paying fee automatically flips member from Tier 2 to Tier 1
    const paidRes = await fetch(`${baseUrl}/api/admin/registrations/${promoted.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ payment_status: 'paid' }),
    });
    assert.equal(paidRes.status, 200);
    assert.equal(((await paidRes.json()) as { item: { tier: number } }).item.tier, 1);

    await fetch(`${baseUrl}/api/admin/registrations/${promoted.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });

    const missingCheckRes = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'nobody_here' }),
    });
    assert.equal(missingCheckRes.status, 404);

    // Member-bridged check-in: RSVP with Phone (ID #1), check in with WeChat ID (ID #2) from member_registrations
    const bridgeRegRes = await fetch(`${baseUrl}/api/public/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bridge User', phone: '403-555-3344', wechat_id: 'bridge_wx' }),
    });
    assert.equal(bridgeRegRes.status, 201);
    const bridgeMemberId = ((await bridgeRegRes.json()) as { id: number }).id;

    const bridgeRsvpRes = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/rsvp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Other Name', phone: '403-555-3344', guests: 1 }),
    });
    assert.equal(bridgeRsvpRes.status, 201);

    const bridgeCheckRes = await fetch(`${baseUrl}/api/public/events-notices/${ev.id}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'bridge_wx' }),
    });
    assert.equal(bridgeCheckRes.status, 200);
    assert.equal(((await bridgeCheckRes.json()) as { item: { name: string } }).item.name, 'Other Name');

    await fetch(`${baseUrl}/api/admin/registrations/${bridgeMemberId}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });

    await fetch(`${baseUrl}/api/admin/events-notices/${ev.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie },
    });

    // 4. Rolling SQLite Backups
    const runBackupRes = await fetch(`${baseUrl}/api/admin/backup/run`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
    });
    assert.equal(runBackupRes.status, 200);
    const runBackupData = (await runBackupRes.json()) as {
      created: boolean;
      filename: string;
      backups: Array<{ filename: string; size_bytes: number }>;
    };
    assert.equal(runBackupData.created, true);
    assert.ok(runBackupData.filename.startsWith('hunanweb-auto-'));
    assert.ok(runBackupData.backups.length >= 1);

    const setFreqRes = await fetch(`${baseUrl}/api/admin/backup/frequency`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ frequency: '12h' }),
    });
    assert.equal(setFreqRes.status, 200);
    assert.equal(((await setFreqRes.json()) as { frequency: string }).frequency, '12h');

    const listBackupRes = await fetch(`${baseUrl}/api/admin/backup/list`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(listBackupRes.status, 200);
    const listBackupData = (await listBackupRes.json()) as {
      frequency: string;
      backups: Array<{ filename: string }>;
    };
    assert.equal(listBackupData.frequency, '12h');
    assert.ok(listBackupData.backups.some((b) => b.filename === runBackupData.filename));

    const dlSnapRes = await fetch(
      `${baseUrl}/api/admin/backup/download/${encodeURIComponent(runBackupData.filename)}`,
      { headers: { Cookie: adminCookie } }
    );
    assert.equal(dlSnapRes.status, 200);
    assert.equal(dlSnapRes.headers.get('content-type'), 'application/x-sqlite3');
    const dlBuf = Buffer.from(await dlSnapRes.arrayBuffer());
    assert.ok(dlBuf.length > 1000);

    const badSnapRes = await fetch(`${baseUrl}/api/admin/backup/download/evil.db`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(badSnapRes.status, 400);

    const delSnapRes = await fetch(
      `${baseUrl}/api/admin/backup/${encodeURIComponent(runBackupData.filename)}`,
      { method: 'DELETE', headers: { Cookie: adminCookie } }
    );
    assert.equal(delSnapRes.status, 200);
    const delSnapData = (await delSnapRes.json()) as { ok: boolean; backups: Array<{ filename: string }> };
    assert.equal(delSnapData.ok, true);
    assert.ok(!delSnapData.backups.some((b) => b.filename === runBackupData.filename));
  });

  it('enforces eventmgr RBAC (Events/RSVPs allowed, Posts/Registrations blocked 403, Media Library own-files only)', async () => {
    // 1. Primary admin creates an eventmgr account
    const createUserRes = await fetch(`${baseUrl}/api/auth/security/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        username: 'eventmgr1',
        display_name: 'Event Organizer 1',
        password: 'event-pass-123',
        role: 'eventmgr',
        mfa_required: false,
        currentPassword: 'admin-test-password',
      }),
    });
    assert.equal(createUserRes.status, 201);
    const createdUserId = ((await createUserRes.json()) as { account: { id: number } }).account.id;

    // 2. eventmgr logs in
    const emLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'eventmgr1', password: 'event-pass-123' }),
    });
    assert.equal(emLogin.status, 200);
    const emCookie = emLogin.headers.get('set-cookie')?.split(';')[0] || '';

    // 3. eventmgr is BLOCKED (403) from Posts, Categories, Registrations, Guests, Settings, Council
    assert.equal((await fetch(`${baseUrl}/api/admin/posts`, { headers: { Cookie: emCookie } })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/admin/categories`, { headers: { Cookie: emCookie } })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/admin/registrations`, { headers: { Cookie: emCookie } })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/admin/guests`, { headers: { Cookie: emCookie } })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/admin/settings`, { headers: { Cookie: emCookie } })).status, 403);

    // 4. eventmgr CAN create a public event and view/check-in RSVPs
    const evRes = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: emCookie },
      body: JSON.stringify({ category: 'event', audience: 'public', title: 'EventMgr Gala', rsvp_enabled: true }),
    });
    assert.equal(evRes.status, 201);
    const evId = ((await evRes.json()) as { item: { id: number } }).item.id;
    assert.equal((await fetch(`${baseUrl}/api/admin/events-notices/${evId}/rsvps`, { headers: { Cookie: emCookie } })).status, 200);
    await fetch(`${baseUrl}/api/admin/events-notices/${evId}`, { method: 'DELETE', headers: { Cookie: emCookie } });

    // 5. Media ownership: admin uploads file A, eventmgr uploads file B
    const fdA = new FormData();
    fdA.append('files', new Blob([Buffer.from('png-a')], { type: 'image/png' }), 'admin_photo.png');
    const upA = await fetch(`${baseUrl}/api/admin/media/upload`, {
      method: 'POST',
      headers: { Cookie: adminCookie },
      body: fdA,
    });
    assert.equal(upA.status, 201);
    const mediaA = ((await upA.json()) as { items: Array<{ id: number; uploaded_by_username: string }> }).items[0];
    assert.equal(mediaA.uploaded_by_username, 'admin');

    const fdB = new FormData();
    fdB.append('files', new Blob([Buffer.from('png-b')], { type: 'image/png' }), 'em_photo.png');
    const upB = await fetch(`${baseUrl}/api/admin/media/upload`, {
      method: 'POST',
      headers: { Cookie: emCookie },
      body: fdB,
    });
    assert.equal(upB.status, 201);
    const mediaB = ((await upB.json()) as { items: Array<{ id: number; uploaded_by_username: string }> }).items[0];
    assert.equal(mediaB.uploaded_by_username, 'eventmgr1');

    // eventmgr CAN view Media Library, CAN rename/delete own file B, CANNOT rename/delete admin's file A (403)
    assert.equal((await fetch(`${baseUrl}/api/admin/media`, { headers: { Cookie: emCookie } })).status, 200);
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/media/${mediaA.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: emCookie },
          body: JSON.stringify({ title: 'Hijack' }),
        })
      ).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/media/${mediaA.id}`, { method: 'DELETE', headers: { Cookie: emCookie } })).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/media/${mediaB.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: emCookie },
          body: JSON.stringify({ title: 'Renamed By EventMgr' }),
        })
      ).status,
      200
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/media/${mediaB.id}`, { method: 'DELETE', headers: { Cookie: emCookie } })).status,
      200
    );

    // Cleanup admin media & eventmgr1 account
    await fetch(`${baseUrl}/api/admin/media/${mediaA.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
    await fetch(`${baseUrl}/api/auth/security/users/${createdUserId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ currentPassword: 'admin-test-password' }),
    });
  });

  it('merges duplicate member registrations (honors legacy ID & registered_at, sets updated_at, preserves old non-empty fields, supports manual overrides)', async () => {
    // 1. Create legacy 2018 record & newer 2026 duplicate
    const legacyRes = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        membership_id: '2018002',
        name: 'Li Hua',
        email: 'old@example.org',
        phone: '403-555-0001',
        wechat_id: 'lihua_old',
        hometown: 'Changsha',
        payment_status: 'paid',
        member_status: 'registered',
      }),
    });
    assert.equal(legacyRes.status, 201);
    const legacy = ((await legacyRes.json()) as { item: { id: number; membership_id: string; registered_at: string } }).item;

    const dupRes = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        membership_id: '2026002',
        name: 'Li Hua (Updated)',
        email: 'new@example.org',
        phone: '403-555-9999',
        wechat_id: '', // intentionally blank — should preserve legacy 'lihua_old'
        hometown: '',  // intentionally blank — should preserve legacy 'Changsha'
        payment_status: 'pending',
        member_status: 'pending',
      }),
    });
    assert.equal(dupRes.status, 201);
    const dup = ((await dupRes.json()) as { item: { id: number; membership_id: string; registered_at: string } }).item;

    // 2. Auto-Merge into legacy ID
    const mergeRes = await fetch(`${baseUrl}/api/admin/registrations/merge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ keepId: legacy.id, mergeFromId: dup.id }),
    });
    assert.equal(mergeRes.status, 200);
    const merged = (
      (await mergeRes.json()) as {
        ok: boolean;
        item: {
          id: number;
          membership_id: string;
          name: string;
          email: string;
          phone: string;
          wechat_id: string;
          hometown: string;
          payment_status: string;
          member_status: string;
          registered_at: string;
          updated_at: string;
          notes: string;
        };
      }
    ).item;

    assert.equal(merged.id, legacy.id);
    assert.equal(merged.membership_id, '2018002');
    assert.equal(merged.registered_at, legacy.registered_at);
    assert.equal(merged.updated_at, dup.registered_at);
    assert.equal(merged.name, 'Li Hua (Updated)');
    assert.equal(merged.email, 'new@example.org');
    assert.equal(merged.phone, '403-555-9999');
    assert.equal(merged.wechat_id, 'lihua_old'); // preserved from legacy
    assert.equal(merged.hometown, 'Changsha');   // preserved from legacy
    assert.equal(merged.payment_status, 'paid'); // stronger status preserved
    assert.equal(merged.member_status, 'registered');
    assert.ok(merged.notes.includes('2026002'));

    // Duplicate record should be removed
    const listRes = await fetch(`${baseUrl}/api/admin/registrations?q=2026002`, {
      headers: { Cookie: adminCookie },
    });
    const listData = (await listRes.json()) as { items: Array<{ id: number }> };
    assert.ok(!listData.items.some((r) => r.id === dup.id));

    // 3. Manual Merge with explicit overrides
    const dup2Res = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        membership_id: '2026003',
        name: 'Li Hua Duplicate 2',
        email: 'dup2@example.org',
        hometown: 'Zhuzhou',
      }),
    });
    assert.equal(dup2Res.status, 201);
    const dup2 = ((await dup2Res.json()) as { item: { id: number; registered_at: string } }).item;

    const manualRes = await fetch(`${baseUrl}/api/admin/registrations/merge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        keepId: legacy.id,
        mergeFromId: dup2.id,
        overrides: {
          name: 'Li Hua Manual',
          email: 'new@example.org',
          hometown: 'Changsha',
        },
      }),
    });
    assert.equal(manualRes.status, 200);
    const manualMerged = ((await manualRes.json()) as { item: { name: string; hometown: string; updated_at: string; membership_id: string } }).item;
    assert.equal(manualMerged.membership_id, '2018002');
    assert.equal(manualMerged.name, 'Li Hua Manual');
    assert.equal(manualMerged.hometown, 'Changsha');
    assert.equal(manualMerged.updated_at, dup2.registered_at);

    // 4. Verify released current-year Membership ID is reclaimed by the next new registration
    const curYear = new Date().getFullYear();
    const freshA = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Fresh A', email: 'fresha@example.org' }),
    });
    const freshB = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Fresh B', email: 'freshb@example.org' }),
    });
    const recA = ((await freshA.json()) as { item: { id: number; membership_id: string } }).item;
    const recB = ((await freshB.json()) as { item: { id: number; membership_id: string } }).item;
    assert.ok(recA.membership_id.startsWith(String(curYear)));

    // Merge middle ID recA into legacy, releasing recA.membership_id while recB stays
    const mergeMidRes = await fetch(`${baseUrl}/api/admin/registrations/merge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ keepId: legacy.id, mergeFromId: recA.id }),
    });
    assert.equal(mergeMidRes.status, 200);

    // Next new registration should reclaim recA.membership_id!
    const freshC = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Fresh C', email: 'freshc@example.org' }),
    });
    const recC = ((await freshC.json()) as { item: { id: number; membership_id: string } }).item;
    assert.equal(recC.membership_id, recA.membership_id);

    // 5. Rejects duplicate membership_id assignment (409) and filters by reg_year
    const dupIdRes = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ membership_id: '2018002', name: 'Clash User' }),
    });
    assert.equal(dupIdRes.status, 409);

    const regYearRes = await fetch(`${baseUrl}/api/admin/registrations?reg_year=2018`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(regYearRes.status, 200);
    const regYearData = (await regYearRes.json()) as {
      items: Array<{ membership_id: string }>;
      regYears: string[];
    };
    assert.ok(regYearData.regYears.includes('2018'));
    assert.ok(regYearData.items.every((m) => m.membership_id.startsWith('2018')));

    // Cleanup
    await fetch(`${baseUrl}/api/admin/registrations/${legacy.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
    await fetch(`${baseUrl}/api/admin/registrations/${recB.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
    await fetch(`${baseUrl}/api/admin/registrations/${recC.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
  });

  it('supports Phase 3 Payments, Receipts, Paid Events, Membership Renewals, and Stripe secret isolation', async () => {
    // 1. Payment Settings (secret key never leaked to /api/public/site or /api/admin/settings)
    const paySetRes = await fetch(`${baseUrl}/api/admin/payments/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        currency: 'CAD',
        stripeEnabled: false,
        stripePublishableKey: 'pk_test_12345',
        stripeSecretKey: 'sk_test_super_secret_key',
        defaultMembershipFeeCents: 2500,
      }),
    });
    assert.equal(paySetRes.status, 200);
    const paySet = ((await paySetRes.json()) as { settings: { currency: string; hasStripeSecretKey: boolean; stripeSecretKey?: string } }).settings;
    assert.equal(paySet.currency, 'CAD');
    assert.equal(paySet.hasStripeSecretKey, true);
    assert.equal(paySet.stripeSecretKey, undefined);

    const pubSite = (await (await fetch(`${baseUrl}/api/public/site`)).json()) as { settings: Record<string, string> };
    assert.equal(pubSite.settings.payment_secret_stripe_key, undefined);

    // 2. Create member & verify expiring list + 1-click renewal with official receipt
    const memRes = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Renewal Member', email: 'renew@example.org', payment_status: 'pending' }),
    });
    assert.equal(memRes.status, 201);
    const mem = ((await memRes.json()) as { item: { id: number } }).item;

    const expRes = await fetch(`${baseUrl}/api/admin/registrations/expiring`, { headers: { Cookie: adminCookie } });
    assert.equal(expRes.status, 200);
    const expData = (await expRes.json()) as { items: Array<{ id: number; renewal_state: string }> };
    assert.ok(expData.items.some((m) => m.id === mem.id));

    const renewRes = await fetch(`${baseUrl}/api/admin/registrations/${mem.id}/renew`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ amount_cents: 2500, provider: 'etransfer', expires_at: '2028-12-31' }),
    });
    assert.equal(renewRes.status, 200);
    const renewData = (await renewRes.json()) as {
      ok: boolean;
      item: { membership_expires_at: string; payment_status: string; tier: number };
      transaction: { receipt_number: string; amount_cents: number };
    };
    assert.equal(renewData.item.membership_expires_at, '2028-12-31');
    assert.equal(renewData.item.payment_status, 'paid');
    assert.equal(renewData.item.tier, 1);
    assert.ok(renewData.transaction.receipt_number.startsWith('RCP-'));

    // 3. Printable HTML receipt + Payments ledger + CSV export
    const printRes = await fetch(`${baseUrl}/api/public/receipts/${encodeURIComponent(renewData.transaction.receipt_number)}/print`);
    assert.equal(printRes.status, 200);
    const printHtml = await printRes.text();
    assert.ok(printHtml.includes(renewData.transaction.receipt_number));
    assert.ok(printHtml.includes('$25.00 CAD'));

    const listPayRes = await fetch(`${baseUrl}/api/admin/payments`, { headers: { Cookie: adminCookie } });
    assert.equal(listPayRes.status, 200);
    const listPay = (await listPayRes.json()) as { items: Array<{ receipt_number: string }>; stats: { totalCollectedCents: number } };
    assert.ok(listPay.stats.totalCollectedCents >= 2500);
    assert.ok(listPay.items.some((t) => t.receipt_number === renewData.transaction.receipt_number));

    const csvRes = await fetch(`${baseUrl}/api/admin/payments/export.csv`, { headers: { Cookie: adminCookie } });
    assert.equal(csvRes.status, 200);
    assert.ok((await csvRes.text()).includes(renewData.transaction.receipt_number));

    // 4. Paid Event ticket price support
    const paidEvRes = await fetch(`${baseUrl}/api/admin/events-notices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        category: 'event',
        audience: 'public',
        title: 'Annual Gala Dinner',
        rsvp_enabled: true,
        rsvp_capacity: 100,
        ticket_price_cents: 3500,
        ticket_currency: 'CAD',
      }),
    });
    assert.equal(paidEvRes.status, 201);
    const paidEv = ((await paidEvRes.json()) as { item: { id: number; ticket_price_cents: number } }).item;
    assert.equal(paidEv.ticket_price_cents, 3500);

    // Cleanup
    await fetch(`${baseUrl}/api/admin/events-notices/${paidEv.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
    await fetch(`${baseUrl}/api/admin/registrations/${mem.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
  });

  it('supports Phase 4 Member Self-Service Portal, 1-click Newsletter Unsubscribe, and Segmented Broadcasts', async () => {
    // 1. Create a registered member + payment receipt + event RSVP
    const memRes = await fetch(`${baseUrl}/api/admin/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'Portal Member',
        email: 'portal.member@example.org',
        phone: '403-555-7788',
        payment_status: 'paid',
        member_status: 'registered',
      }),
    });
    assert.equal(memRes.status, 201);
    const mem = ((await memRes.json()) as { item: { id: number } }).item;

    await fetch(`${baseUrl}/api/admin/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        kind: 'membership',
        provider: 'etransfer',
        amount_cents: 2000,
        payer_name: 'Portal Member',
        payer_email: 'portal.member@example.org',
        member_id: mem.id,
      }),
    });

    // 2. Verify member via 2-of-5 self-verification and fetch Member Portal overview
    const verifyRes = await fetch(`${baseUrl}/api/public/registrations/verify-self`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Portal Member', email: 'portal.member@example.org' }),
    });
    assert.equal(verifyRes.status, 200);
    const { token } = (await verifyRes.json()) as { token: string };
    assert.ok(token);

    const overviewRes = await fetch(`${baseUrl}/api/public/member-portal/overview?token=${encodeURIComponent(token)}`);
    assert.equal(overviewRes.status, 200);
    const overview = (await overviewRes.json()) as {
      member: { name: string; email_opt_out: boolean };
      receipts: Array<{ receipt_number: string }>;
      cardQrUrl: string;
    };
    assert.equal(overview.member.name, 'Portal Member');
    assert.equal(overview.member.email_opt_out, false);
    assert.ok(overview.receipts.length >= 1);
    assert.ok(overview.cardQrUrl.includes('card-qr.png'));
    const cardQrRes = await fetch(`${baseUrl}${overview.cardQrUrl}`);
    assert.equal(cardQrRes.status, 200);
    assert.ok((cardQrRes.headers.get('content-type') || '').includes('image/png'));

    // 3. Admin sends segmented newsletter broadcast (skipped count > 0 when SMTP provider is none)
    const nlRes = await fetch(`${baseUrl}/api/admin/newsletters/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        subject: 'Spring Community Update',
        body_text: 'Welcome to our spring newsletter!',
        audience: 'all_members',
      }),
    });
    assert.equal(nlRes.status, 201);
    const nlData = (await nlRes.json()) as {
      campaign: { id: number; recipient_count: number; skipped_count: number };
    };
    assert.ok(nlData.campaign.recipient_count >= 1);

    // 4. Member toggles newsletter opt-out -> excluded from future broadcasts
    const prefRes = await fetch(`${baseUrl}/api/public/member-portal/preferences`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, email_opt_out: true }),
    });
    assert.equal(prefRes.status, 200);
    assert.equal(((await prefRes.json()) as { email_opt_out: boolean }).email_opt_out, true);

    const listNlRes = await fetch(`${baseUrl}/api/admin/newsletters`, { headers: { Cookie: adminCookie } });
    assert.equal(listNlRes.status, 200);
    const listNl = (await listNlRes.json()) as { items: Array<{ id: number }>; optedOutCount: number };
    assert.ok(listNl.optedOutCount >= 1);
    assert.ok(listNl.items.some((c) => c.id === nlData.campaign.id));

    // Cleanup
    await fetch(`${baseUrl}/api/admin/newsletters/${nlData.campaign.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
    await fetch(`${baseUrl}/api/admin/registrations/${mem.id}`, { method: 'DELETE', headers: { Cookie: adminCookie } });
  });
});
