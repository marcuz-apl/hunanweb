import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireAdminRole } from '../auth.js';
import { logAudit } from '../audit.js';
import { getBrandConfig } from '../brand.js';

interface GeoInfo {
  country: string;
  country_code: string;
  region: string;
  city: string;
}

interface VisitorRow {
  id: number;
  guid: string;
  ip_address: string;
  country: string;
  country_code: string;
  region: string;
  city: string;
  entry_path: string;
  last_path: string;
  page_views: number;
  visited_at: string;
  last_seen_at: string;
  duration_seconds: number;
}

const GEO_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const inFlightGeo = new Map<string, Promise<GeoInfo | null>>();

export function normalizeIp(raw: string): string {
  let ip = String(raw || '').trim();
  if (!ip) return '';
  // Take first entry from comma-separated X-Forwarded-For
  if (ip.includes(',')) {
    ip = ip.split(',')[0].trim();
  }
  // Strip IPv6 brackets and optional port (e.g. [::1]:12345 or 1.2.3.4:12345)
  if (ip.startsWith('[')) {
    const end = ip.indexOf(']');
    if (end !== -1) ip = ip.slice(1, end);
  } else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) {
    ip = ip.split(':')[0];
  }
  // Strip IPv4-mapped IPv6 prefix ::ffff:
  if (ip.toLowerCase().startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  return ip.slice(0, 64);
}

export function extractClientIp(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return normalizeIp(cfIp);
  }
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    // Prefer the first non-empty entry (leftmost = original client)
    const parts = xff.split(',').map((s) => normalizeIp(s)).filter(Boolean);
    if (parts.length > 0) return parts[0];
  }
  const xReal = req.headers['x-real-ip'];
  if (typeof xReal === 'string' && xReal.trim()) {
    return normalizeIp(xReal);
  }
  return normalizeIp(req.ip || req.socket?.remoteAddress || '');
}

export function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  const low = ip.toLowerCase();
  if (low === '::1' || low === 'localhost' || low === '0.0.0.0' || low === '::') return true;
  if (low.startsWith('127.')) return true;
  if (low.startsWith('10.')) return true;
  if (low.startsWith('192.168.')) return true;
  if (low.startsWith('169.254.')) return true;
  if (low.startsWith('fc') || low.startsWith('fd') || low.startsWith('fe80:')) return true;
  const m172 = /^172\.(\d+)\./.exec(low);
  if (m172) {
    const oct = Number(m172[1]);
    if (oct >= 16 && oct <= 31) return true;
  }
  return false;
}

function sanitizePath(raw: unknown): string {
  const s = String(raw || '/').trim();
  if (!s.startsWith('/')) return '/';
  return s.slice(0, 240);
}

function sanitizeGuid(raw: unknown): string {
  const s = String(raw || '').trim();
  if (/^[a-zA-Z0-9-]{8,64}$/.test(s)) return s;
  return crypto.randomUUID();
}

export function shortenGuid(guid: string): string {
  return guid.replace(/-/g, '').slice(0, 8).toLowerCase();
}

function getCachedGeo(db: DatabaseSync, ip: string): GeoInfo | null {
  if (!ip) return null;
  if (isPrivateOrLocalIp(ip)) {
    return { country: 'Local Network', country_code: 'LO', region: 'LAN', city: '' };
  }
  const row = db
    .prepare('SELECT country, country_code, region, city, updated_at FROM ip_geo_cache WHERE ip_address = ?')
    .get(ip) as (GeoInfo & { updated_at: string }) | undefined;
  if (!row) return null;
  const age = Date.now() - new Date(row.updated_at).getTime();
  if (Number.isFinite(age) && age < GEO_CACHE_TTL_MS && row.country) {
    return {
      country: row.country,
      country_code: row.country_code,
      region: row.region,
      city: row.city,
    };
  }
  return null;
}

async function fetchPublicGeo(ip: string): Promise<GeoInfo | null> {
  if (process.env.DISABLE_GEOIP_LOOKUP === '1') return null;

  // Primary: ipwho.is (HTTPS, no API key required)
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(2500),
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean;
        country?: string;
        country_code?: string;
        region?: string;
        city?: string;
      };
      if (data && data.success !== false && data.country) {
        return {
          country: String(data.country || '').slice(0, 80),
          country_code: String(data.country_code || '').toUpperCase().slice(0, 8),
          region: String(data.region || '').slice(0, 80),
          city: String(data.city || '').slice(0, 80),
        };
      }
    }
  } catch {
    // try fallback
  }

  // Fallback: ip-api.com (no API key required)
  try {
    const res = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,countryCode,regionName,city`,
      {
        signal: AbortSignal.timeout(2500),
        headers: { Accept: 'application/json' },
      }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        status?: string;
        country?: string;
        countryCode?: string;
        regionName?: string;
        city?: string;
      };
      if (data && data.status === 'success' && data.country) {
        return {
          country: String(data.country || '').slice(0, 80),
          country_code: String(data.countryCode || '').toUpperCase().slice(0, 8),
          region: String(data.regionName || '').slice(0, 80),
          city: String(data.city || '').slice(0, 80),
        };
      }
    }
  } catch {
    // non-fatal offline fallback
  }

  return null;
}

function enrichGeoInBackground(db: DatabaseSync, ip: string, fallbackCountryCode?: string): void {
  if (!ip || isPrivateOrLocalIp(ip)) return;
  if (inFlightGeo.has(ip)) return;

  const task = fetchPublicGeo(ip)
    .then((geo) => {
      const resolved: GeoInfo | null =
        geo ||
        (fallbackCountryCode
          ? { country: fallbackCountryCode, country_code: fallbackCountryCode, region: '', city: '' }
          : null);
      if (!resolved) return null;
      const now = new Date().toISOString();
      try {
        db.prepare(
          `INSERT INTO ip_geo_cache (ip_address, country, country_code, region, city, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(ip_address) DO UPDATE SET
             country = excluded.country,
             country_code = excluded.country_code,
             region = excluded.region,
             city = excluded.city,
             updated_at = excluded.updated_at`
        ).run(ip, resolved.country, resolved.country_code, resolved.region, resolved.city, now);

        db.prepare(
          `UPDATE visitor_logs
           SET country = ?, country_code = ?, region = ?, city = ?
           WHERE ip_address = ? AND (country = '' OR country = 'Unknown' OR length(country) = 2 OR region = '')`
        ).run(resolved.country, resolved.country_code, resolved.region, resolved.city, ip);
      } catch {
        // ignore if DB closed during shutdown/tests
      }
      return resolved;
    })
    .finally(() => {
      inFlightGeo.delete(ip);
    });

  inFlightGeo.set(ip, task);
}

function formatVisitor(row: VisitorRow) {
  return {
    ...row,
    id: Number(row.id),
    short_guid: shortenGuid(row.guid),
    page_views: Number(row.page_views || 1),
    duration_seconds: Number(row.duration_seconds || 0),
  };
}

export function createPublicVisitorsRouter(db: DatabaseSync): Router {
  const router = Router();

  router.post('/visit', (req, res) => {
    const guid = sanitizeGuid(req.body?.guid);
    const visitPath = sanitizePath(req.body?.path);
    const now = new Date().toISOString();

    const existing = db
      .prepare('SELECT id, visited_at, duration_seconds FROM visitor_logs WHERE guid = ?')
      .get(guid) as { id: number; visited_at: string; duration_seconds: number } | undefined;

    if (existing) {
      db.prepare(
        `UPDATE visitor_logs
         SET last_path = ?, last_seen_at = ?, page_views = page_views + 1
         WHERE id = ?`
      ).run(visitPath, now, existing.id);
      res.json({ guid, shortGuid: shortenGuid(guid) });
      return;
    }

    const ip = extractClientIp(req);
    const cfCountry =
      typeof req.headers['cf-ipcountry'] === 'string' && /^[A-Z]{2}$/i.test(req.headers['cf-ipcountry'].trim())
        ? req.headers['cf-ipcountry'].trim().toUpperCase()
        : '';

    const cached = getCachedGeo(db, ip);
    const country = cached?.country || (cfCountry && cfCountry !== 'XX' && cfCountry !== 'T1' ? cfCountry : '');
    const countryCode = cached?.country_code || (cfCountry && cfCountry !== 'XX' && cfCountry !== 'T1' ? cfCountry : '');
    const region = cached?.region || '';
    const city = cached?.city || '';

    db.prepare(
      `INSERT INTO visitor_logs
       (guid, ip_address, country, country_code, region, city, entry_path, last_path, page_views, visited_at, last_seen_at, duration_seconds)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 0)`
    ).run(guid, ip, country, countryCode, region, city, visitPath, visitPath, now, now);

    if (!cached && !isPrivateOrLocalIp(ip)) {
      enrichGeoInBackground(db, ip, countryCode || undefined);
    }

    res.status(201).json({ guid, shortGuid: shortenGuid(guid) });
  });

  router.post('/visit/ping', (req, res) => {
    const rawGuid = String(req.body?.guid || '').trim();
    if (!/^[a-zA-Z0-9-]{8,64}$/.test(rawGuid)) {
      res.status(400).json({ error: 'Invalid visit guid' });
      return;
    }

    const existing = db
      .prepare('SELECT id, visited_at, last_path, duration_seconds FROM visitor_logs WHERE guid = ?')
      .get(rawGuid) as
      | { id: number; visited_at: string; last_path: string; duration_seconds: number }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Visit not found' });
      return;
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const visitedMs = new Date(existing.visited_at).getTime();
    const maxElapsed = Number.isFinite(visitedMs)
      ? Math.max(0, Math.min(86400, Math.round((nowMs - visitedMs) / 1000)))
      : 0;

    const reportedRaw = Number(req.body?.durationSeconds);
    let nextDuration = Number(existing.duration_seconds || 0);
    if (Number.isFinite(reportedRaw) && reportedRaw >= 0) {
      // Clamp client-reported active duration to server-elapsed window (+2s jitter tolerance)
      const clamped = Math.min(Math.round(reportedRaw), maxElapsed + 2, 86400);
      nextDuration = Math.max(nextDuration, clamped);
    } else {
      nextDuration = Math.max(nextDuration, maxElapsed);
    }

    const nextPath = req.body?.path ? sanitizePath(req.body.path) : existing.last_path;
    const isNav = Boolean(req.body?.path && sanitizePath(req.body.path) !== existing.last_path);

    db.prepare(
      `UPDATE visitor_logs
       SET last_seen_at = ?, last_path = ?, duration_seconds = ?, page_views = page_views + ?
       WHERE id = ?`
    ).run(nowIso, nextPath, nextDuration, isNav ? 1 : 0, existing.id);

    res.json({ ok: true, duration_seconds: nextDuration });
  });

  return router;
}

export function createAdminVisitorsRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use('/visitors', requireAdminRole);

  router.get('/visitors', (req, res) => {
    const q = String(req.query.q || '').trim();
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 10) || 10));
    const offset = (page - 1) * limit;

    const where: string[] = [];
    const params: Array<string | number> = [];

    if (q) {
      const like = `%${q}%`;
      where.push(
        '(guid LIKE ? OR replace(guid, \'-\', \'\') LIKE ? OR ip_address LIKE ? OR country LIKE ? OR country_code LIKE ? OR region LIKE ? OR city LIKE ? OR entry_path LIKE ? OR last_path LIKE ?)'
      );
      params.push(like, like, like, like, like, like, like, like, like);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const total = Number(
      (db.prepare(`SELECT COUNT(*) AS c FROM visitor_logs ${whereSql}`).get(...params) as { c: number }).c
    );

    const rows = db
      .prepare(
        `SELECT * FROM visitor_logs ${whereSql}
         ORDER BY visited_at DESC, id DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as unknown as VisitorRow[];

    const summary = db
      .prepare(
        `SELECT
           COUNT(*) AS totalVisits,
           SUM(CASE WHEN duration_seconds <= 0 THEN 1 ELSE 0 END) AS zeroStayCount,
           COUNT(DISTINCT CASE WHEN country != '' AND country != 'Local Network' THEN country END) AS uniqueCountries,
           COUNT(DISTINCT CASE WHEN region != '' AND region != 'LAN' THEN country || ':' || region END) AS uniqueRegions,
           COALESCE(AVG(CASE WHEN duration_seconds > 0 THEN duration_seconds END), 0) AS avgDurationSeconds
         FROM visitor_logs`
      )
      .get() as {
      totalVisits: number;
      zeroStayCount: number;
      uniqueCountries: number;
      uniqueRegions: number;
      avgDurationSeconds: number;
    };

    const totalVisitsNum = Number(summary?.totalVisits || 0);
    const topLocationRows = db
      .prepare(
        `SELECT
           CASE WHEN country = '' THEN 'Unknown' ELSE country END AS country,
           country_code,
           region,
           COUNT(*) AS visits
         FROM visitor_logs
         GROUP BY country, country_code, region
         ORDER BY visits DESC, country ASC
         LIMIT 8`
      )
      .all() as Array<{ country: string; country_code: string; region: string; visits: number }>;

    const topLocations = topLocationRows.map((r) => {
      const visits = Number(r.visits || 0);
      return {
        country: r.country,
        country_code: r.country_code || '',
        region: r.region || '',
        visits,
        percent: totalVisitsNum > 0 ? Math.round((visits / totalVisitsNum) * 100) : 0,
      };
    });

    res.json({
      items: rows.map(formatVisitor),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      stats: {
        totalVisits: totalVisitsNum,
        zeroStayCount: Number(summary?.zeroStayCount || 0),
        uniqueCountries: Number(summary?.uniqueCountries || 0),
        uniqueRegions: Number(summary?.uniqueRegions || 0),
        avgDurationSeconds: Math.round(Number(summary?.avgDurationSeconds || 0)),
      },
      topLocations,
    });
  });

  router.get('/visitors/export.csv', (req, res) => {
    const rows = db
      .prepare('SELECT * FROM visitor_logs ORDER BY visited_at DESC, id DESC')
      .all() as unknown as VisitorRow[];
    const csvCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const header = [
      'Short GUID',
      'Full GUID',
      'IP Address',
      'Country',
      'Country Code',
      'State/Province',
      'City',
      'Entry Path',
      'Last Path',
      'Views',
      'Visited At',
      'Stay (Seconds)',
    ];
    const lines = [
      header.map(csvCell).join(','),
      ...rows.map((r) =>
        [
          shortenGuid(r.guid),
          r.guid,
          r.ip_address,
          r.country || 'Unknown',
          r.country_code,
          r.region,
          r.city,
          r.entry_path,
          r.last_path,
          r.page_views,
          r.visited_at,
          r.duration_seconds,
        ]
          .map(csvCell)
          .join(',')
      ),
    ];
    logAudit(db, req, {
      action: 'visitors.export_csv',
      targetType: 'visitors',
      targetLabel: `${rows.length} record${rows.length === 1 ? '' : 's'}`,
    });
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filePrefix = getBrandConfig(db).filePrefix;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filePrefix}-visitor-log-${dateStamp}.csv"`);
    res.send('\uFEFF' + lines.join('\r\n'));
  });

  router.delete('/visitors/zero-stay', (req, res) => {
    const info = db.prepare('DELETE FROM visitor_logs WHERE duration_seconds <= 0').run();
    const deleted = Number(info.changes || 0);
    if (deleted > 0) {
      logAudit(db, req, {
        action: 'visitors.purge_zero_stay',
        targetType: 'visitors',
        targetLabel: `${deleted} record${deleted === 1 ? '' : 's'}`,
      });
    }
    res.json({ ok: true, deleted });
  });

  router.delete('/visitors/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid visitor log ID' });
      return;
    }
    const info = db.prepare('DELETE FROM visitor_logs WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Visitor record not found' });
      return;
    }
    res.json({ ok: true });
  });

  return router;
}
