import type { DatabaseSync } from 'node:sqlite';
import type { BrandConfig } from './brand.js';

export interface PaymentConfig {
  currency: string;
  stripeEnabled: boolean;
  stripePublishableKey: string;
  stripeSecretKey: string;
  hasStripeSecretKey: boolean;
  defaultMembershipFeeCents: number;
}

export interface PaymentTransactionRow {
  id: number;
  receipt_number: string;
  kind: 'membership' | 'event' | 'donation';
  provider: string;
  status: 'pending' | 'paid' | 'refunded' | 'failed';
  amount_cents: number;
  currency: string;
  payer_name: string;
  payer_email: string;
  member_id: number | null;
  event_id: number | null;
  rsvp_id: number | null;
  stripe_session_id: string;
  notes: string;
  paid_at: string;
  created_at: string;
}

export function getPaymentConfig(db: DatabaseSync): PaymentConfig {
  const rows = db
    .prepare(
      `SELECT key, value FROM site_settings
       WHERE key IN (
         'payment_currency',
         'payment_stripe_enabled',
         'payment_stripe_publishable_key',
         'payment_secret_stripe_key',
         'payment_default_membership_cents'
       )`
    )
    .all() as Array<{ key: string; value: string }>;
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const secretKey = String(map.payment_secret_stripe_key || process.env.STRIPE_SECRET_KEY || '').trim();
  const currency = String(map.payment_currency || 'CAD').trim().toUpperCase().slice(0, 3) || 'CAD';
  const feeCents = Math.max(0, Number(map.payment_default_membership_cents || 2000) || 2000);
  return {
    currency,
    stripeEnabled: map.payment_stripe_enabled === '1' && Boolean(secretKey),
    stripePublishableKey: String(map.payment_stripe_publishable_key || process.env.STRIPE_PUBLISHABLE_KEY || '').trim(),
    stripeSecretKey: secretKey,
    hasStripeSecretKey: Boolean(secretKey),
    defaultMembershipFeeCents: feeCents,
  };
}

export function savePaymentConfig(
  db: DatabaseSync,
  updates: {
    currency?: string;
    stripeEnabled?: boolean;
    stripePublishableKey?: string;
    stripeSecretKey?: string;
    clearStripeSecretKey?: boolean;
    defaultMembershipFeeCents?: number;
  }
): PaymentConfig {
  const upsert = db.prepare(
    'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  if (updates.currency !== undefined) {
    const cur = String(updates.currency || 'CAD').trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'CAD';
    upsert.run('payment_currency', cur);
  }
  if (updates.stripeEnabled !== undefined) {
    upsert.run('payment_stripe_enabled', updates.stripeEnabled ? '1' : '0');
  }
  if (updates.stripePublishableKey !== undefined) {
    upsert.run('payment_stripe_publishable_key', String(updates.stripePublishableKey || '').trim());
  }
  if (updates.clearStripeSecretKey) {
    upsert.run('payment_secret_stripe_key', '');
  } else if (updates.stripeSecretKey && updates.stripeSecretKey.trim()) {
    upsert.run('payment_secret_stripe_key', updates.stripeSecretKey.trim());
  }
  if (updates.defaultMembershipFeeCents !== undefined) {
    const cents = Math.max(0, Math.round(Number(updates.defaultMembershipFeeCents) || 0));
    upsert.run('payment_default_membership_cents', String(cents));
  }
  return getPaymentConfig(db);
}

export function generateReceiptNumber(db: DatabaseSync): string {
  const year = new Date().getFullYear();
  const prefix = `RCP-${year}-`;
  const row = db
    .prepare('SELECT receipt_number FROM payment_transactions WHERE receipt_number LIKE ? ORDER BY receipt_number DESC LIMIT 1')
    .get(`${prefix}%`) as { receipt_number?: string } | undefined;
  let nextSeq = 1;
  if (row?.receipt_number) {
    const num = Number(row.receipt_number.slice(prefix.length));
    if (Number.isFinite(num) && num >= 1) nextSeq = num + 1;
  }
  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

export function computeNextExpiryDate(currentExpiry?: string | null): string {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  if (currentExpiry && /^\d{4}-\d{2}-\d{2}$/.test(currentExpiry) && currentExpiry >= todayStr) {
    const year = Number(currentExpiry.slice(0, 4)) + 1;
    return `${year}${currentExpiry.slice(4)}`;
  }
  // Standard calendar-year membership expiry: Dec 31 of current year (or next year if Nov/Dec)
  const targetYear = today.getMonth() >= 10 ? today.getFullYear() + 1 : today.getFullYear();
  return `${targetYear}-12-31`;
}

export function formatMoney(amountCents: number, currency = 'CAD'): string {
  const dollars = (Number(amountCents || 0) / 100).toFixed(2);
  return `$${dollars} ${currency.toUpperCase()}`;
}

export async function createStripeCheckoutSession(params: {
  secretKey: string;
  amountCents: number;
  currency: string;
  productName: string;
  description?: string;
  customerEmail?: string;
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
}): Promise<{ id: string; url: string }> {
  const body = new URLSearchParams();
  body.set('mode', 'payment');
  body.set('success_url', params.successUrl);
  body.set('cancel_url', params.cancelUrl);
  body.set('line_items[0][quantity]', '1');
  body.set('line_items[0][price_data][currency]', params.currency.toLowerCase());
  body.set('line_items[0][price_data][unit_amount]', String(Math.max(50, Math.round(params.amountCents))));
  body.set('line_items[0][price_data][product_data][name]', params.productName.slice(0, 120));
  if (params.description) {
    body.set('line_items[0][price_data][product_data][description]', params.description.slice(0, 250));
  }
  if (params.customerEmail) {
    body.set('customer_email', params.customerEmail);
  }
  if (params.metadata) {
    for (const [k, v] of Object.entries(params.metadata)) {
      body.set(`metadata[${k}]`, v);
    }
  }

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });
  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.id || !data.url) {
    throw new Error(data.error?.message || `Stripe Checkout failed (HTTP ${res.status})`);
  }
  return { id: data.id, url: data.url };
}

export async function retrieveStripeCheckoutSession(
  secretKey: string,
  sessionId: string
): Promise<{
  id: string;
  payment_status: string;
  amount_total: number;
  currency: string;
  customer_details?: { email?: string; name?: string };
  metadata?: Record<string, string>;
}> {
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    payment_status?: string;
    amount_total?: number;
    currency?: string;
    customer_details?: { email?: string; name?: string };
    metadata?: Record<string, string>;
    error?: { message?: string };
  };
  if (!res.ok || !data.id) {
    throw new Error(data.error?.message || `Stripe session lookup failed (HTTP ${res.status})`);
  }
  return {
    id: data.id,
    payment_status: String(data.payment_status || ''),
    amount_total: Number(data.amount_total || 0),
    currency: String(data.currency || 'cad').toUpperCase(),
    customer_details: data.customer_details,
    metadata: data.metadata,
  };
}

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderPrintableReceiptHtml(tx: PaymentTransactionRow, brand: BrandConfig, extraLabel = ''): string {
  const primary = '#C42026';
  const kindLabel =
    tx.kind === 'membership'
      ? 'Annual Membership Dues'
      : tx.kind === 'event'
      ? 'Event Ticket / Registration'
      : 'Community Donation / Sponsorship';
  const paidDate = (tx.paid_at || tx.created_at).slice(0, 10);
  const amountText = formatMoney(tx.amount_cents, tx.currency);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Receipt ${escapeHtml(tx.receipt_number)} — ${escapeHtml(brand.siteName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #F6F5F2; color: #181715; margin: 0; padding: 32px 16px; }
    .card { max-width: 680px; margin: 0 auto; background: #fff; border: 1px solid #E5E0D8; border-radius: 16px; overflow: hidden; box-shadow: 0 8px 30px rgba(0,0,0,0.06); }
    .header { background: ${primary}; color: #fff; padding: 28px 32px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .header h1 { margin: 0; font-size: 20px; font-weight: 700; }
    .header p { margin: 4px 0 0; font-size: 12px; opacity: 0.9; }
    .badge { background: rgba(255,255,255,0.2); padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
    .body { padding: 28px 32px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #7B746B; margin-bottom: 4px; }
    .val { font-size: 14px; font-weight: 600; }
    .summary { background: #FAF8F5; border: 1px solid #ECE6DD; border-radius: 12px; padding: 18px 20px; display: flex; justify-content: space-between; align-items: center; }
    .amount { font-size: 24px; font-weight: 700; color: ${primary}; }
    .notes { margin-top: 18px; font-size: 13px; color: #5E5952; }
    .footer { padding: 18px 32px; background: #FAF8F5; border-top: 1px solid #ECE6DD; display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #7B746B; }
    .btn { background: ${primary}; color: #fff; border: none; border-radius: 8px; padding: 9px 16px; font-size: 13px; font-weight: 600; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .card { box-shadow: none; border: none; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <h1>${escapeHtml(brand.legalName || brand.siteName)}</h1>
        <p>${escapeHtml(brand.siteLocation)} · ${escapeHtml(brand.contactEmail)}</p>
      </div>
      <div class="badge">OFFICIAL RECEIPT</div>
    </div>
    <div class="body">
      <div class="grid">
        <div>
          <div class="label">Receipt Number</div>
          <div class="val">${escapeHtml(tx.receipt_number)}</div>
        </div>
        <div>
          <div class="label">Payment Date</div>
          <div class="val">${escapeHtml(paidDate)}</div>
        </div>
        <div>
          <div class="label">Received From</div>
          <div class="val">${escapeHtml(tx.payer_name || 'Community Member')}</div>
          ${tx.payer_email ? `<div style="font-size:12px;color:#6B655D;margin-top:2px;">${escapeHtml(tx.payer_email)}</div>` : ''}
        </div>
        <div>
          <div class="label">Payment Method &amp; Status</div>
          <div class="val" style="text-transform:capitalize;">${escapeHtml(tx.provider)} · ${escapeHtml(tx.status)}</div>
        </div>
      </div>

      <div class="summary">
        <div>
          <div class="label">Description</div>
          <div class="val">${escapeHtml(kindLabel)}${extraLabel ? ` — ${escapeHtml(extraLabel)}` : ''}</div>
        </div>
        <div class="amount">${escapeHtml(amountText)}</div>
      </div>

      ${tx.notes ? `<div class="notes"><strong>Notes:</strong> ${escapeHtml(tx.notes)}</div>` : ''}
    </div>
    <div class="footer">
      <span>Thank you for supporting ${escapeHtml(brand.siteName)}.</span>
      <button class="btn no-print" onclick="window.print()">Print / Save PDF</button>
    </div>
  </div>
</body>
</html>`;
}
