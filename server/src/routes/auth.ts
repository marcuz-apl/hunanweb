import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  SESSION_COOKIE_NAME,
  createSession,
  deleteSession,
  getSessionUser,
  hashPassword,
  requireAuth,
  verifyPassword,
  type AuthedRequest,
} from '../auth.js';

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
      .prepare('SELECT id, username, display_name, password_hash, role FROM users WHERE username = ?')
      .get(username) as
      | { id: number; username: string; display_name: string; password_hash: string; role: string }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid username or password' });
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
      },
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

  return router;
}
