import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireAdminRole, type AuthedRequest } from '../auth.js';
import { logAudit } from '../audit.js';
import { getBrandConfig } from '../brand.js';
import { sendMailViaConfiguredProvider } from '../mailer.js';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function resolveOrigin(req: Request): string {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || req.protocol || 'http';
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '127.0.0.1:16010')
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function ensureMemberUnsubscribeToken(db: DatabaseSync, memberId: number, current?: string | null): string {
  if (current && current.trim().length >= 16) return current.trim();
  const tok = crypto.randomBytes(20).toString('hex');
  db.prepare('UPDATE member_registrations SET unsubscribe_token = ? WHERE id = ?').run(tok, memberId);
  return tok;
}

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface VerifiedMemberRow {
  id: number;
  membership_id: string;
  name: string;
  email: string;
  phone: string;
  wechat_id: string;
  whatsapp_id: string;
  hometown: string;
  address: string;
  payment_status: string;
  member_status: string;
  tier: number;
  membership_expires_at: string;
  email_opt_out: number;
  registered_at: string;
  expires_at: string;
}

function lookupMemberByUpdateToken(db: DatabaseSync, rawToken: string): VerifiedMemberRow | null {
  if (!rawToken.trim()) return null;
  const nowIso = new Date().toISOString();
  const row = db
    .prepare(
      `SELECT m.id, m.membership_id, m.name, m.email, m.phone, m.wechat_id, m.whatsapp_id, m.hometown, m.address,
              m.payment_status, m.member_status, m.tier, m.membership_expires_at,
              COALESCE(m.email_opt_out, 0) AS email_opt_out, m.registered_at, t.expires_at
       FROM member_update_tokens t
       JOIN member_registrations m ON m.id = t.member_id
       WHERE t.token_hash = ? AND t.expires_at > ?`
    )
    .get(hashToken(rawToken.trim()), nowIso) as VerifiedMemberRow | undefined;
  return row || null;
}

export function createPublicMemberPortalRouter(db: DatabaseSync): Router {
  const router = Router();

  // Member Self-Service Overview (profile + receipts + event RSVPs + digital card QR)
  router.get('/member-portal/overview', (req, res) => {
    const rawToken = String(req.query.token || '').trim();
    const member = lookupMemberByUpdateToken(db, rawToken);
    if (!member) {
      res.status(401).json({ error: 'Invalid or expired verification token. Please verify your identity again.' });
      return;
    }

    const emailLower = (member.email || '').trim().toLowerCase();
    const receipts = db
      .prepare(
        `SELECT id, receipt_number, kind, provider, status, amount_cents, currency,
                payer_name, payer_email, event_id, notes, paid_at, created_at
         FROM payment_transactions
         WHERE member_id = ? OR (? != '' AND lower(payer_email) = ?)
         ORDER BY paid_at DESC, id DESC`
      )
      .all(member.id, emailLower, emailLower);

    const phoneDigits = (member.phone || '').replace(/\D+/g, '');
    const rsvps = db
      .prepare(
        `SELECT r.id, r.announcement_id, r.name, r.guests, r.status, r.checked_in_at,
                r.payment_status, r.amount_cents, r.receipt_number, r.created_at,
                a.title AS event_title, a.title_zh AS event_title_zh,
                a.event_date, a.venue, a.venue_address
         FROM event_rsvps r
         JOIN announcements a ON a.id = r.announcement_id
         WHERE (? != '' AND lower(r.email) = ?)
            OR (? != '' AND replace(replace(replace(replace(r.phone, '-', ''), ' ', ''), '(', ''), ')', '') LIKE '%' || ?)
         ORDER BY r.created_at DESC, r.id DESC
         LIMIT 50`
      )
      .all(emailLower, emailLower, phoneDigits, phoneDigits);

    res.json({
      member: {
        id: Number(member.id),
        membership_id: member.membership_id || '',
        name: member.name,
        email: member.email || '',
        phone: member.phone || '',
        wechat_id: member.wechat_id || '',
        whatsapp_id: member.whatsapp_id || '',
        hometown: member.hometown || '',
        address: member.address || '',
        payment_status: member.payment_status,
        member_status: member.member_status,
        tier: Number(member.tier || 2),
        membership_expires_at: member.membership_expires_at || '',
        email_opt_out: Boolean(member.email_opt_out),
        registered_at: member.registered_at,
      },
      receipts,
      rsvps,
      cardQrUrl: `/api/public/registrations/card-qr.png?token=${encodeURIComponent(rawToken)}`,
    });
  });

  // Update newsletter preference from Member Self-Service Portal
  router.patch('/member-portal/preferences', (req, res) => {
    const body = (req.body || {}) as { token?: string; email_opt_out?: boolean };
    const member = lookupMemberByUpdateToken(db, String(body.token || ''));
    if (!member) {
      res.status(401).json({ error: 'Invalid or expired verification token.' });
      return;
    }
    const optOut = body.email_opt_out ? 1 : 0;
    db.prepare('UPDATE member_registrations SET email_opt_out = ? WHERE id = ?').run(optOut, member.id);
    res.json({ ok: true, email_opt_out: Boolean(optOut) });
  });

  // 1-Click Newsletter Unsubscribe / Resubscribe HTML page
  router.get('/newsletter/unsubscribe', (req, res) => {
    const tok = String(req.query.token || '').trim();
    const resub = req.query.resubscribe === '1';
    const brand = getBrandConfig(db);
    const primary = '#C42026';

    const row = tok
      ? (db
          .prepare('SELECT id, name, email FROM member_registrations WHERE unsubscribe_token = ?')
          .get(tok) as { id: number; name: string; email: string } | undefined)
      : undefined;

    if (!row) {
      res.status(404).send('Invalid unsubscribe link.');
      return;
    }

    db.prepare('UPDATE member_registrations SET email_opt_out = ? WHERE id = ?').run(resub ? 0 : 1, row.id);
    const toggleHref = `/api/public/newsletter/unsubscribe?token=${encodeURIComponent(tok)}${resub ? '' : '&resubscribe=1'}`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Email Preferences — ${escapeHtml(brand.siteName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #F6F5F2; color: #181715; margin: 0; padding: 48px 16px; }
    .box { max-width: 480px; margin: 0 auto; background: #fff; border: 1px solid #E5E0D8; border-radius: 16px; padding: 32px; text-align: center; }
    h1 { margin: 0 0 10px; font-size: 22px; }
    p { font-size: 14px; color: #5E5952; line-height: 1.6; }
    a.btn { display: inline-block; margin-top: 18px; background: ${primary}; color: #fff; text-decoration: none; padding: 10px 18px; border-radius: 10px; font-size: 13px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="box">
    <h1>${resub ? 'You are re-subscribed' : 'You have been unsubscribed'}</h1>
    <p>${
      resub
        ? `Hello ${escapeHtml(row.name)}, ${escapeHtml(row.email)} will receive community newsletters from ${escapeHtml(brand.siteName)} again.`
        : `Hello ${escapeHtml(row.name)}, ${escapeHtml(row.email)} has been removed from ${escapeHtml(brand.siteName)} newsletter broadcasts.`
    }</p>
    <a class="btn" href="${toggleHref}">${resub ? 'Unsubscribe Again' : 'Re-subscribe'}</a>
  </div>
</body>
</html>`);
  });

  return router;
}

type AudienceSegment = 'all_members' | 'tier1' | 'tier2' | 'expiring' | 'guests' | 'council';

interface RecipientEntry {
  email: string;
  name: string;
  memberId?: number;
  unsubscribeToken?: string;
}

function resolveSegmentRecipients(db: DatabaseSync, audience: AudienceSegment): RecipientEntry[] {
  const seen = new Set<string>();
  const out: RecipientEntry[] = [];
  const pushUnique = (entry: RecipientEntry) => {
    const key = entry.email.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({ ...entry, email: entry.email.trim() });
  };

  if (audience === 'guests') {
    const rows = db
      .prepare("SELECT name, email FROM guests WHERE trim(email) != '' ORDER BY id DESC")
      .all() as Array<{ name: string; email: string }>;
    for (const r of rows) pushUnique({ name: r.name, email: r.email });
    return out;
  }

  if (audience === 'council') {
    const rows = db
      .prepare("SELECT member_name, email FROM council_access_emails WHERE is_active = 1 AND trim(email) != ''")
      .all() as Array<{ member_name: string; email: string }>;
    for (const r of rows) pushUnique({ name: r.member_name || 'Council Member', email: r.email });
    return out;
  }

  const baseWhere = ["member_status != 'observer'", "trim(email) != ''", 'COALESCE(email_opt_out, 0) = 0'];
  const params: Array<string | number> = [];

  if (audience === 'tier1') {
    baseWhere.push('tier = 1');
  } else if (audience === 'tier2') {
    baseWhere.push('tier = 2');
  } else if (audience === 'expiring') {
    const soon = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    baseWhere.push("(membership_expires_at = '' OR membership_expires_at <= ?)");
    params.push(soon);
  }

  const rows = db
    .prepare(
      `SELECT id, name, email, unsubscribe_token
       FROM member_registrations
       WHERE ${baseWhere.join(' AND ')}
       ORDER BY id DESC`
    )
    .all(...params) as Array<{ id: number; name: string; email: string; unsubscribe_token: string }>;

  for (const r of rows) {
    const tok = ensureMemberUnsubscribeToken(db, r.id, r.unsubscribe_token);
    pushUnique({ name: r.name, email: r.email, memberId: r.id, unsubscribeToken: tok });
  }
  return out;
}

export function createAdminNewslettersRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/newsletters', requireAdminRole, (_req, res) => {
    const items = db
      .prepare('SELECT * FROM newsletter_campaigns ORDER BY created_at DESC, id DESC LIMIT 50')
      .all();

    const segments: AudienceSegment[] = ['all_members', 'tier1', 'tier2', 'expiring', 'guests', 'council'];
    const audienceCounts: Record<string, number> = {};
    for (const seg of segments) {
      audienceCounts[seg] = resolveSegmentRecipients(db, seg).length;
    }

    const optedOutCount = Number(
      (
        db
          .prepare('SELECT COUNT(*) AS c FROM member_registrations WHERE COALESCE(email_opt_out, 0) = 1')
          .get() as { c: number }
      ).c
    );

    res.json({ items, audienceCounts, optedOutCount });
  });

  router.post('/newsletters/send', requireAdminRole, async (req: AuthedRequest, res) => {
    const body = (req.body || {}) as { subject?: string; body_text?: string; audience?: string };
    const subject = String(body.subject || '').trim().slice(0, 200);
    const bodyText = String(body.body_text || '').trim().slice(0, 15000);
    const allowed: AudienceSegment[] = ['all_members', 'tier1', 'tier2', 'expiring', 'guests', 'council'];
    const audience: AudienceSegment = allowed.includes(body.audience as AudienceSegment)
      ? (body.audience as AudienceSegment)
      : 'all_members';

    if (!subject || !bodyText) {
      res.status(400).json({ error: 'Subject and message body are required.' });
      return;
    }

    const recipients = resolveSegmentRecipients(db, audience);
    const brand = getBrandConfig(db);
    const primary = '#C42026';
    const origin = resolveOrigin(req);

    let sentCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    for (const rec of recipients) {
      const unsubUrl = rec.unsubscribeToken
        ? `${origin}/api/public/newsletter/unsubscribe?token=${encodeURIComponent(rec.unsubscribeToken)}`
        : '';
      const plain = [
        `Hello ${rec.name || 'Community Member'},`,
        '',
        bodyText,
        '',
        `— ${brand.siteName} (${origin})`,
        ...(unsubUrl ? [`Unsubscribe: ${unsubUrl}`] : []),
      ].join('\n');

      const htmlParagraphs = bodyText
        .split(/\r?\n/)
        .map((line) => (line.trim() ? `<p style="margin:0 0 10px;">${escapeHtml(line)}</p>` : '<br/>'))
        .join('');

      const html = `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;color:#181715;">
          <div style="background:${primary};color:#fff;padding:20px 24px;border-radius:12px 12px 0 0;">
            <h2 style="margin:0;font-size:18px;">${escapeHtml(brand.siteName)}</h2>
          </div>
          <div style="background:#fff;border:1px solid #E5E0D8;border-top:none;padding:24px;border-radius:0 0 12px 12px;line-height:1.6;font-size:14px;">
            <p style="margin:0 0 14px;">Hello ${escapeHtml(rec.name || 'Community Member')},</p>
            ${htmlParagraphs}
            <hr style="border:none;border-top:1px solid #EFEBE4;margin:20px 0;" />
            <p style="font-size:12px;color:#7B746B;margin:0;">
              Sent by <a href="${origin}" style="color:${primary};">${escapeHtml(brand.siteName)}</a>
              ${unsubUrl ? ` · <a href="${unsubUrl}" style="color:#7B746B;">Unsubscribe</a>` : ''}
            </p>
          </div>
        </div>
      `;

      try {
        const result = await sendMailViaConfiguredProvider(db, {
          to: rec.email,
          replyTo: brand.contactEmail,
          subject,
          text: plain,
          html,
        });
        if (result.sent) {
          sentCount += 1;
        } else {
          skippedCount += 1;
        }
      } catch (err) {
        errorCount += 1;
        if (errors.length < 10) {
          errors.push(`${rec.email}: ${err instanceof Error ? err.message : 'send failed'}`);
        }
      }
    }

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO newsletter_campaigns
         (subject, body_text, audience, status, recipient_count, sent_count, skipped_count, error_count, created_by, sent_at, created_at)
         VALUES (?, ?, ?, 'sent', ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        subject,
        bodyText,
        audience,
        recipients.length,
        sentCount,
        skippedCount,
        errorCount,
        req.user?.username || 'admin',
        now,
        now
      );

    const campaign = db.prepare('SELECT * FROM newsletter_campaigns WHERE id = ?').get(Number(info.lastInsertRowid));
    logAudit(db, req, {
      action: 'newsletter.send',
      targetType: 'newsletter',
      targetLabel: `${subject} (${audience}, ${recipients.length} targets, ${sentCount} sent)`,
    });
    res.status(201).json({ ok: true, campaign, errors });
  });

  router.delete('/newsletters/:id', requireAdminRole, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id, subject FROM newsletter_campaigns WHERE id = ?').get(id) as
      | { id: number; subject: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }
    db.prepare('DELETE FROM newsletter_campaigns WHERE id = ?').run(id);
    logAudit(db, req, {
      action: 'newsletter.delete',
      targetType: 'newsletter',
      targetLabel: existing.subject,
    });
    res.json({ ok: true });
  });

  return router;
}
