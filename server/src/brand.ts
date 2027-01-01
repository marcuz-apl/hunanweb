import type { DatabaseSync } from 'node:sqlite';

export const DEFAULT_BRAND_SETTINGS = {
  site_name: 'Community Association Portal',
  site_name_zh: '社区协会门户',
  site_short_name: 'Portal',
  site_legal_name: 'Community Association',
  site_tagline: 'Connecting members, events, stories, and community resources.',
  site_tagline_zh: '凝聚社区成员、记录活动点滴、共享文化与社区资源。',
  hero_title: 'Community Association Portal',
  hero_subtitle: 'Connecting members, events, stories, and community resources.',
  hero_subtitle_zh: '凝聚社区成员、记录活动点滴、共享文化与社区资源。',
  logo_path: '/portal_logo.png',
  favicon_path: '/portal_icon.png',
  join_banner_path: '/portal_join_banner.jpg',
  footer_text: 'Community Association · Digital Archive & Portal',
  footer_text_zh: '社区协会 · 数字社区门户与档案',
  default_author: 'Editorial Team',
  cms_title: 'Community CMS Studio',
  site_established_year: '',
  portal_about_en:
    'A self-hosted bilingual community portal and digital archive preserving stories, events, media, and organization records.',
  portal_about_zh:
    '本门户是一个自主托管的双语社区网站与数字档案平台，完整保存社区故事、活动照片、视频、讲座与治理文档。',
  file_prefix: 'portal',
  site_domain: '',
  site_location: 'Canada',
  site_location_zh: '加拿大',
  secondary_lang: 'zh',
  contact_email: 'info@example.org',
  finance_email: 'finance@example.org',
} as const;

export interface BrandConfig {
  siteName: string;
  siteNameZh: string;
  shortName: string;
  legalName: string;
  tagline: string;
  taglineZh: string;
  logoPath: string;
  faviconPath: string;
  joinBannerPath: string;
  footerText: string;
  footerTextZh: string;
  defaultAuthor: string;
  cmsTitle: string;
  establishedYear: string;
  portalAboutEn: string;
  portalAboutZh: string;
  filePrefix: string;
  siteDomain: string;
  siteLocation: string;
  siteLocationZh: string;
  secondaryLang: string;
  contactEmail: string;
  financeEmail: string;
}

export function sanitizeFilePrefix(raw: string | undefined | null, fallback = 'portal'): string {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

export function getBrandConfig(db?: DatabaseSync): BrandConfig {
  const map: Record<string, string> = {};
  if (db) {
    try {
      const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{
        key: string;
        value: string;
      }>;
      for (const r of rows) {
        map[r.key] = r.value;
      }
    } catch {
      // Ignore if site_settings table is not yet initialized
    }
  }

  const pick = (key: keyof typeof DEFAULT_BRAND_SETTINGS, envKey?: string): string => {
    const dbVal = String(map[key] ?? '').trim();
    if (dbVal) return dbVal;
    if (envKey) {
      const envVal = String(process.env[envKey] ?? '').trim();
      if (envVal) return envVal;
    }
    return DEFAULT_BRAND_SETTINGS[key];
  };

  return {
    siteName: pick('site_name', 'SITE_NAME'),
    siteNameZh: pick('site_name_zh', 'SITE_NAME_ZH'),
    shortName: pick('site_short_name', 'SITE_SHORT_NAME'),
    legalName: pick('site_legal_name', 'SITE_LEGAL_NAME'),
    tagline: pick('site_tagline', 'SITE_TAGLINE'),
    taglineZh: pick('site_tagline_zh', 'SITE_TAGLINE_ZH'),
    logoPath: pick('logo_path', 'SITE_LOGO_PATH'),
    faviconPath: pick('favicon_path', 'SITE_FAVICON_PATH'),
    joinBannerPath: pick('join_banner_path', 'SITE_JOIN_BANNER_PATH'),
    footerText: pick('footer_text'),
    footerTextZh: pick('footer_text_zh'),
    defaultAuthor: pick('default_author', 'DEFAULT_AUTHOR'),
    cmsTitle: pick('cms_title', 'CMS_TITLE'),
    establishedYear: pick('site_established_year'),
    portalAboutEn: pick('portal_about_en'),
    portalAboutZh: pick('portal_about_zh'),
    filePrefix: sanitizeFilePrefix(pick('file_prefix', 'FILE_PREFIX'), DEFAULT_BRAND_SETTINGS.file_prefix),
    siteDomain: pick('site_domain', 'SITE_DOMAIN'),
    siteLocation: pick('site_location'),
    siteLocationZh: pick('site_location_zh'),
    secondaryLang: pick('secondary_lang'),
    contactEmail: pick('contact_email', 'MAIL_TO'),
    financeEmail: pick('finance_email', 'FINANCE_EMAIL'),
  };
}
