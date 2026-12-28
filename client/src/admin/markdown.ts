import { marked } from 'marked';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

marked.setOptions({
  gfm: true,
  breaks: false,
});

function createTurndown(): TurndownService {
  const td = new TurndownService({
    headingStyle: 'atx',
    hr: '---',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
    strongDelimiter: '**',
  });

  td.use(gfm);

  // Preserve embedded <video> and <iframe> blocks verbatim as HTML inside Markdown
  td.addRule('preserveVideo', {
    filter: 'video',
    replacement(_content, node) {
      const el = node as HTMLElement;
      const src = el.getAttribute('src') || el.querySelector('source')?.getAttribute('src') || '';
      if (!src) return '';
      const poster = el.getAttribute('poster');
      const posterAttr = poster ? ` poster="${poster}"` : '';
      return `\n\n<video controls preload="metadata" playsinline src="${src}"${posterAttr}></video>\n\n`;
    },
  });

  td.addRule('preserveIframe', {
    filter: 'iframe',
    replacement(_content, node) {
      const el = node as HTMLElement;
      const src = el.getAttribute('src') || '';
      if (!src) return '';
      const title = el.getAttribute('title') || 'Embedded video';
      return `\n\n<iframe src="${src}" title="${title}" frameborder="0" allowfullscreen></iframe>\n\n`;
    },
  });

  // Preserve <figure><img><figcaption> cleanly
  td.addRule('figureWithImage', {
    filter(node) {
      return node.nodeName === 'FIGURE' && Boolean((node as HTMLElement).querySelector('img'));
    },
    replacement(_content, node) {
      const el = node as HTMLElement;
      const imgs = Array.from(el.querySelectorAll('img'));
      const caption = el.querySelector('figcaption')?.textContent?.trim();
      const lines = imgs.map((img) => {
        const src = img.getAttribute('src') || '';
        const alt = (img.getAttribute('alt') || caption || '').replace(/\]/g, '\\]');
        return src ? `![${alt}](${src})` : '';
      }).filter(Boolean);
      if (caption && imgs.length === 1) {
        return `\n\n${lines[0]}\n*${caption}*\n\n`;
      }
      return lines.length ? `\n\n${lines.join('\n\n')}\n\n` : '';
    },
  });

  return td;
}

const turndown = createTurndown();

export function htmlToMarkdown(html: string): string {
  if (!html || !html.trim()) return '';
  try {
    return turndown.turndown(html).trim();
  } catch {
    return html;
  }
}

export function markdownToHtml(md: string): string {
  if (!md || !md.trim()) return '';
  const parsed = marked.parse(md, { async: false });
  return typeof parsed === 'string' ? parsed.trim() : '';
}
