import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import {
  decodeHtmlEntities,
  estimateReadingMinutes,
  extractFirstImage,
  makeExcerpt,
  openDatabase,
  slugify,
  stripHtml,
} from './db.js';
import { ensureEditorAccount, ensureSiteMgrAccount, hashPassword } from './auth.js';
import { sanitizeRichHtml } from './sanitize.js';
import { generateAutoCoverSync } from './coverGenerator.js';

export interface SeedOptions {
  dbPath: string;
  rawDir: string;
  mediaDir: string;
  adminPassword?: string;
}

export interface SeedSummary {
  posts: number;
  pages: number;
  categories: number;
  tags: number;
  comments: number;
  media: number;
  videos: number;
}

interface RawWpItem {
  ID: number;
  title?: string;
  slug?: string;
  date?: string;
  modified?: string;
  status?: string;
  content?: string;
  excerpt?: string;
  URL?: string;
  featured_image?: string;
  author?: { name?: string };
  categories?: Record<string, { ID?: number; name?: string; slug?: string }>;
  tags?: Record<string, { ID?: number; name?: string; slug?: string }>;
  attachments?: Record<string, { URL?: string; videopress_guid?: string }>;
}

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.webm': 'video/webm',
  '.avi': 'video/x-msvideo',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function sanitizeFileSegment(seg: string): string {
  let decoded = seg;
  try {
    decoded = decodeURIComponent(seg);
  } catch {
    decoded = seg;
  }
  return decoded.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
}

export function inferMediaKind(ext: string): 'image' | 'video' | 'document' {
  const low = ext.toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg', '.ico'].includes(low)) {
    return 'image';
  }
  if (['.mp4', '.mov', '.m4v', '.webm', '.avi', '.mkv', '.ogv'].includes(low)) {
    return 'video';
  }
  return 'document';
}

export function inferMimeType(ext: string): string {
  return MIME_BY_EXT[ext.toLowerCase()] || 'application/octet-stream';
}

function buildVideoPressLocalMap(
  mediaDir: string,
  vpJson: Record<string, { title?: string; original?: string; poster?: string }>,
  manifestJson?: Record<string, { videoUrl: string; posterUrl?: string; title?: string }>
): Map<string, { videoUrl: string; posterUrl: string; title: string }> {
  const result = new Map<string, { videoUrl: string; posterUrl: string; title: string }>();
  const resolvedMedia = path.resolve(mediaDir);

  // 1. Prefer canonical YYYY/MM manifest (raw/api/video_manifest.json)
  if (manifestJson) {
    for (const [guid, entry] of Object.entries(manifestJson)) {
      if (!entry?.videoUrl) continue;
      const relVid = entry.videoUrl.replace(/^\/media\//, '');
      if (!fs.existsSync(path.join(resolvedMedia, relVid))) continue;
      let posterUrl = entry.posterUrl || '';
      if (posterUrl) {
        const relPoster = posterUrl.replace(/^\/media\//, '');
        if (!fs.existsSync(path.join(resolvedMedia, relPoster))) posterUrl = '';
      }
      result.set(guid, {
        videoUrl: entry.videoUrl,
        posterUrl,
        title: entry.title || vpJson[guid]?.title || guid,
      });
    }
  }

  // 2. Fallback: scan any remaining legacy GUID subfolders under media/video/
  const videoRoot = path.join(resolvedMedia, 'video');
  if (!fs.existsSync(videoRoot)) return result;

  for (const guid of fs.readdirSync(videoRoot)) {
    if (/^\d{4}$/.test(guid) || result.has(guid)) continue;
    const dir = path.join(videoRoot, guid);
    if (!fs.statSync(dir).isDirectory()) continue;
    const files = fs.readdirSync(dir);
    const mp4 = files.find((f) => f.toLowerCase().endsWith('.mp4'));
    const mov = files.find((f) => f.toLowerCase().endsWith('.mov'));
    const poster = files.find((f) => /\.(jpe?g|png|webp)$/i.test(f));
    const chosenVideo = mp4 || mov;
    if (chosenVideo) {
      result.set(guid, {
        videoUrl: `/media/video/${encodeURIComponent(guid)}/${encodeURIComponent(chosenVideo)}`,
        posterUrl: poster
          ? `/media/video/${encodeURIComponent(guid)}/${encodeURIComponent(poster)}`
          : '',
        title: vpJson[guid]?.title || guid,
      });
    }
  }
  return result;
}

type ImageManifest = Record<string, { fileUrl: string; filename?: string; title?: string }>;

function resolveUploadUrlToLocal(
  rawUrl: string,
  mediaDir: string,
  imageManifest?: ImageManifest
): string | null {
  if (!rawUrl) return null;
  const cleaned = decodeHtmlEntities(rawUrl.trim()).replace(/[).,;"']+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return null;
  }

  let host = parsed.hostname.toLowerCase();
  let urlPath = parsed.pathname;

  // Unwrap WordPress Photon CDN i0..i3.wp.com
  if (/^i[0-3]\.wp\.com$/.test(host)) {
    const m = urlPath.match(/^\/([^/]+)(\/.*)$/);
    if (m) {
      host = m[1].toLowerCase();
      urlPath = m[2];
    }
  }

  let relUploadPath: string | null = null;
  if (
    host === 'hunanweb.wordpress.com' ||
    host === 'www.hunanweb.wordpress.com' ||
    host === 'hunan.ca' ||
    host === 'www.hunan.ca'
  ) {
    const idx = urlPath.indexOf('/wp-content/uploads/');
    if (idx !== -1) {
      relUploadPath = urlPath.slice(idx + '/wp-content/uploads/'.length).replace(/\/+$/, '');
    }
  } else if (host === 'hunanweb.files.wordpress.com') {
    relUploadPath = urlPath.replace(/^\/+/, '').replace(/^wp-content\/uploads\//, '').replace(/\/+$/, '');
  }

  if (!relUploadPath) return null;
  const segments = relUploadPath.split('/').filter(Boolean).map(sanitizeFileSegment);
  if (segments.length === 0) return null;

  const candidateUrl = '/media/images/' + segments.map((s) => encodeURIComponent(s)).join('/');
  const mapped = imageManifest?.[candidateUrl];
  if (mapped?.fileUrl) {
    const mappedDisk = path.join(mediaDir, mapped.fileUrl.replace(/^\/media\//, ''));
    if (fs.existsSync(mappedDisk) && fs.statSync(mappedDisk).isFile()) {
      return mapped.fileUrl;
    }
  }

  const diskPath = path.join(mediaDir, 'images', ...segments);
  if (fs.existsSync(diskPath) && fs.statSync(diskPath).isFile()) {
    return candidateUrl;
  }
  return null;
}

function rewriteContentHtml(
  rawHtml: string,
  mediaDir: string,
  vpMap: Map<string, { videoUrl: string; posterUrl: string; title: string }>,
  permalinkMap: Map<string, string>,
  imageManifest?: ImageManifest
): string {
  if (!rawHtml) return '';
  let out = rawHtml;

  // 1. Remove VideoPress helper scripts
  out = out.replace(/<script[^>]+(?:videopress|v0\.wordpress\.com|video\.wordpress\.com)[^>]*><\/script>/gi, '');

  // 2. Replace VideoPress iframes with clean native HTML5 <video>
  out = out.replace(
    /<iframe[^>]+src=["']([^"']*(?:video\.wordpress\.com|videopress\.com)\/(?:embed|v)\/([A-Za-z0-9]+)[^"']*)["'][^>]*>\s*<\/iframe>/gi,
    (_match, _src, guid: string) => {
      const vp = vpMap.get(guid);
      if (!vp) return '';
      const posterAttr = vp.posterUrl ? ` poster="${vp.posterUrl}"` : '';
      return `<video controls preload="metadata" playsinline${posterAttr}><source src="${vp.videoUrl}" type="video/mp4"></video>`;
    }
  );

  // 3. Replace VideoPress inline <div class="video-player">...<video ... videos.files.wordpress.com/GUID/...></video></div>
  out = out.replace(
    /<div[^>]+class=["'][^"']*video-player[^"']*["'][^>]*>[\s\S]*?<video[^>]*>[\s\S]*?videos\.files\.wordpress\.com\/([A-Za-z0-9]+)\/[\s\S]*?<\/video>\s*<\/div>/gi,
    (_match, guid: string) => {
      const vp = vpMap.get(guid);
      if (!vp) return _match;
      const posterAttr = vp.posterUrl ? ` poster="${vp.posterUrl}"` : '';
      return `<figure class="hawc-video"><video controls preload="metadata" playsinline${posterAttr}><source src="${vp.videoUrl}" type="video/mp4"></video></figure>`;
    }
  );

  // 4. Catch any standalone videos.files.wordpress.com/<GUID>/ URLs in <video>, <source>, <img>
  out = out.replace(
    /https?:\/\/videos\.files\.wordpress\.com\/([A-Za-z0-9]+)\/([^\s"'<>]+)/gi,
    (full, guid: string, fname: string) => {
      const vp = vpMap.get(guid);
      if (!vp) return full;
      if (/\.(jpe?g|png|webp)$/i.test(fname)) {
        return vp.posterUrl || full;
      }
      return vp.videoUrl;
    }
  );

  // 5. Remove broken local Android WeChat img tag from 2018 post 948
  out = out.replace(/<img[^>]+src=["']\/storage\/emulated\/0\/[^"']*["'][^>]*\/?>/gi, '');

  // 6. Rewrite <img> tags: prefer data-orig-file / data-large-file / src and strip srcset/sizes
  out = out.replace(/<img\b([^>]*)>/gi, (_full, attrs: string) => {
    const getAttr = (name: string): string => {
      const m = attrs.match(new RegExp(`\\b${name}=["']([^"']+)["']`, 'i'));
      return m ? m[1] : '';
    };
    const origFile = getAttr('data-orig-file');
    const largeFile = getAttr('data-large-file');
    const src = getAttr('src');
    const alt = getAttr('alt');
    const title = getAttr('title');

    let resolved: string | null = null;
    for (const candidate of [origFile, largeFile, src]) {
      if (!candidate) continue;
      if (candidate.startsWith('/media/')) {
        resolved = candidate;
        break;
      }
      const local = resolveUploadUrlToLocal(candidate, mediaDir, imageManifest);
      if (local) {
        resolved = local;
        break;
      }
    }
    const finalSrc = resolved || src;
    if (!finalSrc) return '';
    const altAttr = alt ? ` alt="${alt.replace(/"/g, '&quot;')}"` : ' alt=""';
    const titleAttr = title ? ` title="${title.replace(/"/g, '&quot;')}"` : '';
    return `<img src="${finalSrc}"${altAttr}${titleAttr} loading="lazy" />`;
  });

  // 7. Rewrite href/src/poster attributes pointing to WordPress uploads or internal posts
  out = out.replace(
    /\b(href|src|poster)=["'](https?:\/\/[^"']+)["']/gi,
    (full, attr: string, url: string) => {
      const localUpload = resolveUploadUrlToLocal(url, mediaDir, imageManifest);
      if (localUpload) {
        return `${attr}="${localUpload}"`;
      }
      if (attr.toLowerCase() === 'href') {
        try {
          const parsed = new URL(decodeHtmlEntities(url));
          const host = parsed.hostname.toLowerCase();
          if (host === 'hunanweb.wordpress.com' || host === 'hunan.ca' || host === 'www.hunan.ca') {
            const p = parsed.pathname.replace(/\/+$/, '');
            const internalTarget = permalinkMap.get(p);
            if (internalTarget) {
              return `href="${internalTarget}"`;
            }
          }
        } catch {
          // ignore malformed URL
        }
      }
      return full;
    }
  );

  // Normalize legacy contact@hunan.ca email to info@hunan.ca
  out = out.replace(/contact@hunan\.ca/gi, 'info@hunan.ca');

  return sanitizeRichHtml(out);
}

export function syncMediaFromDisk(
  db: DatabaseSync,
  mediaDir: string,
  postMediaLinks?: Map<string, number>,
  vpTitles?: Map<string, string>
): number {
  const upsertStmt = db.prepare(`
    INSERT INTO media (file_path, filename, mime_type, media_kind, size_bytes, poster_path, title, alt_text, post_id, uploaded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(file_path) DO UPDATE SET
      size_bytes = excluded.size_bytes,
      poster_path = CASE WHEN excluded.poster_path != '' THEN excluded.poster_path ELSE media.poster_path END,
      post_id = COALESCE(media.post_id, excluded.post_id)
  `);

  let count = 0;

  // 1. Walk media/images/
  const imagesRoot = path.join(mediaDir, 'images');
  if (fs.existsSync(imagesRoot)) {
    const walk = (dir: string, relParts: string[]) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          // Keep auto-generated cover cards out of the public Photo Gallery
          if (relParts.length === 0 && entry.name === 'covers') continue;
          walk(fullPath, [...relParts, entry.name]);
        } else if (entry.isFile() && !entry.name.endsWith('.part')) {
          const stat = fs.statSync(fullPath);
          const ext = path.extname(entry.name);
          const relUrl = '/media/images/' + [...relParts, entry.name].map((s) => encodeURIComponent(s)).join('/');
          const kind = inferMediaKind(ext);
          const mime = inferMimeType(ext);
          const title = vpTitles?.get(relUrl) || path.basename(entry.name, ext).replace(/[-_]+/g, ' ');
          const postId = postMediaLinks?.get(relUrl) ?? null;
          upsertStmt.run(
            relUrl,
            entry.name,
            mime,
            kind,
            stat.size,
            '',
            title,
            title,
            postId,
            stat.mtime.toISOString()
          );
          count += 1;
        }
      }
    };
    walk(imagesRoot, []);
  }

  // 2. Walk media/video/ (supports both YYYY/MM/<stem>.mp4 + <stem>.poster.jpg and legacy GUID folders)
  const videoRoot = path.join(mediaDir, 'video');
  if (fs.existsSync(videoRoot)) {
    const walkVideo = (dir: string, relParts: string[]) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const fileNames = new Set(entries.filter((e) => e.isFile()).map((e) => e.name));
      const legacyGuid = relParts.length === 1 && !/^\d{4}$/.test(relParts[0]) ? relParts[0] : '';
      const legacyPosterFile = legacyGuid
        ? entries.find((e) => e.isFile() && /\.(jpe?g|png|webp)$/i.test(e.name))
        : undefined;
      const legacyPosterUrl = legacyPosterFile
        ? '/media/video/' + [...relParts, legacyPosterFile.name].map((s) => encodeURIComponent(s)).join('/')
        : '';

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walkVideo(fullPath, [...relParts, entry.name]);
        } else if (entry.isFile() && !entry.name.endsWith('.part')) {
          const ext = path.extname(entry.name);
          const kind = inferMediaKind(ext);
          // Skip video poster thumbnails (*.poster.* or images inside media/video/) from Photo Gallery
          if (kind === 'image') continue;
          const stat = fs.statSync(fullPath);
          const relUrl = '/media/video/' + [...relParts, entry.name].map((s) => encodeURIComponent(s)).join('/');
          const mime = inferMimeType(ext);
          const stem = path.basename(entry.name, ext);

          let posterUrl = legacyPosterUrl;
          if (!posterUrl) {
            for (const pext of ['.poster.jpg', '.poster.jpeg', '.poster.png', '.poster.webp', '.poster.svg']) {
              const cand = `${stem}${pext}`;
              if (fileNames.has(cand)) {
                posterUrl = '/media/video/' + [...relParts, cand].map((s) => encodeURIComponent(s)).join('/');
                break;
              }
            }
          }

          const title =
            vpTitles?.get(relUrl) ||
            (legacyGuid && vpTitles?.get(legacyGuid)) ||
            stem.replace(/[-_]+/g, ' ');
          const postId = postMediaLinks?.get(relUrl) ?? null;
          upsertStmt.run(
            relUrl,
            entry.name,
            mime,
            kind,
            stat.size,
            kind === 'video' ? posterUrl : '',
            title,
            title,
            postId,
            stat.mtime.toISOString()
          );
          count += 1;
        }
      }
    };
    walkVideo(videoRoot, []);
  }

  return count;
}

export function seedDatabase(options: SeedOptions): SeedSummary {
  const db = openDatabase(options.dbPath);

  const readJson = <T>(fname: string, fallback: T): T => {
    const p = path.join(options.rawDir, fname);
    if (!fs.existsSync(p)) return fallback;
    return JSON.parse(fs.readFileSync(p, 'utf-8')) as T;
  };

  const site = readJson<{ name?: string; description?: string }>('site.json', {});
  const rawPosts = readJson<RawWpItem[]>('posts.json', []);
  const rawPages = readJson<RawWpItem[]>('pages.json', []);
  const rawCategories = readJson<Array<{ ID: number; name: string; slug: string; description?: string }>>(
    'categories.json',
    []
  );
  const rawTags = readJson<Array<{ ID: number; name: string; slug: string }>>('tags.json', []);
  const rawComments = readJson<
    Array<{ ID: number; post?: { ID: number }; author?: { name?: string }; content?: string; date?: string; status?: string }>
  >('comments.json', []);
  const rawVp = readJson<Record<string, { title?: string; original?: string; poster?: string }>>('videopress.json', {});
  const videoManifest = readJson<Record<string, { videoUrl: string; posterUrl?: string; title?: string }>>(
    'video_manifest.json',
    {}
  );
  const imageManifest = readJson<ImageManifest>('image_manifest.json', {});

  const vpMap = buildVideoPressLocalMap(options.mediaDir, rawVp, videoManifest);
  const vpTitles = new Map<string, string>();
  for (const [guid, info] of vpMap.entries()) {
    vpTitles.set(guid, info.title);
    vpTitles.set(info.videoUrl, info.title);
  }
  for (const entry of Object.values(imageManifest)) {
    if (entry?.fileUrl && entry?.title) {
      vpTitles.set(entry.fileUrl, entry.title);
    }
  }

  // Build permalink map for internal link rewriting
  const permalinkMap = new Map<string, string>();
  const slugByPostId = new Map<number, string>();
  for (const p of rawPosts) {
    const s = slugify(p.slug || p.title || '', `post-${p.ID}`);
    slugByPostId.set(p.ID, s);
    if (p.URL) {
      try {
        const pathname = new URL(p.URL).pathname.replace(/\/+$/, '');
        permalinkMap.set(pathname, `/post/${p.ID}/${encodeURIComponent(s)}`);
      } catch {
        // ignore
      }
    }
  }
  const PAGE_SLUG_ALIASES: Record<string, string> = {
    orgchart: 'councildir',
    council: 'internalarchive',
    partnership: 'partners',
  };
  for (const pg of rawPages) {
    const rawS = slugify(pg.slug || pg.title || '', `page-${pg.ID}`);
    const s = PAGE_SLUG_ALIASES[rawS] || rawS;
    slugByPostId.set(pg.ID, s);
    if (pg.URL) {
      try {
        const pathname = new URL(pg.URL).pathname.replace(/\/+$/, '');
        permalinkMap.set(pathname, `/page/${encodeURIComponent(s)}`);
      } catch {
        // ignore
      }
    }
  }

  const postMediaLinks = new Map<string, number>();

  db.exec('BEGIN;');
  try {
    // 1. Default portal users: admin, sitemgr & editor (do not overwrite existing passwords on re-seed)
    const adminPassword = options.adminPassword || process.env.ADMIN_PASSWORD || 'hunan2026!';
    const existingAdmin = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
    if (!existingAdmin) {
      db.prepare(
        'INSERT INTO users (username, display_name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run('admin', 'Association Admin', hashPassword(adminPassword), 'admin', new Date().toISOString());
    }
    ensureSiteMgrAccount(db, adminPassword);
    ensureEditorAccount(db, adminPassword);

    // 2. Site settings
    const defaultSettings: Record<string, string> = {
      site_name: site.name || 'Western Canada Hunan Association',
      site_name_zh: '加西湖南同乡会',
      site_tagline: 'Connecting Hunanese families, culture, learning, and community across Western Canada since 2017.',
      site_tagline_zh: '自 2017 年起服务加西湖南乡亲，凝聚乡情、弘扬湖湘文化、共建温暖社区。',
      hero_title: 'Western Canada Hunan Association',
      hero_subtitle: 'Community stories, cultural celebrations, professional seminars, and shared memories in Calgary & Western Canada.',
      hero_subtitle_zh: '凝聚加西湖南乡亲情谊，记录社区活动、专业讲座、文化传承与美好回忆。',
      logo_path: '/hawc_banner.png',
      favicon_path: '/hawc_icon.png',
      footer_text: 'Western Canada Hunan Association (加西湖南同乡会) · Digital Community Archive & Portal',
      footer_text_zh: '加西湖南同乡会 (Western Canada Hunan Association) · 数字社区门户与档案',
      contact_email: '',
    };
    const upsertSetting = db.prepare('INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(defaultSettings)) {
      upsertSetting.run(k, v);
    }

    // 3. Categories & Tags
    const upsertCat = db.prepare(`
      INSERT INTO categories (name, slug, description)
      VALUES (?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET name = excluded.name
    `);
    for (const c of rawCategories) {
      upsertCat.run(decodeHtmlEntities(c.name), slugify(c.slug || c.name, 'category'), decodeHtmlEntities(c.description || ''));
    }

    const upsertTag = db.prepare(`
      INSERT INTO tags (name, slug)
      VALUES (?, ?)
      ON CONFLICT(slug) DO UPDATE SET name = excluded.name
    `);
    for (const t of rawTags) {
      upsertTag.run(decodeHtmlEntities(t.name), slugify(t.slug || t.name, 'tag'));
    }

    const catIdBySlug = new Map<string, number>();
    for (const row of db.prepare('SELECT id, slug FROM categories').all() as Array<{ id: number; slug: string }>) {
      catIdBySlug.set(row.slug, Number(row.id));
    }
    const tagIdBySlug = new Map<string, number>();
    for (const row of db.prepare('SELECT id, slug FROM tags').all() as Array<{ id: number; slug: string }>) {
      tagIdBySlug.set(row.slug, Number(row.id));
    }

    // 4. Posts & Pages
    const upsertPost = db.prepare(`
      INSERT INTO posts (
        id, type, slug, title, excerpt, content_html, plain_text, status,
        featured_image, cover_image, author_name, published_at, updated_at,
        original_url, is_featured, reading_minutes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        type = excluded.type,
        slug = excluded.slug,
        title = excluded.title,
        excerpt = excluded.excerpt,
        content_html = excluded.content_html,
        plain_text = excluded.plain_text,
        status = excluded.status,
        featured_image = excluded.featured_image,
        cover_image = excluded.cover_image,
        author_name = excluded.author_name,
        published_at = excluded.published_at,
        updated_at = excluded.updated_at,
        original_url = excluded.original_url,
        reading_minutes = excluded.reading_minutes
    `);
    const linkCat = db.prepare('INSERT OR IGNORE INTO post_categories (post_id, category_id) VALUES (?, ?)');
    const linkTag = db.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)');

    const usedSlugs = { post: new Set<string>(), page: new Set<string>() };

    const MODERN_INTERACTIVE_PAGE_SUMMARIES: Record<string, string> = {
      about:
        'About the Western Canada Hunan Association (加西湖南同乡会) — founded in 2017 in Calgary, Alberta to connect Hunanese families, culture, learning, and community across Western Canada.',
      councildir:
        'Council Committee leadership and historical council terms of the Western Canada Hunan Association (加西湖南同乡会理事会).',
      members:
        'Join the Western Canada Hunan Association (加入加西湖南同乡会) — family, individual, and volunteer membership options and online registration.',
      partners:
        'Community partners, partner associations, and collaboration opportunities with the Western Canada Hunan Association (合作伙伴).',
      support:
        'Support the Western Canada Hunan Association via e-transfer (finance@hunan.ca), community sponsorship, or volunteering (支持我们).',
      internalarchive:
        'Protected Council Committee Portal for internal society filings, annual returns, and local document archives (理事会内部专区).',
    };

    const importCollection = (items: RawWpItem[], type: 'post' | 'page') => {
      // Pick newest post with a cover image as initial featured spotlight
      let pinnedFeatured = false;
      const sorted = [...items].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

      for (const item of sorted) {
        const title = decodeHtmlEntities(item.title || '(Untitled)').trim() || '(Untitled)';
        let slug = slugByPostId.get(item.ID) || slugify(item.slug || title, `${type}-${item.ID}`);
        if (usedSlugs[type].has(slug)) {
          slug = `${slug}-${item.ID}`;
        }
        usedSlugs[type].add(slug);

        const modernPageSummary =
          type === 'page' ? MODERN_INTERACTIVE_PAGE_SUMMARIES[slug.toLowerCase()] : undefined;

        const contentHtml = modernPageSummary
          ? ''
          : rewriteContentHtml(
              item.content || '',
              options.mediaDir,
              vpMap,
              permalinkMap,
              imageManifest
            );
        const plainText = modernPageSummary || stripHtml(contentHtml);
        const rawExcerptText = stripHtml(item.excerpt || '');
        const excerpt = modernPageSummary || makeExcerpt(rawExcerptText || plainText, 180);

        const featuredImage = item.featured_image
          ? resolveUploadUrlToLocal(item.featured_image, options.mediaDir, imageManifest) || ''
          : '';
        const primaryCatName = Object.values(item.categories || {})
          .map((c) => decodeHtmlEntities(c.name || '').trim())
          .find((n) => n && n.toLowerCase() !== 'uncategorized');
        let coverImage = featuredImage || extractFirstImage(contentHtml);
        if (type === 'post' && !coverImage) {
          coverImage = generateAutoCoverSync(
            {
              postId: item.ID,
              title,
              excerpt,
              contentHtml,
              publishedAt: item.date || new Date().toISOString(),
              categoryLabel: primaryCatName,
            },
            options.mediaDir
          );
        }
        const readingMinutes = estimateReadingMinutes(plainText);
        const publishedAt = item.date || new Date().toISOString();
        const updatedAt = item.modified || publishedAt;
        const status = item.status === 'publish' ? 'published' : 'draft';
        const authorName = item.author?.name || 'Western Canada Hunan Association';

        let isFeatured = 0;
        if (type === 'post' && !pinnedFeatured && coverImage) {
          isFeatured = 1;
          pinnedFeatured = true;
        }

        upsertPost.run(
          item.ID,
          type,
          slug,
          title,
          excerpt,
          contentHtml,
          plainText,
          status,
          featuredImage,
          coverImage,
          authorName,
          publishedAt,
          updatedAt,
          item.URL || '',
          isFeatured,
          readingMinutes
        );

        // Track media -> post_id associations for Gallery backlinks
        if (featuredImage) postMediaLinks.set(featuredImage, item.ID);
        for (const m of contentHtml.matchAll(/\/media\/(?:images|video)\/[^"'\s<>)]+/g)) {
          if (!postMediaLinks.has(m[0])) {
            postMediaLinks.set(m[0], item.ID);
          }
        }
        for (const att of Object.values(item.attachments || {})) {
          if (att.URL) {
            const loc = resolveUploadUrlToLocal(att.URL, options.mediaDir, imageManifest);
            if (loc && !postMediaLinks.has(loc)) postMediaLinks.set(loc, item.ID);
          }
          if (att.videopress_guid) {
            const vp = vpMap.get(att.videopress_guid);
            if (vp && !postMediaLinks.has(vp.videoUrl)) postMediaLinks.set(vp.videoUrl, item.ID);
          }
        }

        // Link categories
        for (const c of Object.values(item.categories || {})) {
          const cSlug = slugify(c.slug || c.name || '', 'uncategorized');
          if (!catIdBySlug.has(cSlug)) {
            upsertCat.run(decodeHtmlEntities(c.name || cSlug), cSlug, '');
            const row = db.prepare('SELECT id FROM categories WHERE slug = ?').get(cSlug) as { id: number };
            catIdBySlug.set(cSlug, Number(row.id));
          }
          linkCat.run(item.ID, catIdBySlug.get(cSlug)!);
        }

        // Link tags
        for (const t of Object.values(item.tags || {})) {
          const tSlug = slugify(t.slug || t.name || '', 'tag');
          if (!tagIdBySlug.has(tSlug)) {
            upsertTag.run(decodeHtmlEntities(t.name || tSlug), tSlug);
            const row = db.prepare('SELECT id FROM tags WHERE slug = ?').get(tSlug) as { id: number };
            tagIdBySlug.set(tSlug, Number(row.id));
          }
          linkTag.run(item.ID, tagIdBySlug.get(tSlug)!);
        }
      }
    };

    importCollection(rawPosts, 'post');
    importCollection(rawPages, 'page');

    // 5. Comments
    const upsertComment = db.prepare(`
      INSERT OR IGNORE INTO comments (id, post_id, author_name, content_html, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const cm of rawComments) {
      if (!cm.post?.ID) continue;
      const postExists = db.prepare('SELECT id FROM posts WHERE id = ?').get(cm.post.ID);
      if (!postExists) continue;
      upsertComment.run(
        cm.ID,
        cm.post.ID,
        cm.author?.name || 'Community Member',
        sanitizeRichHtml(cm.content || ''),
        cm.status === 'approved' ? 'approved' : 'pending',
        cm.date || new Date().toISOString()
      );
    }

    // 6. Media index from disk
    syncMediaFromDisk(db, options.mediaDir, postMediaLinks, vpTitles);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    db.close();
    throw err;
  }

  const count = (sql: string) => Number((db.prepare(sql).get() as { c: number }).c);
  const summary: SeedSummary = {
    posts: count("SELECT COUNT(*) AS c FROM posts WHERE type = 'post'"),
    pages: count("SELECT COUNT(*) AS c FROM posts WHERE type = 'page'"),
    categories: count('SELECT COUNT(*) AS c FROM categories'),
    tags: count('SELECT COUNT(*) AS c FROM tags'),
    comments: count('SELECT COUNT(*) AS c FROM comments'),
    media: count('SELECT COUNT(*) AS c FROM media'),
    videos: count("SELECT COUNT(*) AS c FROM media WHERE media_kind = 'video'"),
  };

  db.close();
  return summary;
}

// CLI execution
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const dbPath = path.join(rootDir, 'data', 'hunanweb.db');
  const rawDir = path.join(rootDir, 'server', 'seed-data');
  const mediaDir = path.join(rootDir, 'media');
  const summary = seedDatabase({ dbPath, rawDir, mediaDir });
  console.log('Seed completed:', summary);
  console.log(`Database ready at: ${dbPath}`);
  console.log(`Default Admin credentials: username="admin", password="${process.env.ADMIN_PASSWORD || 'hunan2026!'}"`);
}
