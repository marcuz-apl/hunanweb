import type { Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AuthedRequest } from './auth.js';
import { extractClientIp } from './routes/visitors.js';

export interface AuditEntryInput {
  action: string;
  targetType?: string;
  targetLabel?: string;
  actorUsername?: string;
  actorRole?: string;
}

export function logAudit(db: DatabaseSync, req: Request, entry: AuditEntryInput): void {
  try {
    const authed = (req as AuthedRequest).user;
    const actorUsername = entry.actorUsername || authed?.username || 'system';
    const actorRole = entry.actorRole || authed?.role || 'admin';
    const ip = extractClientIp(req);
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO audit_logs (actor_username, actor_role, action, target_type, target_label, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      actorUsername.slice(0, 64),
      actorRole.slice(0, 32),
      entry.action.slice(0, 64),
      String(entry.targetType || '').slice(0, 40),
      String(entry.targetLabel || '').slice(0, 180),
      ip.slice(0, 64),
      now
    );
  } catch {
    // Audit logging must never break primary mutations
  }
}
