import type { DatabaseSync } from 'node:sqlite';
import type { CouncilRoleEntry } from './db.js';

export const LEGACY_DB_FILENAME = 'hunanweb.db';

export const LEGACY_EXCLUDED_GALLERY_PREFIXES = [
  'cropped-sun_red_white%',
  'hawc_sun_emblem%',
] as const;

export const PRESET_SITE_SETTINGS: Record<string, string> = {
  site_name: 'Western Canada Hunan Association',
  site_name_zh: '加西湖南同乡会',
  site_short_name: 'HAWC',
  site_legal_name: 'HUNAN ASSOCIATION OF WESTERN CANADA',
  site_tagline: 'Connecting Hunanese families, culture, learning, and community across Western Canada since 2017.',
  site_tagline_zh: '自 2017 年起服务加西湖南乡亲，凝聚乡情、弘扬湖湘文化、共建温暖社区。',
  hero_title: 'Western Canada Hunan Association',
  hero_subtitle: 'Connecting Hunanese families, culture, learning, and community across Western Canada since 2017.',
  hero_subtitle_zh: '凝聚加西湖南乡亲情谊，记录社区活动、专业讲座、文化传承与美好回忆。',
  logo_path: '/portal_logo.png',
  favicon_path: '/portal_icon.png',
  join_banner_path: '/portal_join_banner.jpg',
  footer_text: 'Western Canada Hunan Association (加西湖南同乡会) · Digital Community Archive & Portal',
  footer_text_zh: '加西湖南同乡会 (Western Canada Hunan Association) · 数字社区门户与档案',
  default_author: 'Western Canada Hunan Association',
  cms_title: 'HAWC CMS Studio',
  site_established_year: '2017',
  portal_about_en:
    'A self-hosted bilingual community portal and digital archive preserving stories, cultural celebrations, HD videos, workshops, and society records of the Western Canada Hunan Association since 2017.',
  portal_about_zh:
    '本门户是一个自主托管的双语社区网站与数字档案平台，完整保存自 2017 年以来加西湖南同乡会的社区故事、活动照片、高清视频、培训讲座与理事会治理文档。',
  file_prefix: 'hunanweb',
  site_domain: 'hunan.ca',
  site_location: 'Calgary, AB, Canada',
  site_location_zh: '加拿大 · 卡尔加里',
  secondary_lang: 'zh',
  contact_email: 'info@hunan.ca',
  finance_email: 'finance@hunan.ca',
  council_drive_account: 'HunanAsso@gmail.com',
  council_drive_url: 'https://drive.google.com/drive/folders/1gy9hTs3xrxR3RGJSKbV3p3WnOMrW4hD0',
};

export const WCHA_COUNCIL_TERMS: Array<{
  title: string;
  period: string;
  note: string;
  is_current: number;
  sort_order: number;
  roles: CouncilRoleEntry[];
}> = [
  {
    title: 'The 9th / 10th Council',
    period: '2023.1 ~ 2027.1',
    note: 'Elected at the Annual Meeting of Council Members on January 27, 2023.',
    is_current: 1,
    sort_order: 1,
    roles: [
      { role: 'President', members: 'Rena Hu' },
      { role: 'Vice President', members: '夏勇, 包晋' },
      { role: 'Secretary', members: 'Ady Zhang' },
      { role: 'Treasurer', members: '骆兴健' },
      { role: 'Assets Management', members: '夏勇' },
      { role: 'Media', members: 'Marcus Zou, Rena Hu' },
      { role: 'Sports and Wellness', members: '欧阳辉, 梅芳' },
      { role: 'Education and Training', members: 'Rena Hu, 欧阳辉, 李文洁' },
      { role: 'Business Promotion', members: '欧阳江南, 老许' },
      { role: 'Logistics', members: '欧阳江南' },
      { role: 'Cultural Events', members: '李文洁, 杨捷' },
      { role: 'Membership Management', members: 'Rena Hu, Marcus Zou' },
    ],
  },
  {
    title: 'The 8th Council',
    period: '2021.1 ~ 2023.1',
    note: 'Hunan Association of Western Canada 8th Council.',
    is_current: 0,
    sort_order: 2,
    roles: [
      { role: 'President', members: 'Marcus Zou' },
      { role: 'Vice President', members: 'Rena Hu' },
      { role: 'Secretary', members: 'Ady Zhang' },
      { role: 'Treasurer', members: '骆兴健' },
      { role: 'Assets Management', members: '夏勇' },
      { role: 'Media', members: 'Marcus Zou, Rena Hu' },
      { role: 'Sports and Wellness', members: '欧阳辉, 梅芳' },
      { role: 'Education and Training', members: 'Rena Hu, Marcus Zou, 欧阳辉, 李文洁' },
      { role: 'Business Promotion', members: '欧阳江南, 老许' },
      { role: 'Logistics', members: '欧阳江南' },
      { role: 'Cultural Events', members: '李文洁, 王卫国, 杨捷' },
      { role: 'Membership Management', members: 'Rena Hu, Marcus Zou' },
    ],
  },
  {
    title: 'The 7th Council',
    period: '2019.5 ~ 2021.1',
    note: 'Reorganized at the special Council meeting on May 4, 2019.',
    is_current: 0,
    sort_order: 3,
    roles: [
      { role: 'President', members: 'Marcus Zou' },
      { role: 'Vice President', members: 'Rena Hu, 老罗 (Resigned at end of 2019)' },
      { role: 'Secretary', members: 'Ady Zhang' },
      { role: 'Treasurer', members: '骆兴健' },
      { role: 'Assets Management', members: '夏勇' },
      { role: 'Media', members: 'Marcus Zou' },
      { role: 'Sports and Wellness', members: '欧阳辉, 梅芳' },
      { role: 'Education and Training', members: 'Rena Hu, Marcus Zou, 欧阳辉, 老许, 李文洁' },
      { role: 'Business Promotion', members: '欧阳江南, 老许' },
      { role: 'Logistics', members: '欧阳江南' },
      { role: 'Cultural Events', members: '李文洁, 王卫国' },
      { role: 'Membership Management', members: 'Marcus Zou, Rena Hu' },
    ],
  },
  {
    title: 'The 6th Council',
    period: '2017.1 ~ 2019.4',
    note: 'Served 2017.1 ~ 2019.1 and transition period 2019.2 ~ 2019.4.',
    is_current: 0,
    sort_order: 4,
    roles: [
      { role: 'President', members: 'Tom Luo' },
      { role: 'Vice President', members: '老罗, Marcus Zou' },
      { role: 'Secretary of Association', members: 'Macy Qin' },
      { role: 'Finance', members: 'Eric Zhou, Zhen Jun' },
      { role: 'Media', members: 'Marcus Zou' },
      { role: 'Sports and Wellness', members: 'Vacant' },
      { role: 'Education and Training', members: 'Macy Qin, Rena Hu, Marcus Zou, Tom Luo, 欧阳辉' },
      { role: 'Business Promotion', members: '欧阳江南, 老许' },
      { role: 'Logistics', members: '欧阳江南' },
      { role: 'Cultural Events', members: '老罗, 王卫国, Ady, Wendy Li, 唐明 & 全体理事' },
      { role: 'Membership Management', members: 'Macy Qin, 老罗' },
    ],
  },
];

export function seedPresetCouncilTerms(db: DatabaseSync): void {
  const existing = Number((db.prepare('SELECT COUNT(*) AS c FROM council_terms').get() as { c: number }).c);
  if (existing > 0) return;
  const now = new Date().toISOString();
  const ins = db.prepare(`
    INSERT INTO council_terms (title, period, note, roles_json, is_current, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const term of WCHA_COUNCIL_TERMS) {
    ins.run(term.title, term.period, term.note, JSON.stringify(term.roles), term.is_current, term.sort_order, now, now);
  }
}

export const WCHA_PAGE_CONFIGS: Record<string, Record<string, unknown>> = {
  about: {
    headingEn: 'Who We Are',
    headingZh: '关于我们 · 加西湖南同乡会',
    paragraphsEn: [
      'Western Canada Hunan Association is a community organization in Western Canada committed to serving families of Chinese heritage and anyone who wants to connect with Chinese — and especially Hunan — culture. Families and friends of many backgrounds come together through stories, values, food, and shared traditions.',
      'We strive to make a positive difference for Chinese Calgarians, Albertans, and Canadians by promoting and sharing Chinese and Canadian cultures — making our association a welcoming extended family for all members.',
    ],
    paragraphsZh: [
      '加西湖南同乡会（Western Canada Hunan Association）立足卡尔加里与加拿大西部，致力于服务来自中国及热爱中华文化、尤其是湖湘文化的家庭与朋友。我们通过美好的故事、共同的价值观、家乡美食与独特传统，将不同背景的家庭紧密联结在一起。',
      '作为一个充满活力的社区团体，我们积极推动中加文化交流与分享，努力为卡尔加里、阿尔伯塔省及加拿大社区带来积极影响，让同乡会成为每一位成员温暖的大家庭。',
    ],
    values: [
      { letter: 'H', wordEn: 'Hope', wordZh: '希望', descEn: 'Inspiring optimism for every generation.', descZh: '面向未来的热忱与希望' },
      { letter: 'U', wordEn: 'Unity', wordZh: '团结', descEn: 'Standing together as one community family.', descZh: '同心协力，守望相助' },
      { letter: 'N', wordEn: 'Nature & People', wordZh: '敬畏自然与人文', descEn: 'Respecting nature, heritage, and neighbors.', descZh: '尊重自然，关爱邻里' },
      { letter: 'A', wordEn: 'Acceptance', wordZh: '包容', descEn: 'Welcoming families of every background.', descZh: '海纳百川，多元共融' },
      { letter: 'N', wordEn: 'Novelty', wordZh: '创新', descEn: 'Embracing learning and fresh ideas.', descZh: '拥抱新知，不断探索' },
    ],
    missionEn:
      'Bridge among Chinese Canadians and connect with Calgarians, Albertans, and Canadians to share and learn about different ways of life — making Alberta and Canada an amazing place to discover, thrive, and live.',
    missionZh:
      '搭建华裔加拿大人之间的桥梁，与卡尔加里、阿尔伯塔省及加拿大各界朋友互学互鉴、分享多元生活方式，共同让阿尔伯塔与加拿大成为更宜居、更精彩的探索与生活家园。',
    patronsIntroEn:
      'This website was launched in 2018 through the generous founding sponsorship ($500) of our members:',
    patronsIntroZh: '本网站于 2018 年由以下热心乡亲慷慨赞助（$500）建立：',
    patrons: ['Tom Luo', 'Martin Luo', 'Macy Qin', '老许地产', 'Marcus Zou', 'Frank Zhang'],
  },
  members: {
    bannerImage: '/portal_join_banner.jpg',
    heroTitleEn: 'Join Our Community Family',
    heroTitleZh: '加入加西湖南同乡会',
    heroSubtitleEn:
      'Proud to be from Hunan, or worked, studied, or love Hunan culture? All friends across Western Canada (BC, AB, SK) are warmly welcome.',
    heroSubtitleZh:
      '无论您来自湖南，还是曾在湖南求学、工作或热爱湖湘文化，诚挚欢迎加拿大西部（BC、AB、SK）的每一位朋友加入我们！',
    tiers: [
      { labelEn: 'Family Membership', labelZh: '家庭会员', price: '$20', unitEn: '/ family · year', unitZh: '/ 家庭 · 年' },
      { labelEn: 'Individual Membership', labelZh: '个人会员', price: '$10', unitEn: '/ person · year', unitZh: '/ 人 · 年' },
      { labelEn: 'Volunteer Option', labelZh: '义工免会费', price: '2+ Hours', unitEn: 'community volunteering', unitZh: '社区志愿服务' },
    ],
    formTitleEn: 'Membership Registration Form',
    formTitleZh: '会员在线登记表',
    formSubtitleEn:
      'Annual membership fees can be sent via E-transfer to finance@hunan.ca. For questions, email info@hunan.ca.',
    formSubtitleZh: '年费可通过 E-transfer 发送至 finance@hunan.ca；如有疑问请联系 info@hunan.ca。',
    contactEmail: 'info@hunan.ca',
    paymentOptions: [
      { value: 'E-transfer to finance@hunan.ca', en: 'E-transfer to finance@hunan.ca', zh: 'E-transfer 转账至 finance@hunan.ca' },
      { value: 'Already paid', en: 'Already paid / Made a donation this year', zh: '本年度已缴费或已捐赠' },
      { value: 'Cash', en: 'Cash (in person at event)', zh: '现金（活动现场缴纳）' },
      { value: 'Volunteer (2+ hours)', en: 'Volunteer (2+ hours community service)', zh: '社区义工（服务满 2 小时以上）' },
    ],
  },
  support: {
    headingEn: 'Support Us',
    headingZh: '支持与捐赠',
    introEn:
      'Every corporate match, personal contribution, and volunteer hour directly powers our cultural gatherings, youth training series, and community initiatives.',
    introZh:
      '您的每一份企业配捐、个人赞助与志愿服务，都直接助力加西湖南同乡会的社区庆典、青少年培训与公益项目。',
    legalName: 'HUNAN ASSOCIATION OF WESTERN CANADA',
    corporateAccessNumber: '5021045017',
    etransferEmail: 'finance@hunan.ca',
    inquiryEmail: 'info@hunan.ca',
    honorRollSubtitleEn:
      'Gratefully recognizing the generous members and community patrons who supported our work.',
    honorRollSubtitleZh: '谨向慷慨解囊的每一位会员、赞助人与企业配捐伙伴致以诚挚谢意。',
    donorYears: [
      {
        year: '2021',
        donors: [
          { name: 'Marcus Zou & Rena Hu', amount: '$960' },
          { name: 'MEI, Fang', amount: '$150' },
        ],
      },
      { year: '2020', donors: [{ name: 'MEI, Fang', amount: '$200' }] },
      { year: '2019', donors: [{ name: 'Tom Luo', note: 'Benevity', amount: '$1,296.30' }] },
      {
        year: '2018',
        donors: [
          { name: 'Tom Luo / Marcus Zou', note: 'Volunteering via Benevity Program', amount: '$3,950' },
          { name: 'Tom Luo', amount: '$450' },
          { name: 'Marcus Zou', amount: '$350' },
          { name: '夏勇', amount: '$200' },
          { name: 'Macy Qin', amount: '$160' },
          { name: '老罗', amount: '$100' },
          { name: '老许', amount: '$100' },
          { name: 'Frank Zhang', amount: '$100' },
          { name: 'FYC', amount: '$100' },
          { name: 'Helen Liu', amount: '$90' },
          { name: '屈晓芳', amount: '$50' },
        ],
      },
      {
        year: '2017',
        donors: [
          { name: 'Tom Luo', note: 'Volunteering via Benevity Program', amount: '$1,000' },
          { name: '地产Aimee', note: '元宵晚会捐款', amount: '$300' },
          { name: '罗斌', note: '元宵晚会捐款', amount: '$200' },
          { name: '许春媛', note: '元宵晚会捐款 (transferred $100 to Hubei Association)', amount: '$200' },
          { name: 'Shaw郭靖', note: '元宵晚会捐款', amount: '$100' },
          { name: '林钧', note: '元宵晚会捐款', amount: '$100' },
          { name: 'Marcus Zou', note: 'Website Building', amount: '$100' },
          { name: 'Macy Qin', note: 'Website Building', amount: '$100' },
          { name: '老罗', note: 'Website Building', amount: '$100' },
        ],
      },
    ],
  },
  partners: {
    headingEn: 'Our Partners',
    headingZh: '社区合作伙伴',
    introEn:
      'We collaborate with non-profit technical educators and sister community associations across Western Canada to deliver youth learning programs and cultural celebrations.',
    introZh:
      '我们携手卡尔加里与加西地区优秀的非营利技术机构及兄弟同乡会，共同举办青少年编程培训与文化节庆活动。',
    partners: [
      {
        nameEn: 'HaccTech Inc.',
        nameZh: 'HaccTech Inc.',
        taglineEn: 'Inspire Young Minds',
        taglineZh: 'Inspire Young Minds',
        logo: '/media/images/2020/11/hacc_partner_logo.png',
        descriptionEn:
          'HaccTech is a non-profit technical organization founded by Jerald Yuan, Edward Zou, and Tom Luo in 2018, dedicated to inspiring young minds and serving the greater Calgary area.',
        descriptionZh:
          'HaccTech 是由 Jerald Yuan、Edward Zou 与 Tom Luo 于 2018 年创立的非营利技术公益组织，致力于启发青少年思维、服务大卡尔加里地区。',
        collaborationEn: 'Co-hosting the Python & AI Training series since April 2018.',
        collaborationZh: '自 2018 年 4 月起联合推出 Python 与 AI 人工智能培训系列课程。',
        websiteUrl: 'http://www.hacctech.com',
        websiteLabel: 'hacctech.com',
        email: 'techclubcanada@gmail.com',
      },
      {
        nameEn: 'Western Canada Hubei Association',
        nameZh: '加西湖北同乡会',
        taglineEn: 'Sister Community Association',
        taglineZh: '两湖一家亲 · 兄弟社区伙伴',
        logo: '',
        descriptionEn:
          'United by the shared heritage of the Two-Lake region, Western Canada Hunan Association and Western Canada Hubei Association have co-hosted landmark cultural festivals and community celebrations.',
        descriptionZh:
          '洞庭南北、两湖情深。加西湖南同乡会与加西湖北同乡会多次携手合作，为加西华裔家庭带来丰富多彩的传统文化盛会与节日庆典。',
        highlights: [
          { labelEn: '2018 Two-Lake Lantern Festival', labelZh: '2018 两湖元宵灯会', meta: '2018' },
          { labelEn: '2020 Christmas Contest', labelZh: '2020 圣诞主题线上大赛', linkTo: '/post/1972/christmas-contest' },
        ],
        websiteUrl: 'http://www.hubei.ca/',
        websiteLabel: 'hubei.ca',
      },
    ],
    ctaHeadingEn: 'Want to partner with us?',
    ctaHeadingZh: '期待与我们携手合作？',
    ctaBodyEn:
      'We welcome local organizations, educators, and community sponsors to co-host workshops, festivals, and charitable initiatives.',
    ctaBodyZh: '欢迎教育机构、公益社团与本地企业与我们联系，共同举办培训讲座、文化节庆与社区公益活动。',
    ctaEmail: 'info@hunan.ca',
  },
};

export function seedPresetPageConfigs(db: DatabaseSync): void {
  const stmt = db.prepare(
    `UPDATE posts SET page_config_json = ? WHERE type = 'page' AND slug = ? AND (page_config_json IS NULL OR page_config_json = '')`
  );
  for (const [slug, cfg] of Object.entries(WCHA_PAGE_CONFIGS)) {
    stmt.run(JSON.stringify(cfg), slug);
  }
}

export function migrateLegacyOrgSettings(db: DatabaseSync): void {
  const updatedLogo = db.prepare("SELECT value FROM site_settings WHERE key = 'logo_path'").get() as
    | { value: string }
    | undefined;
  const legacyLogo = '/hawc_banner.png';
  const legacyIcon = '/hawc_icon.png';
  const legacyJoin = '/hawc_join_banner.jpg';
  if (updatedLogo?.value === legacyLogo || updatedLogo?.value === PRESET_SITE_SETTINGS.logo_path) {
    if (updatedLogo.value === legacyLogo) {
      db.prepare("UPDATE site_settings SET value = ? WHERE key = 'logo_path'").run(PRESET_SITE_SETTINGS.logo_path);
    }
    db.prepare("UPDATE site_settings SET value = ? WHERE key = 'favicon_path' AND value = ?").run(
      PRESET_SITE_SETTINGS.favicon_path,
      legacyIcon
    );
    db.prepare("UPDATE site_settings SET value = ? WHERE key = 'join_banner_path' AND value = ?").run(
      PRESET_SITE_SETTINGS.join_banner_path,
      legacyJoin
    );
    db.prepare("INSERT OR IGNORE INTO site_settings (key, value) VALUES ('join_banner_path', ?)").run(
      PRESET_SITE_SETTINGS.join_banner_path
    );
    db.prepare("INSERT OR IGNORE INTO site_settings (key, value) VALUES ('site_location', ?)").run(
      PRESET_SITE_SETTINGS.site_location
    );
    db.prepare("INSERT OR IGNORE INTO site_settings (key, value) VALUES ('site_location_zh', ?)").run(
      PRESET_SITE_SETTINGS.site_location_zh
    );
    db.prepare("INSERT OR IGNORE INTO site_settings (key, value) VALUES ('council_drive_url', ?)").run(
      PRESET_SITE_SETTINGS.council_drive_url
    );
    db.prepare("UPDATE site_settings SET value = ? WHERE key = 'council_drive_url' AND trim(value) = ''").run(
      PRESET_SITE_SETTINGS.council_drive_url
    );
    db.prepare("INSERT OR IGNORE INTO site_settings (key, value) VALUES ('council_drive_account', ?)").run(
      PRESET_SITE_SETTINGS.council_drive_account
    );
    db.prepare("UPDATE site_settings SET value = ? WHERE key = 'council_drive_account' AND trim(value) = ''").run(
      PRESET_SITE_SETTINGS.council_drive_account
    );
    db.prepare(
      "UPDATE posts SET page_config_json = replace(page_config_json, ?, ?) WHERE type = 'page' AND slug = 'members' AND page_config_json LIKE ?"
    ).run(legacyJoin, PRESET_SITE_SETTINGS.join_banner_path, `%${legacyJoin}%`);
    seedPresetPageConfigs(db);
  }
}
