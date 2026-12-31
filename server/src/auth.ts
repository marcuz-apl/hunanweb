import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { NextFunction, Request, Response } from 'express';

export const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'portal_session';
export const COUNCIL_COOKIE_NAME = process.env.COUNCIL_COOKIE_NAME || 'portal_council_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MFA_CHALLENGE_TTL_MS = 5 * 60 * 1000;

export interface AuthUser {
  id: number;
  username: string;
  display_name: string;
  role: string;
  mfa_enabled: boolean;
  mfa_required: boolean;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(db: DatabaseSync, userId: number): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(hashToken(token), userId, expiresAt, now.toISOString());
  return { token, expiresAt };
}

export function getSessionUser(db: DatabaseSync, token: string | undefined): AuthUser | null {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.role, u.mfa_enabled, u.mfa_required, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | (Omit<AuthUser, 'mfa_enabled' | 'mfa_required'> & {
        mfa_enabled: number;
        mfa_required: number;
        expires_at: string;
      })
    | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return {
    id: Number(row.id),
    username: row.username,
    display_name: row.display_name,
    role: row.role,
    mfa_enabled: Boolean(row.mfa_enabled),
    mfa_required: Boolean(row.mfa_required),
  };
}

export function deleteSession(db: DatabaseSync, token: string | undefined): void {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

export function revokeOtherSessions(db: DatabaseSync, userId: number, currentToken: string | undefined): number {
  if (!currentToken) {
    const info = db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    return Number(info.changes);
  }
  const info = db
    .prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?')
    .run(userId, hashToken(currentToken));
  return Number(info.changes);
}

export function revokeAllUserSessions(db: DatabaseSync, userId: number): number {
  const info = db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  return Number(info.changes);
}

export function createMfaChallenge(db: DatabaseSync, userId: number): { token: string; expiresAt: string } {
  // Clean up expired challenges opportunistically
  db.prepare('DELETE FROM mfa_challenges WHERE expires_at <= ?').run(new Date().toISOString());
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + MFA_CHALLENGE_TTL_MS).toISOString();
  db.prepare(
    'INSERT INTO mfa_challenges (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(hashToken(token), userId, expiresAt, now.toISOString());
  return { token, expiresAt };
}

export function getMfaChallengeUserId(db: DatabaseSync, token: string | undefined): number | null {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = db
    .prepare('SELECT user_id, expires_at FROM mfa_challenges WHERE token_hash = ?')
    .get(tokenHash) as { user_id: number; expires_at: string } | undefined;
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM mfa_challenges WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return Number(row.user_id);
}

export function deleteMfaChallenge(db: DatabaseSync, token: string | undefined): void {
  if (!token) return;
  db.prepare('DELETE FROM mfa_challenges WHERE token_hash = ?').run(hashToken(token));
}

export function ensureSiteMgrAccount(db: DatabaseSync, defaultPassword?: string): void {
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get('sitemgr');
  if (existing) return;
  const pw = defaultPassword || process.env.SITEMGR_PASSWORD || process.env.ADMIN_PASSWORD || 'admin2026!';
  db.prepare(
    'INSERT INTO users (username, display_name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run('sitemgr', 'Site Manager', hashPassword(pw), 'admin', new Date().toISOString());
}

export function ensureEditorAccount(db: DatabaseSync, defaultPassword?: string): void {
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get('editor');
  if (existing) return;
  const pw =
    defaultPassword ||
    process.env.EDITOR_PASSWORD ||
    process.env.SITEMGR_PASSWORD ||
    process.env.ADMIN_PASSWORD ||
    'admin2026!';
  db.prepare(
    'INSERT INTO users (username, display_name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run('editor', 'Content Editor', hashPassword(pw), 'editor', new Date().toISOString());
}

export function requireAdminRole(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required for this section.' });
    return;
  }
  next();
}

export function requireNonEventMgrRole(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role === 'eventmgr') {
    res.status(403).json({ error: 'Event Manager accounts cannot access Posts, Pages, or Taxonomies.' });
    return;
  }
  next();
}

export function requireEventOrAdminRole(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'eventmgr')) {
    res.status(403).json({ error: 'Administrator or Event Manager privileges required for this section.' });
    return;
  }
  next();
}

export function requireAuth(db: DatabaseSync, opts?: { allowPendingMfa?: boolean }) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const user = getSessionUser(db, token);
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!opts?.allowPendingMfa && user.mfa_required && !user.mfa_enabled) {
      res.status(403).json({
        error: 'Two-factor authentication setup is required before accessing Admin resources.',
        mfaSetupRequired: true,
      });
      return;
    }
    req.user = user;
    next();
  };
}

export function createCouncilSession(db: DatabaseSync, email: string): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  db.prepare(
    'INSERT INTO council_sessions (token_hash, email, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(hashToken(token), email.toLowerCase(), expiresAt, now.toISOString());
  return { token, expiresAt };
}

export function getCouncilSessionEmail(db: DatabaseSync, token: string | undefined): string | null {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = db
    .prepare('SELECT email, expires_at FROM council_sessions WHERE token_hash = ?')
    .get(tokenHash) as { email: string; expires_at: string } | undefined;
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM council_sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  // Verify the council member's email is STILL active in the admin-managed allowlist!
  const allowed = db
    .prepare('SELECT id FROM council_access_emails WHERE lower(email) = lower(?) AND is_active = 1')
    .get(row.email);
  if (!allowed) {
    db.prepare('DELETE FROM council_sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return row.email;
}

export function deleteCouncilSession(db: DatabaseSync, token: string | undefined): void {
  if (!token) return;
  db.prepare('DELETE FROM council_sessions WHERE token_hash = ?').run(hashToken(token));
}

export function hasCouncilAccess(db: DatabaseSync, req: Request): { authorized: boolean; isAdmin: boolean; email: string | null } {
  const adminToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const adminUser = getSessionUser(db, adminToken);
  if (adminUser && adminUser.role === 'admin') {
    return { authorized: true, isAdmin: true, email: adminUser.username };
  }
  const councilToken = req.cookies?.[COUNCIL_COOKIE_NAME] as string | undefined;
  const councilEmail = getCouncilSessionEmail(db, councilToken);
  if (councilEmail) {
    return { authorized: true, isAdmin: false, email: councilEmail };
  }
  return { authorized: false, isAdmin: false, email: null };
}
