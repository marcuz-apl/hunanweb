import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { LEGACY_DB_FILENAME, migrateLegacyOrgSettings } from './seedPresets.js';

export function resolveDbPath(rootDir: string): string {
  const envPath = String(process.env.DB_PATH || '').trim();
  if (envPath) return path.resolve(rootDir, envPath);
  const portalDb = path.join(rootDir, 'data', 'portal.db');
  if (fs.existsSync(portalDb)) return portalDb;
  const legacyDb = path.join(rootDir, 'data', LEGACY_DB_FILENAME);
  if (fs.existsSync(legacyDb)) return legacyDb;
  return portalDb;
}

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

    CREATE TABLE IF NOT EXISTS mfa_challenges (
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
      author_name TEXT NOT NULL DEFAULT 'Editorial Team',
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

    CREATE TABLE IF NOT EXISTS council_terms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      period TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      roles_json TEXT NOT NULL DEFAULT '[]',
      is_current INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS member_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      wechat_id TEXT NOT NULL DEFAULT '',
      whatsapp_id TEXT NOT NULL DEFAULT '',
      hometown TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT '',
      payment_status TEXT NOT NULL CHECK(payment_status IN ('pending', 'paid', 'volunteer')) DEFAULT 'pending',
      notes TEXT NOT NULL DEFAULT '',
      registered_at TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS member_update_tokens (
      token_hash TEXT PRIMARY KEY,
      member_id INTEGER NOT NULL REFERENCES member_registrations(id) ON DELETE CASCADE,
      source TEXT NOT NULL DEFAULT 'self_verify',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS council_access_emails (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      member_name TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      last_access_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS council_sessions (
      token_hash TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('unread', 'read', 'resolved')) DEFAULT 'unread',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL DEFAULT 'event',
      audience TEXT NOT NULL CHECK(audience IN ('public', 'council')) DEFAULT 'public',
      title TEXT NOT NULL,
      title_zh TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      body_zh TEXT NOT NULL DEFAULT '',
      event_date TEXT NOT NULL DEFAULT '',
      venue TEXT NOT NULL DEFAULT '',
      venue_address TEXT NOT NULL DEFAULT '',
      link_url TEXT NOT NULL DEFAULT '',
      link_label TEXT NOT NULL DEFAULT '',
      link_label_zh TEXT NOT NULL DEFAULT '',
      is_banner INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      rsvp_enabled INTEGER NOT NULL DEFAULT 0,
      rsvp_capacity INTEGER NOT NULL DEFAULT 0,
      starts_at TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS announcement_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      label_en TEXT NOT NULL,
      label_zh TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT 'stone',
      has_venue INTEGER NOT NULL DEFAULT 0,
      is_system INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 50,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS visitor_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guid TEXT NOT NULL UNIQUE,
      ip_address TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      country_code TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      entry_path TEXT NOT NULL DEFAULT '/',
      last_path TEXT NOT NULL DEFAULT '/',
      page_views INTEGER NOT NULL DEFAULT 1,
      visited_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_visitor_logs_visited_at ON visitor_logs(visited_at DESC);
    CREATE INDEX IF NOT EXISTS idx_visitor_logs_duration ON visitor_logs(duration_seconds);

    CREATE TABLE IF NOT EXISTS ip_geo_cache (
      ip_address TEXT PRIMARY KEY,
      country TEXT NOT NULL DEFAULT '',
      country_code TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_username TEXT NOT NULL,
      actor_role TEXT NOT NULL DEFAULT 'admin',
      action TEXT NOT NULL,
      target_type TEXT NOT NULL DEFAULT '',
      target_label TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS event_rsvps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      guests INTEGER NOT NULL DEFAULT 1,
      email TEXT NOT NULL DEFAULT '',
      wechat_id TEXT NOT NULL DEFAULT '',
      whatsapp_id TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('attending', 'cancelled')) DEFAULT 'attending',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_event_rsvps_announcement ON event_rsvps(announcement_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS guests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      wechat_id TEXT NOT NULL DEFAULT '',
      whatsapp_id TEXT NOT NULL DEFAULT '',
      events_attended INTEGER NOT NULL DEFAULT 0,
      last_event_title TEXT NOT NULL DEFAULT '',
      last_seen_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS polls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      audience TEXT NOT NULL CHECK(audience IN ('public', 'council')) DEFAULT 'public',
      title TEXT NOT NULL,
      title_zh TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      description_zh TEXT NOT NULL DEFAULT '',
      allow_multiple INTEGER NOT NULL DEFAULT 0,
      allow_other INTEGER NOT NULL DEFAULT 0,
      show_results_live INTEGER NOT NULL DEFAULT 1,
      anonymous_council INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_closed INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL DEFAULT '',
      linked_post_id INTEGER REFERENCES posts(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS poll_options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      label_zh TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_poll_options_poll ON poll_options(poll_id, sort_order ASC, id ASC);

    CREATE TABLE IF NOT EXISTS poll_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
      option_id INTEGER NOT NULL REFERENCES poll_options(id) ON DELETE CASCADE,
      voter_key TEXT NOT NULL,
      voter_email TEXT NOT NULL DEFAULT '',
      voter_name TEXT NOT NULL DEFAULT '',
      channel TEXT NOT NULL CHECK(channel IN ('web', 'email', 'post')) DEFAULT 'web',
      created_at TEXT NOT NULL,
      UNIQUE(poll_id, option_id, voter_key)
    );

    CREATE INDEX IF NOT EXISTS idx_poll_votes_poll ON poll_votes(poll_id, option_id);
    CREATE INDEX IF NOT EXISTS idx_poll_votes_voter ON poll_votes(poll_id, voter_key);

    CREATE TABLE IF NOT EXISTS poll_ballots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      member_name TEXT NOT NULL DEFAULT '',
      token_hash TEXT NOT NULL UNIQUE,
      sent_at TEXT NOT NULL,
      used_at TEXT NOT NULL DEFAULT '',
      UNIQUE(poll_id, email)
    );

    CREATE TABLE IF NOT EXISTS poll_other_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
      voter_key TEXT NOT NULL,
      voter_email TEXT NOT NULL DEFAULT '',
      voter_name TEXT NOT NULL DEFAULT '',
      other_text TEXT NOT NULL,
      channel TEXT NOT NULL CHECK(channel IN ('web', 'email', 'post')) DEFAULT 'web',
      created_at TEXT NOT NULL,
      UNIQUE(poll_id, voter_key)
    );

    CREATE INDEX IF NOT EXISTS idx_poll_other_votes_poll ON poll_other_votes(poll_id);
  `);

  ensureUsersMfaColumns(db);
  ensurePostsSortOrderColumn(db);
  ensurePostsPageConfigColumn(db);
  ensureRegistrationsMemberStatusColumn(db);
  ensureAnnouncementsRsvpColumns(db);
  ensureAnnouncementsVenueAndFlexibleCategory(db);
  seedDefaultAnnouncementCategories(db);
  ensureEventRsvpsWhatsappColumn(db);
  ensurePollsOtherColumn(db);
  migrateAssociationPageSlugs(db);
  ensureDefaultBannerLogoPath(db);
  ensureMediaOwnershipColumns(db);
  backfillGuestsFromEventRsvps(db);
  ensurePhase3PaymentAndRenewalSchema(db);
  ensurePhase4MemberPortalAndNewsletterSchema(db);
}

function ensurePhase4MemberPortalAndNewsletterSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS newsletter_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject TEXT NOT NULL,
      body_text TEXT NOT NULL,
      audience TEXT NOT NULL DEFAULT 'all_members',
      status TEXT NOT NULL DEFAULT 'sent',
      recipient_count INTEGER NOT NULL DEFAULT 0,
      sent_count INTEGER NOT NULL DEFAULT 0,
      skipped_count INTEGER NOT NULL DEFAULT 0,
      error_count INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL DEFAULT '',
      sent_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_newsletter_created ON newsletter_campaigns(created_at DESC, id DESC);
  `);

  const regCols = new Set(
    (db.prepare('PRAGMA table_info(member_registrations)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!regCols.has('email_opt_out')) {
    db.exec('ALTER TABLE member_registrations ADD COLUMN email_opt_out INTEGER NOT NULL DEFAULT 0');
  }
  if (!regCols.has('unsubscribe_token')) {
    db.exec("ALTER TABLE member_registrations ADD COLUMN unsubscribe_token TEXT NOT NULL DEFAULT ''");
  }
}

function ensurePhase3PaymentAndRenewalSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS payment_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_number TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL CHECK(kind IN ('membership', 'event', 'donation')) DEFAULT 'membership',
      provider TEXT NOT NULL DEFAULT 'manual',
      status TEXT NOT NULL CHECK(status IN ('pending', 'paid', 'refunded', 'failed')) DEFAULT 'paid',
      amount_cents INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'CAD',
      payer_name TEXT NOT NULL DEFAULT '',
      payer_email TEXT NOT NULL DEFAULT '',
      member_id INTEGER REFERENCES member_registrations(id) ON DELETE SET NULL,
      event_id INTEGER REFERENCES announcements(id) ON DELETE SET NULL,
      rsvp_id INTEGER REFERENCES event_rsvps(id) ON DELETE SET NULL,
      stripe_session_id TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      paid_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_payment_tx_date ON payment_transactions(paid_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_payment_tx_member ON payment_transactions(member_id);
    CREATE INDEX IF NOT EXISTS idx_payment_tx_event ON payment_transactions(event_id);
  `);

  const regCols = new Set(
    (db.prepare('PRAGMA table_info(member_registrations)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!regCols.has('membership_expires_at')) {
    db.exec("ALTER TABLE member_registrations ADD COLUMN membership_expires_at TEXT NOT NULL DEFAULT ''");
  }
  if (!regCols.has('renewal_reminded_at')) {
    db.exec("ALTER TABLE member_registrations ADD COLUMN renewal_reminded_at TEXT NOT NULL DEFAULT ''");
  }

  const annCols = new Set(
    (db.prepare('PRAGMA table_info(announcements)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!annCols.has('ticket_price_cents')) {
    db.exec('ALTER TABLE announcements ADD COLUMN ticket_price_cents INTEGER NOT NULL DEFAULT 0');
  }
  if (!annCols.has('ticket_currency')) {
    db.exec("ALTER TABLE announcements ADD COLUMN ticket_currency TEXT NOT NULL DEFAULT 'CAD'");
  }

  const rsvpCols = new Set(
    (db.prepare('PRAGMA table_info(event_rsvps)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!rsvpCols.has('payment_status')) {
    db.exec("ALTER TABLE event_rsvps ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'free'");
  }
  if (!rsvpCols.has('amount_cents')) {
    db.exec('ALTER TABLE event_rsvps ADD COLUMN amount_cents INTEGER NOT NULL DEFAULT 0');
  }
  if (!rsvpCols.has('receipt_number')) {
    db.exec("ALTER TABLE event_rsvps ADD COLUMN receipt_number TEXT NOT NULL DEFAULT ''");
  }
}

function ensureMediaOwnershipColumns(db: DatabaseSync): void {
  const cols = new Set(
    (db.prepare('PRAGMA table_info(media)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!cols.has('uploaded_by')) {
    db.exec('ALTER TABLE media ADD COLUMN uploaded_by INTEGER');
  }
  if (!cols.has('uploaded_by_username')) {
    db.exec("ALTER TABLE media ADD COLUMN uploaded_by_username TEXT NOT NULL DEFAULT ''");
  }
}

function backfillGuestsFromEventRsvps(db: DatabaseSync): void {
  const done = db.prepare("SELECT value FROM site_settings WHERE key = 'guests_backfilled_v1'").get() as
    | { value: string }
    | undefined;
  if (done?.value === '1') return;

  const rsvps = db
    .prepare(
      `SELECT r.*, COALESCE(NULLIF(a.title, ''), a.title_zh, '') AS event_title
       FROM event_rsvps r
       LEFT JOIN announcements a ON a.id = r.announcement_id
       ORDER BY r.created_at ASC, r.id ASC`
    )
    .all() as Array<Record<string, unknown>>;

  const members = db
    .prepare('SELECT name, email, phone, wechat_id, whatsapp_id FROM member_registrations')
    .all() as Array<Record<string, unknown>>;

  const normDigits = (s: string) => s.replace(/\D/g, '');
  const fieldMatches = (a: unknown, b: string, isPhone: boolean) => {
    const sa = String(a || '').trim();
    const sb = b.trim();
    if (!sa || !sb) return false;
    if (isPhone) {
      const da = normDigits(sa);
      const dbDigits = normDigits(sb);
      if (da.length >= 7 && dbDigits.length >= 7) return da === dbDigits;
    }
    return sa.toLowerCase() === sb.toLowerCase();
  };
  const samePerson = (row: Record<string, unknown>, rsvp: Record<string, unknown>) => {
    const email = String(rsvp.email || '').trim();
    const wechat = String(rsvp.wechat_id || '').trim();
    const phone = String(rsvp.phone || '').trim();
    const wa = String(rsvp.whatsapp_id || '').trim();
    const name = String(rsvp.name || '').trim();
    if (email && fieldMatches(row.email, email, false)) return true;
    if (wechat && fieldMatches(row.wechat_id, wechat, false)) return true;
    if (phone && fieldMatches(row.phone, phone, true)) return true;
    if (wa && fieldMatches(row.whatsapp_id, wa, true)) return true;
    if (!email && !wechat && !phone && !wa && name && fieldMatches(row.name, name, false)) return true;
    return false;
  };

  for (const r of rsvps) {
    if (members.some((m) => samePerson(m, r))) continue;
    const guests = db.prepare('SELECT * FROM guests').all() as Array<Record<string, unknown>>;
    const existing = guests.find((g) => samePerson(g, r));
    const ts = String(r.checked_in_at || r.created_at || new Date().toISOString());
    const attendedInc = r.checked_in ? 1 : 0;
    const evTitle = String(r.event_title || '');
    if (existing) {
      db.prepare(
        `UPDATE guests
         SET email = COALESCE(NULLIF(email, ''), ?),
             phone = COALESCE(NULLIF(phone, ''), ?),
             wechat_id = COALESCE(NULLIF(wechat_id, ''), ?),
             whatsapp_id = COALESCE(NULLIF(whatsapp_id, ''), ?),
             events_attended = events_attended + ?,
             last_event_title = COALESCE(NULLIF(?, ''), last_event_title),
             last_seen_at = ?
         WHERE id = ?`
      ).run(
        String(r.email || ''),
        String(r.phone || ''),
        String(r.wechat_id || ''),
        String(r.whatsapp_id || ''),
        attendedInc,
        evTitle,
        ts,
        Number(existing.id)
      );
    } else {
      db.prepare(
        `INSERT INTO guests
         (name, email, phone, wechat_id, whatsapp_id, events_attended, last_event_title, last_seen_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        String(r.name || ''),
        String(r.email || ''),
        String(r.phone || ''),
        String(r.wechat_id || ''),
        String(r.whatsapp_id || ''),
        attendedInc,
        evTitle,
        ts,
        String(r.created_at || ts)
      );
    }
  }

  db.prepare(
    `INSERT INTO site_settings (key, value) VALUES ('guests_backfilled_v1', '1')
     ON CONFLICT(key) DO UPDATE SET value = '1'`
  ).run();
}

function ensureDefaultBannerLogoPath(db: DatabaseSync): void {
  const row = db.prepare("SELECT value FROM site_settings WHERE key = 'logo_path'").get() as
    | { value: string }
    | undefined;
  if (row && row.value.startsWith('/public/')) {
    db.prepare("UPDATE site_settings SET value = ? WHERE key = 'logo_path'").run('/' + row.value.slice('/public/'.length));
  }
  migrateLegacyOrgSettings(db);
}

function migrateAssociationPageSlugs(db: DatabaseSync): void {
  const renames: Array<[string, string]> = [
    ['orgchart', 'councildir'],
    ['council', 'internalarchive'],
    ['partnership', 'partners'],
  ];
  for (const [oldSlug, newSlug] of renames) {
    const existsNew = db
      .prepare("SELECT id FROM posts WHERE type = 'page' AND slug = ?")
      .get(newSlug) as { id: number } | undefined;
    if (!existsNew) {
      db.prepare("UPDATE posts SET slug = ? WHERE type = 'page' AND slug = ?").run(newSlug, oldSlug);
    }
  }
}

function ensurePollsOtherColumn(db: DatabaseSync): void {
  const cols = new Set(
    (db.prepare('PRAGMA table_info(polls)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!cols.has('allow_other')) {
    db.exec('ALTER TABLE polls ADD COLUMN allow_other INTEGER NOT NULL DEFAULT 0');
  }
}

function ensureAnnouncementsVenueAndFlexibleCategory(db: DatabaseSync): void {
  const cols = new Set(
    (db.prepare('PRAGMA table_info(announcements)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!cols.has('venue')) {
    db.exec("ALTER TABLE announcements ADD COLUMN venue TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.has('venue_address')) {
    db.exec("ALTER TABLE announcements ADD COLUMN venue_address TEXT NOT NULL DEFAULT ''");
  }

  // Upgrade legacy announcements table if it still has the hardcoded CHECK(category IN (...)) constraint
  const ddlRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'announcements'")
    .get() as { sql?: string } | undefined;
  if (ddlRow?.sql && /CHECK\s*\(\s*category\s+IN/i.test(ddlRow.sql)) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN;');
    try {
      db.exec(`
        CREATE TABLE announcements_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          category TEXT NOT NULL DEFAULT 'event',
          audience TEXT NOT NULL CHECK(audience IN ('public', 'council')) DEFAULT 'public',
          title TEXT NOT NULL,
          title_zh TEXT NOT NULL DEFAULT '',
          body TEXT NOT NULL DEFAULT '',
          body_zh TEXT NOT NULL DEFAULT '',
          event_date TEXT NOT NULL DEFAULT '',
          venue TEXT NOT NULL DEFAULT '',
          venue_address TEXT NOT NULL DEFAULT '',
          link_url TEXT NOT NULL DEFAULT '',
          link_label TEXT NOT NULL DEFAULT '',
          link_label_zh TEXT NOT NULL DEFAULT '',
          is_banner INTEGER NOT NULL DEFAULT 0,
          is_active INTEGER NOT NULL DEFAULT 1,
          rsvp_enabled INTEGER NOT NULL DEFAULT 0,
          rsvp_capacity INTEGER NOT NULL DEFAULT 0,
          starts_at TEXT NOT NULL DEFAULT '',
          expires_at TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        INSERT INTO announcements_new (
          id, category, audience, title, title_zh, body, body_zh, event_date,
          venue, venue_address, link_url, link_label, link_label_zh,
          is_banner, is_active, rsvp_enabled, rsvp_capacity,
          starts_at, expires_at, created_at, updated_at
        )
        SELECT
          id, category, audience, title, title_zh, body, body_zh, event_date,
          COALESCE(venue, ''), COALESCE(venue_address, ''), link_url, link_label, link_label_zh,
          is_banner, is_active, COALESCE(rsvp_enabled, 0), COALESCE(rsvp_capacity, 0),
          starts_at, expires_at, created_at, updated_at
        FROM announcements;

        DROP TABLE announcements;
        ALTER TABLE announcements_new RENAME TO announcements;
      `);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      db.exec('PRAGMA foreign_keys = ON;');
      throw err;
    }
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

function seedDefaultAnnouncementCategories(db: DatabaseSync): void {
  const now = new Date().toISOString();
  const defaults = [
    { slug: 'event', label_en: 'Event', label_zh: '社区活动', color: 'crimson', has_venue: 1, sort_order: 1 },
    { slug: 'training', label_en: 'Training', label_zh: '培训讲座', color: 'indigo', has_venue: 1, sort_order: 2 },
    { slug: 'meeting', label_en: 'Committee Meeting', label_zh: '理事会会议', color: 'amber', has_venue: 1, sort_order: 3 },
    { slug: 'notice', label_en: 'Notice', label_zh: '重要通知', color: 'stone', has_venue: 0, sort_order: 4 },
  ];
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO announcement_categories
     (slug, label_en, label_zh, color, has_venue, is_system, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
  );
  for (const d of defaults) {
    stmt.run(d.slug, d.label_en, d.label_zh, d.color, d.has_venue, d.sort_order, now);
  }
}

function ensureEventRsvpsWhatsappColumn(db: DatabaseSync): void {
  const cols = new Set(
    (db.prepare('PRAGMA table_info(event_rsvps)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!cols.has('whatsapp_id')) {
    db.exec("ALTER TABLE event_rsvps ADD COLUMN whatsapp_id TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.has('checked_in')) {
    db.exec('ALTER TABLE event_rsvps ADD COLUMN checked_in INTEGER NOT NULL DEFAULT 0');
  }
  if (!cols.has('checked_in_at')) {
    db.exec("ALTER TABLE event_rsvps ADD COLUMN checked_in_at TEXT NOT NULL DEFAULT ''");
  }
}

function ensureAnnouncementsRsvpColumns(db: DatabaseSync): void {
  const cols = new Set(
    (db.prepare('PRAGMA table_info(announcements)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!cols.has('rsvp_enabled')) {
    db.exec('ALTER TABLE announcements ADD COLUMN rsvp_enabled INTEGER NOT NULL DEFAULT 0');
  }
  if (!cols.has('rsvp_capacity')) {
    db.exec('ALTER TABLE announcements ADD COLUMN rsvp_capacity INTEGER NOT NULL DEFAULT 0');
  }
}

function ensurePostsPageConfigColumn(db: DatabaseSync): void {
  const cols = new Set(
    (db.prepare('PRAGMA table_info(posts)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!cols.has('page_config_json')) {
    db.exec("ALTER TABLE posts ADD COLUMN page_config_json TEXT NOT NULL DEFAULT ''");
  }
}

function ensureRegistrationsMemberStatusColumn(db: DatabaseSync): void {
  const cols = new Set(
    (db.prepare('PRAGMA table_info(member_registrations)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!cols.has('member_status')) {
    db.exec("ALTER TABLE member_registrations ADD COLUMN member_status TEXT NOT NULL DEFAULT 'pending'");
    db.exec(
      "UPDATE member_registrations SET member_status = CASE WHEN payment_status IN ('paid', 'volunteer') THEN 'registered' ELSE 'pending' END"
    );
  }
  if (!cols.has('membership_id')) {
    db.exec("ALTER TABLE member_registrations ADD COLUMN membership_id TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.has('tier')) {
    db.exec('ALTER TABLE member_registrations ADD COLUMN tier INTEGER NOT NULL DEFAULT 2');
    db.exec(
      "UPDATE member_registrations SET tier = CASE WHEN payment_status IN ('paid', 'volunteer') THEN 1 ELSE 2 END"
    );
  }
  if (!cols.has('updated_at')) {
    db.exec("ALTER TABLE member_registrations ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''");
  }
}

function ensurePostsSortOrderColumn(db: DatabaseSync): void {
  const cols = new Set(
    (db.prepare('PRAGMA table_info(posts)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!cols.has('sort_order')) {
    db.exec('ALTER TABLE posts ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
  }
  // Initialize default sequence for existing pages if none have been ordered yet
  const orderedCount = (
    db.prepare("SELECT COUNT(*) AS c FROM posts WHERE type = 'page' AND sort_order > 0").get() as { c: number }
  ).c;
  if (orderedCount === 0) {
    const pages = db
      .prepare(
        `SELECT id, slug FROM posts WHERE type = 'page'
         ORDER BY CASE slug
           WHEN 'about' THEN 1
           WHEN 'councildir' THEN 2
           WHEN 'members' THEN 3
           WHEN 'partners' THEN 4
           WHEN 'support' THEN 5
           WHEN 'internalarchive' THEN 6
           ELSE 99
         END, title ASC`
      )
      .all() as Array<{ id: number; slug: string }>;
    const upd = db.prepare('UPDATE posts SET sort_order = ? WHERE id = ?');
    pages.forEach((p, idx) => upd.run(idx + 1, p.id));
  }
}

function ensureUsersMfaColumns(db: DatabaseSync): void {
  const cols = new Set(
    (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  const migrations: Array<[string, string]> = [
    ['mfa_enabled', 'ALTER TABLE users ADD COLUMN mfa_enabled INTEGER NOT NULL DEFAULT 0'],
    ['mfa_required', 'ALTER TABLE users ADD COLUMN mfa_required INTEGER NOT NULL DEFAULT 0'],
    ['mfa_secret', "ALTER TABLE users ADD COLUMN mfa_secret TEXT NOT NULL DEFAULT ''"],
    ['mfa_pending_secret', "ALTER TABLE users ADD COLUMN mfa_pending_secret TEXT NOT NULL DEFAULT ''"],
    ['mfa_recovery_hashes', "ALTER TABLE users ADD COLUMN mfa_recovery_hashes TEXT NOT NULL DEFAULT '[]'"],
    ['mfa_last_step', 'ALTER TABLE users ADD COLUMN mfa_last_step INTEGER NOT NULL DEFAULT 0'],
    ['mfa_enabled_at', "ALTER TABLE users ADD COLUMN mfa_enabled_at TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [col, sql] of migrations) {
    if (!cols.has(col)) {
      db.exec(sql);
    }
  }
}

export interface CouncilRoleEntry {
  role: string;
  members: string;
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
