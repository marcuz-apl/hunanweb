import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import QRCode from 'qrcode';
import {
  getSessionUser,
  hasCouncilAccess,
  requireAdminRole,
  SESSION_COOKIE_NAME,
  type AuthedRequest,
} from '../auth.js';
import { logAudit } from '../audit.js';
import { writeEditorialCoverSvg } from '../coverGenerator.js';
import { getSafeMailSettings, sendMailViaConfiguredProvider } from '../mailer.js';
import { getBrandConfig } from '../brand.js';

interface PollRow {
  id: number;
  audience: 'public' | 'council';
  title: string;
  title_zh: string;
  description: string;
  description_zh: string;
  allow_multiple: number;
  allow_other: number;
  show_results_live: number;
  anonymous_council: number;
  is_active: number;
  is_closed: number;
  expires_at: string;
  linked_post_id: number | null;
  created_at: string;
  updated_at: string;
}

interface PollOptionRow {
  id: number;
  poll_id: number;
  label: string;
  label_zh: string;
  sort_order: number;
}

interface BallotRow {
  id: number;
  poll_id: number;
  email: string;
  member_name: string;
  token_hash: string;
  sent_at: string;
  used_at: string;
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function csvCell(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveRequestOrigin(req: Request): string {
  const protoHeader = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = protoHeader || req.protocol || 'http';
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '127.0.0.1:6010')
    .split(',')[0]
    .trim();
  return `${proto}://${hostHeader}`;
}

function isPollClosed(poll: PollRow): boolean {
  if (poll.is_closed) return true;
  if (poll.expires_at && poll.expires_at < new Date().toISOString()) return true;
  return false;
}

function buildPollPayload(
  db: DatabaseSync,
  poll: PollRow,
  opts: {
    voterKey?: string | null;
    includePrivateResults?: boolean;
    ballotInfo?: { email: string; member_name: string; used: boolean } | null;
  } = {}
) {
  const options = db
    .prepare('SELECT * FROM poll_options WHERE poll_id = ? ORDER BY sort_order ASC, id ASC')
    .all(poll.id) as unknown as PollOptionRow[];

  const countRows = db
    .prepare('SELECT option_id, COUNT(*) AS cnt FROM poll_votes WHERE poll_id = ? GROUP BY option_id')
    .all(poll.id) as Array<{ option_id: number; cnt: number }>;
  const countMap = new Map<number, number>();
  let totalSelections = 0;
  for (const r of countRows) {
    const c = Number(r.cnt || 0);
    countMap.set(Number(r.option_id), c);
    totalSelections += c;
  }

  const otherCountRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM poll_other_votes WHERE poll_id = ?')
    .get(poll.id) as { cnt: number };
  const otherCount = Number(otherCountRow?.cnt || 0);
  totalSelections += otherCount;

  const voterCountRow = db
    .prepare(
      `SELECT COUNT(DISTINCT voter_key) AS c FROM (
         SELECT voter_key FROM poll_votes WHERE poll_id = ?
         UNION
         SELECT voter_key FROM poll_other_votes WHERE poll_id = ?
       )`
    )
    .get(poll.id, poll.id) as { c: number };
  const totalVoters = Number(voterCountRow?.c || 0);

  let votedOptionIds: number[] = [];
  let votedOtherText: string | null = null;
  if (opts.voterKey) {
    const myRows = db
      .prepare('SELECT option_id FROM poll_votes WHERE poll_id = ? AND voter_key = ?')
      .all(poll.id, opts.voterKey) as Array<{ option_id: number }>;
    votedOptionIds = myRows.map((r) => Number(r.option_id));
    const myOther = db
      .prepare('SELECT other_text FROM poll_other_votes WHERE poll_id = ? AND voter_key = ?')
      .get(poll.id, opts.voterKey) as { other_text: string } | undefined;
    if (myOther) votedOtherText = myOther.other_text;
  }
  const hasVoted = votedOptionIds.length > 0 || votedOtherText !== null;
  const closed = isPollClosed(poll);
  const resultsVisible = Boolean(opts.includePrivateResults) || Boolean(poll.show_results_live) || closed;

  let otherResponses: Array<{ text: string; count: number; voters?: Array<{ email: string; name: string }> }> | undefined;
  if (opts.includePrivateResults) {
    const rawOthers = db
      .prepare(
        `SELECT other_text, voter_email, voter_name
         FROM poll_other_votes
         WHERE poll_id = ?
         ORDER BY created_at ASC, id ASC`
      )
      .all(poll.id) as Array<{ other_text: string; voter_email: string; voter_name: string }>;
    const grouped = new Map<
      string,
      { text: string; count: number; voters: Array<{ email: string; name: string }> }
    >();
    for (const r of rawOthers) {
      const clean = r.other_text.trim();
      const key = clean.toLowerCase();
      let entry = grouped.get(key);
      if (!entry) {
        entry = { text: clean, count: 0, voters: [] };
        grouped.set(key, entry);
      }
      entry.count += 1;
      if (r.voter_email || r.voter_name) {
        entry.voters.push({ email: r.voter_email, name: r.voter_name });
      }
    }
    otherResponses = Array.from(grouped.values())
      .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text))
      .map((g) => (g.voters.length > 0 ? g : { text: g.text, count: g.count }));
  }

  let linkedPostSlug = '';
  if (poll.linked_post_id) {
    const p = db.prepare('SELECT slug, status FROM posts WHERE id = ?').get(poll.linked_post_id) as
      | { slug: string; status: string }
      | undefined;
    if (p && (p.status === 'published' || opts.includePrivateResults)) {
      linkedPostSlug = p.slug;
    }
  }

  const ballotRow = db
    .prepare('SELECT COUNT(*) AS sent, SUM(CASE WHEN used_at != \'\' THEN 1 ELSE 0 END) AS used FROM poll_ballots WHERE poll_id = ?')
    .get(poll.id) as { sent: number; used: number | null };

  const denom = poll.allow_multiple ? Math.max(totalVoters, 1) : Math.max(totalSelections, 1);

  return {
    id: Number(poll.id),
    audience: poll.audience,
    title: poll.title,
    title_zh: poll.title_zh,
    description: poll.description,
    description_zh: poll.description_zh,
    allow_multiple: Boolean(poll.allow_multiple),
    allow_other: Boolean(poll.allow_other),
    show_results_live: Boolean(poll.show_results_live),
    anonymous_council: Boolean(poll.anonymous_council),
    is_active: Boolean(poll.is_active),
    is_closed: closed,
    manually_closed: Boolean(poll.is_closed),
    expires_at: poll.expires_at,
    linked_post_id: poll.linked_post_id ? Number(poll.linked_post_id) : null,
    linked_post_slug: linkedPostSlug,
    created_at: poll.created_at,
    updated_at: poll.updated_at,
    totalVoters,
    totalSelections,
    resultsVisible,
    hasVoted,
    votedOptionIds,
    votedOtherText,
    otherVotes: resultsVisible ? otherCount : null,
    otherPercent: resultsVisible ? (totalVoters > 0 ? Math.round((otherCount / denom) * 100) : 0) : null,
    ...(otherResponses !== undefined ? { otherResponses } : {}),
    ballotsSent: Number(ballotRow?.sent || 0),
    ballotsUsed: Number(ballotRow?.used || 0),
    ballotInfo: opts.ballotInfo ?? null,
    options: options.map((o) => {
      const votes = countMap.get(Number(o.id)) || 0;
      const percent = totalVoters > 0 ? Math.round((votes / denom) * 100) : 0;
      return {
        id: Number(o.id),
        label: o.label,
        label_zh: o.label_zh,
        sort_order: Number(o.sort_order),
        votes: resultsVisible ? votes : null,
        percent: resultsVisible ? percent : null,
      };
    }),
  };
}

function lookupBallot(db: DatabaseSync, pollId: number, rawToken: string): BallotRow | null {
  const clean = rawToken.trim();
  if (!clean || clean.length < 16) return null;
  const hash = sha256Hex(clean);
  const row = db
    .prepare('SELECT * FROM poll_ballots WHERE poll_id = ? AND token_hash = ?')
    .get(pollId, hash) as unknown as BallotRow | undefined;
  return row || null;
}

function resolvePublicVoterKey(req: Request, pollId: number, explicitToken?: string): string | null {
  const cookieKey = String(req.cookies?.[`poll_pv_${pollId}`] || '').trim();
  if (cookieKey) return cookieKey;
  const token = (explicitToken || String(req.headers['x-poll-voter'] || '')).trim();
  if (!token) return null;
  return `pub:${sha256Hex(`${pollId}:${token}`)}`;
}

export function createPublicPollsRouter(db: DatabaseSync): Router {
  const router = Router();

  // Active polls list for the Header Events & Notices Bell
  router.get('/polls', (req, res) => {
    const access = hasCouncilAccess(db, req);
    const audienceClause = access.authorized ? "audience IN ('public', 'council')" : "audience = 'public'";
    const rows = db
      .prepare(
        `SELECT * FROM polls
         WHERE is_active = 1 AND ${audienceClause}
         ORDER BY is_closed ASC, created_at DESC, id DESC`
      )
      .all() as unknown as PollRow[];

    const nowIso = new Date().toISOString();
    // Surface open polls (and recently closed polls within 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const visible = rows.filter((p) => {
      const closed = isPollClosed(p);
      if (!closed) return true;
      const refTime = p.expires_at && p.expires_at < nowIso ? p.expires_at : p.updated_at;
      return refTime >= sevenDaysAgo;
    });

    res.json({
      items: visible.map((p) => buildPollPayload(db, p)),
      councilAuthorized: access.authorized,
    });
  });

  // Single poll view (standalone /poll/:id or embedded [[poll:id]] inside a Post)
  router.get('/polls/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid poll ID' });
      return;
    }
    const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(id) as unknown as PollRow | undefined;
    const sessionUser = getSessionUser(db, req.cookies?.[SESSION_COOKIE_NAME] as string | undefined);
    const isAdmin = sessionUser?.role === 'admin';
    if (!poll || (!poll.is_active && !isAdmin)) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }

    const rawBallot = String(req.query.ballot || '').trim();
    const ballot = rawBallot ? lookupBallot(db, id, rawBallot) : null;
    const access = hasCouncilAccess(db, req);

    if (poll.audience === 'council' && !access.authorized && !ballot) {
      res.status(401).json({
        error: 'This private poll is restricted to authorized Council Committee members.',
        requiresCouncilAuth: true,
      });
      return;
    }

    let voterKey: string | null = null;
    if (ballot) {
      voterKey = `email:${ballot.email.toLowerCase()}`;
    } else if (poll.audience === 'council') {
      if (access.email) voterKey = `email:${access.email.toLowerCase()}`;
      else if (sessionUser) voterKey = `admin:${sessionUser.username.toLowerCase()}`;
    } else {
      voterKey = resolvePublicVoterKey(req, id);
    }

    res.json({
      poll: buildPollPayload(db, poll, {
        voterKey,
        includePrivateResults: isAdmin,
        ballotInfo: ballot
          ? { email: ballot.email, member_name: ballot.member_name, used: Boolean(ballot.used_at) }
          : null,
      }),
    });
  });

  // QR code SVG for sharing Public Polls in WeChat / WhatsApp / posters
  router.get('/polls/:id/qr.svg', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).send('Invalid poll ID');
      return;
    }
    const poll = db.prepare('SELECT id, audience, is_active FROM polls WHERE id = ?').get(id) as
      | { id: number; audience: string; is_active: number }
      | undefined;
    if (!poll || !poll.is_active || poll.audience !== 'public') {
      res.status(404).send('Poll QR unavailable');
      return;
    }
    const url = `${resolveRequestOrigin(req)}/poll/${poll.id}`;
    const svg = await QRCode.toString(url, {
      type: 'svg',
      margin: 2,
      width: 240,
      color: { dark: '#181715', light: '#FFFFFF' },
    });
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(svg);
  });

  // High-res PNG QR code (iPhone/Android "Save to Photos" & WeChat compatible)
  router.get('/polls/:id/qr.png', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).send('Invalid poll ID');
      return;
    }
    const poll = db.prepare('SELECT id, audience, is_active FROM polls WHERE id = ?').get(id) as
      | { id: number; audience: string; is_active: number }
      | undefined;
    if (!poll || !poll.is_active || poll.audience !== 'public') {
      res.status(404).send('Poll QR unavailable');
      return;
    }
    const url = `${resolveRequestOrigin(req)}/poll/${poll.id}`;
    const pngBuf = await QRCode.toBuffer(url, {
      type: 'png',
      margin: 3,
      width: 600,
      color: { dark: '#181715', light: '#FFFFFF' },
    });
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=300');
    if (req.query.download === '1') {
      const filePrefix = getBrandConfig(db).filePrefix;
      res.setHeader('Content-Disposition', `attachment; filename="${filePrefix}-poll-${poll.id}-qr.png"`);
    }
    res.send(pngBuf);
  });

  // Cast vote(s) via Web, Embedded Post, or 1-Click Email Ballot
  router.post('/polls/:id/vote', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid poll ID' });
      return;
    }
    const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(id) as unknown as PollRow | undefined;
    if (!poll || !poll.is_active) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }
    if (isPollClosed(poll)) {
      res.status(400).json({ error: 'This poll is closed and no longer accepting votes.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const rawIds = Array.isArray(body.option_ids) ? body.option_ids : [];
    const optionIds = Array.from(new Set(rawIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)));
    const otherText = String(body.other_text || '').trim().slice(0, 80);

    if (otherText && !poll.allow_other) {
      res.status(400).json({ error: 'Custom "Other" write-in responses are not enabled for this poll.' });
      return;
    }

    const totalPicked = optionIds.length + (otherText ? 1 : 0);
    if (totalPicked === 0) {
      res.status(400).json({ error: 'Please select at least one option.' });
      return;
    }
    if (!poll.allow_multiple && totalPicked > 1) {
      res.status(400).json({ error: 'Only one choice is allowed for this poll.' });
      return;
    }
    if (poll.allow_multiple && totalPicked > 2) {
      res.status(400).json({ error: 'You may select up to 2 choices for this poll.' });
      return;
    }

    const validOpts = new Set(
      (db.prepare('SELECT id FROM poll_options WHERE poll_id = ?').all(id) as Array<{ id: number }>).map((r) =>
        Number(r.id)
      )
    );
    if (optionIds.some((oid) => !validOpts.has(oid))) {
      res.status(400).json({ error: 'Invalid poll option selected.' });
      return;
    }

    const rawBallot = String(body.ballot || '').trim();
    const ballot = rawBallot ? lookupBallot(db, id, rawBallot) : null;
    if (rawBallot && !ballot) {
      res.status(403).json({ error: 'Invalid or expired email ballot link.' });
      return;
    }

    const sessionUser = getSessionUser(db, req.cookies?.[SESSION_COOKIE_NAME] as string | undefined);
    const access = hasCouncilAccess(db, req);
    let voterKey = '';
    let voterEmail = '';
    let voterName = '';
    let setPublicCookie = false;

    if (ballot) {
      voterKey = `email:${ballot.email.toLowerCase()}`;
      voterEmail = ballot.email.toLowerCase();
      voterName = ballot.member_name || '';
    } else if (poll.audience === 'council') {
      if (!access.authorized) {
        res.status(401).json({
          error: 'Council Portal authorization required to vote in this poll.',
          requiresCouncilAuth: true,
        });
        return;
      }
      if (access.email) {
        voterKey = `email:${access.email.toLowerCase()}`;
        voterEmail = access.email.toLowerCase();
        const cm = db
          .prepare('SELECT member_name FROM council_access_emails WHERE lower(email) = ?')
          .get(voterEmail) as { member_name?: string } | undefined;
        voterName = cm?.member_name || '';
      } else if (sessionUser) {
        voterKey = `admin:${sessionUser.username.toLowerCase()}`;
        voterEmail = `${sessionUser.username}@admin`;
        voterName = sessionUser.display_name || sessionUser.username;
      }
    } else {
      const existingCookie = String(req.cookies?.[`poll_pv_${id}`] || '').trim();
      if (existingCookie) {
        res.status(409).json({ error: 'You have already voted in this poll.' });
        return;
      }
      const clientToken = String(body.voter_token || '').trim() || crypto.randomBytes(16).toString('hex');
      voterKey = `pub:${sha256Hex(`${id}:${clientToken}`)}`;
      setPublicCookie = true;
    }

    const channelInput = String(body.channel || (ballot ? 'email' : 'web')).trim().toLowerCase();
    const channel: 'web' | 'email' | 'post' =
      channelInput === 'email' || channelInput === 'post' ? channelInput : 'web';

    const now = new Date().toISOString();
    const existingVote = db
      .prepare(
        `SELECT 1 FROM poll_votes WHERE poll_id = ? AND voter_key = ?
         UNION ALL
         SELECT 1 FROM poll_other_votes WHERE poll_id = ? AND voter_key = ?
         LIMIT 1`
      )
      .get(id, voterKey, id, voterKey);
    if (existingVote) {
      res.status(409).json({ error: 'You have already voted in this poll.' });
      return;
    }

    const storeEmail = poll.audience === 'council' && poll.anonymous_council ? '' : voterEmail;
    const storeName = poll.audience === 'council' && poll.anonymous_council ? '' : voterName;

    db.exec('BEGIN;');
    try {
      const insertStmt = db.prepare(
        `INSERT INTO poll_votes (poll_id, option_id, voter_key, voter_email, voter_name, channel, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const oid of optionIds) {
        insertStmt.run(id, oid, voterKey, storeEmail, storeName, channel, now);
      }
      if (otherText) {
        db.prepare(
          `INSERT INTO poll_other_votes (poll_id, voter_key, voter_email, voter_name, other_text, channel, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(id, voterKey, storeEmail, storeName, otherText, channel, now);
      }
      if (ballot) {
        db.prepare('UPDATE poll_ballots SET used_at = ? WHERE id = ?').run(now, ballot.id);
      } else if (voterEmail) {
        db.prepare('UPDATE poll_ballots SET used_at = ? WHERE poll_id = ? AND lower(email) = ? AND used_at = \'\'').run(
          now,
          id,
          voterEmail
        );
      }

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    if (setPublicCookie) {
      res.cookie(`poll_pv_${id}`, voterKey, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 365 * 24 * 60 * 60 * 1000,
      });
    }

    res.status(201).json({
      ok: true,
      poll: buildPollPayload(db, poll, {
        voterKey,
        includePrivateResults: sessionUser?.role === 'admin',
        ballotInfo: ballot ? { email: ballot.email, member_name: ballot.member_name, used: true } : null,
      }),
    });
  });

  return router;
}

export function createAdminPollsRouter(db: DatabaseSync, mediaDir: string): Router {
  const router = Router();

  router.get('/polls', (req: AuthedRequest, res) => {
    const isAdminRole = req.user?.role === 'admin';
    const audience = String(req.query.audience || '').trim();
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (!isAdminRole) {
      where.push("audience = 'public'");
    } else if (audience === 'public' || audience === 'council') {
      where.push('audience = ?');
      params.push(audience);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM polls ${whereSql} ORDER BY is_closed ASC, created_at DESC, id DESC`)
      .all(...params) as unknown as PollRow[];

    const mailCfg = getSafeMailSettings(db);
    const councilEmailCount = Number(
      (db.prepare('SELECT COUNT(*) AS c FROM council_access_emails WHERE is_active = 1').get() as { c: number })?.c || 0
    );
    const memberEmailCount = Number(
      (
        db
          .prepare("SELECT COUNT(DISTINCT lower(email)) AS c FROM member_registrations WHERE trim(email) != '' AND member_status = 'registered'")
          .get() as { c: number }
      )?.c || 0
    );

    res.json({
      items: rows.map((r) => buildPollPayload(db, r, { includePrivateResults: true })),
      mailConfigured: mailCfg.provider !== 'none',
      mailProvider: mailCfg.provider,
      councilEmailCount,
      memberEmailCount,
    });
  });

  router.post('/polls', (req: AuthedRequest, res) => {
    const isAdminRole = req.user?.role === 'admin';
    const body = (req.body || {}) as Record<string, unknown>;
    const title = String(body.title || '').trim().slice(0, 200);
    const titleZh = String(body.title_zh || '').trim().slice(0, 200);
    if (!title && !titleZh) {
      res.status(400).json({ error: 'Please provide an English or Chinese poll question.' });
      return;
    }

    const audience: 'public' | 'council' = body.audience === 'council' ? 'council' : 'public';
    if (audience === 'council' && !isAdminRole) {
      res.status(403).json({ error: 'Only administrators can create Council Only polls.' });
      return;
    }

    const rawOptions = Array.isArray(body.options) ? body.options : [];
    const options = rawOptions
      .map((o) => {
        const obj = (o || {}) as Record<string, unknown>;
        const label = String(obj.label || '').trim().slice(0, 160);
        const label_zh = String(obj.label_zh || '').trim().slice(0, 160);
        return { label: label || label_zh, label_zh };
      })
      .filter((o) => o.label);

    if (options.length < 2) {
      res.status(400).json({ error: 'Please provide at least 2 poll options.' });
      return;
    }

    const description = String(body.description || '').trim().slice(0, 1000);
    const descriptionZh = String(body.description_zh || '').trim().slice(0, 1000);
    const allowMultiple = body.allow_multiple ? 1 : 0;
    const allowOther = body.allow_other ? 1 : 0;
    const showResultsLive = body.show_results_live === false ? 0 : 1;
    const anonymousCouncil = body.anonymous_council ? 1 : 0;
    const isActive = body.is_active === false ? 0 : 1;
    const expiresAt = String(body.expires_at || '').trim();
    const now = new Date().toISOString();

    let pollId = 0;
    db.exec('BEGIN;');
    try {
      const info = db
        .prepare(
          `INSERT INTO polls
           (audience, title, title_zh, description, description_zh,
            allow_multiple, allow_other, show_results_live, anonymous_council,
            is_active, is_closed, expires_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
        )
        .run(
          audience,
          title || titleZh,
          titleZh,
          description,
          descriptionZh,
          allowMultiple,
          allowOther,
          showResultsLive,
          anonymousCouncil,
          isActive,
          expiresAt,
          now,
          now
        );
      pollId = Number(info.lastInsertRowid);
      const optStmt = db.prepare(
        'INSERT INTO poll_options (poll_id, label, label_zh, sort_order) VALUES (?, ?, ?, ?)'
      );
      options.forEach((opt, idx) => optStmt.run(pollId, opt.label, opt.label_zh, idx));

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const created = db.prepare('SELECT * FROM polls WHERE id = ?').get(pollId) as unknown as PollRow;
    logAudit(db, req, {
      action: 'poll.create',
      targetType: 'poll',
      targetLabel: `${created.title} (${created.audience})`,
    });
    res.status(201).json({ item: buildPollPayload(db, created, { includePrivateResults: true }) });
  });

  router.patch('/polls/:id', (req: AuthedRequest, res) => {
    const isAdminRole = req.user?.role === 'admin';
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM polls WHERE id = ?').get(id) as unknown as PollRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const audience: 'public' | 'council' =
      body.audience !== undefined ? (body.audience === 'council' ? 'council' : 'public') : existing.audience;
    if (!isAdminRole && (existing.audience === 'council' || audience === 'council')) {
      res.status(403).json({ error: 'Only administrators can modify Council Only polls.' });
      return;
    }

    const title = body.title !== undefined ? String(body.title).trim().slice(0, 200) : existing.title;
    const titleZh = body.title_zh !== undefined ? String(body.title_zh).trim().slice(0, 200) : existing.title_zh;
    if (!title && !titleZh) {
      res.status(400).json({ error: 'Please provide an English or Chinese poll question.' });
      return;
    }
    const description =
      body.description !== undefined ? String(body.description).trim().slice(0, 1000) : existing.description;
    const descriptionZh =
      body.description_zh !== undefined ? String(body.description_zh).trim().slice(0, 1000) : existing.description_zh;
    const allowMultiple =
      body.allow_multiple !== undefined ? (body.allow_multiple ? 1 : 0) : existing.allow_multiple;
    const allowOther =
      body.allow_other !== undefined ? (body.allow_other ? 1 : 0) : Number(existing.allow_other || 0);
    const showResultsLive =
      body.show_results_live !== undefined ? (body.show_results_live ? 1 : 0) : existing.show_results_live;
    const anonymousCouncil =
      body.anonymous_council !== undefined ? (body.anonymous_council ? 1 : 0) : existing.anonymous_council;
    const isActive = body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active;
    const isClosed = body.is_closed !== undefined ? (body.is_closed ? 1 : 0) : existing.is_closed;
    const expiresAt = body.expires_at !== undefined ? String(body.expires_at).trim() : existing.expires_at;
    const now = new Date().toISOString();

    db.exec('BEGIN;');
    try {
      db.prepare(
        `UPDATE polls
         SET audience = ?, title = ?, title_zh = ?, description = ?, description_zh = ?,
             allow_multiple = ?, allow_other = ?, show_results_live = ?, anonymous_council = ?,
             is_active = ?, is_closed = ?, expires_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        audience,
        title || titleZh,
        titleZh,
        description,
        descriptionZh,
        allowMultiple,
        allowOther,
        showResultsLive,
        anonymousCouncil,
        isActive,
        isClosed,
        expiresAt,
        now,
        id
      );

      if (Array.isArray(body.options)) {
        const cleaned = body.options
          .map((o) => {
            const obj = (o || {}) as Record<string, unknown>;
            const optId = Number(obj.id);
            const label = String(obj.label || '').trim().slice(0, 160);
            const label_zh = String(obj.label_zh || '').trim().slice(0, 160);
            return { id: Number.isInteger(optId) && optId > 0 ? optId : null, label: label || label_zh, label_zh };
          })
          .filter((o) => o.label);
        if (cleaned.length < 2) {
          throw new Error('Please keep at least 2 poll options.');
        }
        const existingOptIds = new Set(
          (db.prepare('SELECT id FROM poll_options WHERE poll_id = ?').all(id) as Array<{ id: number }>).map((r) =>
            Number(r.id)
          )
        );
        const keepIds = new Set<number>();
        const updStmt = db.prepare(
          'UPDATE poll_options SET label = ?, label_zh = ?, sort_order = ? WHERE id = ? AND poll_id = ?'
        );
        const insStmt = db.prepare(
          'INSERT INTO poll_options (poll_id, label, label_zh, sort_order) VALUES (?, ?, ?, ?)'
        );
        cleaned.forEach((opt, idx) => {
          if (opt.id && existingOptIds.has(opt.id)) {
            updStmt.run(opt.label, opt.label_zh, idx, opt.id, id);
            keepIds.add(opt.id);
          } else {
            const info = insStmt.run(id, opt.label, opt.label_zh, idx);
            keepIds.add(Number(info.lastInsertRowid));
          }
        });
        for (const oldId of existingOptIds) {
          if (!keepIds.has(oldId)) {
            db.prepare('DELETE FROM poll_options WHERE id = ? AND poll_id = ?').run(oldId, id);
          }
        }
      }

      if (existing.linked_post_id) {
        if (body.is_active !== undefined) {
          const nextPostStatus = isActive ? 'published' : 'archived';
          db.prepare('UPDATE posts SET status = ?, updated_at = ? WHERE id = ?').run(
            nextPostStatus,
            now,
            existing.linked_post_id
          );
        }
        const newMainTitle = title || titleZh;
        if (newMainTitle && newMainTitle !== existing.title) {
          const linkedPost = db
            .prepare('SELECT title FROM posts WHERE id = ?')
            .get(existing.linked_post_id) as { title: string } | undefined;
          const oldBi =
            existing.title_zh && existing.title_zh !== existing.title
              ? `${existing.title} · ${existing.title_zh}`
              : existing.title;
          if (linkedPost && (linkedPost.title === existing.title || linkedPost.title === oldBi)) {
            const nextPostTitle =
              linkedPost.title === oldBi && titleZh && titleZh !== newMainTitle
                ? `${newMainTitle} · ${titleZh}`
                : newMainTitle;
            db.prepare('UPDATE posts SET title = ?, updated_at = ? WHERE id = ?').run(
              nextPostTitle,
              now,
              existing.linked_post_id
            );
          }
        }
      }

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed' });
      return;
    }

    const updated = db.prepare('SELECT * FROM polls WHERE id = ?').get(id) as unknown as PollRow;
    logAudit(db, req, {
      action: 'poll.update',
      targetType: 'poll',
      targetLabel: `${updated.title} (${updated.is_closed ? 'closed' : 'open'})`,
    });
    res.json({ item: buildPollPayload(db, updated, { includePrivateResults: true }) });
  });

  router.delete('/polls/:id', (req: AuthedRequest, res) => {
    const isAdminRole = req.user?.role === 'admin';
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT audience, title, linked_post_id FROM polls WHERE id = ?').get(id) as
      | { audience: string; title: string; linked_post_id: number | null }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }
    if (!isAdminRole && existing.audience === 'council') {
      res.status(403).json({ error: 'Only administrators can delete Council Only polls.' });
      return;
    }
    db.exec('BEGIN;');
    try {
      db.prepare('DELETE FROM polls WHERE id = ?').run(id);
      if (existing.linked_post_id) {
        db.prepare('DELETE FROM posts WHERE id = ?').run(existing.linked_post_id);
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
    logAudit(db, req, {
      action: 'poll.delete',
      targetType: 'poll',
      targetLabel: existing.title,
    });
    res.json({ ok: true });
  });

  // 1-Click Create Live Post for a Public Poll (embeds [[poll:ID]] with live results & deadline countdown)
  router.post('/polls/:id/create-post', (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(id) as unknown as PollRow | undefined;
    if (!poll) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }
    if (poll.audience === 'council') {
      res.status(400).json({ error: 'Council Only polls cannot be published as public community posts.' });
      return;
    }

    if (poll.linked_post_id) {
      const existingPost = db
        .prepare('SELECT id, slug, title, status FROM posts WHERE id = ?')
        .get(poll.linked_post_id) as { id: number; slug: string; title: string; status: string } | undefined;
      if (existingPost) {
        res.json({ post: existingPost, alreadyExisted: true });
        return;
      }
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const customTitle = String(body.title || '').trim().slice(0, 220);
    const customIntro = String(body.intro || '').trim().slice(0, 2000);
    const rawImg = String(body.featured_image || '').trim();
    const featuredImage =
      rawImg.startsWith('/media/') || /^https?:\/\//i.test(rawImg) ? rawImg.slice(0, 500) : '';
    const isFeatured = body.is_featured ? 1 : 0;

    const postTitle = customTitle || poll.title || poll.title_zh;
    const baseSlug = `poll-${poll.id}-${poll.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40)}`.replace(/-+$/, '');
    let slug = baseSlug || `community-poll-${poll.id}`;
    const collision = db.prepare("SELECT id FROM posts WHERE type = 'post' AND slug = ?").get(slug);
    if (collision) slug = `${slug}-${Date.now().toString(36)}`;

    const introParts: string[] = [];
    if (customIntro) {
      for (const line of customIntro.split(/\r?\n+/).map((s) => s.trim()).filter(Boolean)) {
        introParts.push(`<p>${escapeHtml(line)}</p>`);
      }
    } else if (poll.description) {
      introParts.push(`<p>${escapeHtml(poll.description)}</p>`);
    } else {
      introParts.push('<p>Cast your vote below and follow live community poll results in real time.</p>');
    }
    introParts.push(`<p>[[poll:${poll.id}]]</p>`);
    const contentHtml = introParts.join('\n');
    const plainText = [postTitle, customIntro, poll.description].filter(Boolean).join('\n');
    const excerpt = (
      customIntro ||
      poll.description ||
      'Live community poll — cast your vote and view real-time results.'
    ).slice(0, 200);
    const now = new Date().toISOString();

    const brand = getBrandConfig(db);
    const info = db
      .prepare(
        `INSERT INTO posts
         (type, slug, title, excerpt, content_html, plain_text, status, featured_image, cover_image,
          author_name, published_at, updated_at, original_url, is_featured, reading_minutes)
         VALUES ('post', ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, '', ?, 1)`
      )
      .run(slug, postTitle, excerpt, contentHtml, plainText, featuredImage, featuredImage, brand.defaultAuthor, now, now, isFeatured);
    const postId = Number(info.lastInsertRowid);

    if (!featuredImage) {
      const coverUrl = writeEditorialCoverSvg(
        {
          postId,
          title: postTitle,
          excerpt,
          contentHtml,
          publishedAt: now,
          categoryLabel: 'COMMUNITY POLL',
        },
        mediaDir
      );
      db.prepare('UPDATE posts SET cover_image = ? WHERE id = ?').run(coverUrl, postId);
    }
    db.prepare('UPDATE polls SET linked_post_id = ?, updated_at = ? WHERE id = ?').run(postId, now, poll.id);

    logAudit(db, req, {
      action: 'poll.create_post',
      targetType: 'post',
      targetLabel: `Poll #${poll.id} → Post #${postId}`,
    });

    res.status(201).json({
      post: { id: postId, slug, title: postTitle, status: 'published' },
      alreadyExisted: false,
    });
  });

  // Send 1-Click Email Ballots (Council Access members, Registered Members, or Custom emails)
  router.post('/polls/:id/send-ballots', requireAdminRole, async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(id) as unknown as PollRow | undefined;
    if (!poll) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }
    if (isPollClosed(poll)) {
      res.status(400).json({ error: 'Cannot send email ballots for a closed poll.' });
      return;
    }

    const mailCfg = getSafeMailSettings(db);
    if (mailCfg.provider === 'none') {
      res.status(400).json({
        error:
          'Email sending is currently set to SQLite Only (None). Configure Resend or Google App Mail in Admin Panel → Messages first.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const target = String(body.target || (poll.audience === 'council' ? 'council' : 'custom')).trim();
    const recipients = new Map<string, string>(); // email -> member_name

    if (target === 'council') {
      const rows = db
        .prepare('SELECT email, member_name FROM council_access_emails WHERE is_active = 1')
        .all() as Array<{ email: string; member_name: string }>;
      for (const r of rows) {
        const em = String(r.email || '').trim().toLowerCase();
        if (em.includes('@')) recipients.set(em, String(r.member_name || '').trim());
      }
    } else if (target === 'members') {
      if (poll.audience === 'council') {
        res.status(400).json({ error: 'Council Only polls can only be emailed to Council Access members or custom addresses.' });
        return;
      }
      const rows = db
        .prepare("SELECT email, name FROM member_registrations WHERE trim(email) != '' AND member_status = 'registered'")
        .all() as Array<{ email: string; name: string }>;
      for (const r of rows) {
        const em = String(r.email || '').trim().toLowerCase();
        if (em.includes('@')) recipients.set(em, String(r.name || '').trim());
      }
    } else {
      const rawList = Array.isArray(body.customEmails)
        ? body.customEmails.map(String)
        : String(body.customEmails || '').split(/[\s,;]+/);
      for (const item of rawList) {
        const em = item.trim().toLowerCase();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
          recipients.set(em, '');
        }
      }
    }

    if (recipients.size === 0) {
      res.status(400).json({ error: 'No valid recipient email addresses found for the selected audience.' });
      return;
    }

    const options = db
      .prepare('SELECT * FROM poll_options WHERE poll_id = ? ORDER BY sort_order ASC, id ASC')
      .all(poll.id) as unknown as PollOptionRow[];
    const origin = resolveRequestOrigin(req);
    const now = new Date().toISOString();

    const upsertBallot = db.prepare(
      `INSERT INTO poll_ballots (poll_id, email, member_name, token_hash, sent_at, used_at)
       VALUES (?, ?, ?, ?, ?, '')
       ON CONFLICT(poll_id, email) DO UPDATE SET
         member_name = excluded.member_name,
         token_hash = excluded.token_hash,
         sent_at = excluded.sent_at`
    );

    let sent = 0;
    let skippedAlreadyVoted = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const [email, memberName] of recipients.entries()) {
      const alreadyVoted = db
        .prepare('SELECT id FROM poll_votes WHERE poll_id = ? AND voter_key = ? LIMIT 1')
        .get(poll.id, `email:${email}`);
      if (alreadyVoted) {
        skippedAlreadyVoted += 1;
        continue;
      }

      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = sha256Hex(rawToken);
      upsertBallot.run(poll.id, email, memberName, tokenHash, now);

      const pollUrl = `${origin}/poll/${poll.id}?ballot=${encodeURIComponent(rawToken)}`;
      const deadlineLine = poll.expires_at ? `Deadline / 截止时间: ${new Date(poll.expires_at).toLocaleString('en-CA')}` : '';

      const optionButtonsHtml = options
        .map((opt) => {
          const pickUrl = `${pollUrl}&pick=${opt.id}`;
          const lbl = opt.label_zh && opt.label_zh !== opt.label ? `${opt.label} / ${opt.label_zh}` : opt.label;
          return `<div style="margin: 8px 0;">
            <a href="${pickUrl}" style="display: inline-block; background: #FAF8F5; color: #181715; border: 1px solid #D8D1C6; border-radius: 10px; padding: 10px 16px; text-decoration: none; font-weight: 600; font-size: 14px;">
              &#9745; ${escapeHtml(lbl)}
            </a>
          </div>`;
        })
        .join('');

      const optionTextLines = options
        .map((opt, idx) => `${idx + 1}. ${opt.label}${opt.label_zh ? ` (${opt.label_zh})` : ''}: ${pollUrl}&pick=${opt.id}`)
        .join('\n');

      const brand = getBrandConfig(db);
      const subjectPrefix = poll.audience === 'council' ? `[${brand.shortName} Council Ballot]` : `[${brand.shortName} Community Poll]`;
      const subject = `${subjectPrefix} ${poll.title}${poll.title_zh ? ` · ${poll.title_zh}` : ''}`;

      const html = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181715; max-width: 600px; margin: 0 auto;">
          <div style="border-bottom: 2px solid #C42026; padding-bottom: 10px; margin-bottom: 16px;">
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #C42026;">
              ${escapeHtml(brand.siteName)}${brand.siteNameZh ? ` · ${escapeHtml(brand.siteNameZh)}` : ''} ${poll.audience === 'council' ? '· Council Only' : ''}
            </div>
            <h2 style="margin: 6px 0 0; font-size: 20px; color: #181715;">${escapeHtml(poll.title)}</h2>
            ${poll.title_zh ? `<div style="margin-top: 4px; font-size: 16px; color: #4A4640;">${escapeHtml(poll.title_zh)}</div>` : ''}
          </div>
          ${memberName ? `<p style="font-size: 14px;">Hi ${escapeHtml(memberName)},</p>` : ''}
          ${poll.description ? `<p style="font-size: 14px; line-height: 1.6; color: #4A4640;">${escapeHtml(poll.description)}</p>` : ''}
          ${poll.description_zh ? `<p style="font-size: 14px; line-height: 1.6; color: #4A4640;">${escapeHtml(poll.description_zh)}</p>` : ''}
          ${deadlineLine ? `<p style="font-size: 12px; color: #B41E24; font-weight: 600;">${escapeHtml(deadlineLine)}</p>` : ''}
          <p style="font-size: 13px; color: #5E5952; margin-top: 16px;">
            <strong>Click an option below to cast your ballot</strong> (opens your private 1-tap confirmation page):
          </p>
          <div style="margin: 12px 0 20px;">${optionButtonsHtml}</div>
          <p style="font-size: 12px; color: #6B655D;">
            Or open the full poll directly: <a href="${pollUrl}" style="color: #C42026;">${pollUrl}</a><br/>
            This personal ballot link is bound to <strong>${escapeHtml(email)}</strong> — please do not forward it.
          </p>
        </div>
      `;

      const text = [
        `${brand.siteName} · ${poll.title}${poll.title_zh ? ` (${poll.title_zh})` : ''}`,
        deadlineLine,
        '',
        poll.description,
        poll.description_zh,
        '',
        'Click an option link to cast your ballot:',
        optionTextLines,
        '',
        `Full poll link: ${pollUrl}`,
      ]
        .filter((l) => l !== undefined)
        .join('\n');

      try {
        await sendMailViaConfiguredProvider(db, { to: email, subject, text, html });
        sent += 1;
      } catch (err) {
        failed += 1;
        errors.push(`${email}: ${err instanceof Error ? err.message : 'Send failed'}`);
      }
    }

    logAudit(db, req, {
      action: 'poll.send_ballots',
      targetType: 'poll',
      targetLabel: `Poll #${poll.id} → ${sent} sent (${target})`,
    });

    res.json({
      ok: true,
      sent,
      skippedAlreadyVoted,
      failed,
      totalRecipients: recipients.size,
      errors: errors.slice(0, 10),
    });
  });

  // List active Council Access or Registered Members with ballot/participation status (preserves vote secrecy)
  router.get('/polls/:id/council-ballots', requireAdminRole, (req, res) => {
    const id = Number(req.params.id);
    const poll = db.prepare('SELECT id, audience FROM polls WHERE id = ?').get(id) as
      | { id: number; audience: string }
      | undefined;
    if (!poll) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }

    const group = String(req.query.group || 'council').trim().toLowerCase();
    const q = String(req.query.q || '').trim().toLowerCase();
    if (group === 'members' && poll.audience === 'council') {
      res.status(400).json({ error: 'Council-Only polls are restricted to Council Access members.' });
      return;
    }

    const ballotRows = db
      .prepare('SELECT lower(email) AS email, sent_at, used_at FROM poll_ballots WHERE poll_id = ?')
      .all(id) as Array<{ email: string; sent_at: string; used_at: string }>;
    const ballotMap = new Map(ballotRows.map((b) => [b.email, b]));

    const votedRows = db
      .prepare("SELECT DISTINCT voter_key FROM poll_votes WHERE poll_id = ? AND voter_key LIKE 'email:%'")
      .all(id) as Array<{ voter_key: string }>;
    const votedEmails = new Set(votedRows.map((r) => r.voter_key.slice('email:'.length)));

    if (group === 'members') {
      const where: string[] = [
        "member_status = 'registered'",
        "(trim(email) != '' OR trim(wechat_id) != '' OR trim(whatsapp_id) != '' OR trim(phone) != '')",
      ];
      const params: string[] = [];
      if (q) {
        const like = `%${q}%`;
        where.push(
          '(lower(name) LIKE ? OR lower(email) LIKE ? OR lower(wechat_id) LIKE ? OR lower(whatsapp_id) LIKE ? OR lower(membership_id) LIKE ?)'
        );
        params.push(like, like, like, like, like);
      }
      const rows = db
        .prepare(
          `SELECT id, membership_id, name, email, phone, wechat_id, whatsapp_id
           FROM member_registrations
           WHERE ${where.join(' AND ')}
           ORDER BY name ASC, id ASC
           LIMIT 200`
        )
        .all(...params) as Array<{
        id: number;
        membership_id: string;
        name: string;
        email: string;
        phone: string;
        wechat_id: string;
        whatsapp_id: string;
      }>;

      res.json({
        items: rows.map((r) => {
          const realEmail = String(r.email || '').trim().toLowerCase();
          const ballotKey = realEmail || `reg#${r.id}@member.local`;
          const b = ballotMap.get(ballotKey);
          return {
            id: Number(r.id),
            member_id: Number(r.id),
            membership_id: r.membership_id || '',
            email: realEmail,
            member_name: r.name || '',
            wechat_id: r.wechat_id || '',
            whatsapp_id: r.whatsapp_id || r.phone || '',
            hasVoted: votedEmails.has(ballotKey) || Boolean(b?.used_at),
            ballotSentAt: b?.sent_at || '',
          };
        }),
      });
      return;
    }

    const members = db
      .prepare('SELECT id, email, member_name FROM council_access_emails WHERE is_active = 1 ORDER BY member_name ASC, email ASC')
      .all() as Array<{ id: number; email: string; member_name: string }>;

    const filtered = q
      ? members.filter(
          (m) => m.email.toLowerCase().includes(q) || String(m.member_name || '').toLowerCase().includes(q)
        )
      : members;

    res.json({
      items: filtered.map((m) => {
        const em = m.email.trim().toLowerCase();
        const b = ballotMap.get(em);
        return {
          id: Number(m.id),
          email: em,
          member_name: m.member_name || '',
          hasVoted: votedEmails.has(em) || Boolean(b?.used_at),
          ballotSentAt: b?.sent_at || '',
        };
      }),
    });
  });

  // Mint a personal 1-click ballot link for WeChat / WhatsApp DM (works even without SMTP/Resend!)
  router.post('/polls/:id/ballot-link', requireAdminRole, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(id) as unknown as PollRow | undefined;
    if (!poll) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }
    if (isPollClosed(poll)) {
      res.status(400).json({ error: 'Cannot create ballot links for a closed poll.' });
      return;
    }
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const memberId = Number(req.body?.member_id || 0);
    let memberName = String(req.body?.member_name || '').trim().slice(0, 120);
    let whatsappDigits = String(req.body?.whatsapp_id || '').replace(/[^0-9]/g, '');
    let ballotKey = '';

    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      ballotKey = rawEmail;
    } else if (Number.isInteger(memberId) && memberId > 0) {
      if (poll.audience === 'council') {
        res.status(400).json({ error: 'Council-Only polls require a valid Council member email.' });
        return;
      }
      const reg = db
        .prepare('SELECT id, name, email, whatsapp_id, phone FROM member_registrations WHERE id = ?')
        .get(memberId) as
        | { id: number; name: string; email: string; whatsapp_id: string; phone: string }
        | undefined;
      if (!reg) {
        res.status(404).json({ error: 'Registered member not found.' });
        return;
      }
      const regEmail = String(reg.email || '').trim().toLowerCase();
      ballotKey = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail) ? regEmail : `reg#${reg.id}@member.local`;
      if (!memberName) memberName = reg.name || '';
      if (!whatsappDigits) whatsappDigits = String(reg.whatsapp_id || reg.phone || '').replace(/[^0-9]/g, '');
    } else {
      res.status(400).json({ error: 'Please provide a valid recipient email address or registered member.' });
      return;
    }

    const alreadyVoted = db
      .prepare('SELECT id FROM poll_votes WHERE poll_id = ? AND voter_key = ? LIMIT 1')
      .get(poll.id, `email:${ballotKey}`);
    if (alreadyVoted) {
      res.status(409).json({ error: 'This member has already voted in this poll.' });
      return;
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = sha256Hex(rawToken);
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO poll_ballots (poll_id, email, member_name, token_hash, sent_at, used_at)
       VALUES (?, ?, ?, ?, ?, '')
       ON CONFLICT(poll_id, email) DO UPDATE SET
         member_name = COALESCE(NULLIF(excluded.member_name, ''), poll_ballots.member_name),
         token_hash = excluded.token_hash,
         sent_at = excluded.sent_at`
    ).run(poll.id, ballotKey, memberName, tokenHash, now);

    const origin = resolveRequestOrigin(req);
    const ballotUrl = `${origin}/poll/${poll.id}?ballot=${encodeURIComponent(rawToken)}`;
    const titleLine = poll.title_zh && poll.title_zh !== poll.title ? `${poll.title} / ${poll.title_zh}` : poll.title;
    const deadlinePart = poll.expires_at
      ? `\nDeadline / 截止: ${new Date(poll.expires_at).toLocaleString('en-CA')}`
      : '';
    const greeting = memberName ? `Hi ${memberName}, ` : '';
    const brand = getBrandConfig(db);
    const prefix = poll.audience === 'council' ? '【理事会内部投票 · Council Ballot】' : `【社区投票 · ${brand.shortName} Poll】`;
    const shareMessage = `${prefix}\n${titleLine}${deadlinePart}\n\n${greeting}Tap your personal 1-click ballot link (do not forward / 个人专属链接请勿转发):\n${ballotUrl}`;
    const waBase = whatsappDigits.length >= 7 ? `https://wa.me/${whatsappDigits}` : 'https://wa.me/';
    const whatsappUrl = `${waBase}?text=${encodeURIComponent(shareMessage)}`;

    logAudit(db, req, {
      action: 'poll.ballot_link',
      targetType: 'poll',
      targetLabel: `Poll #${poll.id} → ${ballotKey} (WeChat/WhatsApp)`,
    });

    res.json({ ok: true, email: ballotKey, ballotUrl, shareMessage, whatsappUrl });
  });

  // Promote a popular "Other" write-in response into an official poll option and migrate its votes
  router.post('/polls/:id/promote-other', (req: AuthedRequest, res) => {
    const isAdminRole = req.user?.role === 'admin';
    const id = Number(req.params.id);
    const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(id) as unknown as PollRow | undefined;
    if (!poll) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }
    if (!isAdminRole && poll.audience === 'council') {
      res.status(403).json({ error: 'Only administrators can modify Council Only polls.' });
      return;
    }
    const text = String(req.body?.text || '').trim().slice(0, 160);
    const labelZh = String(req.body?.label_zh || '').trim().slice(0, 160);
    if (!text) {
      res.status(400).json({ error: 'Write-in text is required.' });
      return;
    }

    const now = new Date().toISOString();
    db.exec('BEGIN;');
    try {
      const existingOpt = db
        .prepare('SELECT id FROM poll_options WHERE poll_id = ? AND lower(trim(label)) = lower(?)')
        .get(id, text) as { id: number } | undefined;

      let optionId: number;
      if (existingOpt) {
        optionId = Number(existingOpt.id);
      } else {
        const maxRow = db
          .prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM poll_options WHERE poll_id = ?')
          .get(id) as { m: number };
        const info = db
          .prepare('INSERT INTO poll_options (poll_id, label, label_zh, sort_order) VALUES (?, ?, ?, ?)')
          .run(id, text, labelZh, Number(maxRow?.m ?? -1) + 1);
        optionId = Number(info.lastInsertRowid);
      }

      const matchingOthers = db
        .prepare(
          'SELECT id, voter_key, voter_email, voter_name, channel, created_at FROM poll_other_votes WHERE poll_id = ? AND lower(trim(other_text)) = lower(?)'
        )
        .all(id, text) as Array<{
        id: number;
        voter_key: string;
        voter_email: string;
        voter_name: string;
        channel: string;
        created_at: string;
      }>;

      const insVote = db.prepare(
        `INSERT OR IGNORE INTO poll_votes (poll_id, option_id, voter_key, voter_email, voter_name, channel, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      const delOther = db.prepare('DELETE FROM poll_other_votes WHERE id = ?');
      for (const m of matchingOthers) {
        insVote.run(id, optionId, m.voter_key, m.voter_email, m.voter_name, m.channel, m.created_at);
        delOther.run(m.id);
      }
      db.prepare('UPDATE polls SET updated_at = ? WHERE id = ?').run(now, id);

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const updated = db.prepare('SELECT * FROM polls WHERE id = ?').get(id) as unknown as PollRow;
    logAudit(db, req, {
      action: 'poll.promote_other',
      targetType: 'poll',
      targetLabel: `Poll #${id}: promoted "${text}"`,
    });
    res.json({ item: buildPollPayload(db, updated, { includePrivateResults: true }) });
  });

  // Export Poll Results CSV
  router.get('/polls/:id/results.csv', requireAdminRole, (req, res) => {
    const id = Number(req.params.id);
    const poll = db.prepare('SELECT * FROM polls WHERE id = ?').get(id) as unknown as PollRow | undefined;
    if (!poll) {
      res.status(404).json({ error: 'Poll not found' });
      return;
    }
    const payload = buildPollPayload(db, poll, { includePrivateResults: true });
    const lines: string[] = [
      ['Option (EN)', 'Option (ZH)', 'Votes', 'Percent'].map(csvCell).join(','),
      ...payload.options.map((o) => [o.label, o.label_zh, o.votes ?? 0, `${o.percent ?? 0}%`].map(csvCell).join(',')),
    ];

    if (payload.allow_other || (payload.otherVotes ?? 0) > 0) {
      lines.push(['Other (Write-in)', '其他（自定义）', payload.otherVotes ?? 0, `${payload.otherPercent ?? 0}%`].map(csvCell).join(','));
    }

    if (payload.otherResponses && payload.otherResponses.length > 0) {
      lines.push('');
      lines.push(['Write-in Response', 'Count'].map(csvCell).join(','));
      for (const w of payload.otherResponses) {
        lines.push([w.text, w.count].map(csvCell).join(','));
      }
    }

    if (poll.audience === 'council' && !poll.anonymous_council) {
      const voteRows = db
        .prepare(
          `SELECT pv.voter_email, pv.voter_name, po.label AS option_label, pv.channel, pv.created_at
           FROM poll_votes pv
           JOIN poll_options po ON po.id = pv.option_id
           WHERE pv.poll_id = ?
           ORDER BY pv.created_at ASC`
        )
        .all(id) as Array<{
        voter_email: string;
        voter_name: string;
        option_label: string;
        channel: string;
        created_at: string;
      }>;
      lines.push('');
      lines.push(['Voter Email', 'Voter Name', 'Selection', 'Channel', 'Voted At'].map(csvCell).join(','));
      for (const v of voteRows) {
        lines.push([v.voter_email, v.voter_name, v.option_label, v.channel, v.created_at].map(csvCell).join(','));
      }
    }

    logAudit(db, req, {
      action: 'poll.export_csv',
      targetType: 'poll',
      targetLabel: `Poll #${id} (${payload.totalVoters} voters)`,
    });
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filePrefix = getBrandConfig(db).filePrefix;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filePrefix}-poll-${id}-results-${dateStamp}.csv"`);
    res.send('\uFEFF' + lines.join('\r\n'));
  });

  return router;
}
