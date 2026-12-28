export interface AboutValueItem {
  letter: string;
  wordEn: string;
  wordZh: string;
  descEn: string;
  descZh: string;
}

export interface AboutPageConfig {
  headingEn: string;
  headingZh: string;
  paragraphsEn: string[];
  paragraphsZh: string[];
  values: AboutValueItem[];
  missionEn: string;
  missionZh: string;
  patronsIntroEn: string;
  patronsIntroZh: string;
  patrons: string[];
}

export interface JoinTierItem {
  labelEn: string;
  labelZh: string;
  price: string;
  unitEn: string;
  unitZh: string;
}

export interface JoinPaymentOption {
  value: string;
  en: string;
  zh: string;
}

export interface JoinPageConfig {
  bannerImage: string;
  heroTitleEn: string;
  heroTitleZh: string;
  heroSubtitleEn: string;
  heroSubtitleZh: string;
  tiers: JoinTierItem[];
  formTitleEn: string;
  formTitleZh: string;
  formSubtitleEn: string;
  formSubtitleZh: string;
  contactEmail: string;
  paymentOptions: JoinPaymentOption[];
}

export interface DonorEntry {
  name: string;
  note?: string;
  amount: string;
}

export interface DonorYearGroup {
  year: string;
  donors: DonorEntry[];
}

export interface SupportPageConfig {
  headingEn: string;
  headingZh: string;
  introEn: string;
  introZh: string;
  legalName: string;
  corporateAccessNumber: string;
  etransferEmail: string;
  inquiryEmail: string;
  honorRollSubtitleEn: string;
  honorRollSubtitleZh: string;
  donorYears: DonorYearGroup[];
}

export interface PartnerHighlight {
  labelEn: string;
  labelZh: string;
  meta?: string;
  linkTo?: string;
}

export interface PartnerEntry {
  nameEn: string;
  nameZh: string;
  taglineEn: string;
  taglineZh: string;
  logo: string;
  descriptionEn: string;
  descriptionZh: string;
  collaborationEn?: string;
  collaborationZh?: string;
  highlights?: PartnerHighlight[];
  websiteUrl?: string;
  websiteLabel?: string;
  email?: string;
}

export interface PartnersPageConfig {
  headingEn: string;
  headingZh: string;
  introEn: string;
  introZh: string;
  partners: PartnerEntry[];
  ctaHeadingEn: string;
  ctaHeadingZh: string;
  ctaBodyEn: string;
  ctaBodyZh: string;
  ctaEmail: string;
}

export const DEFAULT_ABOUT_CONFIG: AboutPageConfig = {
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
};

export const DEFAULT_JOIN_CONFIG: JoinPageConfig = {
  bannerImage: '/hawc_join_banner.jpg',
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
};

export const DEFAULT_SUPPORT_CONFIG: SupportPageConfig = {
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
    {
      year: '2020',
      donors: [{ name: 'MEI, Fang', amount: '$200' }],
    },
    {
      year: '2019',
      donors: [{ name: 'Tom Luo', note: 'Benevity', amount: '$1,296.30' }],
    },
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
};

export const DEFAULT_PARTNERS_CONFIG: PartnersPageConfig = {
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
};

export function resolveAboutConfig(raw?: Record<string, unknown> | null): AboutPageConfig {
  if (!raw) return DEFAULT_ABOUT_CONFIG;
  const r = raw as Partial<AboutPageConfig>;
  return {
    ...DEFAULT_ABOUT_CONFIG,
    ...r,
    paragraphsEn: Array.isArray(r.paragraphsEn) && r.paragraphsEn.length > 0 ? r.paragraphsEn : DEFAULT_ABOUT_CONFIG.paragraphsEn,
    paragraphsZh: Array.isArray(r.paragraphsZh) && r.paragraphsZh.length > 0 ? r.paragraphsZh : DEFAULT_ABOUT_CONFIG.paragraphsZh,
    values: Array.isArray(r.values) && r.values.length > 0 ? r.values : DEFAULT_ABOUT_CONFIG.values,
    patrons: Array.isArray(r.patrons) ? r.patrons : DEFAULT_ABOUT_CONFIG.patrons,
  };
}

export function resolveJoinConfig(raw?: Record<string, unknown> | null): JoinPageConfig {
  if (!raw) return DEFAULT_JOIN_CONFIG;
  const r = raw as Partial<JoinPageConfig>;
  return {
    ...DEFAULT_JOIN_CONFIG,
    ...r,
    tiers: Array.isArray(r.tiers) && r.tiers.length > 0 ? r.tiers : DEFAULT_JOIN_CONFIG.tiers,
    paymentOptions:
      Array.isArray(r.paymentOptions) && r.paymentOptions.length > 0
        ? r.paymentOptions
        : DEFAULT_JOIN_CONFIG.paymentOptions,
  };
}

export function resolveSupportConfig(raw?: Record<string, unknown> | null): SupportPageConfig {
  if (!raw) return DEFAULT_SUPPORT_CONFIG;
  const r = raw as Partial<SupportPageConfig>;
  return {
    ...DEFAULT_SUPPORT_CONFIG,
    ...r,
    donorYears: Array.isArray(r.donorYears) ? r.donorYears : DEFAULT_SUPPORT_CONFIG.donorYears,
  };
}

export function resolvePartnersConfig(raw?: Record<string, unknown> | null): PartnersPageConfig {
  if (!raw) return DEFAULT_PARTNERS_CONFIG;
  const r = raw as Partial<PartnersPageConfig>;
  return {
    ...DEFAULT_PARTNERS_CONFIG,
    ...r,
    partners: Array.isArray(r.partners) ? r.partners : DEFAULT_PARTNERS_CONFIG.partners,
  };
}
