import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { getBrandConfig } from './brand.js';

function escapeHtmlAttr(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function getPublicOrigin(req: Request): string {
  const xfProto = typeof req.headers['x-forwarded-proto'] === 'string'
    ? req.headers['x-forwarded-proto'].split(',')[0].trim()
    : '';
  const proto = xfProto === 'https' || xfProto === 'http' ? xfProto : req.protocol || 'http';
  const host = (typeof req.headers['x-forwarded-host'] === 'string'
    ? req.headers['x-forwarded-host'].split(',')[0].trim()
    : req.get('host')) || '127.0.0.1:6010';
  return `${proto}://${host}`;
}

function isShareFriendlyImage(urlPath: string): boolean {
  if (!urlPath) return false;
  const low = urlPath.toLowerCase().split('?')[0];
  // WeChat & WhatsApp link previews reliably render raster images (jpg/png/webp/gif), not SVG
  return /\.(jpe?g|png|webp|gif)$/.test(low);
}

function toAbsoluteUrl(origin: string, maybeRel: string, fallbackLogo = ''): string {
  if (!maybeRel) return fallbackLogo ? toAbsoluteUrl(origin, fallbackLogo) : '';
  if (/^https?:\/\//i.test(maybeRel)) return maybeRel;
  return `${origin}${maybeRel.startsWith('/') ? maybeRel : `/${maybeRel}`}`;
}

interface ResolvedMeta {
  siteName?: string;
  title: string;
  description: string;
  image: string;
  url: string;
  type: 'website' | 'article';
  noindex?: boolean;
}

function resolvePageMeta(db: DatabaseSync, req: Request): ResolvedMeta {
  const origin = getPublicOrigin(req);
  const reqPath = req.path || '/';
  const brand = getBrandConfig(db);
  const siteName = brand.siteName;
  const siteTagline = brand.tagline;
  const defaultImg = brand.logoPath ? toAbsoluteUrl(origin, brand.logoPath) : '';

  if (reqPath.startsWith('/admin')) {
    return {
      siteName,
      title: `Admin Studio · ${siteName}`,
      description: siteTagline,
      image: defaultImg,
      url: `${origin}${reqPath}`,
      type: 'website',
      noindex: true,
    };
  }

  // /post/:id or /post/:id/:slug
  const postMatch = /^\/post\/(\d+)(?:\/|$)/.exec(reqPath);
  if (postMatch) {
    const postId = Number(postMatch[1]);
    const post = db
      .prepare(
        `SELECT id, slug, title, excerpt, cover_image, featured_image
         FROM posts WHERE id = ? AND type = 'post' AND status = 'published'`
      )
      .get(postId) as
      | { id: number; slug: string; title: string; excerpt: string; cover_image: string; featured_image: string }
      | undefined;

    if (post) {
      const candidateImg = isShareFriendlyImage(post.featured_image)
        ? post.featured_image
        : isShareFriendlyImage(post.cover_image)
          ? post.cover_image
          : '';
      return {
        title: `${post.title} — ${siteName}`,
        description: (post.excerpt || siteTagline).slice(0, 220),
        image: candidateImg ? toAbsoluteUrl(origin, candidateImg) : defaultImg,
        url: `${origin}/post/${post.id}/${encodeURIComponent(post.slug)}`,
        type: 'article',
      };
    }
  }

  // /rsvp/:id (shareable Event RSVP page for WeChat / WhatsApp)
  const rsvpMatch = /^\/rsvp\/(\d+)\/?$/.exec(reqPath);
  if (rsvpMatch) {
    const annId = Number(rsvpMatch[1]);
    const ann = db
      .prepare(
        `SELECT id, title, title_zh, body, event_date, venue, venue_address, audience
         FROM announcements WHERE id = ? AND is_active = 1 AND rsvp_enabled = 1`
      )
      .get(annId) as
      | {
          id: number;
          title: string;
          title_zh: string;
          body: string;
          event_date: string;
          venue: string;
          venue_address: string;
          audience: string;
        }
      | undefined;
    if (ann && ann.audience === 'public') {
      const venuePart = ann.venue || ann.venue_address;
      const descParts = [
        ann.event_date ? `Date: ${ann.event_date}` : '',
        venuePart ? `Venue: ${venuePart}` : '',
        ann.body || '',
      ].filter(Boolean);
      return {
        title: `RSVP: ${ann.title}${ann.title_zh ? ` (${ann.title_zh})` : ''} — ${siteName}`,
        description: (descParts.join(' · ') || siteTagline).slice(0, 220),
        image: defaultImg,
        url: `${origin}/rsvp/${ann.id}`,
        type: 'website',
      };
    }
  }

  // /poll/:id (shareable Community Poll page for WeChat / WhatsApp; council polls stay private & noindex)
  const pollMatch = /^\/poll\/(\d+)\/?$/.exec(reqPath);
  if (pollMatch) {
    const pollId = Number(pollMatch[1]);
    const poll = db
      .prepare(
        `SELECT id, title, title_zh, description, audience, is_active
         FROM polls WHERE id = ? AND is_active = 1`
      )
      .get(pollId) as
      | { id: number; title: string; title_zh: string; description: string; audience: string; is_active: number }
      | undefined;
    if (poll) {
      if (poll.audience === 'council') {
        return {
          title: `Council Poll — ${siteName}`,
          description: 'Private poll restricted to authorized Council Committee members.',
          image: defaultImg,
          url: `${origin}/poll/${poll.id}`,
          type: 'website',
          noindex: true,
        };
      }
      return {
        title: `Poll: ${poll.title}${poll.title_zh ? ` (${poll.title_zh})` : ''} — ${siteName}`,
        description: (poll.description || 'Cast your vote and view live community poll results.').slice(0, 220),
        image: defaultImg,
        url: `${origin}/poll/${poll.id}`,
        type: 'website',
      };
    }
  }

  // /page/:slug (never leak private council page details)
  const pageMatch = /^\/page\/([^/]+)\/?$/.exec(reqPath);
  if (pageMatch) {
    const slug = decodeURIComponent(pageMatch[1]);
    if (slug === 'internalarchive' || slug === 'council') {
      return {
        title: `Internal Archive — ${siteName}`,
        description: 'Authorized Council Committee internal document archive.',
        image: defaultImg,
        url: `${origin}/page/internalarchive`,
        type: 'website',
        noindex: true,
      };
    }
    const pageRow = db
      .prepare(
        `SELECT slug, title, excerpt, cover_image, featured_image
         FROM posts WHERE slug = ? AND type = 'page' AND status = 'published'`
      )
      .get(slug) as
      | { slug: string; title: string; excerpt: string; cover_image: string; featured_image: string }
      | undefined;
    if (pageRow) {
      const candidateImg = isShareFriendlyImage(pageRow.featured_image)
        ? pageRow.featured_image
        : isShareFriendlyImage(pageRow.cover_image)
          ? pageRow.cover_image
          : '';
      return {
        title: `${pageRow.title} — ${siteName}`,
        description: (pageRow.excerpt || siteTagline).slice(0, 220),
        image: candidateImg ? toAbsoluteUrl(origin, candidateImg) : defaultImg,
        url: `${origin}/page/${encodeURIComponent(pageRow.slug)}`,
        type: 'website',
      };
    }
  }

  if (reqPath === '/gallery') {
    return {
      siteName,
      title: `Community Media Gallery — ${siteName}`,
      description: `Curated community photos and HD videos of ${siteName}${brand.establishedYear ? ` since ${brand.establishedYear}` : ''}.`,
      image: defaultImg,
      url: `${origin}/gallery`,
      type: 'website',
    };
  }

  if (reqPath === '/posts') {
    return {
      siteName,
      title: `Stories & Archive — ${siteName}`,
      description: siteTagline,
      image: defaultImg,
      url: `${origin}/posts`,
      type: 'website',
    };
  }

  return {
    siteName,
    title: brand.siteNameZh ? `${siteName} · ${brand.siteNameZh}` : siteName,
    description: siteTagline,
    image: defaultImg,
    url: `${origin}${reqPath === '/' ? '/' : reqPath}`,
    type: 'website',
  };
}

export function injectMetaIntoHtml(html: string, meta: ResolvedMeta): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeImg = escapeHtmlAttr(meta.image);
  const safeUrl = escapeHtmlAttr(meta.url);
  const safeSiteName = escapeHtmlAttr(meta.siteName || 'Community Association Portal');

  const ogTags = [
    `<meta name="description" content="${safeDesc}" />`,
    meta.noindex ? `<meta name="robots" content="noindex, nofollow" />` : '',
    `<meta property="og:type" content="${meta.type}" />`,
    `<meta property="og:site_name" content="${safeSiteName}" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDesc}" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta property="og:image" content="${safeImg}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<meta name="twitter:image" content="${safeImg}" />`,
  ]
    .filter(Boolean)
    .join('\n    ');

  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  out = out.replace(/<meta\s+name="description"[^>]*>/i, '');
  if (out.includes('</head>')) {
    out = out.replace('</head>', `    ${ogTags}\n  </head>`);
  }
  return out;
}

export function createSeoHandlers(db: DatabaseSync, clientDistDir?: string) {
  let cachedHtml = '';
  let cachedMtime = 0;

  const readIndexHtml = (): string | null => {
    if (!clientDistDir) return null;
    const indexPath = path.join(clientDistDir, 'index.html');
    if (!fs.existsSync(indexPath)) return null;
    const stat = fs.statSync(indexPath);
    if (!cachedHtml || stat.mtimeMs !== cachedMtime) {
      cachedHtml = fs.readFileSync(indexPath, 'utf8');
      cachedMtime = stat.mtimeMs;
    }
    return cachedHtml;
  };

  const robotsTxt = (req: Request, res: Response) => {
    const origin = getPublicOrigin(req);
    res.type('text/plain; charset=utf-8').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        'Disallow: /page/internalarchive',
        'Disallow: /page/council',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        '',
      ].join('\n')
    );
  };

  const sitemapXml = (req: Request, res: Response) => {
    const origin = getPublicOrigin(req);
    const urls: Array<{ loc: string; lastmod?: string; priority: string }> = [
      { loc: `${origin}/`, priority: '1.0' },
      { loc: `${origin}/posts`, priority: '0.8' },
      { loc: `${origin}/gallery`, priority: '0.8' },
    ];

    const pages = db
      .prepare(
        `SELECT slug, updated_at, published_at
         FROM posts
         WHERE type = 'page' AND status = 'published' AND slug != 'internalarchive' AND slug != 'council'
         ORDER BY CASE WHEN sort_order > 0 THEN sort_order ELSE 999 END ASC, id ASC`
      )
      .all() as Array<{ slug: string; updated_at: string; published_at: string }>;

    for (const p of pages) {
      const lm = (p.updated_at || p.published_at || '').slice(0, 10);
      urls.push({
        loc: `${origin}/page/${encodeURIComponent(p.slug)}`,
        lastmod: /^\d{4}-\d{2}-\d{2}$/.test(lm) ? lm : undefined,
        priority: '0.7',
      });
    }

    const posts = db
      .prepare(
        `SELECT id, slug, updated_at, published_at
         FROM posts
         WHERE type = 'post' AND status = 'published'
         ORDER BY published_at DESC, id DESC`
      )
      .all() as Array<{ id: number; slug: string; updated_at: string; published_at: string }>;

    for (const p of posts) {
      const lm = (p.updated_at || p.published_at || '').slice(0, 10);
      urls.push({
        loc: `${origin}/post/${p.id}/${encodeURIComponent(p.slug)}`,
        lastmod: /^\d{4}-\d{2}-\d{2}$/.test(lm) ? lm : undefined,
        priority: '0.6',
      });
    }

    const xmlBody = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((u) =>
        [
          '  <url>',
          `    <loc>${escapeXml(u.loc)}</loc>`,
          u.lastmod ? `    <lastmod>${escapeXml(u.lastmod)}</lastmod>` : '',
          `    <priority>${u.priority}</priority>`,
          '  </url>',
        ]
          .filter(Boolean)
          .join('\n')
      ),
      '</urlset>',
    ].join('\n');

    res.type('application/xml; charset=utf-8').send(xmlBody);
  };

  const spaHtmlFallback = (req: Request, res: Response) => {
    const html = readIndexHtml();
    if (!html) {
      res.status(404).send('Not found');
      return;
    }
    const meta = resolvePageMeta(db, req);
    res.setHeader('Cache-Control', 'no-cache');
    res.type('text/html; charset=utf-8').send(injectMetaIntoHtml(html, meta));
  };

  return { robotsTxt, sitemapXml, spaHtmlFallback };
}
