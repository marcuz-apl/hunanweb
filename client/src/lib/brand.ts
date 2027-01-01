export interface ClientBrand {
  siteName: string;
  siteNameZh: string;
  shortName: string;
  legalName: string;
  tagline: string;
  taglineZh: string;
  logoPath: string;
  faviconPath: string;
  joinBannerPath: string;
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

export const DEFAULT_CLIENT_BRAND: ClientBrand = {
  siteName: 'Community Association Portal',
  siteNameZh: '社区协会门户',
  shortName: 'Portal',
  legalName: 'Community Association',
  tagline: 'Connecting members, events, stories, and community resources.',
  taglineZh: '凝聚社区成员、记录活动点滴、共享文化与社区资源。',
  logoPath: '/portal_logo.png',
  faviconPath: '/portal_icon.png',
  joinBannerPath: '/portal_join_banner.jpg',
  defaultAuthor: 'Editorial Team',
  cmsTitle: 'Community CMS Studio',
  establishedYear: '',
  portalAboutEn:
    'A self-hosted bilingual community portal and digital archive preserving stories, events, media, and organization records.',
  portalAboutZh:
    '本门户是一个自主托管的双语社区网站与数字档案平台，完整保存社区故事、活动照片、视频、讲座与治理文档。',
  filePrefix: 'portal',
  siteDomain: '',
  siteLocation: 'Canada',
  siteLocationZh: '加拿大',
  secondaryLang: 'zh',
  contactEmail: 'info@example.org',
  financeEmail: 'finance@example.org',
};

export function getClientBrand(settings?: Record<string, string> | null): ClientBrand {
  const pick = (key: string, fallback: string): string => {
    const val = String(settings?.[key] ?? '').trim();
    return val || fallback;
  };
  return {
    siteName: pick('site_name', DEFAULT_CLIENT_BRAND.siteName),
    siteNameZh: pick('site_name_zh', DEFAULT_CLIENT_BRAND.siteNameZh),
    shortName: pick('site_short_name', DEFAULT_CLIENT_BRAND.shortName),
    legalName: pick('site_legal_name', DEFAULT_CLIENT_BRAND.legalName),
    tagline: pick('site_tagline', DEFAULT_CLIENT_BRAND.tagline),
    taglineZh: pick('site_tagline_zh', DEFAULT_CLIENT_BRAND.taglineZh),
    logoPath: pick('logo_path', DEFAULT_CLIENT_BRAND.logoPath),
    faviconPath: pick('favicon_path', DEFAULT_CLIENT_BRAND.faviconPath),
    joinBannerPath: pick('join_banner_path', DEFAULT_CLIENT_BRAND.joinBannerPath),
    defaultAuthor: pick('default_author', DEFAULT_CLIENT_BRAND.defaultAuthor),
    cmsTitle: pick('cms_title', DEFAULT_CLIENT_BRAND.cmsTitle),
    establishedYear: pick('site_established_year', DEFAULT_CLIENT_BRAND.establishedYear),
    portalAboutEn: pick('portal_about_en', DEFAULT_CLIENT_BRAND.portalAboutEn),
    portalAboutZh: pick('portal_about_zh', DEFAULT_CLIENT_BRAND.portalAboutZh),
    filePrefix: pick('file_prefix', DEFAULT_CLIENT_BRAND.filePrefix),
    siteDomain: pick('site_domain', DEFAULT_CLIENT_BRAND.siteDomain),
    siteLocation: pick('site_location', DEFAULT_CLIENT_BRAND.siteLocation),
    siteLocationZh: pick('site_location_zh', DEFAULT_CLIENT_BRAND.siteLocationZh),
    secondaryLang: pick('secondary_lang', DEFAULT_CLIENT_BRAND.secondaryLang),
    contactEmail: pick('contact_email', DEFAULT_CLIENT_BRAND.contactEmail),
    financeEmail: pick('finance_email', DEFAULT_CLIENT_BRAND.financeEmail),
  };
}
