import sanitizeHtml from 'sanitize-html';
import { normalizeArticleHtml } from './normalizeHtml.js';

export function sanitizeRichHtml(dirty: string): string {
  if (!dirty) return '';
  const sanitized = sanitizeHtml(dirty, {
    allowedTags: [
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'p', 'br', 'hr', 'div', 'span', 'section', 'article',
      'strong', 'b', 'em', 'i', 'u', 's', 'del', 'mark', 'sub', 'sup',
      'blockquote', 'pre', 'code',
      'ul', 'ol', 'li',
      'a', 'img', 'figure', 'figcaption',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
      'video', 'audio', 'source',
      'iframe',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel', 'class'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading', 'class'],
      video: ['src', 'poster', 'controls', 'preload', 'width', 'height', 'class', 'playsinline', 'muted', 'loop'],
      audio: ['src', 'controls', 'preload', 'class'],
      source: ['src', 'type'],
      iframe: ['src', 'title', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'class'],
      figure: ['class'],
      figcaption: ['class'],
      div: ['class'],
      span: ['class'],
      p: ['class'],
      pre: ['class'],
      code: ['class'],
      table: ['class'],
      th: ['colspan', 'rowspan', 'class', 'align'],
      td: ['colspan', 'rowspan', 'class', 'align'],
      h1: ['id', 'class'],
      h2: ['id', 'class'],
      h3: ['id', 'class'],
      h4: ['id', 'class'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      img: ['http', 'https', 'data'],
      video: ['http', 'https'],
      source: ['http', 'https'],
      iframe: ['https'],
    },
    allowProtocolRelative: false,
    allowedIframeHostnames: [
      'www.youtube.com',
      'youtube.com',
      'www.youtube-nocookie.com',
      'player.vimeo.com',
    ],
    transformTags: {
      a: (tagName, attribs) => {
        const out = { ...attribs };
        if (out.target === '_blank') {
          out.rel = 'noopener noreferrer';
        }
        return { tagName, attribs: out };
      },
    },
  });
  return normalizeArticleHtml(sanitized);
}
