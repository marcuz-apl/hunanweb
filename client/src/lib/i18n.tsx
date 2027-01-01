import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  CATEGORY_LABELS,
  DE_DICT,
  ES_DICT,
  FR_DICT,
  normalizeSecondaryLang,
  PAGE_LABELS,
  SECONDARY_LANG_META,
  type SecondaryLang,
} from './i18nLocales';

export type Lang = 'en' | 'zh';
export type { SecondaryLang };

const STORAGE_KEY = 'portal_lang';

const PAGE_EN: Record<string, string> = {
  about: 'Who We Are',
  councildir: 'Council Directory',
  members: 'Join Us',
  partners: 'Partners',
  support: 'Support Us',
  internalarchive: 'Internal Archive',
};

const EN = {
  nav: {
    home: 'Home',
    stories: 'Stories',
    events: 'Events',
    training: 'Training',
    gallery: 'Gallery',
    contact: 'Contact',
    association: 'Association',
    searchPlaceholder: 'Search stories, events...',
    searchAria: 'Search archive',
    toggleMenu: 'Toggle navigation menu',
    photoVideoGallery: 'Photo & Video Gallery',
  },
  hero: {
    exploreStories: 'Explore Stories',
    watchVideos: 'Watch Videos',
    membership: 'Join Us →',
    stories: 'Stories',
    photos: 'Photos',
    videos: 'Videos',
    pause: 'Pause',
    play: 'Play',
    pauseAria: 'Pause background slideshow',
    playAria: 'Play background slideshow',
  },
  home: {
    latestStories: 'Latest Stories',
    allStories: 'All stories',
    communityEvents: 'Community Events',
    browseEvents: 'Browse Events →',
    eventsDesc: 'Cultural galas, summer BBQs, holiday festivals, and community gatherings.',
    trainingWebinars: 'Training & Webinars',
    browseTraining: 'Browse Training →',
    trainingDesc: 'Youth Python workshops, annual tax and financial planning seminars, and community learning sessions.',
    videoArchive: 'Community Video Archive',
    videoArchiveDesc: 'Stage performances, festival highlights, and recorded moments preserved in high definition.',
    allVideos: 'All Videos',
    browseByYear: 'Browse by Year',
    browseByYearDesc: 'Step back through our community milestones by year.',
  },
  card: {
    minRead: (n: number) => `${n} min read`,
    readStory: 'Read story →',
    read: 'Read →',
  },
  archive: {
    allHeading: 'Community Stories',
    allSubtitle: 'Complete bilingual archive of events, seminars, and stories since 2017.',
    categorySubtitle: (name: string) => `All stories filed under ${name}.`,
    tagSubtitle: (name: string) => `Stories tagged with ${name}.`,
    yearHeading: (y: string) => `${y} Archive`,
    yearSubtitle: (y: string) => `Community stories published in ${y}.`,
    searchHeading: (q: string) => `Search: "${q}"`,
    searchSubtitle: 'Matching community stories across English and Chinese content.',
    filterPlaceholder: 'Filter stories (English or 中文)...',
    newest: 'Newest',
    oldest: 'Oldest',
    all: 'All',
    showing: (from: number, to: number, total: number) => `Showing ${from}–${to} of ${total} stories`,
    emptyTitle: 'No stories found',
    emptyDesc: 'Try clearing your search filter or exploring another category or year.',
    viewAll: 'View all stories',
    previous: 'Previous',
    next: 'Next',
    pageOf: (page: number, total: number) => `Page ${page} of ${total}`,
  },
  post: {
    backToStories: 'All Stories',
    shareLink: 'Share link',
    linkCopied: 'Link copied',
    archivedComments: (n: number) => `Archived Comments (${n})`,
    olderStory: 'Older Story',
    newerStory: 'Newer Story',
    notFoundTitle: 'Story not found',
    notFoundDesc: 'This post may have been moved or unpublished.',
    backBtn: 'Back to Stories',
  },
  page: {
    sidebarTitle: 'Association',
    updated: 'Updated',
    notFound: 'Page not found',
  },
  gallery: {
    videoTitle: 'Community Media Theater',
    videoDesc: 'High-definition stage performances, festival celebrations, and archived community videos.',
    photoTitle: 'Community Media Theater',
    photoDesc: 'Preserved photographs from community gatherings, including unquoted archive photos.',
    videosTab: 'Videos',
    photosTab: 'Photos',
    allYears: 'All Years',
    scopeAll: 'All Media',
    scopeQuoted: 'In Stories',
    scopeUnquoted: 'Unquoted Archive',
    emptyVideos: 'No videos found for this filter.',
    emptyPhotos: 'No photos found for this filter.',
    storyLink: 'Story',
    viewStory: 'View Story',
  },
  search: {
    placeholder: 'Search English or 中文 stories, events, webinars, videos...',
    tryPrefix: 'Try searching for',
    or: 'or',
    searching: 'Searching archive...',
    noMatches: (q: string) => `No matches found for "${q}".`,
    pageSubtitle: 'Association Page',
    videoSubtitle: 'Video Recording',
    keyHint: 'Use ↑ ↓ to navigate, Enter to open',
    viewAll: 'View all results →',
  },
  footer: {
    explore: 'Explore',
    allStories: 'All Stories',
    communityEvents: 'Community Events',
    trainingWebinars: 'Training & Webinars',
    gallery: 'Photo & Video Gallery',
    association: 'Association',
    archiveYears: 'Archive Years',
    adminPanel: 'Admin Panel',
    defaultTagline: 'Connecting members, events, stories, and community resources.',
    defaultFooter: 'Community Association · Digital Community Archive & Portal',
    portalTag: 'Digital Community Portal & Archive',
    aboutBtn: 'About',
  },
};

const ZH: typeof EN = {
  nav: {
    home: '首页',
    stories: '社区动态',
    events: '社区活动',
    training: '培训讲座',
    gallery: '影像画廊',
    contact: '联系我们',
    association: '同乡会',
    searchPlaceholder: '搜索文章、活动、视频...',
    searchAria: '搜索站内内容',
    toggleMenu: '切换导航菜单',
    photoVideoGallery: '照片与视频画廊',
  },
  hero: {
    exploreStories: '浏览社区动态',
    watchVideos: '观看精彩视频',
    membership: '加入我们 →',
    stories: '篇文章',
    photos: '张照片',
    videos: '部视频',
    pause: '暂停',
    play: '播放',
    pauseAria: '暂停背景轮播',
    playAria: '播放背景轮播',
  },
  home: {
    latestStories: '最新动态',
    allStories: '查看全部',
    communityEvents: '社区活动',
    browseEvents: '更多活动 →',
    eventsDesc: '春节元宵晚会、夏日烤全羊聚会、冰雪嘉年华与卡尔加里湖南乡亲联谊活动。',
    trainingWebinars: '培训与讲座',
    browseTraining: '更多讲座 →',
    trainingDesc: '青少年 Python 编程公益课、年度税务与理财规划讲座及社区职业发展分享。',
    videoArchive: '社区影像视频',
    videoArchiveDesc: '高清珍藏的历年文艺演出、节日庆典与社区精彩瞬间。',
    allVideos: '全部视频',
    browseByYear: '按年份浏览',
    browseByYearDesc: '按年份重温社区历年重要足迹与美好回忆。',
  },
  card: {
    minRead: (n: number) => `阅读约 ${n} 分钟`,
    readStory: '阅读全文 →',
    read: '阅读 →',
  },
  archive: {
    allHeading: '社区动态文章',
    allSubtitle: '完整收录 2017 年以来的社区活动、专业讲座与同乡会记忆。',
    categorySubtitle: (name: string) => `查看「${name}」栏目下的全部文章。`,
    tagSubtitle: (name: string) => `包含标签 #${name} 的相关文章。`,
    yearHeading: (y: string) => `${y} 年归档`,
    yearSubtitle: (y: string) => `${y} 年发布的全部社区动态与记录。`,
    searchHeading: (q: string) => `搜索：「${q}」`,
    searchSubtitle: '跨中英文文章标题与正文搜索匹配结果。',
    filterPlaceholder: '筛选文章（支持中文或英文）...',
    newest: '最新优先',
    oldest: '最早优先',
    all: '全部',
    showing: (from: number, to: number, total: number) => `当前显示第 ${from}–${to} 篇，共 ${total} 篇`,
    emptyTitle: '未找到相关文章',
    emptyDesc: '请尝试清空搜索关键词，或切换其他栏目与年份浏览。',
    viewAll: '查看全部文章',
    previous: '上一页',
    next: '下一页',
    pageOf: (page: number, total: number) => `第 ${page} / ${total} 页`,
  },
  post: {
    backToStories: '返回全部文章',
    shareLink: '分享链接',
    linkCopied: '链接已复制',
    archivedComments: (n: number) => `历史评论 (${n})`,
    olderStory: '上一篇',
    newerStory: '下一篇',
    notFoundTitle: '未找到该文章',
    notFoundDesc: '该文章可能已被移动或取消发布。',
    backBtn: '返回文章列表',
  },
  page: {
    sidebarTitle: '同乡会信息',
    updated: '更新于',
    notFound: '未找到该页面',
  },
  gallery: {
    videoTitle: '社区影像剧场',
    videoDesc: '高清珍藏的历年文艺汇演、节庆晚会及未入文章的社区归档视频。',
    photoTitle: '社区影像剧场',
    photoDesc: '浏览社区历年聚会与活动的珍贵照片，含未入文章的归档相册。',
    videosTab: '视频',
    photosTab: '照片',
    allYears: '全部年份',
    scopeAll: '全部影像',
    scopeQuoted: '文章引用',
    scopeUnquoted: '未入文章归档',
    emptyVideos: '该筛选条件下暂无视频。',
    emptyPhotos: '该筛选条件下暂无照片。',
    storyLink: '查看原文',
    viewStory: '查看原文',
  },
  search: {
    placeholder: '搜索中文或英文文章、活动、讲座、视频...',
    tryPrefix: '试试搜索',
    or: '或',
    searching: '正在搜索归档...',
    noMatches: (q: string) => `未找到与「${q}」匹配的内容。`,
    pageSubtitle: '同乡会页面',
    videoSubtitle: '社区视频',
    keyHint: '使用 ↑ ↓ 选择，按 Enter 打开',
    viewAll: '查看全部搜索结果 →',
  },
  footer: {
    explore: '栏目导航',
    allStories: '全部文章',
    communityEvents: '社区活动',
    trainingWebinars: '培训与讲座',
    gallery: '照片与视频画廊',
    association: '关于同乡会',
    archiveYears: '历年归档',
    adminPanel: '管理后台',
    defaultTagline: '凝聚社区成员、记录活动点滴、共享文化与社区资源。',
    defaultFooter: '社区协会 · 数字社区门户与档案',
    portalTag: '数字社区门户与档案',
    aboutBtn: '关于门户',
  },
};

export type Dict = typeof EN;

interface I18nContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  isZh: boolean;
  secondaryLang: SecondaryLang;
  secondaryLabel: string;
  setSecondaryLang: (raw: string | undefined | null) => void;
  t: Dict;
  catLabel: (slug: string, fallback: string) => string;
  pageLabel: (slug: string, fallback: string) => string;
  fmtDate: (iso: string | undefined) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function detectInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectInitialLang);
  const [secondaryLang, setSecondaryLangState] = useState<SecondaryLang>('zh');

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const setSecondaryLang = (raw: string | undefined | null) => {
    setSecondaryLangState(normalizeSecondaryLang(raw));
  };

  const meta = SECONDARY_LANG_META[secondaryLang];

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? meta.bcp47 : 'en';
  }, [lang, meta.bcp47]);

  const secondaryDict: Dict =
    secondaryLang === 'fr' ? FR_DICT : secondaryLang === 'es' ? ES_DICT : secondaryLang === 'de' ? DE_DICT : ZH;

  const value: I18nContextValue = {
    lang,
    setLang,
    isZh: lang === 'zh' && secondaryLang === 'zh',
    secondaryLang,
    secondaryLabel: meta.label,
    setSecondaryLang,
    t: lang === 'zh' ? secondaryDict : EN,
    catLabel: (slug, fallback) =>
      lang === 'zh' ? CATEGORY_LABELS[secondaryLang][slug.toLowerCase()] || fallback : fallback,
    pageLabel: (slug, fallback) => {
      const key = slug.toLowerCase();
      return lang === 'zh' ? PAGE_LABELS[secondaryLang][key] || fallback : PAGE_EN[key] || fallback;
    },
    fmtDate: (iso) => {
      if (!iso) return '';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
      return new Intl.DateTimeFormat(lang === 'zh' ? meta.dateLocale : 'en-CA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(d);
    },
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
