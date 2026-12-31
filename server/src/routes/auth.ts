import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import QRCode from 'qrcode';
import {
  SESSION_COOKIE_NAME,
  createMfaChallenge,
  createSession,
  deleteMfaChallenge,
  deleteSession,
  getMfaChallengeUserId,
  getSessionUser,
  hashPassword,
  requireAuth,
  revokeAllUserSessions,
  revokeOtherSessions,
  verifyPassword,
  type AuthedRequest,
} from '../auth.js';
import {
  buildOtpAuthUri,
  generateRecoveryCodes,
  generateTotpSecret,
  verifyAndConsumeRecoveryCode,
  verifyTotpCode,
} from '../totp.js';
import { getBrandConfig } from '../brand.js';
import { logAudit } from '../audit.js';

interface FullUserRow {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
  role: string;
  mfa_enabled: number;
  mfa_required: number;
  mfa_secret: string;
  mfa_pending_secret: string;
  mfa_recovery_hashes: string;
  mfa_last_step: number;
  mfa_enabled_at: string;
  created_at: string;
}

function isPrimaryAdmin(user: { username: string } | undefined): boolean {
  return (user?.username || '').toLowerCase() === 'admin';
}

function parseRecoveryHashes(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();

  router.post('/login', (req, res) => {
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required' });
      return;
    }

    const user = db
      .prepare('SELECT * FROM users WHERE lower(username) = lower(?)')
      .get(username) as FullUserRow | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid username or password' });
      return;
    }

    if (user.mfa_enabled && user.mfa_secret) {
      const challenge = createMfaChallenge(db, Number(user.id));
      res.json({
        mfaRequired: true,
        challengeToken: challenge.token,
        username: user.username,
        display_name: user.display_name,
      });
      return;
    }

    const { token } = createSession(db, Number(user.id));
    logAudit(db, req, {
      action: 'auth.login',
      targetType: 'session',
      targetLabel: user.username,
      actorUsername: user.username,
      actorRole: user.role,
    });
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      user: {
        id: Number(user.id),
        username: user.username,
        display_name: user.display_name,
        role: user.role,
        mfa_enabled: Boolean(user.mfa_enabled),
        mfa_required: Boolean(user.mfa_required),
      },
    });
  });

  router.post('/mfa/verify-login', (req, res) => {
    const challengeToken = String(req.body?.challengeToken || '').trim();
    const code = String(req.body?.code || '').trim();

    if (!challengeToken || !code) {
      res.status(400).json({ error: 'Verification code is required' });
      return;
    }

    const userId = getMfaChallengeUserId(db, challengeToken);
    if (!userId) {
      res.status(401).json({ error: 'Verification session expired. Please sign in again.' });
      return;
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as FullUserRow | undefined;
    if (!user || !user.mfa_enabled || !user.mfa_secret) {
      deleteMfaChallenge(db, challengeToken);
      res.status(401).json({ error: 'Invalid verification state. Please sign in again.' });
      return;
    }

    const totpCheck = verifyTotpCode(user.mfa_secret, code, Number(user.mfa_last_step || 0));
    let usedRecoveryCode = false;
    let remainingRecoveryCodes: number | undefined;

    if (totpCheck.valid) {
      db.prepare('UPDATE users SET mfa_last_step = ? WHERE id = ?').run(totpCheck.step, user.id);
    } else {
      const hashes = parseRecoveryHashes(user.mfa_recovery_hashes);
      const recCheck = verifyAndConsumeRecoveryCode(code, hashes);
      if (!recCheck.valid) {
        res.status(401).json({ error: 'Invalid authenticator or recovery code' });
        return;
      }
      usedRecoveryCode = true;
      remainingRecoveryCodes = recCheck.remaining.length;
      db.prepare('UPDATE users SET mfa_recovery_hashes = ? WHERE id = ?').run(
        JSON.stringify(recCheck.remaining),
        user.id
      );
    }

    deleteMfaChallenge(db, challengeToken);

    const { token } = createSession(db, Number(user.id));
    logAudit(db, req, {
      action: 'auth.login',
      targetType: 'session',
      targetLabel: user.username,
      actorUsername: user.username,
      actorRole: user.role,
    });
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      user: {
        id: Number(user.id),
        username: user.username,
        display_name: user.display_name,
        role: user.role,
        mfa_enabled: true,
        mfa_required: Boolean(user.mfa_required),
      },
      usedRecoveryCode,
      remainingRecoveryCodes,
    });
  });

  router.post('/logout', (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    deleteSession(db, token);
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  });

  router.get('/me', (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const user = getSessionUser(db, token);
    if (!user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user });
  });

  const authAllowPendingMfa = requireAuth(db, { allowPendingMfa: true });

  router.post('/change-password', authAllowPendingMfa, (req: AuthedRequest, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters' });
      return;
    }

    const row = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.user!.id) as { password_hash: string } | undefined;

    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect' });
      return;
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      hashPassword(newPassword),
      req.user!.id
    );

    res.json({ ok: true });
  });

  // --- Security & MFA Management (Portal Accounts: admin, sitemgr, editor) ---
  router.get('/security', authAllowPendingMfa, (req: AuthedRequest, res) => {
    const nowIso = new Date().toISOString();
    const isAdminRole = req.user?.role === 'admin';
    const sql = isAdminRole
      ? `SELECT u.id, u.username, u.display_name, u.role, u.mfa_enabled, u.mfa_required, u.mfa_enabled_at,
                u.mfa_recovery_hashes, u.created_at,
                (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS active_sessions
         FROM users u
         ORDER BY CASE WHEN u.username = 'admin' THEN 0 WHEN u.username = 'sitemgr' THEN 1 WHEN u.username = 'editor' THEN 2 ELSE 3 END, u.id ASC`
      : `SELECT u.id, u.username, u.display_name, u.role, u.mfa_enabled, u.mfa_required, u.mfa_enabled_at,
                u.mfa_recovery_hashes, u.created_at,
                (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS active_sessions
         FROM users u
         WHERE u.id = ?`;
    const rows = (isAdminRole
      ? db.prepare(sql).all(nowIso)
      : db.prepare(sql).all(nowIso, req.user!.id)) as Array<{
      id: number;
      username: string;
      display_name: string;
      role: string;
      mfa_enabled: number;
      mfa_required: number;
      mfa_enabled_at: string;
      mfa_recovery_hashes: string;
      created_at: string;
      active_sessions: number;
    }>;

    const accounts = rows.map((r) => ({
      id: Number(r.id),
      username: r.username,
      display_name: r.display_name,
      role: r.role,
      mfa_enabled: Boolean(r.mfa_enabled),
      mfa_required: Boolean(r.mfa_required),
      mfa_enabled_at: r.mfa_enabled_at || '',
      recovery_codes_remaining: parseRecoveryHashes(r.mfa_recovery_hashes).length,
      active_sessions: Number(r.active_sessions || 0),
      created_at: r.created_at,
    }));

    res.json({
      currentUser: req.user,
      canManageOtherAdmins: isPrimaryAdmin(req.user),
      accounts,
    });
  });

  router.post('/mfa/setup', authAllowPendingMfa, async (req: AuthedRequest, res) => {
    const secret = generateTotpSecret();
    const brand = getBrandConfig(db);
    const otpauthUri = buildOtpAuthUri(req.user!.username, secret, `${brand.shortName} Admin`);
    const qrSvg = await QRCode.toString(otpauthUri, {
      type: 'svg',
      margin: 1,
      width: 220,
      color: { dark: '#181715', light: '#FFFFFF' },
    });

    db.prepare('UPDATE users SET mfa_pending_secret = ? WHERE id = ?').run(secret, req.user!.id);

    res.json({
      secret,
      otpauthUri,
      qrSvg,
    });
  });

  router.post('/mfa/enable', authAllowPendingMfa, (req: AuthedRequest, res) => {
    const code = String(req.body?.code || '').trim();
    const row = db
      .prepare('SELECT mfa_pending_secret FROM users WHERE id = ?')
      .get(req.user!.id) as { mfa_pending_secret: string } | undefined;

    if (!row?.mfa_pending_secret) {
      res.status(400).json({ error: 'No pending MFA setup found. Click Set Up Authenticator App first.' });
      return;
    }

    const check = verifyTotpCode(row.mfa_pending_secret, code, 0);
    if (!check.valid) {
      res.status(400).json({ error: 'Invalid 6-digit code. Check your authenticator app clock and try again.' });
      return;
    }

    const { plain, hashes } = generateRecoveryCodes(8);
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE users
       SET mfa_enabled = 1,
           mfa_secret = ?,
           mfa_pending_secret = '',
           mfa_recovery_hashes = ?,
           mfa_last_step = ?,
           mfa_enabled_at = ?
       WHERE id = ?`
    ).run(row.mfa_pending_secret, JSON.stringify(hashes), check.step, now, req.user!.id);

    res.json({
      ok: true,
      recoveryCodes: plain,
      mfa_enabled_at: now,
    });
  });

  router.post('/mfa/disable', authAllowPendingMfa, (req: AuthedRequest, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const code = String(req.body?.code || '').trim();

    const row = db
      .prepare(
        'SELECT password_hash, mfa_enabled, mfa_required, mfa_secret, mfa_recovery_hashes, mfa_last_step FROM users WHERE id = ?'
      )
      .get(req.user!.id) as FullUserRow | undefined;

    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect' });
      return;
    }

    if (row.mfa_required && !isPrimaryAdmin(req.user)) {
      res.status(403).json({
        error: 'MFA is enforced by the primary administrator (admin). Contact admin to revoke your 2FA if you lost your phone.',
      });
      return;
    }

    // If a code is provided, validate it; if omitted (e.g. lost cellphone), allow password-confirmed revocation
    if (code && row.mfa_enabled && row.mfa_secret) {
      const totp = verifyTotpCode(row.mfa_secret, code, Number(row.mfa_last_step || 0));
      const rec = totp.valid
        ? { valid: true }
        : verifyAndConsumeRecoveryCode(code, parseRecoveryHashes(row.mfa_recovery_hashes));
      if (!rec.valid) {
        res.status(400).json({ error: 'Provided authenticator or recovery code is invalid' });
        return;
      }
    }

    db.prepare(
      `UPDATE users
       SET mfa_enabled = 0,
           mfa_secret = '',
           mfa_pending_secret = '',
           mfa_recovery_hashes = '[]',
           mfa_last_step = 0,
           mfa_enabled_at = ''
       WHERE id = ?`
    ).run(req.user!.id);

    const currentToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    revokeOtherSessions(db, req.user!.id, currentToken);

    res.json({ ok: true });
  });

  router.post('/mfa/recovery-codes', authAllowPendingMfa, (req: AuthedRequest, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const row = db
      .prepare('SELECT password_hash, mfa_enabled FROM users WHERE id = ?')
      .get(req.user!.id) as { password_hash: string; mfa_enabled: number } | undefined;

    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect' });
      return;
    }
    if (!row.mfa_enabled) {
      res.status(400).json({ error: 'Enable MFA before generating recovery codes' });
      return;
    }

    const { plain, hashes } = generateRecoveryCodes(8);
    db.prepare('UPDATE users SET mfa_recovery_hashes = ? WHERE id = ?').run(
      JSON.stringify(hashes),
      req.user!.id
    );

    res.json({ ok: true, recoveryCodes: plain });
  });

  router.post('/security/revoke-other-sessions', authAllowPendingMfa, (req: AuthedRequest, res) => {
    const currentToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const revoked = revokeOtherSessions(db, req.user!.id, currentToken);
    res.json({ ok: true, revoked });
  });

  // Primary admin creates a new portal account (admin or editor role)
  router.post('/security/users', requireAuth(db), (req: AuthedRequest, res) => {
    if (!isPrimaryAdmin(req.user)) {
      res.status(403).json({ error: 'Only the primary admin account can create portal accounts.' });
      return;
    }

    const currentPassword = String(req.body?.currentPassword || '');
    const username = String(req.body?.username || '').trim().toLowerCase();
    const displayName = String(req.body?.display_name || '').trim() || username;
    const password = String(req.body?.password || '');
    const roleRaw = String(req.body?.role || 'admin').trim().toLowerCase();
    const mfaRequired = Boolean(req.body?.mfa_required);

    if (roleRaw !== 'admin' && roleRaw !== 'editor' && roleRaw !== 'eventmgr') {
      res.status(400).json({ error: 'Role must be "admin", "editor", or "eventmgr".' });
      return;
    }
    const role: 'admin' | 'editor' | 'eventmgr' = roleRaw;

    if (!/^[a-z][a-z0-9._-]{2,31}$/.test(username)) {
      res.status(400).json({
        error: 'Username must be 3–32 characters, start with a letter, and use only letters, numbers, ., _, or -.',
      });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Initial password must be at least 6 characters.' });
      return;
    }

    const actor = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.user!.id) as { password_hash: string } | undefined;
    if (!actor || !verifyPassword(currentPassword, actor.password_hash)) {
      res.status(400).json({ error: 'Your current password is incorrect.' });
      return;
    }

    const exists = db.prepare('SELECT id FROM users WHERE lower(username) = lower(?)').get(username);
    if (exists) {
      res.status(409).json({ error: `Username "${username}" already exists.` });
      return;
    }

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO users (username, display_name, password_hash, role, mfa_required, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(username, displayName, hashPassword(password), role, mfaRequired ? 1 : 0, now);

    logAudit(db, req, {
      action: 'security.user_create',
      targetType: 'user',
      targetLabel: `${username} (${role})`,
    });

    res.status(201).json({
      account: {
        id: Number(info.lastInsertRowid),
        username,
        display_name: displayName,
        role,
        mfa_enabled: false,
        mfa_required: mfaRequired,
        mfa_enabled_at: '',
        recovery_codes_remaining: 0,
        active_sessions: 0,
        created_at: now,
      },
    });
  });

  // Primary admin deletes a non-primary admin account
  router.delete('/security/users/:id', requireAuth(db), (req: AuthedRequest, res) => {
    if (!isPrimaryAdmin(req.user)) {
      res.status(403).json({ error: 'Only the primary admin account can delete admin accounts.' });
      return;
    }

    const targetId = Number(req.params.id);
    const currentPassword = String(req.body?.currentPassword || '');
    if (!Number.isInteger(targetId)) {
      res.status(400).json({ error: 'Invalid user ID' });
      return;
    }
    if (targetId === req.user!.id) {
      res.status(400).json({ error: 'You cannot delete the primary admin account.' });
      return;
    }

    const actor = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.user!.id) as { password_hash: string } | undefined;
    if (!actor || !verifyPassword(currentPassword, actor.password_hash)) {
      res.status(400).json({ error: 'Your current password is incorrect.' });
      return;
    }

    const target = db.prepare('SELECT id, username FROM users WHERE id = ?').get(targetId) as
      | { id: number; username: string }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'Admin account not found' });
      return;
    }
    if (target.username.toLowerCase() === 'admin') {
      res.status(400).json({ error: 'You cannot delete the primary admin account.' });
      return;
    }

    revokeAllUserSessions(db, targetId);
    db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
    logAudit(db, req, {
      action: 'security.user_delete',
      targetType: 'user',
      targetLabel: target.username,
    });
    res.json({ ok: true, username: target.username });
  });

  // Primary admin sets or clears Force MFA policy for another account (e.g. sitemgr)
  router.post('/security/users/:id/mfa-policy', requireAuth(db), (req: AuthedRequest, res) => {
    const targetId = Number(req.params.id);
    const required = Boolean(req.body?.required);

    if (!Number.isInteger(targetId)) {
      res.status(400).json({ error: 'Invalid user ID' });
      return;
    }
    if (!isPrimaryAdmin(req.user)) {
      res.status(403).json({ error: 'Only the primary admin account can enforce MFA policies.' });
      return;
    }
    const target = db.prepare('SELECT id, username FROM users WHERE id = ?').get(targetId) as
      | { id: number; username: string }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'Admin account not found' });
      return;
    }
    if (target.username.toLowerCase() === 'admin') {
      res.status(400).json({ error: 'Primary admin manages its own MFA directly.' });
      return;
    }

    db.prepare('UPDATE users SET mfa_required = ? WHERE id = ?').run(required ? 1 : 0, targetId);
    logAudit(db, req, {
      action: 'security.mfa_policy',
      targetType: 'user',
      targetLabel: `${target.username} (${required ? 'Force MFA' : 'Optional MFA'})`,
    });
    res.json({ ok: true, username: target.username, mfa_required: required });
  });

  // Primary admin password reset for other accounts (e.g. admin resetting sitemgr password)
  router.post('/security/users/:id/reset-password', requireAuth(db), (req: AuthedRequest, res) => {
    const targetId = Number(req.params.id);
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!Number.isInteger(targetId)) {
      res.status(400).json({ error: 'Invalid user ID' });
      return;
    }
    if (targetId !== req.user!.id && !isPrimaryAdmin(req.user)) {
      res.status(403).json({ error: 'Only the primary admin account can reset another account password.' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters' });
      return;
    }

    const actor = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.user!.id) as { password_hash: string } | undefined;
    if (!actor || !verifyPassword(currentPassword, actor.password_hash)) {
      res.status(400).json({ error: 'Your current password is incorrect' });
      return;
    }

    const target = db.prepare('SELECT id, username FROM users WHERE id = ?').get(targetId) as
      | { id: number; username: string }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'Admin account not found' });
      return;
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), targetId);
    if (targetId !== req.user!.id) {
      revokeAllUserSessions(db, targetId);
    }
    logAudit(db, req, {
      action: 'security.password_reset',
      targetType: 'user',
      targetLabel: target.username,
    });

    res.json({ ok: true, username: target.username });
  });

  // Self or primary-admin 2FA revocation (for lost cellphone recovery)
  router.post('/security/users/:id/reset-mfa', authAllowPendingMfa, (req: AuthedRequest, res) => {
    const targetId = Number(req.params.id);
    const currentPassword = String(req.body?.currentPassword || '');

    if (!Number.isInteger(targetId)) {
      res.status(400).json({ error: 'Invalid user ID' });
      return;
    }
    if (targetId !== req.user!.id && !isPrimaryAdmin(req.user)) {
      res.status(403).json({ error: 'Only the primary admin account can revoke another account 2FA.' });
      return;
    }

    const actor = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.user!.id) as { password_hash: string } | undefined;
    if (!actor || !verifyPassword(currentPassword, actor.password_hash)) {
      res.status(400).json({ error: 'Your current password is incorrect' });
      return;
    }

    const target = db.prepare('SELECT id, username, mfa_required FROM users WHERE id = ?').get(targetId) as
      | { id: number; username: string; mfa_required: number }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'Admin account not found' });
      return;
    }
    if (targetId === req.user!.id && target.mfa_required && !isPrimaryAdmin(req.user)) {
      res.status(403).json({
        error: 'MFA is enforced by the primary administrator (admin). Contact admin if you lost your phone.',
      });
      return;
    }

    db.prepare(
      `UPDATE users
       SET mfa_enabled = 0,
           mfa_secret = '',
           mfa_pending_secret = '',
           mfa_recovery_hashes = '[]',
           mfa_last_step = 0,
           mfa_enabled_at = ''
       WHERE id = ?`
    ).run(targetId);

    if (targetId === req.user!.id) {
      const currentToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
      revokeOtherSessions(db, targetId, currentToken);
    } else {
      revokeAllUserSessions(db, targetId);
    }
    logAudit(db, req, {
      action: 'security.mfa_revoke',
      targetType: 'user',
      targetLabel: target.username,
    });

    res.json({ ok: true, username: target.username });
  });

  return router;
}
