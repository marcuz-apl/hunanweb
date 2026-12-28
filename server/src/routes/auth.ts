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

interface FullUserRow {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
  role: string;
  mfa_enabled: number;
  mfa_secret: string;
  mfa_pending_secret: string;
  mfa_recovery_hashes: string;
  mfa_last_step: number;
  mfa_enabled_at: string;
  created_at: string;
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

  router.post('/change-password', requireAuth(db), (req: AuthedRequest, res) => {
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

  // --- Security & MFA Management (Admin Role Accounts: admin & sitemgr) ---
  router.get('/security', requireAuth(db), (req: AuthedRequest, res) => {
    const nowIso = new Date().toISOString();
    const rows = db
      .prepare(
        `SELECT u.id, u.username, u.display_name, u.role, u.mfa_enabled, u.mfa_enabled_at,
                u.mfa_recovery_hashes, u.created_at,
                (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS active_sessions
         FROM users u
         ORDER BY CASE WHEN u.username = 'admin' THEN 0 WHEN u.username = 'sitemgr' THEN 1 ELSE 2 END, u.id ASC`
      )
      .all(nowIso) as Array<{
      id: number;
      username: string;
      display_name: string;
      role: string;
      mfa_enabled: number;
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
      mfa_enabled_at: r.mfa_enabled_at || '',
      recovery_codes_remaining: parseRecoveryHashes(r.mfa_recovery_hashes).length,
      active_sessions: Number(r.active_sessions || 0),
      created_at: r.created_at,
    }));

    res.json({
      currentUser: req.user,
      accounts,
    });
  });

  router.post('/mfa/setup', requireAuth(db), async (req: AuthedRequest, res) => {
    const secret = generateTotpSecret();
    const otpauthUri = buildOtpAuthUri(req.user!.username, secret, 'HAWC Admin');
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

  router.post('/mfa/enable', requireAuth(db), (req: AuthedRequest, res) => {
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

  router.post('/mfa/disable', requireAuth(db), (req: AuthedRequest, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const code = String(req.body?.code || '').trim();

    const row = db
      .prepare('SELECT password_hash, mfa_enabled, mfa_secret, mfa_recovery_hashes, mfa_last_step FROM users WHERE id = ?')
      .get(req.user!.id) as FullUserRow | undefined;

    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect' });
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

  router.post('/mfa/recovery-codes', requireAuth(db), (req: AuthedRequest, res) => {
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

  router.post('/security/revoke-other-sessions', requireAuth(db), (req: AuthedRequest, res) => {
    const currentToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const revoked = revokeOtherSessions(db, req.user!.id, currentToken);
    res.json({ ok: true, revoked });
  });

  // Peer-admin password reset (e.g., admin setting/resetting sitemgr password or vice versa)
  router.post('/security/users/:id/reset-password', requireAuth(db), (req: AuthedRequest, res) => {
    const targetId = Number(req.params.id);
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!Number.isInteger(targetId)) {
      res.status(400).json({ error: 'Invalid user ID' });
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

    res.json({ ok: true, username: target.username });
  });

  // Self or peer-admin 2FA revocation (for lost cellphone recovery)
  router.post('/security/users/:id/reset-mfa', requireAuth(db), (req: AuthedRequest, res) => {
    const targetId = Number(req.params.id);
    const currentPassword = String(req.body?.currentPassword || '');

    if (!Number.isInteger(targetId)) {
      res.status(400).json({ error: 'Invalid user ID' });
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

    res.json({ ok: true, username: target.username });
  });

  return router;
}
