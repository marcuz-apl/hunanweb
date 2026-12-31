import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface AutoCoverInput {
  postId: number;
  title: string;
  excerpt: string;
  contentHtml: string;
  publishedAt: string;
  categoryLabel?: string;
  brandSignature?: string;
}

const YT_PATTERNS = [
  /(?:youtube\.com|youtube-nocookie\.com)\/embed\/([A-Za-z0-9_-]{11})/i,
  /(?:youtube\.com)\/watch\?[^"'\s]*v=([A-Za-z0-9_-]{11})/i,
  /youtu\.be\/([A-Za-z0-9_-]{11})/i,
];

export function extractYouTubeId(html: string): string | null {
  if (!html) return null;
  for (const re of YT_PATTERNS) {
    const m = html.match(re);
    if (m && m[1]) return m[1];
  }
  return null;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function charWidthUnits(ch: string): number {
  const code = ch.codePointAt(0) || 0;
  // CJK Unified Ideographs, CJK punctuation, fullwidth forms
  if (
    (code >= 0x2e80 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff00 && code <= 0xffef) ||
    (code >= 0x3000 && code <= 0x303f)
  ) {
    return 1.95;
  }
  if (ch === ' ') return 0.48;
  if (ch >= 'A' && ch <= 'Z') return 1.12;
  if ('mwMW@#%'.includes(ch)) return 1.35;
  if ('iljt1.,:;!|\'"'.includes(ch)) return 0.52;
  return 0.92;
}

function wrapMixedText(text: string, maxUnits: number, maxLines: number): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (lines.length >= maxLines) break;
    // Tokenize keeping CJK characters individually breakable and Latin words intact
    const tokens = para.match(/[\u2E80-\u9FFF\u3000-\u303F\uFF00-\uFFEF]|\S+\s*|\s+/g) || [];
    let current = '';
    let curUnits = 0;

    for (const tok of tokens) {
      let tokUnits = 0;
      for (const ch of tok) tokUnits += charWidthUnits(ch);

      if (curUnits > 0 && curUnits + tokUnits > maxUnits) {
        lines.push(current.trimEnd());
        if (lines.length >= maxLines) {
          // Append ellipsis if there is leftover text
          const last = lines[lines.length - 1];
          if (!last.endsWith('…') && !last.endsWith('...')) {
            lines[lines.length - 1] = last.replace(/[，。、,.;:\s]+$/, '') + '…';
          }
          return lines;
        }
        current = tok.trimStart();
        curUnits = 0;
        for (const ch of current) curUnits += charWidthUnits(ch);
      } else {
        current += tok;
        curUnits += tokUnits;
      }
    }
    if (current.trim()) {
      lines.push(current.trim());
    }
  }

  return lines.slice(0, maxLines);
}

function detectTheme(title: string, excerpt: string, categoryLabel?: string): 'festive' | 'training' | 'editorial' {
  const hay = `${title} ${excerpt} ${categoryLabel || ''}`;
  if (/(新春|元宵|五律|七律|诗词|中秋|春节|晚会|传说|Lunar New Year|Lantern|Poem)/i.test(hay)) {
    return 'festive';
  }
  if (/(training|webinar|seminar|workshop|python|tax|career|讲座|培训)/i.test(hay)) {
    return 'training';
  }
  return 'editorial';
}

function extractReadablePreview(contentHtml: string, fallbackExcerpt: string, title: string): string {
  // Convert <br> and </p> into newlines so poems keep their verse line breaks
  const withBreaks = contentHtml
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  const rawLines = withBreaks
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // Skip leading line if it duplicates the title
  const cleanTitle = title.replace(/\s+/g, '').toLowerCase();
  const filtered = rawLines.filter((line, idx) => {
    if (idx === 0 && line.replace(/\s+/g, '').toLowerCase() === cleanTitle) return false;
    return true;
  });

  if (filtered.length > 0) {
    return filtered.slice(0, 4).join('\n');
  }
  return fallbackExcerpt;
}

export function buildEditorialCoverSvg(input: AutoCoverInput): string {
  const theme = detectTheme(input.title, input.excerpt, input.categoryLabel);
  const year = (input.publishedAt || '').slice(0, 4) || String(new Date().getFullYear());
  const isZh = /[\u4e00-\u9fff]/.test(input.title);

  const palettes = {
    festive: {
      bg1: '#FBF5EC',
      bg2: '#F2E4CE',
      accent: '#C42026',
      accentSoft: '#D9A76A',
      border: '#E4CEB2',
      ink: '#1E1814',
      muted: '#69594A',
      kickerBg: '#F6E4DE',
      kickerText: '#A81C22',
      watermark: 'rgba(196, 32, 38, 0.055)',
      defaultKicker: isZh ? '湖湘文苑 · 社区记忆' : 'CULTURAL HERITAGE',
    },
    training: {
      bg1: '#F6F5F0',
      bg2: '#E9E5DA',
      accent: '#C42026',
      accentSoft: '#8A8070',
      border: '#DCD6C9',
      ink: '#181715',
      muted: '#5A554E',
      kickerBg: '#ECE8DF',
      kickerText: '#3A3530',
      watermark: 'rgba(24, 23, 21, 0.04)',
      defaultKicker: isZh ? '专业讲座 · 社区分享' : 'TRAINING & SEMINAR',
    },
    editorial: {
      bg1: '#FAF7F2',
      bg2: '#EEE6DA',
      accent: '#C42026',
      accentSoft: '#C5B6A2',
      border: '#E2D8C8',
      ink: '#181715',
      muted: '#5E574E',
      kickerBg: '#F4EAE6',
      kickerText: '#A81C22',
      watermark: 'rgba(196, 32, 38, 0.045)',
      defaultKicker: isZh ? '社区动态' : 'COMMUNITY STORY',
    },
  }[theme];

  const kicker = (input.categoryLabel || palettes.defaultKicker).toUpperCase();
  const titleFontSize = input.title.length > 42 ? 46 : input.title.length > 26 ? 52 : 58;
  const titleMaxUnits = titleFontSize >= 56 ? 26 : titleFontSize >= 50 ? 30 : 34;
  const titleLines = wrapMixedText(input.title, titleMaxUnits, 3);

  const previewSource = extractReadablePreview(input.contentHtml, input.excerpt, input.title);
  const previewLines = wrapMixedText(previewSource, 48, 3);

  const titleStartY = 232;
  const titleLineHeight = Math.round(titleFontSize * 1.32);
  const dividerY = titleStartY + titleLines.length * titleLineHeight + 24;
  const previewStartY = dividerY + 46;

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="92" y="${titleStartY + idx * titleLineHeight}" font-family="'Noto Serif SC', 'Songti SC', 'SimSun', Georgia, serif" font-size="${titleFontSize}" font-weight="700" fill="${palettes.ink}" letter-spacing="-0.5">${escapeXml(line)}</text>`
    )
    .join('\n    ');

  const previewSvg = previewLines
    .map(
      (line, idx) =>
        `<text x="92" y="${previewStartY + idx * 42}" font-family="'Inter', 'Noto Sans SC', 'Microsoft YaHei', sans-serif" font-size="25" font-weight="400" fill="${palettes.muted}">${escapeXml(line)}</text>`
    )
    .join('\n    ');

  const signature = escapeXml(input.brandSignature || 'COMMUNITY ASSOCIATION PORTAL');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="750" viewBox="0 0 1200 750">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${palettes.bg1}" />
      <stop offset="100%" stop-color="${palettes.bg2}" />
    </linearGradient>
  </defs>

  <!-- Warm Editorial Canvas -->
  <rect width="1200" height="750" fill="url(#bg)" />
  <rect x="28" y="28" width="1144" height="694" rx="18" fill="none" stroke="${palettes.border}" stroke-width="2" />
  <rect x="28" y="28" width="1144" height="8" rx="4" fill="${palettes.accent}" />

  <!-- Subtle Heritage Watermark -->
  <text x="1030" y="575" text-anchor="middle" font-family="'STXingkai', 'KaiTi', 'Noto Serif SC', serif" font-size="360" fill="${palettes.watermark}">湘</text>

  <!-- Top-right Crimson Seal Stamp -->
  <g transform="translate(1038, 86)">
    <rect width="68" height="68" rx="10" fill="${palettes.accent}" opacity="0.92" />
    <rect x="5" y="5" width="58" height="58" rx="7" fill="none" stroke="#FBF5EC" stroke-width="1.5" opacity="0.55" />
    <text x="34" y="48" text-anchor="middle" font-family="'STXingkai', 'KaiTi', 'Noto Serif SC', serif" font-size="38" fill="#FFFFFF">湘</text>
  </g>

  <!-- Category & Year Kicker -->
  <g transform="translate(92, 98)">
    <rect width="24" height="3" y="12" rx="1.5" fill="${palettes.accent}" />
    <text x="38" y="20" font-family="'Inter', 'Noto Sans SC', 'Microsoft YaHei', sans-serif" font-size="20" font-weight="700" fill="${palettes.kickerText}" letter-spacing="2.2">${escapeXml(kicker)} · ${escapeXml(year)}</text>
  </g>

  <!-- Title Block -->
  <g>
    ${titleSvg}
  </g>

  <!-- Subtle Hairline Divider -->
  <line x1="92" y1="${dividerY}" x2="220" y2="${dividerY}" stroke="${palettes.accentSoft}" stroke-width="3" stroke-linecap="round" />

  <!-- Excerpt / Verse Preview -->
  <g>
    ${previewSvg}
  </g>

  <!-- Bottom Association Signature -->
  <line x1="92" y1="652" x2="1108" y2="652" stroke="${palettes.border}" stroke-width="1.5" />
  <text x="92" y="690" font-family="'Inter', 'Noto Sans SC', 'Microsoft YaHei', sans-serif" font-size="19" font-weight="600" fill="${palettes.muted}" letter-spacing="1.4">${signature}</text>
</svg>
`;
}

export async function fetchYouTubeThumbnail(videoId: string, mediaDir: string): Promise<string | null> {
  const coversDir = path.join(path.resolve(mediaDir), 'images', 'covers');
  fs.mkdirSync(coversDir, { recursive: true });
  const filename = `yt-${videoId}.jpg`;
  const destPath = path.join(coversDir, filename);
  const publicUrl = `/media/images/covers/${filename}`;

  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 2000) {
    return publicUrl;
  }

  for (const variant of ['maxresdefault.jpg', 'sddefault.jpg', 'hqdefault.jpg']) {
    try {
      const res = await fetch(`https://i.ytimg.com/vi/${videoId}/${variant}`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 2000) {
        fs.writeFileSync(destPath, buf);
        return publicUrl;
      }
    } catch {
      // try next variant or fall back gracefully
    }
  }
  return null;
}

export function writeEditorialCoverSvg(input: AutoCoverInput, mediaDir: string): string {
  const coversDir = path.join(path.resolve(mediaDir), 'images', 'covers');
  fs.mkdirSync(coversDir, { recursive: true });
  const filename = `post-${input.postId}.svg`;
  const destPath = path.join(coversDir, filename);
  const svg = buildEditorialCoverSvg(input);
  fs.writeFileSync(destPath, svg, 'utf-8');
  return `/media/images/covers/${filename}`;
}

export async function generateAutoCoverAsync(
  input: AutoCoverInput,
  mediaDir: string
): Promise<string> {
  const ytId = extractYouTubeId(input.contentHtml);
  if (ytId) {
    const thumb = await fetchYouTubeThumbnail(ytId, mediaDir);
    if (thumb) return thumb;
  }
  return writeEditorialCoverSvg(input, mediaDir);
}

export function generateAutoCoverSync(input: AutoCoverInput, mediaDir: string): string {
  const ytId = extractYouTubeId(input.contentHtml);
  if (ytId) {
    const cached = path.join(path.resolve(mediaDir), 'images', 'covers', `yt-${ytId}.jpg`);
    if (fs.existsSync(cached) && fs.statSync(cached).size > 2000) {
      return `/media/images/covers/yt-${ytId}.jpg`;
    }
  }
  return writeEditorialCoverSvg(input, mediaDir);
}

export async function generateVideoPosterAsync(
  mediaId: number,
  absVideoPath: string,
  title: string,
  uploadedAt: string,
  mediaDir: string,
  brand?: { signature?: string; videoArchiveExcerpt?: string }
): Promise<string> {
  // Save poster right beside the uploaded video as <stem>.poster.jpg (matching media/video/YYYY/MM/ convention)
  const resolvedMedia = path.resolve(mediaDir);
  const videoDir = path.dirname(path.resolve(absVideoPath));
  const stem = path.basename(absVideoPath, path.extname(absVideoPath));
  fs.mkdirSync(videoDir, { recursive: true });

  const toPublicUrl = (absPath: string) => {
    const rel = path.relative(resolvedMedia, absPath).replace(/\\/g, '/');
    return '/media/' + rel.split('/').map((s) => encodeURIComponent(s)).join('/');
  };

  const jpgDest = path.join(videoDir, `${stem}.poster.jpg`);
  try {
    await execFileAsync(
      'ffmpeg',
      ['-y', '-ss', '00:00:01.5', '-i', absVideoPath, '-vframes', '1', '-q:v', '3', jpgDest],
      { timeout: 6000 }
    );
    if (fs.existsSync(jpgDest) && fs.statSync(jpgDest).size > 2000) {
      return toPublicUrl(jpgDest);
    }
  } catch {
    // ffmpeg unavailable or video shorter than 1.5s — fall back to editorial SVG cover
  }

  const svgDest = path.join(videoDir, `${stem}.poster.svg`);
  const svg = buildEditorialCoverSvg({
    postId: mediaId,
    title,
    excerpt: brand?.videoArchiveExcerpt || 'Community Video Archive',
    contentHtml: '',
    publishedAt: uploadedAt,
    categoryLabel: 'VIDEO ARCHIVE',
    brandSignature: brand?.signature,
  });
  fs.writeFileSync(svgDest, svg, 'utf-8');
  return toPublicUrl(svgDest);
}
