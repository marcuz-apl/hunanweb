import { Router, type Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireAdminRole, type AuthedRequest } from '../auth.js';
import { logAudit } from '../audit.js';
import { getBrandConfig } from '../brand.js';
import { sendMailViaConfiguredProvider } from '../mailer.js';
import {
  computeNextExpiryDate,
  createStripeCheckoutSession,
  formatMoney,
  generateReceiptNumber,
  getPaymentConfig,
  renderPrintableReceiptHtml,
  retrieveStripeCheckoutSession,
  savePaymentConfig,
  type PaymentTransactionRow,
} from '../payments.js';

function resolveOrigin(req: Request): string {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || req.protocol || 'http';
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '127.0.0.1:16010')
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function createPublicPaymentsRouter(db: DatabaseSync): Router {
  const router = Router();

  // Public payment config (non-secret: currency, stripeEnabled, publishableKey)
  router.get('/payments/config', (_req, res) => {
    const cfg = getPaymentConfig(db);
    res.json({
      currency: cfg.currency,
      stripeEnabled: cfg.stripeEnabled,
      stripePublishableKey: cfg.stripePublishableKey,
      defaultMembershipFeeCents: cfg.defaultMembershipFeeCents,
    });
  });

  // Create Stripe Checkout Session for a membership due or paid event RSVP
  router.post('/payments/checkout', async (req, res) => {
    const cfg = getPaymentConfig(db);
    if (!cfg.stripeEnabled || !cfg.stripeSecretKey) {
      res.status(400).json({ error: 'Online Stripe payments are not enabled. Please pay via e-Transfer or at the door.' });
      return;
    }

    const body = (req.body || {}) as {
      kind?: 'membership' | 'event' | 'donation';
      amount_cents?: number;
      payer_name?: string;
      payer_email?: string;
      member_id?: number;
      event_id?: number;
      rsvp_id?: number;
      return_path?: string;
    };

    const kind = body.kind === 'event' || body.kind === 'donation' ? body.kind : 'membership';
    const brand = getBrandConfig(db);
    let amountCents = Math.max(0, Math.round(Number(body.amount_cents || 0) || 0));
    let productName = `${brand.siteName} — Annual Membership Dues`;
    let description = 'Annual community membership';
    let currency = cfg.currency;

    if (kind === 'event' && body.event_id) {
      const ev = db
        .prepare('SELECT id, title, ticket_price_cents, ticket_currency FROM announcements WHERE id = ?')
        .get(Number(body.event_id)) as
        | { id: number; title: string; ticket_price_cents: number; ticket_currency: string }
        | undefined;
      if (!ev) {
        res.status(404).json({ error: 'Event not found' });
        return;
      }
      const rsvp = body.rsvp_id
        ? (db.prepare('SELECT id, guests FROM event_rsvps WHERE id = ?').get(Number(body.rsvp_id)) as
            | { id: number; guests: number }
            | undefined)
        : undefined;
      const guests = Math.max(1, Number(rsvp?.guests || 1));
      amountCents = Number(ev.ticket_price_cents || 0) * guests;
      currency = ev.ticket_currency || cfg.currency;
      productName = `${ev.title} (${guests} ${guests === 1 ? 'ticket' : 'tickets'})`;
      description = `Event registration for ${brand.siteName}`;
    } else if (kind === 'membership' && amountCents <= 0) {
      amountCents = cfg.defaultMembershipFeeCents || 2000;
    }

    if (amountCents < 50) {
      res.status(400).json({ error: 'Payment amount must be at least $0.50.' });
      return;
    }

    const origin = resolveOrigin(req);
    const safeReturn =
      typeof body.return_path === 'string' && body.return_path.startsWith('/')
        ? body.return_path
        : kind === 'event' && body.event_id
        ? `/rsvp/${body.event_id}`
        : '/page/members';
    const sep = safeReturn.includes('?') ? '&' : '?';

    try {
      const session = await createStripeCheckoutSession({
        secretKey: cfg.stripeSecretKey,
        amountCents,
        currency,
        productName,
        description,
        customerEmail: String(body.payer_email || '').trim() || undefined,
        successUrl: `${origin}${safeReturn}${sep}stripe_session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${origin}${safeReturn}${sep}payment_cancelled=1`,
        metadata: {
          kind,
          payer_name: String(body.payer_name || '').trim().slice(0, 100),
          member_id: body.member_id ? String(body.member_id) : '',
          event_id: body.event_id ? String(body.event_id) : '',
          rsvp_id: body.rsvp_id ? String(body.rsvp_id) : '',
        },
      });
      res.json({ sessionId: session.id, url: session.url });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to start Stripe Checkout' });
    }
  });

  // Verify completed Stripe Checkout session & issue official receipt
  router.get('/payments/verify-session', async (req, res) => {
    const sessionId = String(req.query.session_id || '').trim();
    if (!sessionId) {
      res.status(400).json({ error: 'session_id is required' });
      return;
    }

    // Idempotent check: already recorded?
    const existing = db
      .prepare('SELECT * FROM payment_transactions WHERE stripe_session_id = ?')
      .get(sessionId) as unknown as PaymentTransactionRow | undefined;
    if (existing) {
      res.json({ ok: true, transaction: existing });
      return;
    }

    const cfg = getPaymentConfig(db);
    if (!cfg.stripeSecretKey) {
      res.status(400).json({ error: 'Stripe is not configured.' });
      return;
    }

    try {
      const session = await retrieveStripeCheckoutSession(cfg.stripeSecretKey, sessionId);
      if (session.payment_status !== 'paid') {
        res.status(400).json({ error: `Payment not completed (status: ${session.payment_status})` });
        return;
      }

      const meta = session.metadata || {};
      const kind = meta.kind === 'event' || meta.kind === 'donation' ? meta.kind : 'membership';
      const memberId = meta.member_id ? Number(meta.member_id) || null : null;
      const eventId = meta.event_id ? Number(meta.event_id) || null : null;
      const rsvpId = meta.rsvp_id ? Number(meta.rsvp_id) || null : null;
      const payerName = String(meta.payer_name || session.customer_details?.name || 'Community Member').trim();
      const payerEmail = String(session.customer_details?.email || '').trim();
      const now = new Date().toISOString();
      const receiptNumber = generateReceiptNumber(db);

      db.exec('BEGIN;');
      let txId = 0;
      try {
        const info = db
          .prepare(
            `INSERT INTO payment_transactions
             (receipt_number, kind, provider, status, amount_cents, currency, payer_name, payer_email,
              member_id, event_id, rsvp_id, stripe_session_id, notes, paid_at, created_at)
             VALUES (?, ?, 'stripe', 'paid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            receiptNumber,
            kind,
            session.amount_total,
            session.currency,
            payerName,
            payerEmail,
            memberId,
            eventId,
            rsvpId,
            session.id,
            'Paid online via Stripe Checkout',
            now,
            now
          );
        txId = Number(info.lastInsertRowid);

        if (kind === 'membership' && memberId) {
          const m = db
            .prepare('SELECT id, membership_expires_at FROM member_registrations WHERE id = ?')
            .get(memberId) as { id: number; membership_expires_at: string } | undefined;
          if (m) {
            const nextExp = computeNextExpiryDate(m.membership_expires_at);
            db.prepare(
              `UPDATE member_registrations
               SET payment_status = 'paid', tier = 1, member_status = 'registered',
                   membership_expires_at = ?, updated_at = ?
               WHERE id = ?`
            ).run(nextExp, now, m.id);
          }
        }
        if (kind === 'event' && rsvpId) {
          db.prepare(
            `UPDATE event_rsvps
             SET payment_status = 'paid', amount_cents = ?, receipt_number = ?
             WHERE id = ?`
          ).run(session.amount_total, receiptNumber, rsvpId);
        }
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }

      const tx = db
        .prepare('SELECT * FROM payment_transactions WHERE id = ?')
        .get(txId) as unknown as PaymentTransactionRow;
      res.json({ ok: true, transaction: tx });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to verify Stripe payment' });
    }
  });

  // Public receipt JSON lookup
  router.get('/receipts/:receiptNumber', (req, res) => {
    const num = String(req.params.receiptNumber || '').trim();
    const tx = db
      .prepare('SELECT * FROM payment_transactions WHERE receipt_number = ?')
      .get(num) as unknown as PaymentTransactionRow | undefined;
    if (!tx) {
      res.status(404).json({ error: 'Receipt not found' });
      return;
    }
    res.json({ transaction: tx });
  });

  // Public printable HTML/PDF receipt
  router.get('/receipts/:receiptNumber/print', (req, res) => {
    const num = String(req.params.receiptNumber || '').trim();
    const tx = db
      .prepare('SELECT * FROM payment_transactions WHERE receipt_number = ?')
      .get(num) as unknown as PaymentTransactionRow | undefined;
    if (!tx) {
      res.status(404).send('Receipt not found');
      return;
    }
    let extraLabel = '';
    if (tx.event_id) {
      const ev = db.prepare('SELECT title FROM announcements WHERE id = ?').get(tx.event_id) as
        | { title: string }
        | undefined;
      if (ev?.title) extraLabel = ev.title;
    } else if (tx.member_id) {
      const mem = db
        .prepare('SELECT membership_id, membership_expires_at FROM member_registrations WHERE id = ?')
        .get(tx.member_id) as { membership_id: string; membership_expires_at: string } | undefined;
      if (mem?.membership_id) {
        extraLabel = `Member #${mem.membership_id}${mem.membership_expires_at ? ` (Valid through ${mem.membership_expires_at})` : ''}`;
      }
    }
    const brand = getBrandConfig(db);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderPrintableReceiptHtml(tx, brand, extraLabel));
  });

  return router;
}

export function createAdminPaymentsRouter(db: DatabaseSync): Router {
  const router = Router();

  // Admin Payment Settings
  router.get('/payments/settings', requireAdminRole, (_req, res) => {
    const cfg = getPaymentConfig(db);
    res.json({
      settings: {
        currency: cfg.currency,
        stripeEnabled: cfg.stripeEnabled,
        stripePublishableKey: cfg.stripePublishableKey,
        hasStripeSecretKey: cfg.hasStripeSecretKey,
        defaultMembershipFeeCents: cfg.defaultMembershipFeeCents,
      },
    });
  });

  router.put('/payments/settings', requireAdminRole, (req: AuthedRequest, res) => {
    const body = (req.body || {}) as {
      currency?: string;
      stripeEnabled?: boolean;
      stripePublishableKey?: string;
      stripeSecretKey?: string;
      clearStripeSecretKey?: boolean;
      defaultMembershipFeeCents?: number;
    };
    const cfg = savePaymentConfig(db, body);
    logAudit(db, req, {
      action: 'payments.settings.update',
      targetType: 'settings',
      targetLabel: `currency=${cfg.currency}, stripe=${cfg.stripeEnabled ? 'on' : 'off'}`,
    });
    res.json({
      settings: {
        currency: cfg.currency,
        stripeEnabled: cfg.stripeEnabled,
        stripePublishableKey: cfg.stripePublishableKey,
        hasStripeSecretKey: cfg.hasStripeSecretKey,
        defaultMembershipFeeCents: cfg.defaultMembershipFeeCents,
      },
    });
  });

  // List Payment Transactions (paginated 10/page + summary KPIs)
  router.get('/payments', requireAdminRole, (req, res) => {
    const q = String(req.query.q || '').trim();
    const kind = String(req.query.kind || '').trim();
    const status = String(req.query.status || '').trim();
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 10) || 10));
    const offset = (page - 1) * limit;

    const where: string[] = [];
    const params: Array<string | number> = [];
    if (q) {
      where.push('(receipt_number LIKE ? OR payer_name LIKE ? OR payer_email LIKE ? OR notes LIKE ?)');
      const pat = `%${q}%`;
      params.push(pat, pat, pat, pat);
    }
    if (['membership', 'event', 'donation'].includes(kind)) {
      where.push('kind = ?');
      params.push(kind);
    }
    if (['pending', 'paid', 'refunded', 'failed'].includes(status)) {
      where.push('status = ?');
      params.push(status);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = Number(
      (db.prepare(`SELECT COUNT(*) AS c FROM payment_transactions ${whereSql}`).get(...params) as { c: number }).c
    );
    const items = db
      .prepare(
        `SELECT * FROM payment_transactions ${whereSql}
         ORDER BY paid_at DESC, id DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    const kpiRow = db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'paid' THEN amount_cents ELSE 0 END), 0) AS totalCollectedCents,
           COALESCE(SUM(CASE WHEN status = 'paid' AND kind = 'membership' THEN amount_cents ELSE 0 END), 0) AS membershipCents,
           COALESCE(SUM(CASE WHEN status = 'paid' AND kind = 'event' THEN amount_cents ELSE 0 END), 0) AS eventCents,
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingCount
         FROM payment_transactions`
      )
      .get() as {
      totalCollectedCents: number;
      membershipCents: number;
      eventCents: number;
      pendingCount: number | null;
    };

    const cfg = getPaymentConfig(db);
    res.json({
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      currency: cfg.currency,
      stats: {
        totalCollectedCents: Number(kpiRow?.totalCollectedCents || 0),
        membershipCents: Number(kpiRow?.membershipCents || 0),
        eventCents: Number(kpiRow?.eventCents || 0),
        pendingCount: Number(kpiRow?.pendingCount || 0),
      },
    });
  });

  // Record a manual / e-Transfer / cash payment & issue receipt
  router.post('/payments', requireAdminRole, (req: AuthedRequest, res) => {
    const body = (req.body || {}) as {
      kind?: 'membership' | 'event' | 'donation';
      provider?: string;
      status?: 'pending' | 'paid' | 'refunded' | 'failed';
      amount_cents?: number;
      currency?: string;
      payer_name?: string;
      payer_email?: string;
      member_id?: number | null;
      event_id?: number | null;
      rsvp_id?: number | null;
      notes?: string;
      paid_at?: string;
    };

    const kind = body.kind === 'event' || body.kind === 'donation' ? body.kind : 'membership';
    const provider = String(body.provider || 'etransfer').trim().toLowerCase().slice(0, 30) || 'etransfer';
    const status =
      body.status && ['pending', 'paid', 'refunded', 'failed'].includes(body.status) ? body.status : 'paid';
    const amountCents = Math.max(0, Math.round(Number(body.amount_cents || 0) || 0));
    if (amountCents <= 0) {
      res.status(400).json({ error: 'Amount must be greater than $0.00.' });
      return;
    }

    const cfg = getPaymentConfig(db);
    const currency = String(body.currency || cfg.currency).trim().toUpperCase().slice(0, 3) || cfg.currency;
    const memberId = body.member_id ? Number(body.member_id) : null;
    const eventId = body.event_id ? Number(body.event_id) : null;
    const rsvpId = body.rsvp_id ? Number(body.rsvp_id) : null;

    let payerName = String(body.payer_name || '').trim();
    let payerEmail = String(body.payer_email || '').trim();
    if (memberId && (!payerName || !payerEmail)) {
      const m = db
        .prepare('SELECT name, email FROM member_registrations WHERE id = ?')
        .get(memberId) as { name: string; email: string } | undefined;
      if (m) {
        if (!payerName) payerName = m.name;
        if (!payerEmail) payerEmail = m.email;
      }
    }
    if (!payerName) {
      res.status(400).json({ error: 'Payer name is required.' });
      return;
    }

    const now = new Date().toISOString();
    const paidAt = String(body.paid_at || '').trim() || now;
    const receiptNumber = generateReceiptNumber(db);
    const notes = String(body.notes || '').trim().slice(0, 500);

    db.exec('BEGIN;');
    let txId = 0;
    try {
      const info = db
        .prepare(
          `INSERT INTO payment_transactions
           (receipt_number, kind, provider, status, amount_cents, currency, payer_name, payer_email,
            member_id, event_id, rsvp_id, stripe_session_id, notes, paid_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?)`
        )
        .run(
          receiptNumber,
          kind,
          provider,
          status,
          amountCents,
          currency,
          payerName,
          payerEmail,
          memberId,
          eventId,
          rsvpId,
          notes,
          paidAt,
          now
        );
      txId = Number(info.lastInsertRowid);

      if (status === 'paid' && kind === 'membership' && memberId) {
        const m = db
          .prepare('SELECT id, membership_expires_at FROM member_registrations WHERE id = ?')
          .get(memberId) as { id: number; membership_expires_at: string } | undefined;
        if (m) {
          const nextExp = computeNextExpiryDate(m.membership_expires_at);
          db.prepare(
            `UPDATE member_registrations
             SET payment_status = 'paid', tier = 1, member_status = 'registered',
                 membership_expires_at = ?, updated_at = ?
             WHERE id = ?`
          ).run(nextExp, now, m.id);
        }
      }
      if (status === 'paid' && kind === 'event' && rsvpId) {
        db.prepare(
          `UPDATE event_rsvps
           SET payment_status = 'paid', amount_cents = ?, receipt_number = ?
           WHERE id = ?`
        ).run(amountCents, receiptNumber, rsvpId);
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const item = db
      .prepare('SELECT * FROM payment_transactions WHERE id = ?')
      .get(txId) as unknown as PaymentTransactionRow;
    logAudit(db, req, {
      action: 'payment.record',
      targetType: 'payment',
      targetLabel: `${item.receipt_number} (${formatMoney(item.amount_cents, item.currency)} · ${item.payer_name})`,
    });
    res.status(201).json({ item });
  });

  // Update transaction status / notes
  router.patch('/payments/:id', requireAdminRole, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const existing = db
      .prepare('SELECT * FROM payment_transactions WHERE id = ?')
      .get(id) as unknown as PaymentTransactionRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    const body = (req.body || {}) as { status?: string; notes?: string };
    const status =
      body.status && ['pending', 'paid', 'refunded', 'failed'].includes(body.status)
        ? body.status
        : existing.status;
    const notes = body.notes !== undefined ? String(body.notes).trim().slice(0, 500) : existing.notes;
    db.prepare('UPDATE payment_transactions SET status = ?, notes = ? WHERE id = ?').run(status, notes, id);
    const updated = db
      .prepare('SELECT * FROM payment_transactions WHERE id = ?')
      .get(id) as unknown as PaymentTransactionRow;
    logAudit(db, req, {
      action: 'payment.update',
      targetType: 'payment',
      targetLabel: `${updated.receipt_number} -> ${updated.status}`,
    });
    res.json({ item: updated });
  });

  // Export transactions CSV
  router.get('/payments/export.csv', requireAdminRole, (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM payment_transactions ORDER BY paid_at DESC, id DESC')
      .all() as unknown as PaymentTransactionRow[];
    const header = ['Receipt#', 'Date', 'Kind', 'Provider', 'Status', 'Amount', 'Currency', 'Payer Name', 'Payer Email', 'Notes'];
    const lines = [header.join(',')];
    for (const r of rows) {
      lines.push(
        [
          r.receipt_number,
          (r.paid_at || r.created_at).slice(0, 10),
          r.kind,
          r.provider,
          r.status,
          (Number(r.amount_cents || 0) / 100).toFixed(2),
          r.currency,
          r.payer_name,
          r.payer_email,
          r.notes,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    const brand = getBrandConfig(db);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${brand.filePrefix}-payments-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.send(lines.join('\r\n'));
  });

  // List members due for renewal (expired, expiring within 45 days, or no expiry set)
  router.get('/registrations/expiring', requireAdminRole, (_req, res) => {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const soon = new Date(today.getTime() + 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const items = db
      .prepare(
        `SELECT id, membership_id, name, email, phone, payment_status, member_status, tier,
                membership_expires_at, renewal_reminded_at, registered_at
         FROM member_registrations
         WHERE member_status != 'observer'
           AND (membership_expires_at = '' OR membership_expires_at <= ?)
         ORDER BY CASE WHEN membership_expires_at = '' THEN 1 ELSE 0 END ASC,
                  membership_expires_at ASC, id DESC`
      )
      .all(soon) as Array<{
      id: number;
      membership_id: string;
      name: string;
      email: string;
      phone: string;
      payment_status: string;
      member_status: string;
      tier: number;
      membership_expires_at: string;
      renewal_reminded_at: string;
      registered_at: string;
    }>;

    res.json({
      items: items.map((m) => ({
        ...m,
        renewal_state: !m.membership_expires_at
          ? 'unset'
          : m.membership_expires_at < todayStr
          ? 'expired'
          : 'expiring_soon',
      })),
      today: todayStr,
      windowEnd: soon,
    });
  });

  // 1-Click Renew Member (+1 year + optional payment receipt)
  router.post('/registrations/:id/renew', requireAdminRole, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const member = db
      .prepare('SELECT * FROM member_registrations WHERE id = ?')
      .get(id) as
      | {
          id: number;
          membership_id: string;
          name: string;
          email: string;
          membership_expires_at: string;
        }
      | undefined;
    if (!member) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    const body = (req.body || {}) as {
      amount_cents?: number;
      provider?: string;
      notes?: string;
      expires_at?: string;
      record_payment?: boolean;
    };

    const cfg = getPaymentConfig(db);
    const nextExpiry =
      body.expires_at && /^\d{4}-\d{2}-\d{2}$/.test(body.expires_at)
        ? body.expires_at
        : computeNextExpiryDate(member.membership_expires_at);
    const now = new Date().toISOString();
    const recordPayment = body.record_payment !== false;
    const amountCents =
      body.amount_cents !== undefined
        ? Math.max(0, Math.round(Number(body.amount_cents) || 0))
        : cfg.defaultMembershipFeeCents;
    const provider = String(body.provider || 'etransfer').trim().toLowerCase() || 'etransfer';

    let transaction: PaymentTransactionRow | null = null;
    db.exec('BEGIN;');
    try {
      db.prepare(
        `UPDATE member_registrations
         SET payment_status = 'paid', tier = 1, member_status = 'registered',
             membership_expires_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(nextExpiry, now, id);

      if (recordPayment && amountCents > 0) {
        const receiptNumber = generateReceiptNumber(db);
        const info = db
          .prepare(
            `INSERT INTO payment_transactions
             (receipt_number, kind, provider, status, amount_cents, currency, payer_name, payer_email,
              member_id, event_id, rsvp_id, stripe_session_id, notes, paid_at, created_at)
             VALUES (?, 'membership', ?, 'paid', ?, ?, ?, ?, ?, NULL, NULL, '', ?, ?, ?)`
          )
          .run(
            receiptNumber,
            provider,
            amountCents,
            cfg.currency,
            member.name,
            member.email || '',
            id,
            String(body.notes || `Annual membership renewal (valid through ${nextExpiry})`).trim(),
            now,
            now
          );
        transaction = db
          .prepare('SELECT * FROM payment_transactions WHERE id = ?')
          .get(Number(info.lastInsertRowid)) as unknown as PaymentTransactionRow;
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    const updated = db.prepare('SELECT * FROM member_registrations WHERE id = ?').get(id);
    logAudit(db, req, {
      action: 'registration.renew',
      targetType: 'registration',
      targetLabel: `${member.membership_id || member.name} -> ${nextExpiry}${transaction ? ` (${transaction.receipt_number})` : ''}`,
    });
    res.json({ ok: true, item: updated, transaction });
  });

  // Send batch renewal reminder emails to expiring/selected members
  router.post('/registrations/send-renewal-reminders', requireAdminRole, async (req: AuthedRequest, res) => {
    const body = (req.body || {}) as { member_ids?: number[]; custom_note?: string };
    const origin = resolveOrigin(req);
    const brand = getBrandConfig(db);
    const now = new Date().toISOString();

    let rows: Array<{ id: number; membership_id: string; name: string; email: string; membership_expires_at: string }>;
    if (Array.isArray(body.member_ids) && body.member_ids.length > 0) {
      const ids = body.member_ids.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0);
      const placeholders = ids.map(() => '?').join(',');
      rows = ids.length
        ? (db
            .prepare(
              `SELECT id, membership_id, name, email, membership_expires_at
               FROM member_registrations WHERE id IN (${placeholders}) AND trim(email) != ''`
            )
            .all(...ids) as typeof rows)
        : [];
    } else {
      const soon = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      rows = db
        .prepare(
          `SELECT id, membership_id, name, email, membership_expires_at
           FROM member_registrations
           WHERE member_status != 'observer' AND trim(email) != ''
             AND (membership_expires_at = '' OR membership_expires_at <= ?)`
        )
        .all(soon) as typeof rows;
    }

    let sent = 0;
    let skipped = 0;
    const errors: string[] = [];
    const stampStmt = db.prepare('UPDATE member_registrations SET renewal_reminded_at = ? WHERE id = ?');

    for (const m of rows) {
      const expiryNote = m.membership_expires_at
        ? `Your membership (${m.membership_id || 'Member'}) is valid through ${m.membership_expires_at}.`
        : `It is time to renew your annual membership (${m.membership_id || 'Member'}).`;
      const customNote = String(body.custom_note || '').trim();
      const messageText = [
        `Hello ${m.name},`,
        '',
        expiryNote,
        `To renew, visit ${origin}/page/members or send your annual dues via e-Transfer to ${brand.financeEmail}.`,
        ...(customNote ? ['', customNote] : []),
        '',
        `Thank you for being part of ${brand.siteName}!`,
      ].join('\n');

      try {
        const result = await sendMailViaConfiguredProvider(db, {
          to: m.email,
          replyTo: brand.contactEmail,
          subject: `${brand.siteName} — Annual Membership Renewal Reminder`,
          text: messageText,
          html: `<div style="font-family:sans-serif;line-height:1.6;color:#181715;">${messageText
            .split('\n')
            .map((line) => (line ? `<p style="margin:0 0 8px;">${line}</p>` : '<br/>'))
            .join('')}</div>`,
        });

        if (result.sent) {
          sent += 1;
          stampStmt.run(now, m.id);
        } else if (result.provider === 'none' || result.skipped) {
          skipped += 1;
          stampStmt.run(now, m.id);
        }
      } catch (err) {
        errors.push(`${m.email}: ${err instanceof Error ? err.message : 'send failed'}`);
      }
    }

    logAudit(db, req, {
      action: 'registration.renewal_reminders',
      targetType: 'registration',
      targetLabel: `targets=${rows.length}, sent=${sent}, skipped=${skipped}`,
    });

    res.json({ ok: true, targeted: rows.length, sent, skipped, errors });
  });

  return router;
}
