import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router, type Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import mammoth from 'mammoth';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import {
  COUNCIL_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createCouncilSession,
  deleteCouncilSession,
  getSessionUser,
  hasCouncilAccess,
  requireAdminRole,
  requireEventOrAdminRole,
  type AuthedRequest,
} from '../auth.js';
import type { CouncilRoleEntry } from '../db.js';
import { getBrandConfig } from '../brand.js';
import { sanitizeRichHtml } from '../sanitize.js';
import {
  forwardContactMessageIfEnabled,
  getSafeMailSettings,
  saveMailSettings,
  sendMailViaConfiguredProvider,
} from '../mailer.js';
import { logAudit } from '../audit.js';

interface CouncilTermRow {
  id: number;
  title: string;
  period: string;
  note: string;
  roles_json: string;
  is_current: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function formatTerm(row: CouncilTermRow) {
  let roles: CouncilRoleEntry[] = [];
  try {
    const parsed = JSON.parse(row.roles_json);
    if (Array.isArray(parsed)) {
      roles = parsed
        .filter((r) => r && typeof r.role === 'string')
        .map((r) => ({ role: String(r.role).trim(), members: String(r.members || '').trim() }));
    }
  } catch {
    roles = [];
  }
  return {
    id: Number(row.id),
    title: row.title,
    period: row.period,
    note: row.note,
    roles,
    is_current: Boolean(row.is_current),
    sort_order: Number(row.sort_order),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export type CouncilDocsSource = 'local' | 'drive' | 'both';

export const DEFAULT_COUNCIL_DRIVE_URL = process.env.COUNCIL_DRIVE_URL || '';
export const DEFAULT_COUNCIL_DRIVE_ACCOUNT = process.env.COUNCIL_DRIVE_ACCOUNT || '';

function getCouncilSecuritySettings(db: DatabaseSync): { requirePasscode: boolean; passcode: string } {
  const reqRow = db
    .prepare("SELECT value FROM site_settings WHERE key = 'council_require_passcode'")
    .get() as { value: string } | undefined;
  const passRow = db
    .prepare("SELECT value FROM site_settings WHERE key = 'council_passcode'")
    .get() as { value: string } | undefined;
  return {
    requirePasscode: reqRow?.value === 'true',
    passcode: passRow?.value || '',
  };
}

function getCouncilDocsSettings(db: DatabaseSync): {
  docsSource: CouncilDocsSource;
  driveUrl: string;
  driveAccount: string;
} {
  const srcRow = db
    .prepare("SELECT value FROM site_settings WHERE key = 'council_docs_source'")
    .get() as { value: string } | undefined;
  const urlRow = db
    .prepare("SELECT value FROM site_settings WHERE key = 'council_drive_url'")
    .get() as { value: string } | undefined;
  const accRow = db
    .prepare("SELECT value FROM site_settings WHERE key = 'council_drive_account'")
    .get() as { value: string } | undefined;

  const rawSource = srcRow?.value || 'both';
  const docsSource: CouncilDocsSource =
    rawSource === 'local' || rawSource === 'drive' || rawSource === 'both' ? rawSource : 'both';

  return {
    docsSource,
    driveUrl: urlRow !== undefined ? urlRow.value : DEFAULT_COUNCIL_DRIVE_URL,
    driveAccount: accRow !== undefined ? accRow.value : DEFAULT_COUNCIL_DRIVE_ACCOUNT,
  };
}

function countTreeFiles(nodes: CouncilDriveNode[]): number {
  let total = 0;
  for (const n of nodes) {
    if (n.kind === 'file') total += 1;
    else if (n.children) total += countTreeFiles(n.children);
  }
  return total;
}

function csvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function computeMemberTier(paymentStatus: string): 1 | 2 {
  return paymentStatus === 'paid' || paymentStatus === 'volunteer' ? 1 : 2;
}

const IDENTITY_FIELDS = ['name', 'email', 'phone', 'wechat_id', 'whatsapp_id'] as const;
type IdentityField = (typeof IDENTITY_FIELDS)[number];

function hashUpdateToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function resolveRequestOrigin(req: Request): string {
  const protoHeader = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = protoHeader || req.protocol || 'http';
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '127.0.0.1:6010')
    .split(',')[0]
    .trim();
  return `${proto}://${hostHeader}`;
}

function matchesMemberField(field: IdentityField, dbVal: unknown, inputVal: string): boolean {
  const a = String(dbVal || '').trim();
  const b = inputVal.trim();
  if (!a || !b) return false;
  if (field === 'phone' || field === 'whatsapp_id') {
    const da = a.replace(/\D/g, '');
    const dbDigits = b.replace(/\D/g, '');
    if (da.length >= 7 && dbDigits.length >= 7) {
      return da === dbDigits;
    }
  }
  return a.toLowerCase() === b.toLowerCase();
}

function sanitizePublicMemberProfile(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    membership_id: String(row.membership_id || ''),
    name: String(row.name || ''),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    wechat_id: String(row.wechat_id || ''),
    whatsapp_id: String(row.whatsapp_id || ''),
    hometown: String(row.hometown || ''),
    member_status: String(row.member_status || 'pending'),
    payment_status: String(row.payment_status || 'pending'),
    registered_at: String(row.registered_at || ''),
  };
}

function mintMemberUpdateToken(
  db: DatabaseSync,
  memberId: number,
  source: 'self_verify' | 'admin_link',
  ttlMs: number
): { rawToken: string; expiresAt: string } {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  // Clean up expired tokens opportunistically
  db.prepare('DELETE FROM member_update_tokens WHERE expires_at <= ?').run(nowIso);
  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = hashUpdateToken(rawToken);
  const expiresAt = new Date(now + ttlMs).toISOString();
  db.prepare(
    `INSERT INTO member_update_tokens (token_hash, member_id, source, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(tokenHash, memberId, source, expiresAt, nowIso);
  return { rawToken, expiresAt };
}

function rowMatchesAnyIdentity(
  row: Record<string, unknown>,
  input: { name?: string; email?: string; phone?: string; wechat_id?: string; whatsapp_id?: string }
): boolean {
  const checks: Array<[IdentityField, string]> = [
    ['email', String(input.email || '').trim()],
    ['wechat_id', String(input.wechat_id || '').trim()],
    ['phone', String(input.phone || '').trim()],
    ['whatsapp_id', String(input.whatsapp_id || '').trim()],
  ];
  const hasContact = checks.some(([, v]) => v !== '');
  for (const [field, val] of checks) {
    if (val && matchesMemberField(field, row[field], val)) return true;
  }
  if (!hasContact && input.name) {
    return matchesMemberField('name', row.name, input.name);
  }
  return false;
}

function recordNonMemberGuest(
  db: DatabaseSync,
  input: {
    name: string;
    email?: string;
    phone?: string;
    wechat_id?: string;
    whatsapp_id?: string;
    eventTitle?: string;
    timestamp: string;
    incrementAttended: boolean;
  }
): void {
  const name = input.name.trim();
  if (!name) return;
  const email = String(input.email || '').trim();
  const phone = String(input.phone || '').trim();
  const wechatId = String(input.wechat_id || '').trim();
  const whatsappId = String(input.whatsapp_id || '').trim();
  const eventTitle = String(input.eventTitle || '').trim();

  // Never add someone who is already a registered member in member_registrations
  const members = db
    .prepare('SELECT id, name, email, phone, wechat_id, whatsapp_id FROM member_registrations')
    .all() as Array<Record<string, unknown>>;
  if (members.some((m) => rowMatchesAnyIdentity(m, { name, email, phone, wechat_id: wechatId, whatsapp_id: whatsappId }))) {
    return;
  }

  const guests = db.prepare('SELECT * FROM guests').all() as Array<Record<string, unknown>>;
  const existing = guests.find((g) =>
    rowMatchesAnyIdentity(g, { name, email, phone, wechat_id: wechatId, whatsapp_id: whatsappId })
  );

  if (existing) {
    const nextEmail = String(existing.email || '').trim() || email;
    const nextPhone = String(existing.phone || '').trim() || phone;
    const nextWechat = String(existing.wechat_id || '').trim() || wechatId;
    const nextWhatsapp = String(existing.whatsapp_id || '').trim() || whatsappId;
    const nextAttended = Number(existing.events_attended || 0) + (input.incrementAttended ? 1 : 0);
    const nextEventTitle = eventTitle || String(existing.last_event_title || '');
    db.prepare(
      `UPDATE guests
       SET name = ?, email = ?, phone = ?, wechat_id = ?, whatsapp_id = ?,
           events_attended = ?, last_event_title = ?, last_seen_at = ?
       WHERE id = ?`
    ).run(
      name || String(existing.name),
      nextEmail,
      nextPhone,
      nextWechat,
      nextWhatsapp,
      nextAttended,
      nextEventTitle,
      input.timestamp,
      Number(existing.id)
    );
  } else {
    db.prepare(
      `INSERT INTO guests
       (name, email, phone, wechat_id, whatsapp_id, events_attended, last_event_title, last_seen_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      name,
      email,
      phone,
      wechatId,
      whatsappId,
      input.incrementAttended ? 1 : 0,
      eventTitle,
      input.timestamp,
      input.timestamp
    );
  }
}

export interface CouncilDriveNode {
  name: string;
  relPath: string;
  kind: 'folder' | 'file';
  url?: string;
  ext?: string;
  size_bytes?: number;
  children?: CouncilDriveNode[];
}

function scanDriveTree(absDir: string, relParts: string[]): CouncilDriveNode[] {
  if (!fs.existsSync(absDir)) return [];
  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  const folders: CouncilDriveNode[] = [];
  const files: CouncilDriveNode[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name.endsWith('.part')) continue;
    const nextParts = [...relParts, entry.name];
    const relPath = nextParts.join('/');
    const full = path.join(absDir, entry.name);
    if (entry.isDirectory()) {
      folders.push({
        name: entry.name,
        relPath,
        kind: 'folder',
        children: scanDriveTree(full, nextParts),
      });
    } else if (entry.isFile()) {
      const stat = fs.statSync(full);
      files.push({
        name: entry.name,
        relPath,
        kind: 'file',
        ext: path.extname(entry.name).toLowerCase(),
        size_bytes: stat.size,
        url: '/media/docs/drive/' + nextParts.map((s) => encodeURIComponent(s)).join('/'),
      });
    }
  }

  folders.sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));
  return [...folders, ...files];
}

type AnnouncementCategory = string;
type AnnouncementAudience = 'public' | 'council';

const ALLOWED_CATEGORY_COLORS = ['crimson', 'indigo', 'amber', 'emerald', 'sky', 'violet', 'stone'] as const;
type AnnouncementCategoryColor = (typeof ALLOWED_CATEGORY_COLORS)[number];

interface AnnouncementCategoryRow {
  id: number;
  slug: string;
  label_en: string;
  label_zh: string;
  color: string;
  has_venue: number;
  is_system: number;
  sort_order: number;
  created_at: string;
}

interface AnnouncementCategoryItem {
  id: number;
  slug: string;
  label_en: string;
  label_zh: string;
  color: AnnouncementCategoryColor;
  has_venue: boolean;
  is_system: boolean;
  sort_order: number;
  created_at: string;
}

function formatAnnouncementCategory(row: AnnouncementCategoryRow): AnnouncementCategoryItem {
  const color = (ALLOWED_CATEGORY_COLORS as readonly string[]).includes(row.color)
    ? (row.color as AnnouncementCategoryColor)
    : 'stone';
  return {
    id: Number(row.id),
    slug: row.slug,
    label_en: row.label_en,
    label_zh: row.label_zh,
    color,
    has_venue: Boolean(row.has_venue),
    is_system: Boolean(row.is_system),
    sort_order: Number(row.sort_order),
    created_at: row.created_at,
  };
}

function listAnnouncementCategories(db: DatabaseSync): AnnouncementCategoryItem[] {
  const rows = db
    .prepare('SELECT * FROM announcement_categories ORDER BY sort_order ASC, id ASC')
    .all() as unknown as AnnouncementCategoryRow[];
  return rows.map(formatAnnouncementCategory);
}

function getAnnouncementCategoryMap(db: DatabaseSync): Map<string, AnnouncementCategoryItem> {
  const map = new Map<string, AnnouncementCategoryItem>();
  for (const c of listAnnouncementCategories(db)) {
    map.set(c.slug, c);
  }
  return map;
}

function slugifyAnnouncementCategory(raw: string): string {
  const base = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || `cat-${Date.now().toString(36)}`;
}

interface AnnouncementRow {
  id: number;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  title: string;
  title_zh: string;
  body: string;
  body_zh: string;
  event_date: string;
  venue: string;
  venue_address: string;
  link_url: string;
  link_label: string;
  link_label_zh: string;
  is_banner: number;
  is_active: number;
  rsvp_enabled: number;
  rsvp_capacity: number;
  ticket_price_cents?: number;
  ticket_currency?: string;
  starts_at: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

function getRsvpSummaryMap(db: DatabaseSync): Map<number, { count: number; guests: number }> {
  const rows = db
    .prepare(
      `SELECT announcement_id, COUNT(*) AS cnt, COALESCE(SUM(guests), 0) AS total_guests
       FROM event_rsvps
       WHERE status = 'attending'
       GROUP BY announcement_id`
    )
    .all() as Array<{ announcement_id: number; cnt: number; total_guests: number }>;
  const map = new Map<number, { count: number; guests: number }>();
  for (const r of rows) {
    map.set(Number(r.announcement_id), { count: Number(r.cnt || 0), guests: Number(r.total_guests || 0) });
  }
  return map;
}

function formatAnnouncement(
  row: AnnouncementRow,
  rsvpStats?: { count: number; guests: number },
  catMap?: Map<string, AnnouncementCategoryItem>
) {
  const catMeta = catMap?.get(row.category);
  return {
    id: Number(row.id),
    category: row.category,
    category_label_en: catMeta?.label_en || row.category,
    category_label_zh: catMeta?.label_zh || catMeta?.label_en || row.category,
    category_color: catMeta?.color || 'stone',
    category_has_venue: catMeta ? catMeta.has_venue : ['event', 'training', 'meeting'].includes(row.category),
    audience: row.audience,
    title: row.title,
    title_zh: row.title_zh,
    body: row.body,
    body_zh: row.body_zh,
    event_date: row.event_date,
    venue: row.venue || '',
    venue_address: row.venue_address || '',
    link_url: row.link_url,
    link_label: row.link_label,
    link_label_zh: row.link_label_zh,
    is_banner: Boolean(row.is_banner),
    is_active: Boolean(row.is_active),
    rsvp_enabled: Boolean(row.rsvp_enabled),
    rsvp_capacity: Number(row.rsvp_capacity || 0),
    ticket_price_cents: Number(row.ticket_price_cents || 0),
    ticket_currency: row.ticket_currency || 'CAD',
    rsvp_count: rsvpStats?.count ?? 0,
    rsvp_guests: rsvpStats?.guests ?? 0,
    starts_at: row.starts_at,
    expires_at: row.expires_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function sanitizeAnnouncementLink(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/') ||
    /^https?:\/\//i.test(trimmed) ||
    /^mailto:/i.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

function generateNextMembershipId(db: DatabaseSync, year = new Date().getFullYear()): string {
  const prefix = String(year);
  const rows = db
    .prepare("SELECT membership_id FROM member_registrations WHERE membership_id LIKE ?")
    .all(`${prefix}%`) as Array<{ membership_id: string }>;
  const used = new Set<number>();
  for (const r of rows) {
    const suffix = String(r.membership_id || '').slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      const n = Number(suffix);
      if (n > 0) used.add(n);
    }
  }
  let nextSeq = 1;
  while (used.has(nextSeq)) nextSeq++;
  return `${prefix}${String(nextSeq).padStart(3, '0')}`;
}

export function createPublicAssociationRouter(db: DatabaseSync, mediaDir: string): Router {
  const router = Router();

  // Public Council term cards
  router.get('/council-terms', (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM council_terms ORDER BY is_current DESC, sort_order ASC, id DESC')
      .all() as unknown as CouncilTermRow[];
    res.json({ items: rows.map(formatTerm) });
  });

  // Public + Council-aware active Events & Notices for the Header Notifier & Top Banner
  router.get('/events-notices', (req, res) => {
    const councilAccess = hasCouncilAccess(db, req);
    const nowIso = new Date().toISOString();
    const audienceClause = councilAccess.authorized ? "audience IN ('public', 'council')" : "audience = 'public'";
    const rows = db
      .prepare(
        `SELECT * FROM announcements
         WHERE is_active = 1
           AND ${audienceClause}
           AND (starts_at = '' OR starts_at <= ?)
           AND (expires_at = '' OR expires_at >= ?)
         ORDER BY is_banner DESC, created_at DESC, id DESC`
      )
      .all(nowIso, nowIso) as unknown as AnnouncementRow[];
    const rsvpMap = getRsvpSummaryMap(db);
    const catMap = getAnnouncementCategoryMap(db);
    res.json({
      items: rows.map((r) => formatAnnouncement(r, rsvpMap.get(Number(r.id)), catMap)),
      categories: listAnnouncementCategories(db),
      councilAuthorized: councilAccess.authorized,
    });
  });

  // Public Event RSVP details & sign-up submission
  router.get('/events-notices/:id/rsvp', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid event ID' });
      return;
    }
    const row = db.prepare('SELECT * FROM announcements WHERE id = ?').get(id) as unknown as
      | AnnouncementRow
      | undefined;
    if (!row || !row.is_active || !row.rsvp_enabled) {
      res.status(404).json({ error: 'Event RSVP not found or closed.' });
      return;
    }
    if (row.audience === 'council') {
      const access = hasCouncilAccess(db, req);
      if (!access.authorized) {
        res.status(401).json({ error: 'Council Portal authorization required for this event.' });
        return;
      }
    }
    const nowIso = new Date().toISOString();
    const expired = Boolean(row.expires_at && row.expires_at < nowIso);
    const stats = db
      .prepare(
        `SELECT COUNT(*) AS cnt, COALESCE(SUM(guests), 0) AS total_guests
         FROM event_rsvps
         WHERE announcement_id = ? AND status = 'attending'`
      )
      .get(id) as { cnt: number; total_guests: number };
    const attendingCount = Number(stats?.cnt || 0);
    const attendingGuests = Number(stats?.total_guests || 0);
    const capacity = Number(row.rsvp_capacity || 0);
    const spotsRemaining = capacity > 0 ? Math.max(0, capacity - attendingGuests) : null;

    const catMap = getAnnouncementCategoryMap(db);
    res.json({
      event: formatAnnouncement(row, { count: attendingCount, guests: attendingGuests }, catMap),
      expired,
      attendingCount,
      attendingGuests,
      spotsRemaining,
    });
  });

  router.post('/events-notices/:id/rsvp', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid event ID' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    if (String(body.website || '').trim() !== '') {
      res.status(201).json({ ok: true });
      return;
    }

    const row = db.prepare('SELECT * FROM announcements WHERE id = ?').get(id) as unknown as
      | AnnouncementRow
      | undefined;
    if (!row || !row.is_active || !row.rsvp_enabled) {
      res.status(404).json({ error: 'Event RSVP is not open.' });
      return;
    }
    if (row.audience === 'council') {
      const access = hasCouncilAccess(db, req);
      if (!access.authorized) {
        res.status(401).json({ error: 'Council Portal authorization required for this event.' });
        return;
      }
    }
    const nowIso = new Date().toISOString();
    if (row.expires_at && row.expires_at < nowIso) {
      res.status(400).json({ error: 'RSVP for this event has closed.' });
      return;
    }

    const name = String(body.name || '').trim();
    if (!name || name.length > 120) {
      res.status(400).json({ error: 'Please enter your name.' });
      return;
    }
    const guests = Math.min(20, Math.max(1, Math.round(Number(body.guests || 1) || 1)));
    const email = String(body.email || '').trim().slice(0, 160);
    const wechatId = String(body.wechat_id || '').trim().slice(0, 80);
    const whatsappId = String(body.whatsapp_id || '').trim().slice(0, 80);
    const phone = String(body.phone || '').trim().slice(0, 40);
    const note = String(body.note || '').trim().slice(0, 500);

    const currentGuests = Number(
      (
        db
          .prepare("SELECT COALESCE(SUM(guests), 0) AS g FROM event_rsvps WHERE announcement_id = ? AND status = 'attending'")
          .get(id) as { g: number }
      ).g || 0
    );
    const capacity = Number(row.rsvp_capacity || 0);
    if (capacity > 0 && currentGuests + guests > capacity) {
      const left = Math.max(0, capacity - currentGuests);
      res.status(409).json({
        error:
          left === 0
            ? 'This event has reached full capacity.'
            : `Only ${left} spot${left === 1 ? '' : 's'} remaining for this event.`,
      });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO event_rsvps (announcement_id, name, guests, email, wechat_id, whatsapp_id, phone, note, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'attending', ?)`
      )
      .run(id, name, guests, email, wechatId, whatsappId, phone, note, nowIso);

    recordNonMemberGuest(db, {
      name,
      email,
      phone,
      wechat_id: wechatId,
      whatsapp_id: whatsappId,
      eventTitle: row.title || row.title_zh || '',
      timestamp: nowIso,
      incrementAttended: false,
    });

    const newTotalGuests = currentGuests + guests;
    res.status(201).json({
      ok: true,
      id: Number(info.lastInsertRowid),
      attendingGuests: newTotalGuests,
      spotsRemaining: capacity > 0 ? Math.max(0, capacity - newTotalGuests) : null,
    });
  });

  // Public Venue Door Check-In QR PNG (points to /checkin/:id)
  router.get('/events-notices/:id/checkin-qr.png', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid event ID' });
      return;
    }
    const row = db
      .prepare('SELECT id, is_active, rsvp_enabled FROM announcements WHERE id = ?')
      .get(id) as { id: number; is_active: number; rsvp_enabled: number } | undefined;
    const sessionUser = getSessionUser(db, req.cookies?.[SESSION_COOKIE_NAME]);
    if (!row || !row.rsvp_enabled || (!row.is_active && !sessionUser)) {
      res.status(404).json({ error: 'Event RSVP not found or closed.' });
      return;
    }
    const origin = (process.env.PUBLIC_BASE_URL || resolveRequestOrigin(req)).replace(/\/+$/, '');
    const checkInUrl = `${origin}/checkin/${id}`;
    try {
      const png = await QRCode.toBuffer(checkInUrl, {
        type: 'png',
        width: 600,
        margin: 2,
        color: { dark: '#181715', light: '#FFFFFF' },
      });
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'private, no-cache');
      res.send(png);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate QR code' });
    }
  });

  // Public Guest Self Check-In via Venue Door QR (matches Name, WeChat, Email, Phone, or WhatsApp)
  router.post('/events-notices/:id/checkin', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid event ID' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    if (String(body.website || '').trim() !== '') {
      res.status(400).json({ error: 'Check-in rejected.' });
      return;
    }
    const query = String(body.query || '').trim();
    if (!query || query.length > 120) {
      res.status(400).json({ error: 'Please enter your Name, WeChat ID, Phone#, or Email.' });
      return;
    }

    const ev = db
      .prepare('SELECT id, title, is_active, rsvp_enabled FROM announcements WHERE id = ?')
      .get(id) as { id: number; title: string; is_active: number; rsvp_enabled: number } | undefined;
    if (!ev || !ev.is_active || !ev.rsvp_enabled) {
      res.status(404).json({ error: 'Event check-in is not available.' });
      return;
    }

    const rows = db
      .prepare("SELECT * FROM event_rsvps WHERE announcement_id = ? AND status = 'attending'")
      .all(id) as Array<Record<string, unknown>>;

    const matchesFieldValue = (r: Record<string, unknown>, candidate: string): boolean => {
      const cLow = candidate.trim().toLowerCase();
      if (!cLow) return false;
      const cDigits = candidate.replace(/\D/g, '');
      const nameMatch = String(r.name || '').trim().toLowerCase() === cLow;
      const wechatMatch = String(r.wechat_id || '').trim().toLowerCase() === cLow;
      const emailMatch = String(r.email || '').trim().toLowerCase() === cLow;
      const phoneStr = String(r.phone || '').trim();
      const waStr = String(r.whatsapp_id || '').trim();
      const phoneDigits = phoneStr.replace(/\D/g, '');
      const waDigits = waStr.replace(/\D/g, '');
      const phoneMatch =
        phoneStr.toLowerCase() === cLow || (cDigits.length >= 7 && phoneDigits.length >= 7 && phoneDigits === cDigits);
      const waMatch =
        waStr.toLowerCase() === cLow || (cDigits.length >= 7 && waDigits.length >= 7 && waDigits === cDigits);
      return nameMatch || wechatMatch || emailMatch || phoneMatch || waMatch;
    };

    let matches = rows.filter((r) => matchesFieldValue(r, query));

    // Cross-reference member_registrations so a registered member who RSVP'd with ID #1 (e.g. Phone/Name)
    // can check in using ID #2 (e.g. WeChat ID) from their member profile
    if (matches.length === 0) {
      const members = db.prepare('SELECT name, email, phone, wechat_id, whatsapp_id FROM member_registrations').all() as Array<
        Record<string, unknown>
      >;
      const matchedMembers = members.filter((m) => matchesFieldValue(m, query));
      if (matchedMembers.length > 0) {
        const candidateValues = new Set<string>();
        for (const m of matchedMembers) {
          for (const k of ['name', 'email', 'phone', 'wechat_id', 'whatsapp_id'] as const) {
            const v = String(m[k] || '').trim();
            if (v) candidateValues.add(v);
          }
        }
        matches = rows.filter((r) => {
          for (const cand of candidateValues) {
            if (matchesFieldValue(r, cand)) return true;
          }
          return false;
        });
      }
    }

    if (matches.length === 0) {
      res.status(404).json({
        error: 'No matching attending RSVP found. Please check your Name, WeChat ID, Phone#, or Email, or ask a volunteer at the desk.',
      });
      return;
    }
    if (matches.length > 1) {
      res.status(409).json({
        error: 'Multiple RSVPs matched that name. Please enter your WeChat ID, Phone#, or Email instead.',
      });
      return;
    }

    const rsvp = matches[0];
    const rsvpId = Number(rsvp.id);
    const previousGuests = Number(rsvp.guests || 1);
    const hasCustomGuests =
      body.guests !== undefined && body.guests !== null && String(body.guests).trim() !== '';
    const finalGuests = hasCustomGuests
      ? Math.min(20, Math.max(1, Math.round(Number(body.guests) || previousGuests)))
      : previousGuests;
    const adjusted = finalGuests !== previousGuests;
    const alreadyCheckedIn = Boolean(rsvp.checked_in);
    const nowIso = alreadyCheckedIn ? String(rsvp.checked_in_at || new Date().toISOString()) : new Date().toISOString();

    if (!alreadyCheckedIn || adjusted) {
      db.prepare('UPDATE event_rsvps SET checked_in = 1, checked_in_at = ?, guests = ? WHERE id = ?').run(
        nowIso,
        finalGuests,
        rsvpId
      );
      recordNonMemberGuest(db, {
        name: String(rsvp.name || ''),
        email: String(rsvp.email || ''),
        phone: String(rsvp.phone || ''),
        wechat_id: String(rsvp.wechat_id || ''),
        whatsapp_id: String(rsvp.whatsapp_id || ''),
        eventTitle: ev.title || '',
        timestamp: nowIso,
        incrementAttended: !alreadyCheckedIn,
      });
      logAudit(db, req, {
        action: 'rsvp.self_checkin',
        targetType: 'rsvp',
        targetLabel: `Event #${id}: ${rsvp.name} (${adjusted ? `${previousGuests}->${finalGuests}` : finalGuests} guests)`,
        actorUsername: 'guest-qr',
      });
    }

    res.json({
      ok: true,
      alreadyCheckedIn: alreadyCheckedIn && !adjusted,
      adjusted,
      previousGuests,
      item: {
        id: rsvpId,
        name: String(rsvp.name || ''),
        guests: finalGuests,
        checked_in: true,
        checked_in_at: nowIso,
      },
    });
  });

  // Public local Join Us registration submission
  router.post('/registrations', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    // Basic honeypot trap against automated bots
    if (String(body.website || '').trim() !== '') {
      res.status(201).json({ ok: true });
      return;
    }

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const wechatId = String(body.wechat_id || '').trim();
    const whatsappId = String(body.whatsapp_id || '').trim();
    const hometown = String(body.hometown || '').trim();
    const address = String(body.address || '').trim();
    const paymentMethod = String(body.payment_method || '').trim();
    const notes = String(body.notes || '').trim();

    if (!name || name.length > 120) {
      res.status(400).json({ error: 'Please provide your name.' });
      return;
    }
    if (!email && !phone && !wechatId) {
      res.status(400).json({ error: 'Please provide at least an email address, phone number, or WeChat ID.' });
      return;
    }

    let paymentStatus: 'pending' | 'paid' | 'volunteer' = 'pending';
    const pmLow = paymentMethod.toLowerCase();
    if (pmLow.includes('volunteer')) paymentStatus = 'volunteer';
    else if (pmLow.includes('already paid')) paymentStatus = 'paid';

    const now = new Date().toISOString();
    const membershipId = generateNextMembershipId(db);
    const tier = computeMemberTier(paymentStatus);
    const info = db
      .prepare(
        `INSERT INTO member_registrations
         (membership_id, name, email, phone, wechat_id, whatsapp_id, hometown, address, payment_method, payment_status, member_status, tier, notes, registered_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`
      )
      .run(membershipId, name, email, phone, wechatId, whatsappId, hometown, address, paymentMethod, paymentStatus, tier, notes, now);

    res.status(201).json({
      ok: true,
      id: Number(info.lastInsertRowid),
      membership_id: membershipId,
      registered_at: now,
    });
  });

  // Public self-service member lookup: requires matching at least 2 of the 5 identity fields
  router.post('/registrations/verify-self', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    if (String(body.website || '').trim() !== '') {
      res.status(400).json({ error: 'Verification failed.' });
      return;
    }

    const provided: Array<{ field: IdentityField; value: string }> = [];
    for (const field of IDENTITY_FIELDS) {
      const val = String(body[field] || '').trim();
      if (val) provided.push({ field, value: val });
    }

    if (provided.length < 2) {
      res.status(400).json({
        error: 'Please enter at least 2 of the 5 fields (Name, Email, Phone#, WeChat ID, WhatsApp ID) to verify your identity.',
      });
      return;
    }

    const rows = db.prepare('SELECT * FROM member_registrations').all() as Array<Record<string, unknown>>;
    const matches = rows.filter((row) =>
      provided.every(({ field, value }) => matchesMemberField(field, row[field], value))
    );

    if (matches.length === 0) {
      res.status(404).json({
        error:
          'No matching member record found. Please double-check at least 2 fields, or contact the Association on WeChat for a 1-click update link.',
      });
      return;
    }

    if (matches.length > 1) {
      res.status(409).json({
        error: 'Multiple member records matched those fields. Please provide one additional field to narrow down your record.',
      });
      return;
    }

    const member = matches[0];
    const { rawToken, expiresAt } = mintMemberUpdateToken(db, Number(member.id), 'self_verify', 30 * 60 * 1000);
    res.json({
      token: rawToken,
      expires_at: expiresAt,
      member: sanitizePublicMemberProfile(member),
    });
  });

  // Public self-service profile fetch via token (from 2-of-5 verify or admin 1-click link)
  router.get('/registrations/self-update', (req, res) => {
    const rawToken = String(req.query.token || '').trim();
    if (!rawToken) {
      res.status(400).json({ error: 'Missing update token.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const row = db
      .prepare(
        `SELECT m.*, t.expires_at
         FROM member_update_tokens t
         JOIN member_registrations m ON m.id = t.member_id
         WHERE t.token_hash = ? AND t.expires_at > ?`
      )
      .get(hashUpdateToken(rawToken), nowIso) as (Record<string, unknown> & { expires_at: string }) | undefined;

    if (!row) {
      res.status(404).json({ error: 'This update link has expired or is invalid. Please verify again or request a new link.' });
      return;
    }
    res.json({
      expires_at: row.expires_at,
      member: sanitizePublicMemberProfile(row),
    });
  });

  // Public self-service profile update via verified token
  router.patch('/registrations/self-update', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawToken = String(body.token || '').trim();
    if (!rawToken) {
      res.status(400).json({ error: 'Missing update token.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const existing = db
      .prepare(
        `SELECT m.*
         FROM member_update_tokens t
         JOIN member_registrations m ON m.id = t.member_id
         WHERE t.token_hash = ? AND t.expires_at > ?`
      )
      .get(hashUpdateToken(rawToken), nowIso) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'This update link has expired or is invalid. Please verify again or request a new link.' });
      return;
    }

    const name = body.name !== undefined ? String(body.name).trim() : String(existing.name || '');
    const email = body.email !== undefined ? String(body.email).trim() : String(existing.email || '');
    const phone = body.phone !== undefined ? String(body.phone).trim() : String(existing.phone || '');
    const wechatId = body.wechat_id !== undefined ? String(body.wechat_id).trim() : String(existing.wechat_id || '');
    const whatsappId =
      body.whatsapp_id !== undefined ? String(body.whatsapp_id).trim() : String(existing.whatsapp_id || '');
    const hometown = body.hometown !== undefined ? String(body.hometown).trim() : String(existing.hometown || '');

    if (!name || name.length > 120) {
      res.status(400).json({ error: 'Please provide your name.' });
      return;
    }
    if (!email && !phone && !wechatId && !whatsappId) {
      res.status(400).json({ error: 'Please keep at least one contact method (Email, Phone#, WeChat, or WhatsApp).' });
      return;
    }

    const memberId = Number(existing.id);
    db.prepare(
      `UPDATE member_registrations
       SET name = ?, email = ?, phone = ?, wechat_id = ?, whatsapp_id = ?, hometown = ?, updated_at = ?
       WHERE id = ?`
    ).run(name, email, phone, wechatId, whatsappId, hometown, nowIso, memberId);

    const updated = db.prepare('SELECT * FROM member_registrations WHERE id = ?').get(memberId) as Record<
      string,
      unknown
    >;
    logAudit(db, req, {
      action: 'registration.self_update',
      targetType: 'member',
      targetLabel: `${updated.membership_id ? `#${updated.membership_id} ` : ''}${name}`,
    });

    res.json({ ok: true, member: sanitizePublicMemberProfile(updated) });
  });

  // Public Digital Membership Card QR PNG (verified via member_update_tokens)
  router.get('/registrations/card-qr.png', async (req, res) => {
    const rawToken = String(req.query.token || '').trim();
    if (!rawToken) {
      res.status(400).json({ error: 'Missing token.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const row = db
      .prepare(
        `SELECT m.*
         FROM member_update_tokens t
         JOIN member_registrations m ON m.id = t.member_id
         WHERE t.token_hash = ? AND t.expires_at > ?`
      )
      .get(hashUpdateToken(rawToken), nowIso) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Invalid or expired token.' });
      return;
    }
    const brand = getBrandConfig(db);
    const cardPayload = [
      `${brand.shortName} Digital Member Card`,
      `ID: ${row.membership_id || `#${row.id}`}`,
      `Name: ${row.name}`,
      `Status: ${row.member_status || 'pending'}`,
      `Fee: ${row.payment_status || 'pending'}`,
    ].join('\n');
    try {
      const png = await QRCode.toBuffer(cardPayload, {
        type: 'png',
        width: 360,
        margin: 2,
        color: { dark: '#181715', light: '#FFFFFF' },
      });
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'no-store');
      res.send(png);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate QR code' });
    }
  });

  // Public Contact Us form submission
  router.post('/contact', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    // Basic honeypot trap against automated bots
    if (String(body.website || '').trim() !== '') {
      res.status(201).json({ ok: true });
      return;
    }

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim();
    const subject = String(body.subject || '').trim();
    const message = String(body.message || '').trim();

    if (!name || name.length > 120) {
      res.status(400).json({ error: 'Please provide your name.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!message || message.length > 4000) {
      res.status(400).json({ error: 'Please write a message (up to 4,000 characters).' });
      return;
    }

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO contact_messages (name, email, subject, message, status, created_at)
         VALUES (?, ?, ?, ?, 'unread', ?)`
      )
      .run(name, email, subject.slice(0, 160), message, now);

    const newId = Number(info.lastInsertRowid);

    // Optional backup email forwarding (non-blocking; SQLite is always primary)
    forwardContactMessageIfEnabled(db, {
      id: newId,
      name,
      email,
      subject: subject.slice(0, 160),
      message,
      createdAt: now,
    }).catch((err) => {
      console.warn('[mailer] Backup email forward failed:', err instanceof Error ? err.message : err);
    });

    res.status(201).json({
      ok: true,
      id: newId,
      created_at: now,
    });
  });

  // Council Portal access status
  router.get('/council-portal/status', (req, res) => {
    const access = hasCouncilAccess(db, req);
    const { requirePasscode } = getCouncilSecuritySettings(db);
    res.json({
      authorized: access.authorized,
      isAdmin: access.isAdmin,
      email: access.email,
      requirePasscode,
    });
  });

  // Council Portal unlock via Admin-approved email (+ optional passcode)
  router.post('/council-portal/unlock', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const passcode = String(req.body?.passcode || '').trim();
    if (!email) {
      res.status(400).json({ error: 'Please enter your Council member email address.' });
      return;
    }

    const member = db
      .prepare('SELECT id, email, member_name, is_active FROM council_access_emails WHERE lower(email) = ?')
      .get(email) as { id: number; email: string; member_name: string; is_active: number } | undefined;

    if (!member || !member.is_active) {
      res.status(403).json({ error: 'This email is not authorized for Council Portal access.' });
      return;
    }

    const sec = getCouncilSecuritySettings(db);
    if (sec.requirePasscode && sec.passcode && passcode !== sec.passcode) {
      res.status(403).json({ error: 'Invalid Council passcode.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE council_access_emails SET last_access_at = ? WHERE id = ?').run(now, member.id);

    const { token } = createCouncilSession(db, member.email);
    res.cookie(COUNCIL_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      authorized: true,
      email: member.email,
      member_name: member.member_name,
    });
  });

  router.post('/council-portal/lock', (req, res) => {
    const token = req.cookies?.[COUNCIL_COOKIE_NAME] as string | undefined;
    deleteCouncilSession(db, token);
    res.clearCookie(COUNCIL_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  });

  // Protected local Council Drive document tree & backup source settings
  router.get('/council-portal/files', (req, res) => {
    const access = hasCouncilAccess(db, req);
    if (!access.authorized) {
      res.status(401).json({ error: 'Council Portal authorization required' });
      return;
    }
    const docsSettings = getCouncilDocsSettings(db);
    const driveRoot = path.join(path.resolve(mediaDir), 'docs', 'drive');
    const tree = docsSettings.docsSource === 'drive' ? [] : scanDriveTree(driveRoot, []);
    res.json({
      items: tree,
      docsSource: docsSettings.docsSource,
      driveUrl: docsSettings.driveUrl,
      driveAccount: docsSettings.driveAccount,
    });
  });

  // Protected inline document preview (DOCX, XLSX/XLS/CSV, TXT, PDF, images, video)
  router.get('/council-portal/preview', async (req, res) => {
    const access = hasCouncilAccess(db, req);
    if (!access.authorized) {
      res.status(401).json({ error: 'Council Portal authorization required' });
      return;
    }

    const rawPath = String(req.query.path || '').trim();
    const cleaned = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!cleaned || cleaned.includes('\0')) {
      res.status(400).json({ error: 'Invalid file path' });
      return;
    }

    const driveRoot = path.resolve(mediaDir, 'docs', 'drive');
    const absFile = path.resolve(driveRoot, cleaned);
    const drivePrefix = driveRoot.endsWith(path.sep) ? driveRoot : driveRoot + path.sep;
    if (!absFile.startsWith(drivePrefix)) {
      res.status(400).json({ error: 'Invalid file path' });
      return;
    }
    if (!fs.existsSync(absFile)) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }

    const stat = fs.statSync(absFile);
    if (!stat.isFile()) {
      res.status(400).json({ error: 'Target path is not a file' });
      return;
    }

    const relPath = path.relative(driveRoot, absFile).split(path.sep).join('/');
    const filename = path.basename(absFile);
    const ext = path.extname(filename).toLowerCase();
    const size_bytes = stat.size;
    const downloadUrl = '/media/docs/drive/' + relPath.split('/').map((s) => encodeURIComponent(s)).join('/');
    const base = { relPath, filename, ext, size_bytes, downloadUrl };

    if (ext === '.pdf') {
      let xfaWarning = false;
      try {
        const buf = fs.readFileSync(absFile);
        xfaWarning = buf.includes('/NeedsRendering') || buf.includes('/XFA');
      } catch {
        xfaWarning = false;
      }
      res.json({ ...base, kind: 'pdf', xfaWarning });
      return;
    }
    if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) {
      res.json({ ...base, kind: 'image' });
      return;
    }
    if (['.mp4', '.webm'].includes(ext)) {
      res.json({ ...base, kind: 'video' });
      return;
    }
    if (['.txt', '.md', '.json', '.log'].includes(ext)) {
      try {
        const MAX_TEXT_BYTES = 256 * 1024;
        const buf = fs.readFileSync(absFile);
        const truncated = buf.length > MAX_TEXT_BYTES;
        const text = (truncated ? buf.subarray(0, MAX_TEXT_BYTES) : buf).toString('utf8');
        res.json({ ...base, kind: 'text', text, truncated });
      } catch {
        res.json({
          ...base,
          kind: 'unsupported',
          reason: 'Unable to read this text file inline. Please download it instead.',
        });
      }
      return;
    }
    if (ext === '.docx') {
      try {
        const buf = fs.readFileSync(absFile);
        const result = await mammoth.convertToHtml({ buffer: buf });
        const html = sanitizeRichHtml(result.value || '');
        res.json({ ...base, kind: 'docx', html });
      } catch {
        res.json({
          ...base,
          kind: 'unsupported',
          reason: 'Could not render this Word document inline. Please download it to open locally.',
        });
      }
      return;
    }
    if (['.xlsx', '.xls', '.csv'].includes(ext)) {
      try {
        const MAX_ROWS = 500;
        const MAX_COLS = 50;
        const buf = fs.readFileSync(absFile);
        const wb = XLSX.read(buf, { type: 'buffer', cellDates: true });
        const sheets = wb.SheetNames.map((name) => {
          const sheet = wb.Sheets[name];
          const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
            header: 1,
            defval: '',
            blankrows: false,
            raw: false,
          });
          const totalRows = rawRows.length;
          const truncated = totalRows > MAX_ROWS;
          const sliced = rawRows.slice(0, MAX_ROWS).map((row) =>
            (Array.isArray(row) ? row : []).slice(0, MAX_COLS).map((cell) => String(cell ?? '').trim())
          );
          // Determine last non-empty column across visible rows
          let maxCol = 0;
          for (const r of sliced) {
            for (let c = r.length - 1; c >= 0; c--) {
              if (r[c] !== '') {
                if (c + 1 > maxCol) maxCol = c + 1;
                break;
              }
            }
          }
          const rows =
            maxCol === 0
              ? []
              : sliced
                  .map((r) => {
                    const out = r.slice(0, maxCol);
                    while (out.length < maxCol) out.push('');
                    return out;
                  })
                  .filter((r) => r.some((cell) => cell !== ''));
          return { name, rows, totalRows, truncated };
        });
        res.json({ ...base, kind: 'sheet', sheets });
      } catch {
        res.json({
          ...base,
          kind: 'unsupported',
          reason: 'Could not render this spreadsheet inline. Please download it to open locally.',
        });
      }
      return;
    }

    res.json({
      ...base,
      kind: 'unsupported',
      reason: 'Inline preview is not supported for this file format. Please download to view locally.',
    });
  });

  return router;
}

export function createAdminAssociationRouter(
  db: DatabaseSync,
  mediaDir?: string,
  envFilePath?: string
): Router {
  const router = Router();

  // --- Council Terms CRUD ---
  router.get('/council-terms', (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM council_terms ORDER BY is_current DESC, sort_order ASC, id DESC')
      .all() as unknown as CouncilTermRow[];
    res.json({ items: rows.map(formatTerm) });
  });

  router.post('/council-terms', (req, res) => {
    const title = String(req.body?.title || '').trim();
    const period = String(req.body?.period || '').trim();
    const note = String(req.body?.note || '').trim();
    const isCurrent = req.body?.is_current ? 1 : 0;
    const sortOrder = Number(req.body?.sort_order ?? 10) || 10;
    const rawRoles = Array.isArray(req.body?.roles) ? req.body.roles : [];
    const roles: CouncilRoleEntry[] = rawRoles
      .filter((r: unknown) => r && typeof (r as CouncilRoleEntry).role === 'string' && (r as CouncilRoleEntry).role.trim())
      .map((r: CouncilRoleEntry) => ({ role: r.role.trim(), members: String(r.members || '').trim() }));

    if (!title || !period) {
      res.status(400).json({ error: 'Title and period are required.' });
      return;
    }

    const now = new Date().toISOString();
    let newId = 0;
    db.exec('BEGIN;');
    try {
      if (isCurrent) {
        db.prepare('UPDATE council_terms SET is_current = 0').run();
      }
      const info = db
        .prepare(
          `INSERT INTO council_terms (title, period, note, roles_json, is_current, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(title, period, note, JSON.stringify(roles), isCurrent, sortOrder, now, now);
      newId = Number(info.lastInsertRowid);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const created = db.prepare('SELECT * FROM council_terms WHERE id = ?').get(newId) as unknown as CouncilTermRow;
    res.status(201).json({ item: formatTerm(created) });
  });

  router.put('/council-terms/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const existing = db.prepare('SELECT * FROM council_terms WHERE id = ?').get(id) as unknown as CouncilTermRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Council term not found' });
      return;
    }

    const title = req.body?.title !== undefined ? String(req.body.title).trim() : existing.title;
    const period = req.body?.period !== undefined ? String(req.body.period).trim() : existing.period;
    const note = req.body?.note !== undefined ? String(req.body.note).trim() : existing.note;
    const isCurrent = req.body?.is_current !== undefined ? (req.body.is_current ? 1 : 0) : existing.is_current;
    const sortOrder = req.body?.sort_order !== undefined ? Number(req.body.sort_order) || 0 : existing.sort_order;
    let rolesJson = existing.roles_json;
    if (Array.isArray(req.body?.roles)) {
      const roles: CouncilRoleEntry[] = req.body.roles
        .filter((r: unknown) => r && typeof (r as CouncilRoleEntry).role === 'string' && (r as CouncilRoleEntry).role.trim())
        .map((r: CouncilRoleEntry) => ({ role: r.role.trim(), members: String(r.members || '').trim() }));
      rolesJson = JSON.stringify(roles);
    }

    if (!title || !period) {
      res.status(400).json({ error: 'Title and period are required.' });
      return;
    }

    const now = new Date().toISOString();
    db.exec('BEGIN;');
    try {
      if (isCurrent) {
        db.prepare('UPDATE council_terms SET is_current = 0 WHERE id != ?').run(id);
      }
      db.prepare(
        `UPDATE council_terms
         SET title = ?, period = ?, note = ?, roles_json = ?, is_current = ?, sort_order = ?, updated_at = ?
         WHERE id = ?`
      ).run(title, period, note, rolesJson, isCurrent, sortOrder, now, id);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const updated = db.prepare('SELECT * FROM council_terms WHERE id = ?').get(id) as unknown as CouncilTermRow;
    res.json({ item: formatTerm(updated) });
  });

  router.delete('/council-terms/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM council_terms WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Council term not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Association Member Registrations & Non-Member Guests (admin role only) ---
  router.use('/registrations', requireAdminRole);
  router.use('/guests', requireAdminRole);
  router.use('/council-access', requireAdminRole);
  router.use('/messages', requireAdminRole);

  router.get('/guests', (req, res) => {
    const q = String(req.query.q || '').trim();
    const whereSql = q
      ? 'WHERE (name LIKE ? OR email LIKE ? OR phone LIKE ? OR wechat_id LIKE ? OR whatsapp_id LIKE ? OR last_event_title LIKE ?)'
      : '';
    const params = q ? Array(6).fill(`%${q}%`) : [];
    const items = db
      .prepare(`SELECT * FROM guests ${whereSql} ORDER BY last_seen_at DESC, id DESC`)
      .all(...params);
    res.json({ items, total: items.length });
  });

  router.post('/guests/:id/promote', (req, res) => {
    const id = Number(req.params.id);
    const guest = db.prepare('SELECT * FROM guests WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!guest) {
      res.status(404).json({ error: 'Guest not found' });
      return;
    }
    const now = new Date().toISOString();
    const membershipId = generateNextMembershipId(db);
    const info = db
      .prepare(
        `INSERT INTO member_registrations
         (membership_id, name, email, phone, wechat_id, whatsapp_id, hometown, address, payment_method, payment_status, member_status, tier, notes, registered_at)
         VALUES (?, ?, ?, ?, ?, ?, '', '', '', 'pending', 'registered', 2, ?, ?)`
      )
      .run(
        membershipId,
        String(guest.name || ''),
        String(guest.email || ''),
        String(guest.phone || ''),
        String(guest.wechat_id || ''),
        String(guest.whatsapp_id || ''),
        guest.last_event_title ? `Promoted from Guest (${guest.last_event_title})` : 'Promoted from Guest',
        now
      );
    db.prepare('DELETE FROM guests WHERE id = ?').run(id);
    const member = db.prepare('SELECT * FROM member_registrations WHERE id = ?').get(Number(info.lastInsertRowid));
    logAudit(db, req, {
      action: 'guest.promote',
      targetType: 'member',
      targetLabel: `#${membershipId} ${guest.name}`,
    });
    res.status(201).json({ member });
  });

  router.delete('/guests/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM guests WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Guest not found' });
      return;
    }
    logAudit(db, req, {
      action: 'guest.delete',
      targetType: 'guest',
      targetLabel: `ID #${id}`,
    });
    res.json({ ok: true });
  });

  router.get('/registrations', (req, res) => {
    const q = String(req.query.q || '').trim();
    const fee = String(req.query.fee || '').trim();
    const memberStatus = String(req.query.member_status || '').trim();
    const legacyStatus = String(req.query.status || '').trim();
    const missing = String(req.query.missing || '').trim();
    const tierParam = String(req.query.tier || '').trim();
    const regYear = String(req.query.reg_year || '').trim();
    const where: string[] = [];
    const params: Array<string | number> = [];

    const regYearExpr =
      "CASE WHEN membership_id GLOB '[12][0-9][0-9][0-9]*' THEN substr(membership_id, 1, 4) ELSE substr(registered_at, 1, 4) END";

    if (memberStatus && ['registered', 'pending', 'observer'].includes(memberStatus)) {
      where.push('member_status = ?');
      params.push(memberStatus);
    }
    const feeFilter = fee || (['pending', 'paid', 'volunteer'].includes(legacyStatus) ? legacyStatus : '');
    if (feeFilter && ['pending', 'paid', 'volunteer'].includes(feeFilter)) {
      where.push('payment_status = ?');
      params.push(feeFilter);
    }
    if (tierParam === '1' || tierParam === '2') {
      where.push('tier = ?');
      params.push(Number(tierParam));
    }
    if (/^\d{4}$/.test(regYear)) {
      where.push(`(${regYearExpr}) = ?`);
      params.push(regYear);
    }
    if (missing === 'any') {
      where.push("(TRIM(wechat_id) = '' OR TRIM(email) = '' OR TRIM(phone) = '')");
    } else if (missing === 'wechat') {
      where.push("TRIM(wechat_id) = ''");
    } else if (missing === 'email') {
      where.push("TRIM(email) = ''");
    } else if (missing === 'phone') {
      where.push("TRIM(phone) = ''");
    }
    if (q) {
      const like = `%${q}%`;
      where.push(
        '(membership_id LIKE ? OR name LIKE ? OR email LIKE ? OR phone LIKE ? OR wechat_id LIKE ? OR whatsapp_id LIKE ? OR hometown LIKE ?)'
      );
      params.push(like, like, like, like, like, like, like);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const items = db
      .prepare(
        `SELECT * FROM member_registrations ${whereSql}
         ORDER BY registered_at DESC, CAST(membership_id AS INTEGER) ASC, membership_id ASC, id DESC`
      )
      .all(...params);

    const countRows = db
      .prepare('SELECT member_status, COUNT(*) AS c FROM member_registrations GROUP BY member_status')
      .all() as Array<{ member_status: string; c: number }>;
    const statusCounts = { all: 0, registered: 0, pending: 0, observer: 0 };
    for (const r of countRows) {
      const cnt = Number(r.c || 0);
      statusCounts.all += cnt;
      if (r.member_status === 'registered' || r.member_status === 'pending' || r.member_status === 'observer') {
        statusCounts[r.member_status] = cnt;
      }
    }
    const incompleteRow = db
      .prepare(
        "SELECT COUNT(*) AS c FROM member_registrations WHERE TRIM(wechat_id) = '' OR TRIM(email) = '' OR TRIM(phone) = ''"
      )
      .get() as { c: number };

    const regYears = (
      db
        .prepare(`SELECT DISTINCT (${regYearExpr}) AS year FROM member_registrations ORDER BY year DESC`)
        .all() as Array<{ year: string | null }>
    )
      .map((r) => String(r.year || '').trim())
      .filter((y) => /^\d{4}$/.test(y));

    res.json({
      items,
      total: items.length,
      statusCounts,
      incompleteCount: Number(incompleteRow?.c || 0),
      regYears,
    });
  });

  router.post('/registrations', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const name = String(body.name || '').trim();
    if (!name || name.length > 120) {
      res.status(400).json({ error: 'Member name is required.' });
      return;
    }
    const membershipId = String(body.membership_id || '').trim() || generateNextMembershipId(db);
    if (membershipId) {
      const clash = db
        .prepare('SELECT id, name FROM member_registrations WHERE membership_id = ?')
        .get(membershipId) as { id: number; name: string } | undefined;
      if (clash) {
        res.status(409).json({ error: `Membership ID "${membershipId}" is already assigned to ${clash.name}.` });
        return;
      }
    }
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const wechatId = String(body.wechat_id || '').trim();
    const whatsappId = String(body.whatsapp_id || '').trim();
    const hometown = String(body.hometown || '').trim();
    const paymentMethod = String(body.payment_method || '').trim();
    const paymentStatus = ['pending', 'paid', 'volunteer'].includes(String(body.payment_status))
      ? String(body.payment_status)
      : 'pending';
    const memberStatus = ['registered', 'pending', 'observer'].includes(String(body.member_status))
      ? String(body.member_status)
      : 'registered';
    const notes = String(body.notes || '').trim();
    const tier = computeMemberTier(paymentStatus);
    const now = new Date().toISOString();

    const info = db
      .prepare(
        `INSERT INTO member_registrations
         (membership_id, name, email, phone, wechat_id, whatsapp_id, hometown, address, payment_method, payment_status, member_status, tier, notes, registered_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?)`
      )
      .run(membershipId, name, email, phone, wechatId, whatsappId, hometown, paymentMethod, paymentStatus, memberStatus, tier, notes, now);

    const item = db.prepare('SELECT * FROM member_registrations WHERE id = ?').get(Number(info.lastInsertRowid));
    res.status(201).json({ item });
  });

  router.get('/registrations/export.csv', (_req, res) => {
    const rows = db
      .prepare(
        'SELECT * FROM member_registrations ORDER BY registered_at DESC, CAST(membership_id AS INTEGER) ASC, membership_id ASC, id DESC'
      )
      .all() as Array<Record<string, unknown>>;
    const headers = [
      'Membership ID', 'Name', 'Email', 'Phone#', 'WeChat', 'WhatsApp',
      'Hometown', 'Fee Method', 'Fee Status', 'Tier', 'Member Status', 'Notes', 'Registered At', 'Updated At',
    ];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.membership_id || r.id, r.name, r.email, r.phone, r.wechat_id, r.whatsapp_id,
          r.hometown, r.payment_method, r.payment_status === 'pending' ? 'unpaid' : r.payment_status,
          `Tier ${r.tier ?? computeMemberTier(String(r.payment_status || 'pending'))}`,
          r.member_status || 'pending', r.notes, r.registered_at, r.updated_at || '',
        ]
          .map(csvCell)
          .join(',')
      ),
    ];
    const filePrefix = getBrandConfig(db).filePrefix;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filePrefix}-member-registrations.csv"`);
    res.send('\uFEFF' + lines.join('\r\n'));
  });

  router.patch('/registrations/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM member_registrations WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Registration not found' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const membershipId =
      body.membership_id !== undefined ? String(body.membership_id).trim() : String(existing.membership_id || '');
    if (membershipId) {
      const clash = db
        .prepare('SELECT id, name FROM member_registrations WHERE membership_id = ? AND id != ?')
        .get(membershipId, id) as { id: number; name: string } | undefined;
      if (clash) {
        res.status(409).json({ error: `Membership ID "${membershipId}" is already assigned to ${clash.name}.` });
        return;
      }
    }
    const name = body.name !== undefined ? String(body.name).trim() || String(existing.name) : String(existing.name);
    const email = body.email !== undefined ? String(body.email).trim() : String(existing.email);
    const phone = body.phone !== undefined ? String(body.phone).trim() : String(existing.phone);
    const wechatId = body.wechat_id !== undefined ? String(body.wechat_id).trim() : String(existing.wechat_id);
    const whatsappId = body.whatsapp_id !== undefined ? String(body.whatsapp_id).trim() : String(existing.whatsapp_id);
    const hometown = body.hometown !== undefined ? String(body.hometown).trim() : String(existing.hometown);
    const paymentMethod =
      body.payment_method !== undefined ? String(body.payment_method).trim() : String(existing.payment_method);
    const paymentStatus =
      body.payment_status && ['pending', 'paid', 'volunteer'].includes(String(body.payment_status))
        ? String(body.payment_status)
        : String(existing.payment_status);
    const memberStatus =
      body.member_status && ['registered', 'pending', 'observer'].includes(String(body.member_status))
        ? String(body.member_status)
        : String(existing.member_status || 'pending');
    const notes = body.notes !== undefined ? String(body.notes).trim() : String(existing.notes);
    const tier = computeMemberTier(paymentStatus);

    const profileChanged =
      name !== String(existing.name || '') ||
      email !== String(existing.email || '') ||
      phone !== String(existing.phone || '') ||
      wechatId !== String(existing.wechat_id || '') ||
      whatsappId !== String(existing.whatsapp_id || '') ||
      hometown !== String(existing.hometown || '');
    const updatedAt = profileChanged ? new Date().toISOString() : String(existing.updated_at || '');
    db.prepare(
      `UPDATE member_registrations
       SET membership_id = ?, name = ?, email = ?, phone = ?, wechat_id = ?, whatsapp_id = ?, hometown = ?,
           payment_method = ?, payment_status = ?, member_status = ?, tier = ?, notes = ?, updated_at = ?
       WHERE id = ?`
    ).run(membershipId, name, email, phone, wechatId, whatsappId, hometown, paymentMethod, paymentStatus, memberStatus, tier, notes, updatedAt, id);
    logAudit(db, req, {
      action: 'registration.update',
      targetType: 'member',
      targetLabel: `${membershipId ? `#${membershipId} ` : ''}${name} (${memberStatus}/${paymentStatus})`,
    });
    res.json({ item: db.prepare('SELECT * FROM member_registrations WHERE id = ?').get(id) });
  });

  // Merge a duplicate newer registration into an older legacy Membership ID
  router.post('/registrations/merge', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const keepId = Number(body.keepId);
    const mergeFromId = Number(body.mergeFromId);
    if (!Number.isInteger(keepId) || !Number.isInteger(mergeFromId) || keepId <= 0 || mergeFromId <= 0) {
      res.status(400).json({ error: 'Valid keepId and mergeFromId are required.' });
      return;
    }
    if (keepId === mergeFromId) {
      res.status(400).json({ error: 'Cannot merge a member registration with itself.' });
      return;
    }

    const keep = db.prepare('SELECT * FROM member_registrations WHERE id = ?').get(keepId) as
      | Record<string, unknown>
      | undefined;
    const dup = db.prepare('SELECT * FROM member_registrations WHERE id = ?').get(mergeFromId) as
      | Record<string, unknown>
      | undefined;

    if (!keep || !dup) {
      res.status(404).json({ error: 'One or both member registrations were not found.' });
      return;
    }

    const overrides =
      body.overrides && typeof body.overrides === 'object' && !Array.isArray(body.overrides)
        ? (body.overrides as Record<string, unknown>)
        : null;

    // Prefer non-empty fields from the newer duplicate; preserve legacy value if duplicate left a column blank
    const pick = (key: string): string => {
      if (overrides && overrides[key] !== undefined) {
        return String(overrides[key] ?? '').trim();
      }
      const newerVal = String(dup[key] ?? '').trim();
      const legacyVal = String(keep[key] ?? '').trim();
      return newerVal || legacyVal;
    };

    const name = pick('name') || String(keep.name || dup.name || '').trim();
    const email = pick('email');
    const phone = pick('phone');
    const wechatId = pick('wechat_id');
    const whatsappId = pick('whatsapp_id');
    const hometown = pick('hometown');
    const address = pick('address');
    const paymentMethod = pick('payment_method');

    // Keep stronger payment_status (paid / volunteer wins over pending) unless overridden manually
    const oldPay = String(keep.payment_status || 'pending');
    const newPay = String(dup.payment_status || 'pending');
    const overridePay = overrides?.payment_status ? String(overrides.payment_status) : '';
    const paymentStatus =
      overridePay && ['pending', 'paid', 'volunteer'].includes(overridePay)
        ? overridePay
        : newPay === 'paid' || newPay === 'volunteer'
          ? newPay
          : oldPay === 'paid' || oldPay === 'volunteer'
            ? oldPay
            : 'pending';

    // Keep stronger member_status (registered wins over pending / observer) unless overridden manually
    const oldStat = String(keep.member_status || 'pending');
    const newStat = String(dup.member_status || 'pending');
    const overrideStat = overrides?.member_status ? String(overrides.member_status) : '';
    const memberStatus =
      overrideStat && ['registered', 'pending', 'observer'].includes(overrideStat)
        ? overrideStat
        : oldStat === 'registered' || newStat === 'registered'
          ? 'registered'
          : newStat || oldStat || 'pending';

    const tier = computeMemberTier(paymentStatus);

    // Honor legacy registered_at; set updated_at to the newer duplicate's registration date
    const updatedAt = String(dup.registered_at || '').trim() || new Date().toISOString();
    const dupLabel = String(dup.membership_id || '').trim() || `ID #${mergeFromId}`;
    const keepLabel = String(keep.membership_id || '').trim() || `ID #${keepId}`;
    const mergeStamp = `[Merged duplicate ${dupLabel} on ${new Date().toISOString().slice(0, 10)}]`;
    const baseNotes =
      overrides && overrides.notes !== undefined
        ? [String(overrides.notes ?? '').trim(), mergeStamp].filter(Boolean)
        : [String(keep.notes || '').trim(), String(dup.notes || '').trim(), mergeStamp].filter(Boolean);
    const mergedNotes = [...new Set(baseNotes)].join(' | ');

    db.exec('BEGIN');
    try {
      db.prepare('UPDATE member_update_tokens SET member_id = ? WHERE member_id = ?').run(keepId, mergeFromId);
      db.prepare(
        `UPDATE member_registrations
         SET name = ?, email = ?, phone = ?, wechat_id = ?, whatsapp_id = ?, hometown = ?, address = ?,
             payment_method = ?, payment_status = ?, member_status = ?, tier = ?, notes = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        name,
        email,
        phone,
        wechatId,
        whatsappId,
        hometown,
        address,
        paymentMethod,
        paymentStatus,
        memberStatus,
        tier,
        mergedNotes,
        updatedAt,
        keepId
      );
      db.prepare('DELETE FROM member_registrations WHERE id = ?').run(mergeFromId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updated = db.prepare('SELECT * FROM member_registrations WHERE id = ?').get(keepId);
    logAudit(db, req, {
      action: 'registration.merge',
      targetType: 'member',
      targetLabel: `Kept ${keepLabel} (${name}) ← merged ${dupLabel}`,
    });

    res.json({
      ok: true,
      item: updated,
      mergedFrom: { id: mergeFromId, membership_id: String(dup.membership_id || '') },
    });
  });

  router.delete('/registrations/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM member_registrations WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Registration not found' });
      return;
    }
    logAudit(db, req, {
      action: 'registration.delete',
      targetType: 'member',
      targetLabel: `ID #${id}`,
    });
    res.json({ ok: true });
  });

  // Admin 1-click personal profile update link (for WeChat, WhatsApp, or Email)
  router.post('/registrations/:id/update-link', async (req, res) => {
    const id = Number(req.params.id);
    const member = db.prepare('SELECT * FROM member_registrations WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!member) {
      res.status(404).json({ error: 'Registration not found' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const sendEmail = Boolean(body.send_email);
    const { rawToken, expiresAt } = mintMemberUpdateToken(db, id, 'admin_link', 14 * 24 * 60 * 60 * 1000);
    const origin = (process.env.PUBLIC_BASE_URL || resolveRequestOrigin(req)).replace(/\/+$/, '');
    const url = `${origin}/page/members?update_token=${encodeURIComponent(rawToken)}`;
    const brand = getBrandConfig(db);
    const orgZh = brand.siteNameZh ? `${brand.siteNameZh}（${brand.shortName}）` : brand.shortName;
    const memberName = String(member.name || 'Member').trim();
    const wechatText = [
      `您好 ${memberName}，请点击以下专属链接补充或更新您在${orgZh}的会员资料（如微信号、邮箱或电话）：`,
      `Hi ${memberName}, please tap your personal link below to update your ${brand.siteName} profile (e.g., WeChat ID, Email, Phone):`,
      url,
    ].join('\n');

    const waDigits = String(member.whatsapp_id || '').replace(/\D/g, '');
    const whatsappUrl =
      waDigits.length >= 7
        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(wechatText)}`
        : `https://wa.me/?text=${encodeURIComponent(wechatText)}`;

    let emailed = false;
    let emailError = '';
    const email = String(member.email || '').trim();
    if (sendEmail) {
      if (!email || !email.includes('@')) {
        emailError = 'Member has no valid email address on file.';
      } else {
        try {
          await sendMailViaConfiguredProvider(db, {
            to: email,
            subject: `[${brand.shortName}] Update Your Member Profile / 更新您的会员资料`,
            text: wechatText,
            html: `<p>您好 ${memberName}，请点击下方按钮补充或更新您在${orgZh}的会员资料：</p>
<p>Hi ${memberName}, please click below to update your ${brand.siteName} member profile:</p>
<p><a href="${url}" style="display:inline-block;padding:10px 18px;background:#C42026;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Update My Info / 更新资料</a></p>
<p style="font-size:12px;color:#666;">Or copy this link: ${url}</p>`,
          });
          emailed = true;
        } catch (err) {
          emailError = err instanceof Error ? err.message : 'Failed to send email.';
        }
      }
    }

    logAudit(db, req, {
      action: 'registration.update_link',
      targetType: 'member',
      targetLabel: `${member.membership_id ? `#${member.membership_id} ` : ''}${memberName}${emailed ? ' (emailed)' : ''}`,
    });

    res.json({
      url,
      expires_at: expiresAt,
      wechat_text: wechatText,
      whatsapp_url: whatsappUrl,
      emailed,
      ...(emailError ? { email_error: emailError } : {}),
    });
  });

  // Batch send 1-click profile-update / fee-renewal reminder emails for filtered members
  router.post('/registrations/batch-update-links', async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const memberStatus = String(body.member_status || '').trim();
    const fee = String(body.fee || '').trim();
    const tierParam = String(body.tier || '').trim();
    const regYear = String(body.reg_year || '').trim();
    const q = String(body.q || '').trim();
    const missing = String(body.missing || '').trim();
    const customNote = String(body.custom_note || '').trim().slice(0, 500);

    const regYearExpr =
      "CASE WHEN membership_id GLOB '[12][0-9][0-9][0-9]*' THEN substr(membership_id, 1, 4) ELSE substr(registered_at, 1, 4) END";

    const where: string[] = [];
    const params: Array<string | number> = [];
    if (memberStatus && ['registered', 'pending', 'observer'].includes(memberStatus)) {
      where.push('member_status = ?');
      params.push(memberStatus);
    }
    if (fee && ['pending', 'paid', 'volunteer'].includes(fee)) {
      where.push('payment_status = ?');
      params.push(fee);
    }
    if (tierParam === '1' || tierParam === '2') {
      where.push('tier = ?');
      params.push(Number(tierParam));
    }
    if (/^\d{4}$/.test(regYear)) {
      where.push(`(${regYearExpr}) = ?`);
      params.push(regYear);
    }
    if (missing === 'any') {
      where.push("(TRIM(wechat_id) = '' OR TRIM(email) = '' OR TRIM(phone) = '')");
    } else if (missing === 'wechat') {
      where.push("TRIM(wechat_id) = ''");
    } else if (missing === 'email') {
      where.push("TRIM(email) = ''");
    } else if (missing === 'phone') {
      where.push("TRIM(phone) = ''");
    }
    if (q) {
      const like = `%${q}%`;
      where.push(
        '(membership_id LIKE ? OR name LIKE ? OR email LIKE ? OR phone LIKE ? OR wechat_id LIKE ? OR whatsapp_id LIKE ? OR hometown LIKE ?)'
      );
      params.push(like, like, like, like, like, like, like);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM member_registrations ${whereSql} ORDER BY id ASC`)
      .all(...params) as Array<Record<string, unknown>>;

    const brand = getBrandConfig(db);
    const orgZh = brand.siteNameZh ? `${brand.siteNameZh}（${brand.shortName}）` : brand.shortName;
    const origin = (process.env.PUBLIC_BASE_URL || resolveRequestOrigin(req)).replace(/\/+$/, '');
    const financeEmail = brand.financeEmail;

    let sent = 0;
    let failed = 0;
    let skippedNoEmail = 0;
    const errors: string[] = [];

    for (const member of rows) {
      const email = String(member.email || '').trim();
      if (!email || !email.includes('@')) {
        skippedNoEmail += 1;
        continue;
      }
      const memberId = Number(member.id);
      const memberName = String(member.name || 'Member').trim();
      const { rawToken } = mintMemberUpdateToken(db, memberId, 'admin_link', 14 * 24 * 60 * 60 * 1000);
      const url = `${origin}/page/members?update_token=${encodeURIComponent(rawToken)}`;
      const needsFee = String(member.payment_status || '') === 'pending';

      const textLines = [
        `您好 ${memberName}，请点击以下专属链接核对或更新您在${orgZh}的会员资料（如微信号、电话、邮箱）并查看您的电子会员卡：`,
        `Hi ${memberName}, please tap your personal link below to update your ${brand.siteName} profile and view your Digital Member Card:`,
        url,
      ];
      if (needsFee) {
        textLines.push(
          `如您尚未缴纳年度会费（$20/家庭 或 $10/个人），请 E-transfer 至 ${financeEmail} 并备注姓名。`
        );
      }
      if (customNote) {
        textLines.push('', customNote);
      }

      try {
        await sendMailViaConfiguredProvider(db, {
          to: email,
          subject: `[${brand.shortName}] Update Your Member Profile & Digital Card / 更新会员资料`,
          text: textLines.join('\n'),
          html: `<p>您好 ${memberName}，请点击下方按钮核对或更新您在${orgZh}的会员资料并查看电子会员卡：</p>
<p>Hi ${memberName}, please click below to update your ${brand.siteName} member profile and view your Digital Member Card:</p>
<p><a href="${url}" style="display:inline-block;padding:10px 18px;background:#C42026;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Update My Info &amp; View Card / 更新资料</a></p>
${needsFee ? `<p style="font-size:13px;color:#444;">Annual membership fee ($20/family or $10/person): E-transfer to <strong>${financeEmail}</strong> with your name in the note.</p>` : ''}
${customNote ? `<p style="font-size:13px;color:#444;">${customNote}</p>` : ''}
<p style="font-size:12px;color:#666;">Or copy this link: ${url}</p>`,
        });
        sent += 1;
      } catch (err) {
        failed += 1;
        if (errors.length < 5) {
          errors.push(`${email}: ${err instanceof Error ? err.message : 'Send failed'}`);
        }
      }
    }

    logAudit(db, req, {
      action: 'registration.batch_update_links',
      targetType: 'member',
      targetLabel: `matched=${rows.length}, sent=${sent}, failed=${failed}, noEmail=${skippedNoEmail}`,
    });

    res.json({
      totalMatched: rows.length,
      sent,
      failed,
      skippedNoEmail,
      errors,
    });
  });

  // --- Council Portal Access Pool ---
  router.get('/council-access', (_req, res) => {
    const items = db
      .prepare('SELECT * FROM council_access_emails ORDER BY is_active DESC, created_at DESC')
      .all()
      .map((r) => ({ ...(r as Record<string, unknown>), is_active: Boolean((r as Record<string, unknown>).is_active) }));
    const sec = getCouncilSecuritySettings(db);
    const docs = getCouncilDocsSettings(db);
    const localFileCount = mediaDir
      ? countTreeFiles(scanDriveTree(path.join(path.resolve(mediaDir), 'docs', 'drive'), []))
      : 0;
    res.json({
      items,
      requirePasscode: sec.requirePasscode,
      hasPasscode: Boolean(sec.passcode),
      docsSource: docs.docsSource,
      driveUrl: docs.driveUrl,
      driveAccount: docs.driveAccount,
      localFileCount,
    });
  });

  router.post('/council-access', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const memberName = String(req.body?.member_name || '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const now = new Date().toISOString();
    try {
      const info = db
        .prepare(
          'INSERT INTO council_access_emails (email, member_name, is_active, created_at) VALUES (?, ?, 1, ?)'
        )
        .run(email, memberName, now);
      const row = db.prepare('SELECT * FROM council_access_emails WHERE id = ?').get(Number(info.lastInsertRowid)) as Record<string, unknown>;
      logAudit(db, req, {
        action: 'council_access.add',
        targetType: 'council',
        targetLabel: email,
      });
      res.status(201).json({ item: { ...row, is_active: Boolean(row.is_active) } });
    } catch {
      res.status(409).json({ error: 'This email is already in the Council access pool.' });
    }
  });

  router.patch('/council-access/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM council_access_emails WHERE id = ?').get(id) as
      | { id: number; email: string; member_name: string; is_active: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }
    const memberName =
      req.body?.member_name !== undefined ? String(req.body.member_name).trim() : existing.member_name;
    const isActive =
      req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active;

    db.prepare('UPDATE council_access_emails SET member_name = ?, is_active = ? WHERE id = ?').run(
      memberName,
      isActive,
      id
    );
    if (!isActive) {
      db.prepare('DELETE FROM council_sessions WHERE lower(email) = lower(?)').run(existing.email);
    }
    const row = db.prepare('SELECT * FROM council_access_emails WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ item: { ...row, is_active: Boolean(row.is_active) } });
  });

  router.delete('/council-access/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT email FROM council_access_emails WHERE id = ?').get(id) as
      | { email: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }
    db.prepare('DELETE FROM council_sessions WHERE lower(email) = lower(?)').run(existing.email);
    db.prepare('DELETE FROM council_access_emails WHERE id = ?').run(id);
    logAudit(db, req, {
      action: 'council_access.delete',
      targetType: 'council',
      targetLabel: existing.email,
    });
    res.json({ ok: true });
  });

  router.put('/council-access/settings', (req, res) => {
    const requirePasscode = Boolean(req.body?.requirePasscode);
    const passcode = req.body?.passcode !== undefined ? String(req.body.passcode).trim() : undefined;
    const upsert = db.prepare(
      'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    upsert.run('council_require_passcode', requirePasscode ? 'true' : 'false');
    if (passcode !== undefined && passcode.length > 0) {
      upsert.run('council_passcode', passcode);
    }
    const sec = getCouncilSecuritySettings(db);
    res.json({ requirePasscode: sec.requirePasscode, hasPasscode: Boolean(sec.passcode) });
  });

  router.put('/council-access/docs-settings', (req, res) => {
    const rawSource = String(req.body?.docsSource || '').trim();
    if (!['local', 'drive', 'both'].includes(rawSource)) {
      res.status(400).json({ error: 'Invalid docsSource. Must be local, drive, or both.' });
      return;
    }
    const driveUrl = String(req.body?.driveUrl ?? '').trim();
    const driveAccount = String(req.body?.driveAccount ?? '').trim();
    const upsert = db.prepare(
      'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    upsert.run('council_docs_source', rawSource);
    upsert.run('council_drive_url', driveUrl);
    upsert.run('council_drive_account', driveAccount);
    res.json(getCouncilDocsSettings(db));
  });

  // --- Contact Us Messages Inbox & Optional Email Forwarding Backup ---
  router.get('/messages/mail-settings', (_req, res) => {
    res.json({ settings: getSafeMailSettings(db) });
  });

  router.put('/messages/mail-settings', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawProvider = body.provider !== undefined ? String(body.provider).trim().toLowerCase() : undefined;
    if (rawProvider !== undefined && !['none', 'resend', 'gmail'].includes(rawProvider)) {
      res.status(400).json({ error: 'Invalid provider. Must be none, resend, or gmail.' });
      return;
    }
    const settings = saveMailSettings(
      db,
      {
        provider: rawProvider,
        mailTo: body.mailTo !== undefined ? String(body.mailTo) : undefined,
        mailFrom: body.mailFrom !== undefined ? String(body.mailFrom) : undefined,
        resendApiKey: body.resendApiKey !== undefined ? String(body.resendApiKey) : undefined,
        clearResendKey: Boolean(body.clearResendKey),
        gmailUser: body.gmailUser !== undefined ? String(body.gmailUser) : undefined,
        gmailAppPassword: body.gmailAppPassword !== undefined ? String(body.gmailAppPassword) : undefined,
        clearGmailPassword: Boolean(body.clearGmailPassword),
      },
      envFilePath
    );
    logAudit(db, req, {
      action: 'mail_settings.update',
      targetType: 'mail',
      targetLabel: `${settings.provider} → ${settings.mailTo}`,
    });
    res.json({ settings });
  });

  router.post('/messages/mail-test', async (_req, res) => {
    try {
      const brand = getBrandConfig(db);
      const result = await sendMailViaConfiguredProvider(db, {
        subject: `[${brand.shortName} Admin] Test Email Backup Connection`,
        text: `This is a test email from your ${brand.siteName} portal confirming backup email forwarding is working.`,
        html: `<p>This is a test email from your <strong>${brand.siteName}</strong> portal confirming backup email forwarding is working.</p>`,
      });
      if (result.skipped) {
        res.status(400).json({ error: 'Email forwarding is currently set to SQLite Only (None). Select Resend or Google App Mail first.' });
        return;
      }
      res.json({ ok: true, provider: result.provider, to: result.to });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Test email failed' });
    }
  });

  router.get('/messages', (req, res) => {
    const q = String(req.query.q || '').trim();
    const status = String(req.query.status || '').trim();
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (status && ['unread', 'read', 'resolved'].includes(status)) {
      where.push('status = ?');
      params.push(status);
    }
    if (q) {
      const like = `%${q}%`;
      where.push('(name LIKE ? OR email LIKE ? OR subject LIKE ? OR message LIKE ?)');
      params.push(like, like, like, like);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const items = db
      .prepare(`SELECT * FROM contact_messages ${whereSql} ORDER BY created_at DESC, id DESC`)
      .all(...params);
    const unreadRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM contact_messages WHERE status = 'unread'")
      .get() as { cnt: number };
    res.json({
      items,
      total: items.length,
      unreadCount: Number(unreadRow?.cnt || 0),
    });
  });

  router.patch('/messages/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM contact_messages WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    const status = String(req.body?.status || '').trim();
    if (!['unread', 'read', 'resolved'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, id);
    res.json({ item: db.prepare('SELECT * FROM contact_messages WHERE id = ?').get(id) });
  });

  router.delete('/messages/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM contact_messages WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Events & Notices Category Manager ---
  router.get('/events-notices/categories', (_req, res) => {
    res.json({ items: listAnnouncementCategories(db) });
  });

  router.post('/events-notices/categories', requireAdminRole, (req: AuthedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const labelEn = String(body.label_en || '').trim().slice(0, 60);
    const labelZh = String(body.label_zh || '').trim().slice(0, 60);
    if (!labelEn && !labelZh) {
      res.status(400).json({ error: 'Please provide an English or Chinese category name.' });
      return;
    }
    const rawColor = String(body.color || 'emerald').trim().toLowerCase();
    const color: AnnouncementCategoryColor = (ALLOWED_CATEGORY_COLORS as readonly string[]).includes(rawColor)
      ? (rawColor as AnnouncementCategoryColor)
      : 'emerald';
    const hasVenue = body.has_venue === false ? 0 : 1;
    let slug = slugifyAnnouncementCategory(String(body.slug || labelEn || labelZh));
    const existing = db.prepare('SELECT id FROM announcement_categories WHERE slug = ?').get(slug) as
      | { id: number }
      | undefined;
    if (existing) {
      res.status(409).json({ error: `A category with slug "${slug}" already exists.` });
      return;
    }
    const maxRow = db.prepare('SELECT COALESCE(MAX(sort_order), 10) AS m FROM announcement_categories').get() as {
      m: number;
    };
    const sortOrder = Number(maxRow?.m || 10) + 1;
    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO announcement_categories (slug, label_en, label_zh, color, has_venue, is_system, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(slug, labelEn || labelZh, labelZh || labelEn, color, hasVenue, sortOrder, now);
    const created = db
      .prepare('SELECT * FROM announcement_categories WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as AnnouncementCategoryRow;
    logAudit(db, req, {
      action: 'events_notice_category.create',
      targetType: 'events_notice_category',
      targetLabel: `${created.label_en} (${created.slug})`,
    });
    res.status(201).json({ item: formatAnnouncementCategory(created) });
  });

  router.delete('/events-notices/categories/:id', requireAdminRole, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid category ID' });
      return;
    }
    const existing = db.prepare('SELECT * FROM announcement_categories WHERE id = ?').get(id) as unknown as
      | AnnouncementCategoryRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    if (existing.is_system) {
      res.status(400).json({ error: 'Built-in categories cannot be deleted.' });
      return;
    }
    db.exec('BEGIN;');
    try {
      db.prepare("UPDATE announcements SET category = 'notice' WHERE category = ?").run(existing.slug);
      db.prepare('DELETE FROM announcement_categories WHERE id = ?').run(id);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
    logAudit(db, req, {
      action: 'events_notice_category.delete',
      targetType: 'events_notice_category',
      targetLabel: `${existing.label_en} (${existing.slug})`,
    });
    res.json({ ok: true });
  });

  // --- Events & Notices / Notifier Manager ---
  router.get('/events-notices', (req: AuthedRequest, res) => {
    const isAdminRole = req.user?.role === 'admin';
    const category = String(req.query.category || '').trim();
    const audience = String(req.query.audience || '').trim();
    const q = String(req.query.q || '').trim();
    const where: string[] = [];
    const params: Array<string | number> = [];

    if (!isAdminRole) {
      where.push("audience = 'public'");
    } else if (audience && ['public', 'council'].includes(audience)) {
      where.push('audience = ?');
      params.push(audience);
    }
    if (category) {
      where.push('category = ?');
      params.push(category);
    }
    if (q) {
      const like = `%${q}%`;
      where.push(
        '(title LIKE ? OR title_zh LIKE ? OR body LIKE ? OR body_zh LIKE ? OR event_date LIKE ? OR venue LIKE ? OR venue_address LIKE ?)'
      );
      params.push(like, like, like, like, like, like, like);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM announcements ${whereSql} ORDER BY is_active DESC, is_banner DESC, created_at DESC, id DESC`)
      .all(...params) as unknown as AnnouncementRow[];

    const nowIso = new Date().toISOString();
    const allRows = db
      .prepare(
        isAdminRole
          ? 'SELECT is_active, is_banner, audience, starts_at, expires_at FROM announcements'
          : "SELECT is_active, is_banner, audience, starts_at, expires_at FROM announcements WHERE audience = 'public'"
      )
      .all() as Array<{
      is_active: number;
      is_banner: number;
      audience: string;
      starts_at: string;
      expires_at: string;
    }>;
    const counts = { all: allRows.length, live: 0, banner: 0, council: 0 };
    for (const r of allRows) {
      const isLive =
        Boolean(r.is_active) &&
        (!r.starts_at || r.starts_at <= nowIso) &&
        (!r.expires_at || r.expires_at >= nowIso);
      if (isLive) counts.live += 1;
      if (isLive && r.is_banner) counts.banner += 1;
      if (r.audience === 'council') counts.council += 1;
    }

    const rsvpMap = getRsvpSummaryMap(db);
    const categories = listAnnouncementCategories(db);
    const catMap = new Map(categories.map((c) => [c.slug, c]));
    res.json({
      items: rows.map((r) => formatAnnouncement(r, rsvpMap.get(Number(r.id)), catMap)),
      categories,
      total: rows.length,
      counts,
    });
  });

  router.post('/events-notices', (req: AuthedRequest, res) => {
    const isAdminRole = req.user?.role === 'admin';
    const body = (req.body || {}) as Record<string, unknown>;
    const title = String(body.title || '').trim();
    const titleZh = String(body.title_zh || '').trim();
    if (!title && !titleZh) {
      res.status(400).json({ error: 'Please provide an English or Chinese title.' });
      return;
    }
    const catMap = getAnnouncementCategoryMap(db);
    const categoryRaw = String(body.category || 'event').trim();
    const category: AnnouncementCategory = catMap.has(categoryRaw) ? categoryRaw : 'event';
    const audienceRaw = String(body.audience || 'public').trim();
    const audience: AnnouncementAudience = audienceRaw === 'council' ? 'council' : 'public';
    if (audience === 'council' && !isAdminRole) {
      res.status(403).json({ error: 'Only administrators can publish Council Only entries.' });
      return;
    }
    const bodyText = String(body.body || '').trim();
    const bodyZh = String(body.body_zh || '').trim();
    const eventDate = String(body.event_date || '').trim();
    const venue = String(body.venue || '').trim().slice(0, 200);
    const venueAddress = String(body.venue_address || '').trim().slice(0, 300);
    const linkUrl = sanitizeAnnouncementLink(String(body.link_url || ''));
    if (String(body.link_url || '').trim() && !linkUrl) {
      res.status(400).json({ error: 'Link URL must start with /, http://, https://, or mailto:' });
      return;
    }
    const linkLabel = String(body.link_label || '').trim();
    const linkLabelZh = String(body.link_label_zh || '').trim();
    const isBanner = body.is_banner ? 1 : 0;
    const isActive = body.is_active === false ? 0 : 1;
    const rsvpEnabled = body.rsvp_enabled ? 1 : 0;
    const rsvpCapacity = Math.max(0, Math.min(10000, Math.round(Number(body.rsvp_capacity || 0) || 0)));
    const ticketPriceCents = Math.max(0, Math.min(1000000, Math.round(Number(body.ticket_price_cents || 0) || 0)));
    const ticketCurrency = String(body.ticket_currency || 'CAD').trim().toUpperCase().slice(0, 3) || 'CAD';
    const startsAt = String(body.starts_at || '').trim();
    const expiresAt = String(body.expires_at || '').trim();
    const now = new Date().toISOString();

    const info = db
      .prepare(
        `INSERT INTO announcements
         (category, audience, title, title_zh, body, body_zh, event_date, venue, venue_address,
          link_url, link_label, link_label_zh,
          is_banner, is_active, rsvp_enabled, rsvp_capacity, ticket_price_cents, ticket_currency, starts_at, expires_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        category,
        audience,
        title || titleZh,
        titleZh,
        bodyText,
        bodyZh,
        eventDate,
        venue,
        venueAddress,
        linkUrl,
        linkLabel,
        linkLabelZh,
        isBanner,
        isActive,
        rsvpEnabled,
        rsvpCapacity,
        ticketPriceCents,
        ticketCurrency,
        startsAt,
        expiresAt,
        now,
        now
      );

    const item = db
      .prepare('SELECT * FROM announcements WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as AnnouncementRow;
    logAudit(db, req, {
      action: 'announcement.create',
      targetType: 'announcement',
      targetLabel: `${item.title} (${item.audience})`,
    });
    res.status(201).json({ item: formatAnnouncement(item, undefined, catMap) });
  });

  router.patch('/events-notices/:id', (req: AuthedRequest, res) => {
    const isAdminRole = req.user?.role === 'admin';
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM announcements WHERE id = ?').get(id) as unknown as
      | AnnouncementRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Announcement not found' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const title = body.title !== undefined ? String(body.title).trim() : existing.title;
    const titleZh = body.title_zh !== undefined ? String(body.title_zh).trim() : existing.title_zh;
    if (!title && !titleZh) {
      res.status(400).json({ error: 'Please provide an English or Chinese title.' });
      return;
    }

    const catMap = getAnnouncementCategoryMap(db);
    const categoryRaw = body.category !== undefined ? String(body.category).trim() : existing.category;
    const category: AnnouncementCategory = catMap.has(categoryRaw) ? categoryRaw : existing.category;
    const audienceRaw = body.audience !== undefined ? String(body.audience).trim() : existing.audience;
    const audience: AnnouncementAudience = audienceRaw === 'council' ? 'council' : 'public';
    if (!isAdminRole && (existing.audience === 'council' || audience === 'council')) {
      res.status(403).json({ error: 'Only administrators can modify Council Only entries.' });
      return;
    }
    const bodyText = body.body !== undefined ? String(body.body).trim() : existing.body;
    const bodyZh = body.body_zh !== undefined ? String(body.body_zh).trim() : existing.body_zh;
    const eventDate = body.event_date !== undefined ? String(body.event_date).trim() : existing.event_date;
    const venue = body.venue !== undefined ? String(body.venue).trim().slice(0, 200) : existing.venue || '';
    const venueAddress =
      body.venue_address !== undefined
        ? String(body.venue_address).trim().slice(0, 300)
        : existing.venue_address || '';
    let linkUrl = existing.link_url;
    if (body.link_url !== undefined) {
      const rawLink = String(body.link_url).trim();
      linkUrl = sanitizeAnnouncementLink(rawLink);
      if (rawLink && !linkUrl) {
        res.status(400).json({ error: 'Link URL must start with /, http://, https://, or mailto:' });
        return;
      }
    }
    const linkLabel = body.link_label !== undefined ? String(body.link_label).trim() : existing.link_label;
    const linkLabelZh = body.link_label_zh !== undefined ? String(body.link_label_zh).trim() : existing.link_label_zh;
    const isBanner = body.is_banner !== undefined ? (body.is_banner ? 1 : 0) : existing.is_banner;
    const isActive = body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active;
    const rsvpEnabled =
      body.rsvp_enabled !== undefined ? (body.rsvp_enabled ? 1 : 0) : Number(existing.rsvp_enabled || 0);
    const rsvpCapacity =
      body.rsvp_capacity !== undefined
        ? Math.max(0, Math.min(10000, Math.round(Number(body.rsvp_capacity || 0) || 0)))
        : Number(existing.rsvp_capacity || 0);
    const ticketPriceCents =
      body.ticket_price_cents !== undefined
        ? Math.max(0, Math.min(1000000, Math.round(Number(body.ticket_price_cents || 0) || 0)))
        : Number(existing.ticket_price_cents || 0);
    const ticketCurrency =
      body.ticket_currency !== undefined
        ? String(body.ticket_currency || 'CAD').trim().toUpperCase().slice(0, 3) || 'CAD'
        : existing.ticket_currency || 'CAD';
    const startsAt = body.starts_at !== undefined ? String(body.starts_at).trim() : existing.starts_at;
    const expiresAt = body.expires_at !== undefined ? String(body.expires_at).trim() : existing.expires_at;
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE announcements
       SET category = ?, audience = ?, title = ?, title_zh = ?, body = ?, body_zh = ?, event_date = ?,
           venue = ?, venue_address = ?,
           link_url = ?, link_label = ?, link_label_zh = ?, is_banner = ?, is_active = ?,
           rsvp_enabled = ?, rsvp_capacity = ?, ticket_price_cents = ?, ticket_currency = ?, starts_at = ?, expires_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      category,
      audience,
      title || titleZh,
      titleZh,
      bodyText,
      bodyZh,
      eventDate,
      venue,
      venueAddress,
      linkUrl,
      linkLabel,
      linkLabelZh,
      isBanner,
      isActive,
      rsvpEnabled,
      rsvpCapacity,
      ticketPriceCents,
      ticketCurrency,
      startsAt,
      expiresAt,
      now,
      id
    );

    const updated = db.prepare('SELECT * FROM announcements WHERE id = ?').get(id) as unknown as AnnouncementRow;
    const rsvpStats = db
      .prepare(
        "SELECT COUNT(*) AS cnt, COALESCE(SUM(guests), 0) AS total_guests FROM event_rsvps WHERE announcement_id = ? AND status = 'attending'"
      )
      .get(id) as { cnt: number; total_guests: number };
    logAudit(db, req, {
      action: 'announcement.update',
      targetType: 'announcement',
      targetLabel: `${updated.title} (${updated.audience})`,
    });
    res.json({
      item: formatAnnouncement(
        updated,
        {
          count: Number(rsvpStats?.cnt || 0),
          guests: Number(rsvpStats?.total_guests || 0),
        },
        catMap
      ),
    });
  });

  // --- Admin Event RSVPs Management (admin + eventmgr roles: attendee check-in & roster) ---
  router.get('/events-notices/:id/rsvps', requireEventOrAdminRole, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid announcement ID' });
      return;
    }
    const rawItems = db
      .prepare(
        'SELECT * FROM event_rsvps WHERE announcement_id = ? ORDER BY checked_in DESC, checked_in_at DESC, created_at DESC, id DESC'
      )
      .all(id) as Array<{
      id: number;
      announcement_id: number;
      name: string;
      guests: number;
      email: string;
      wechat_id: string;
      whatsapp_id: string;
      phone: string;
      note: string;
      status: 'attending' | 'cancelled';
      checked_in?: number;
      checked_in_at?: string;
      created_at: string;
    }>;

    let attendingGuests = 0;
    let attendingResponses = 0;
    let cancelledCount = 0;
    let checkedInResponses = 0;
    let checkedInGuests = 0;
    const items = rawItems.map((r) => {
      const checkedIn = Boolean(r.checked_in);
      if (r.status === 'attending') {
        attendingResponses += 1;
        attendingGuests += Number(r.guests || 1);
        if (checkedIn) {
          checkedInResponses += 1;
          checkedInGuests += Number(r.guests || 1);
        }
      } else {
        cancelledCount += 1;
      }
      return {
        ...r,
        checked_in: checkedIn,
        checked_in_at: r.checked_in_at || '',
      };
    });

    res.json({
      items,
      summary: {
        totalResponses: items.length,
        attendingResponses,
        attendingGuests,
        cancelledCount,
        checkedInResponses,
        checkedInGuests,
      },
    });
  });

  router.get('/events-notices/:id/rsvps/export.csv', requireEventOrAdminRole, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid announcement ID' });
      return;
    }
    const items = db
      .prepare('SELECT * FROM event_rsvps WHERE announcement_id = ? ORDER BY created_at ASC, id ASC')
      .all(id) as Array<Record<string, unknown>>;
    const header = [
      'Name', 'Guests', 'WeChat', 'WhatsApp', 'Email', 'Phone', 'Note', 'Status',
      'Checked In', 'Checked In At', 'Submitted At',
    ];
    const lines = [
      header.map(csvCell).join(','),
      ...items.map((r) =>
        [
          r.name, r.guests, r.wechat_id, r.whatsapp_id, r.email, r.phone, r.note, r.status,
          r.checked_in ? 'Yes' : 'No', r.checked_in_at || '', r.created_at,
        ]
          .map(csvCell)
          .join(',')
      ),
    ];
    logAudit(db, req, {
      action: 'rsvp.export_csv',
      targetType: 'announcement',
      targetLabel: `Event #${id} (${items.length} RSVPs)`,
    });
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filePrefix = getBrandConfig(db).filePrefix;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filePrefix}-event-${id}-rsvps-${dateStamp}.csv"`);
    res.send('\uFEFF' + lines.join('\r\n'));
  });

  router.patch('/rsvps/:id', requireEventOrAdminRole, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid RSVP ID' });
      return;
    }
    const existing = db.prepare('SELECT * FROM event_rsvps WHERE id = ?').get(id) as
      | { id: number; name: string; status: string; guests: number; note: string; checked_in?: number; checked_in_at?: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'RSVP not found' });
      return;
    }
    const status =
      req.body?.status === 'cancelled' || req.body?.status === 'attending'
        ? req.body.status
        : existing.status;
    const guests =
      req.body?.guests !== undefined
        ? Math.min(20, Math.max(1, Math.round(Number(req.body.guests) || 1)))
        : existing.guests;
    const note = req.body?.note !== undefined ? String(req.body.note).trim().slice(0, 500) : existing.note;
    let checkedIn = Number(existing.checked_in || 0);
    let checkedInAt = String(existing.checked_in_at || '');
    if (req.body?.checked_in !== undefined) {
      const next = Boolean(req.body.checked_in);
      checkedIn = next ? 1 : 0;
      checkedInAt = next ? new Date().toISOString() : '';
    }

    db.prepare(
      'UPDATE event_rsvps SET status = ?, guests = ?, note = ?, checked_in = ?, checked_in_at = ? WHERE id = ?'
    ).run(status, guests, note, checkedIn, checkedInAt, id);
    if (checkedIn === 1 && !existing.checked_in) {
      recordNonMemberGuest(db, {
        name: String(existing.name || ''),
        email: String((existing as Record<string, unknown>).email || ''),
        phone: String((existing as Record<string, unknown>).phone || ''),
        wechat_id: String((existing as Record<string, unknown>).wechat_id || ''),
        whatsapp_id: String((existing as Record<string, unknown>).whatsapp_id || ''),
        timestamp: checkedInAt || new Date().toISOString(),
        incrementAttended: true,
      });
    }
    logAudit(db, req, {
      action: 'rsvp.update',
      targetType: 'rsvp',
      targetLabel: `${existing.name} (${status}, ${guests} guests${checkedIn ? ', checked in' : ''})`,
    });
    const updated = db.prepare('SELECT * FROM event_rsvps WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ item: { ...updated, checked_in: Boolean(updated.checked_in) } });
  });

  router.delete('/rsvps/:id', requireEventOrAdminRole, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid RSVP ID' });
      return;
    }
    const existing = db.prepare('SELECT name FROM event_rsvps WHERE id = ?').get(id) as { name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'RSVP not found' });
      return;
    }
    db.prepare('DELETE FROM event_rsvps WHERE id = ?').run(id);
    logAudit(db, req, {
      action: 'rsvp.delete',
      targetType: 'rsvp',
      targetLabel: existing.name,
    });
    res.json({ ok: true });
  });

  router.delete('/events-notices/:id', (req: AuthedRequest, res) => {
    const isAdminRole = req.user?.role === 'admin';
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT audience FROM announcements WHERE id = ?').get(id) as
      | { audience: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Announcement not found' });
      return;
    }
    if (!isAdminRole && existing.audience === 'council') {
      res.status(403).json({ error: 'Only administrators can delete Council Only announcements.' });
      return;
    }
    db.prepare('DELETE FROM announcements WHERE id = ?').run(id);
    logAudit(db, req, {
      action: 'announcement.delete',
      targetType: 'announcement',
      targetLabel: `ID #${id}`,
    });
    res.json({ ok: true });
  });

  return router;
}
