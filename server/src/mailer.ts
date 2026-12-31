import fs from 'node:fs';
import nodemailer from 'nodemailer';
import type { DatabaseSync } from 'node:sqlite';
import { getBrandConfig } from './brand.js';

export type MailProvider = 'none' | 'resend' | 'gmail';

export interface ResolvedMailSettings {
  provider: MailProvider;
  mailTo: string;
  mailFrom: string;
  resendApiKey: string;
  resendKeySource: 'admin' | 'env' | 'none';
  gmailUser: string;
  gmailAppPassword: string;
  gmailPasswordSource: 'admin' | 'env' | 'none';
}

export interface SafeMailSettings {
  provider: MailProvider;
  mailTo: string;
  mailFrom: string;
  hasResendKey: boolean;
  resendKeySource: 'admin' | 'env' | 'none';
  gmailUser: string;
  hasGmailPassword: boolean;
  gmailPasswordSource: 'admin' | 'env' | 'none';
}

export const DEFAULT_MAIL_TO = process.env.MAIL_TO || 'info@example.org';
export const DEFAULT_MAIL_FROM = process.env.MAIL_FROM || 'Community Portal <noreply@example.org>';

function readSetting(db: DatabaseSync, key: string): string {
  const row = db.prepare('SELECT value FROM site_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value?.trim() || '';
}

function normalizeProvider(raw: string): MailProvider {
  const low = raw.trim().toLowerCase();
  if (low === 'resend' || low === 'gmail' || low === 'none') return low;
  return 'none';
}

export function getResolvedMailSettings(db: DatabaseSync): ResolvedMailSettings {
  const dbProvider = readSetting(db, 'mail_provider');
  const provider = normalizeProvider(dbProvider || process.env.MAIL_PROVIDER || 'none');

  const brand = getBrandConfig(db);
  const mailTo =
    readSetting(db, 'mail_to') ||
    (process.env.MAIL_TO || '').trim() ||
    readSetting(db, 'contact_email') ||
    DEFAULT_MAIL_TO;
  const fallbackFrom = brand.siteDomain
    ? `${brand.siteName} <noreply@${brand.siteDomain}>`
    : DEFAULT_MAIL_FROM;
  const mailFrom = readSetting(db, 'mail_from') || (process.env.MAIL_FROM || '').trim() || fallbackFrom;

  const dbResendKey = readSetting(db, 'mail_resend_api_key');
  const envResendKey = (process.env.RESEND_API_KEY || '').trim();
  const resendApiKey = dbResendKey || envResendKey;
  const resendKeySource: 'admin' | 'env' | 'none' = dbResendKey ? 'admin' : envResendKey ? 'env' : 'none';

  const gmailUser = readSetting(db, 'mail_gmail_user') || (process.env.GMAIL_USER || '').trim();
  const dbGmailPw = readSetting(db, 'mail_gmail_app_password');
  const envGmailPw = (process.env.GMAIL_APP_PASSWORD || '').trim();
  const gmailAppPassword = dbGmailPw || envGmailPw;
  const gmailPasswordSource: 'admin' | 'env' | 'none' = dbGmailPw ? 'admin' : envGmailPw ? 'env' : 'none';

  return {
    provider,
    mailTo,
    mailFrom,
    resendApiKey,
    resendKeySource,
    gmailUser,
    gmailAppPassword,
    gmailPasswordSource,
  };
}

export function getSafeMailSettings(db: DatabaseSync): SafeMailSettings {
  const cfg = getResolvedMailSettings(db);
  return {
    provider: cfg.provider,
    mailTo: cfg.mailTo,
    mailFrom: cfg.mailFrom,
    hasResendKey: Boolean(cfg.resendApiKey),
    resendKeySource: cfg.resendKeySource,
    gmailUser: cfg.gmailUser,
    hasGmailPassword: Boolean(cfg.gmailAppPassword),
    gmailPasswordSource: cfg.gmailPasswordSource,
  };
}

function sanitizeEnvValue(raw: string): string {
  // Strip CR/LF to prevent .env line injection
  const clean = raw.replace(/[\r\n]+/g, ' ').trim();
  if (/[\s#"'$]/.test(clean) && (clean.includes('#') || clean.includes('"') || clean.includes("'"))) {
    return JSON.stringify(clean);
  }
  return clean;
}

export function syncMailSettingsToEnvFile(envFilePath: string, cfg: ResolvedMailSettings): void {
  const updates: Record<string, string> = {
    MAIL_PROVIDER: sanitizeEnvValue(cfg.provider),
    MAIL_TO: sanitizeEnvValue(cfg.mailTo),
    MAIL_FROM: sanitizeEnvValue(cfg.mailFrom),
    RESEND_API_KEY: sanitizeEnvValue(cfg.resendApiKey),
    GMAIL_USER: sanitizeEnvValue(cfg.gmailUser),
    GMAIL_APP_PASSWORD: sanitizeEnvValue(cfg.gmailAppPassword),
  };

  for (const [k, v] of Object.entries(updates)) {
    process.env[k] = v;
  }

  try {
    const existing = fs.existsSync(envFilePath) ? fs.readFileSync(envFilePath, 'utf8') : '';
    const eol = existing.includes('\r\n') ? '\r\n' : '\n';
    const lines = existing ? existing.split(/\r?\n/) : [];
    const seen = new Set<string>();

    const nextLines = lines.map((line) => {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=/);
      if (m && Object.prototype.hasOwnProperty.call(updates, m[1])) {
        const key = m[1];
        seen.add(key);
        return `${key}=${updates[key]}`;
      }
      return line;
    });

    const missing = Object.entries(updates).filter(([k]) => !seen.has(k));
    if (missing.length > 0) {
      if (nextLines.length > 0 && nextLines[nextLines.length - 1].trim() !== '') {
        nextLines.push('');
      }
      for (const [k, v] of missing) {
        nextLines.push(`${k}=${v}`);
      }
    }

    const finalContent = nextLines.join(eol).replace(/\n*$/, '') + eol;
    fs.writeFileSync(envFilePath, finalContent, 'utf8');
  } catch (err) {
    console.warn('[mailer] Could not sync .env file (non-fatal):', err instanceof Error ? err.message : err);
  }
}

export function saveMailSettings(
  db: DatabaseSync,
  payload: {
    provider?: string;
    mailTo?: string;
    mailFrom?: string;
    resendApiKey?: string;
    clearResendKey?: boolean;
    gmailUser?: string;
    gmailAppPassword?: string;
    clearGmailPassword?: boolean;
  },
  envFilePath?: string
): SafeMailSettings {
  const upsert = db.prepare(
    'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  const del = db.prepare('DELETE FROM site_settings WHERE key = ?');

  if (payload.provider !== undefined) {
    upsert.run('mail_provider', normalizeProvider(payload.provider));
  }
  if (payload.mailTo !== undefined) {
    upsert.run('mail_to', payload.mailTo.trim() || DEFAULT_MAIL_TO);
  }
  if (payload.mailFrom !== undefined) {
    upsert.run('mail_from', payload.mailFrom.trim() || DEFAULT_MAIL_FROM);
  }
  if (payload.clearResendKey) {
    del.run('mail_resend_api_key');
    if (envFilePath) delete process.env.RESEND_API_KEY;
  } else if (payload.resendApiKey !== undefined && payload.resendApiKey.trim()) {
    upsert.run('mail_resend_api_key', payload.resendApiKey.trim());
  }
  if (payload.gmailUser !== undefined) {
    upsert.run('mail_gmail_user', payload.gmailUser.trim());
  }
  if (payload.clearGmailPassword) {
    del.run('mail_gmail_app_password');
    if (envFilePath) delete process.env.GMAIL_APP_PASSWORD;
  } else if (payload.gmailAppPassword !== undefined && payload.gmailAppPassword.trim()) {
    upsert.run('mail_gmail_app_password', payload.gmailAppPassword.trim());
  }

  if (envFilePath) {
    syncMailSettingsToEnvFile(envFilePath, getResolvedMailSettings(db));
  }

  return getSafeMailSettings(db);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendMailViaConfiguredProvider(
  db: DatabaseSync,
  opts: {
    to?: string;
    subject: string;
    replyTo?: string;
    text: string;
    html: string;
  }
): Promise<{ sent: boolean; provider: MailProvider; to: string; skipped?: boolean }> {
  const cfg = getResolvedMailSettings(db);
  const recipient = (opts.to || '').trim() || cfg.mailTo;
  if (cfg.provider === 'none') {
    return { sent: false, skipped: true, provider: 'none', to: recipient };
  }

  if (cfg.provider === 'resend') {
    if (!cfg.resendApiKey) {
      throw new Error('Resend API key is not configured. Add it in Admin Panel or .env (RESEND_API_KEY).');
    }
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cfg.mailFrom,
        to: [recipient],
        ...(opts.replyTo ? { reply_to: opts.replyTo } : {}),
        subject: opts.subject,
        text: opts.text,
        html: opts.html,
      }),
    });
    if (!resp.ok) {
      const detail = await resp.text().catch(() => '');
      throw new Error(`Resend API error (${resp.status}): ${detail.slice(0, 200)}`);
    }
    return { sent: true, provider: 'resend', to: recipient };
  }

  // Gmail / Google Workspace SMTP App Password
  if (!cfg.gmailUser || !cfg.gmailAppPassword) {
    throw new Error(
      'Google App Email requires both Gmail address and 16-character App Password in Admin Panel or .env.'
    );
  }
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: cfg.gmailUser,
      pass: cfg.gmailAppPassword,
    },
  });
  const brand = getBrandConfig(db);
  await transporter.sendMail({
    from: cfg.mailFrom.includes('@') ? cfg.mailFrom : `${brand.siteName} <${cfg.gmailUser}>`,
    to: recipient,
    replyTo: opts.replyTo,
    subject: opts.subject,
    text: opts.text,
    html: opts.html,
  });
  return { sent: true, provider: 'gmail', to: recipient };
}

export async function forwardContactMessageIfEnabled(
  db: DatabaseSync,
  msg: { id: number; name: string; email: string; subject: string; message: string; createdAt: string }
): Promise<void> {
  const brand = getBrandConfig(db);
  const subjectLine = `[${brand.shortName} Contact #${msg.id}] ${msg.subject || 'New website inquiry'} — ${msg.name}`;
  const siteHost = brand.siteDomain || brand.siteName;
  const text = [
    `New Contact Us message received on ${siteHost} (saved to SQLite #${msg.id})`,
    '',
    `From: ${msg.name} <${msg.email}>`,
    `Subject: ${msg.subject || '(No Subject)'}`,
    `Submitted: ${msg.createdAt}`,
    '',
    msg.message,
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181715; max-width: 600px;">
      <h2 style="color: #C42026; margin-bottom: 8px;">New Contact Us Message (#${msg.id})</h2>
      <p style="font-size: 13px; color: #5E5952; margin-top: 0;">
        Saved in Admin Panel &rarr; Messages &middot; Hit Reply to respond directly to the sender.
      </p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
        <tr><td style="padding: 6px 0; color: #6B655D; width: 90px;"><strong>From:</strong></td><td>${escapeHtml(msg.name)} &lt;${escapeHtml(msg.email)}&gt;</td></tr>
        <tr><td style="padding: 6px 0; color: #6B655D;"><strong>Subject:</strong></td><td>${escapeHtml(msg.subject || '(No Subject)')}</td></tr>
        <tr><td style="padding: 6px 0; color: #6B655D;"><strong>Time:</strong></td><td>${escapeHtml(msg.createdAt)}</td></tr>
      </table>
      <div style="background: #FAF8F5; border: 1px solid #E6E1D9; border-radius: 10px; padding: 14px; white-space: pre-wrap; line-height: 1.6; font-size: 14px;">${escapeHtml(msg.message)}</div>
    </div>
  `;

  await sendMailViaConfiguredProvider(db, {
    subject: subjectLine,
    replyTo: msg.email,
    text,
    html,
  });
}
