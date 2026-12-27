import { parseDocument } from 'htmlparser2';
import render from 'dom-serializer';
import { Element, Text, type ChildNode, type Document } from 'domhandler';

const GALLERY_CLASSES = new Set([
  'wp-block-gallery',
  'gallery',
  'wp-block-jetpack-tiled-gallery',
  'tiled-gallery',
  'tiled-gallery__gallery',
  'wp-block-jetpack-slideshow',
  'hawc-gallery',
]);

const DEAD_CLASSES = new Set([
  'wp-block-spacer',
  'swiper-button-prev',
  'swiper-button-next',
  'swiper-pagination',
  'wp-block-jetpack-slideshow_button-prev',
  'wp-block-jetpack-slideshow_button-next',
  'wp-block-jetpack-slideshow_button-pause',
  'wp-block-jetpack-slideshow_pagination',
]);

const ALLOWED_HAWC_CLASSES = new Set([
  'hawc-gallery',
  'hawc-figure',
  'hawc-video',
  'hawc-embed',
]);

function getClasses(el: Element): string[] {
  const raw = el.attribs?.class || '';
  return raw.split(/\s+/).filter(Boolean);
}

function hasAnyClass(el: Element, set: Set<string>): boolean {
  return getClasses(el).some((c) => set.has(c));
}

function textContent(node: ChildNode): string {
  if (node instanceof Text) return node.data;
  if (node instanceof Element) {
    return node.children.map(textContent).join('');
  }
  return '';
}

function isBlankText(s: string): boolean {
  return s.replace(/[\s\u00A0]+/g, '') === '';
}

function isWordPressAttachmentLink(href: string): boolean {
  if (!href) return false;
  if (href.startsWith('/media/')) return true;
  try {
    const u = new URL(href);
    const host = u.hostname.toLowerCase();
    return host === 'hunanweb.wordpress.com' || host === 'www.hunanweb.wordpress.com' || host === 'hunanweb.files.wordpress.com';
  } catch {
    return false;
  }
}

function findFirstByTag(node: Element, tagName: string): Element | null {
  for (const child of node.children) {
    if (child instanceof Element) {
      if (child.name === tagName) return child;
      const deep = findFirstByTag(child, tagName);
      if (deep) return deep;
    }
  }
  return null;
}

interface ExtractedImage {
  src: string;
  alt: string;
  title: string;
  captionHtml: string;
  linkHref: string;
}

function extractGalleryImages(root: Element): ExtractedImage[] {
  const items: ExtractedImage[] = [];
  const seen = new Set<string>();

  const walk = (el: Element, currentLink = '') => {
    const tag = el.name.toLowerCase();
    const classes = getClasses(el);

    if (classes.some((c) => DEAD_CLASSES.has(c))) return;

    // If this element is an individual figure / gallery item / tiled item, extract its img + caption together
    const isItemContainer =
      tag === 'figure' ||
      classes.includes('tiled-gallery-item') ||
      classes.includes('tiled-gallery__item') ||
      classes.includes('gallery-item') ||
      tag === 'li';

    if (isItemContainer && el !== root) {
      const img = findFirstByTag(el, 'img');
      if (img && img.attribs?.src) {
        const src = img.attribs.src.trim();
        if (!seen.has(src)) {
          seen.add(src);
          let captionHtml = '';
          for (const ch of el.children) {
            if (ch instanceof Element) {
              const chCls = getClasses(ch);
              if (
                ch.name === 'figcaption' ||
                chCls.includes('tiled-gallery-caption') ||
                chCls.includes('gallery-caption')
              ) {
                const txt = textContent(ch).trim();
                if (txt) captionHtml = render(ch.children).trim();
              }
            }
          }
          // Check if wrapped in a real non-WP link
          const a = findFirstByTag(el, 'a');
          const href = a?.attribs?.href?.trim() || currentLink;
          const keepHref = href && !isWordPressAttachmentLink(href) ? href : '';
          items.push({
            src,
            alt: (img.attribs.alt || '').trim(),
            title: (img.attribs.title || '').trim(),
            captionHtml,
            linkHref: keepHref,
          });
        }
        return;
      }
    }

    const nextLink = tag === 'a' && el.attribs?.href ? el.attribs.href.trim() : currentLink;
    if (tag === 'img' && el.attribs?.src) {
      const src = el.attribs.src.trim();
      if (!seen.has(src)) {
        seen.add(src);
        const keepHref = nextLink && !isWordPressAttachmentLink(nextLink) ? nextLink : '';
        items.push({
          src,
          alt: (el.attribs.alt || '').trim(),
          title: (el.attribs.title || '').trim(),
          captionHtml: '',
          linkHref: keepHref,
        });
      }
      return;
    }

    for (const child of el.children) {
      if (child instanceof Element) walk(child, nextLink);
    }
  };

  walk(root);
  return items;
}

function buildFigureElement(item: ExtractedImage): Element {
  const imgAttribs: Record<string, string> = {
    src: item.src,
    alt: item.alt,
    loading: 'lazy',
  };
  if (item.title && item.title !== item.alt) {
    imgAttribs.title = item.title;
  }
  const imgEl = new Element('img', imgAttribs);

  const mediaNode: Element = item.linkHref
    ? new Element(
        'a',
        { href: item.linkHref, target: '_blank', rel: 'noopener noreferrer' },
        [imgEl]
      )
    : imgEl;

  const figChildren: ChildNode[] = [mediaNode];
  if (item.captionHtml) {
    const capDoc = parseDocument(item.captionHtml);
    figChildren.push(new Element('figcaption', {}, capDoc.children));
  }
  return new Element('figure', { class: 'hawc-figure' }, figChildren);
}

function extractCaption(el: Element): Element | null {
  const cap = findFirstByTag(el, 'figcaption');
  if (!cap) return null;
  if (isBlankText(textContent(cap))) return null;
  return new Element('figcaption', {}, cap.children);
}

function isEmptyContainer(el: Element): boolean {
  const tag = el.name.toLowerCase();
  if (!['p', 'div', 'span', 'figure', 'section', 'figcaption'].includes(tag)) return false;
  for (const child of el.children) {
    if (child instanceof Text) {
      if (!isBlankText(child.data)) return false;
    } else if (child instanceof Element) {
      if (child.name === 'br') continue;
      if (!isEmptyContainer(child)) return false;
    }
  }
  return true;
}

function cleanNodes(nodes: ChildNode[]): ChildNode[] {
  const out: ChildNode[] = [];

  for (const node of nodes) {
    if (node instanceof Text) {
      out.push(node);
      continue;
    }
    if (!(node instanceof Element)) continue;

    const tag = node.name.toLowerCase();
    const classes = getClasses(node);

    // 1. Drop dead WordPress spacers & Swiper controls
    if (hasAnyClass(node, DEAD_CLASSES)) {
      continue;
    }

    // 2. Convert any WordPress / Jetpack / Slideshow gallery into clean native hawc-gallery
    if (hasAnyClass(node, GALLERY_CLASSES)) {
      const imgs = extractGalleryImages(node);
      if (imgs.length === 0) continue;
      if (imgs.length === 1) {
        out.push(buildFigureElement(imgs[0]));
      } else {
        out.push(
          new Element(
            'div',
            { class: 'hawc-gallery' },
            imgs.map(buildFigureElement)
          )
        );
      }
      continue;
    }

    // 3. Convert video figures / wp-block-video / wp-block-embed into native hawc-video / hawc-embed
    if (
      classes.includes('video-figure') ||
      classes.includes('wp-block-video') ||
      classes.includes('wp-block-embed') ||
      classes.includes('hawc-video') ||
      classes.includes('hawc-embed') ||
      (tag === 'figure' && (findFirstByTag(node, 'video') || findFirstByTag(node, 'iframe')))
    ) {
      const video = findFirstByTag(node, 'video');
      if (video) {
        delete video.attribs.class;
        delete video.attribs.width;
        delete video.attribs.height;
        const figChildren: ChildNode[] = [video];
        const cap = extractCaption(node);
        if (cap) figChildren.push(cap);
        out.push(new Element('figure', { class: 'hawc-video' }, figChildren));
        continue;
      }
      const iframe = findFirstByTag(node, 'iframe');
      if (iframe) {
        delete iframe.attribs.class;
        delete iframe.attribs.width;
        delete iframe.attribs.height;
        const figChildren: ChildNode[] = [iframe];
        const cap = extractCaption(node);
        if (cap) figChildren.push(cap);
        out.push(new Element('figure', { class: 'hawc-embed' }, figChildren));
        continue;
      }
    }

    // 4. Convert standalone wp-block-image / <figure> containing an <img> into clean hawc-figure
    if (tag === 'figure' || classes.includes('wp-block-image') || classes.includes('hawc-figure')) {
      const img = findFirstByTag(node, 'img');
      if (img && img.attribs?.src) {
        const a = findFirstByTag(node, 'a');
        const href = a?.attribs?.href?.trim() || '';
        const keepHref = href && !isWordPressAttachmentLink(href) ? href : '';
        const cap = extractCaption(node);
        out.push(
          buildFigureElement({
            src: img.attribs.src.trim(),
            alt: (img.attribs.alt || '').trim(),
            title: (img.attribs.title || '').trim(),
            captionHtml: cap ? render(cap.children).trim() : '',
            linkHref: keepHref,
          })
        );
        continue;
      }
    }

    // 5. Unwrap dead WordPress attachment links around standalone <img> tags
    if (tag === 'a' && node.attribs?.href && isWordPressAttachmentLink(node.attribs.href)) {
      const onlyImg = node.children.filter(
        (c) => !(c instanceof Text && isBlankText(c.data))
      );
      if (onlyImg.length === 1 && onlyImg[0] instanceof Element && onlyImg[0].name === 'img') {
        const img = onlyImg[0];
        delete img.attribs.class;
        delete img.attribs.width;
        delete img.attribs.height;
        if (!img.attribs.loading) img.attribs.loading = 'lazy';
        out.push(img);
        continue;
      }
    }

    // Recursively clean children
    node.children = cleanNodes(node.children);

    // Strip all WordPress / non-HAWC CSS classes
    if (node.attribs?.class) {
      const kept = getClasses(node).filter((c) => ALLOWED_HAWC_CLASSES.has(c));
      if (kept.length > 0) {
        node.attribs.class = kept.join(' ');
      } else {
        delete node.attribs.class;
      }
    }

    // Strip legacy width/height on responsive media tags
    if (tag === 'img' || tag === 'iframe' || tag === 'video') {
      delete node.attribs.width;
      delete node.attribs.height;
      if (tag === 'img' && !node.attribs.loading) {
        node.attribs.loading = 'lazy';
      }
    }

    // Drop empty paragraphs / empty divs / empty spans
    if (isEmptyContainer(node)) {
      continue;
    }

    // Unwrap plain attribute-less <div> or <span> wrappers that only add noise
    if ((tag === 'div' || tag === 'span') && Object.keys(node.attribs || {}).length === 0) {
      out.push(...node.children);
      continue;
    }

    out.push(node);
  }

  return out;
}

export function normalizeArticleHtml(html: string): string {
  if (!html) return '';
  const doc: Document = parseDocument(html, { decodeEntities: false });
  doc.children = cleanNodes(doc.children);
  return render(doc, { encodeEntities: false })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
