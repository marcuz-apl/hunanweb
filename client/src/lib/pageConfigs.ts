import {
  PRESET_ANNUAL_RETURNS,
  PRESET_FILING_GUIDES,
  PRESET_FILING_GUIDES_TITLE,
  PRESET_REGISTRATION_DOCS,
  PRESET_TEAM_ROSTER_REL_PATH,
  type AnnualReturnEntry,
  type FilingDocEntry,
  type FilingGuideCard,
} from './orgPresets';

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
  showValues?: boolean;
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
  overrideEmails?: boolean;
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
  overrideCtaEmail?: boolean;
  ctaEmail: string;
}

export const DEFAULT_ABOUT_CONFIG: AboutPageConfig = {
  headingEn: 'Who We Are',
  headingZh: '关于我们',
  paragraphsEn: [
    'We are a community organization committed to serving local families and anyone who wants to connect through shared stories, culture, learning, and community traditions.',
    'We strive to make a positive difference in our local community by promoting cultural exchange, mutual support, and lifelong learning.',
  ],
  paragraphsZh: [
    '本会是一个致力于服务本地家庭与社区成员的公益组织，通过社区故事、文化交流、学习讲座与共同传统，将不同背景的朋友紧密联结在一起。',
    '我们积极推动文化交流与社区互助，努力为本地社区带来积极影响，成为每一位成员温暖的大家庭。',
  ],
  showValues: true,
  values: [
    { letter: 'H', wordEn: 'Hope', wordZh: '希望', descEn: 'Inspiring optimism for every generation.', descZh: '面向未来的热忱与希望' },
    { letter: 'U', wordEn: 'Unity', wordZh: '团结', descEn: 'Standing together as one community family.', descZh: '同心协力，守望相助' },
    { letter: 'N', wordEn: 'Neighborly', wordZh: '互助', descEn: 'Respecting nature, heritage, and neighbors.', descZh: '尊重自然，关爱邻里' },
    { letter: 'A', wordEn: 'Acceptance', wordZh: '包容', descEn: 'Welcoming families of every background.', descZh: '海纳百川，多元共融' },
    { letter: 'N', wordEn: 'Novelty', wordZh: '创新', descEn: 'Embracing learning and fresh ideas.', descZh: '拥抱新知，不断探索' },
  ],
  missionEn:
    'Build bridges across our community to share, learn, and thrive together.',
  missionZh:
    '搭建社区成员之间的桥梁，互学互鉴、分享多元生活方式，共同建设更美好的社区家园。',
  patronsIntroEn: '',
  patronsIntroZh: '',
  patrons: [],
};

export const DEFAULT_JOIN_CONFIG: JoinPageConfig = {
  bannerImage: '',
  heroTitleEn: 'Join Our Community',
  heroTitleZh: '加入我们',
  heroSubtitleEn:
    'All friends and families across our community are warmly welcome.',
  heroSubtitleZh:
    '诚挚欢迎社区各界朋友与家庭加入我们！',
  tiers: [
    { labelEn: 'Family Membership', labelZh: '家庭会员', price: '$20', unitEn: '/ family · year', unitZh: '/ 家庭 · 年' },
    { labelEn: 'Individual Membership', labelZh: '个人会员', price: '$10', unitEn: '/ person · year', unitZh: '/ 人 · 年' },
    { labelEn: 'Volunteer Option', labelZh: '义工免会费', price: '2+ Hours', unitEn: 'community volunteering', unitZh: '社区志愿服务' },
  ],
  formTitleEn: 'Membership Registration Form',
  formTitleZh: '会员在线登记表',
  formSubtitleEn:
    'Annual membership fees can be sent via E-transfer to finance@example.org. For questions, email info@example.org.',
  formSubtitleZh: '年费可通过 E-transfer 发送至 finance@example.org；如有疑问请联系 info@example.org。',
  contactEmail: 'info@example.org',
  paymentOptions: [
    { value: 'E-transfer to finance@example.org', en: 'E-transfer to finance@example.org', zh: 'E-transfer 转账至 finance@example.org' },
    { value: 'Already paid', en: 'Already paid / Made a donation this year', zh: '本年度已缴费或已捐赠' },
    { value: 'Cash', en: 'Cash (in person at event)', zh: '现金（活动现场缴纳）' },
    { value: 'Volunteer (2+ hours)', en: 'Volunteer (2+ hours community service)', zh: '社区义工（服务满 2 小时以上）' },
  ],
};

export const DEFAULT_SUPPORT_CONFIG: SupportPageConfig = {
  headingEn: 'Support Us',
  headingZh: '支持与捐赠',
  introEn:
    'Every corporate match, personal contribution, and volunteer hour directly powers our cultural gatherings, training series, and community initiatives.',
  introZh:
    '您的每一份企业配捐、个人赞助与志愿服务，都直接助力社区庆典、公益培训与社区项目。',
  legalName: 'Community Association',
  corporateAccessNumber: '',
  overrideEmails: false,
  etransferEmail: 'finance@example.org',
  inquiryEmail: 'info@example.org',
  honorRollSubtitleEn:
    'Gratefully recognizing the generous members and community patrons who supported our work.',
  honorRollSubtitleZh: '谨向慷慨解囊的每一位会员、赞助人与企业配捐伙伴致以诚挚谢意。',
  donorYears: [],
};

export const DEFAULT_PARTNERS_CONFIG: PartnersPageConfig = {
  headingEn: 'Our Partners',
  headingZh: '社区合作伙伴',
  introEn:
    'We collaborate with non-profit educators and sister community associations to deliver learning programs and cultural celebrations.',
  introZh:
    '我们携手优秀的非营利机构及兄弟社团，共同举办培训活动与文化节庆。',
  partners: [],
  ctaHeadingEn: 'Want to partner with us?',
  ctaHeadingZh: '期待与我们携手合作？',
  ctaBodyEn:
    'We welcome local organizations, educators, and community sponsors to co-host workshops, festivals, and charitable initiatives.',
  ctaBodyZh: '欢迎教育机构、公益社团与本地企业与我们联系，共同举办培训讲座、文化节庆与社区公益活动。',
  overrideCtaEmail: false,
  ctaEmail: 'info@example.org',
};

export function resolveAboutConfig(raw?: Record<string, unknown> | null): AboutPageConfig {
  if (!raw) return DEFAULT_ABOUT_CONFIG;
  const r = raw as Partial<AboutPageConfig>;
  return {
    ...DEFAULT_ABOUT_CONFIG,
    ...r,
    paragraphsEn: Array.isArray(r.paragraphsEn) && r.paragraphsEn.length > 0 ? r.paragraphsEn : DEFAULT_ABOUT_CONFIG.paragraphsEn,
    paragraphsZh: Array.isArray(r.paragraphsZh) && r.paragraphsZh.length > 0 ? r.paragraphsZh : DEFAULT_ABOUT_CONFIG.paragraphsZh,
    showValues: r.showValues !== undefined ? Boolean(r.showValues) : true,
    values: Array.isArray(r.values) ? r.values : DEFAULT_ABOUT_CONFIG.values,
    patrons: Array.isArray(r.patrons) ? r.patrons : DEFAULT_ABOUT_CONFIG.patrons,
  };
}

export function resolveJoinConfig(raw?: Record<string, unknown> | null): JoinPageConfig {
  if (!raw) return DEFAULT_JOIN_CONFIG;
  const r = raw as Partial<JoinPageConfig>;
  return {
    ...DEFAULT_JOIN_CONFIG,
    ...r,
    tiers: Array.isArray(r.tiers) ? r.tiers : DEFAULT_JOIN_CONFIG.tiers,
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
    overrideEmails: Boolean(r.overrideEmails),
    donorYears: Array.isArray(r.donorYears) ? r.donorYears : DEFAULT_SUPPORT_CONFIG.donorYears,
  };
}

export interface InternalArchivePageConfig {
  headingEn: string;
  headingZh: string;
  subtitleEn: string;
  subtitleZh: string;
  showRosterCard?: boolean;
  rosterRelPath: string;
  rosterButtonLabel: string;
  showRegistrationDocs?: boolean;
  registrationDocsHeadingEn: string;
  registrationDocsHeadingZh: string;
  registrationDocs: FilingDocEntry[];
  showAnnualReturns?: boolean;
  annualReturnsHeadingEn: string;
  annualReturnsHeadingZh: string;
  annualReturns: AnnualReturnEntry[];
  showFilingGuides?: boolean;
  filingGuidesTitleEn: string;
  filingGuidesTitleZh: string;
  filingGuides: FilingGuideCard[];
}

export const DEFAULT_INTERNAL_ARCHIVE_CONFIG: InternalArchivePageConfig = {
  headingEn: 'Internal Archive',
  headingZh: '理事会内部档案',
  subtitleEn:
    'Confidential workspace for Council Committee members only. All society filings, annual returns, meeting minutes, and financial archives are hosted locally under protected access.',
  subtitleZh:
    '仅供理事会成员内部查阅与使用。所有历史注册文件、年报、会议纪要及财务文档均已归档至本地安全目录。',
  showRosterCard: true,
  rosterRelPath: PRESET_TEAM_ROSTER_REL_PATH,
  rosterButtonLabel: PRESET_TEAM_ROSTER_REL_PATH.split('/').pop() || 'Team Roster',
  showRegistrationDocs: true,
  registrationDocsHeadingEn: 'Registration & Governance Documents',
  registrationDocsHeadingZh: '协会注册与章程文件',
  registrationDocs: PRESET_REGISTRATION_DOCS,
  showAnnualReturns: true,
  annualReturnsHeadingEn: 'Society Annual Returns',
  annualReturnsHeadingZh: '社团年度申报记录 (Society Annual Returns)',
  annualReturns: PRESET_ANNUAL_RETURNS,
  showFilingGuides: true,
  filingGuidesTitleEn: PRESET_FILING_GUIDES_TITLE.en,
  filingGuidesTitleZh: PRESET_FILING_GUIDES_TITLE.zh,
  filingGuides: PRESET_FILING_GUIDES,
};

export function resolveInternalArchiveConfig(raw?: Record<string, unknown> | null): InternalArchivePageConfig {
  if (!raw) return DEFAULT_INTERNAL_ARCHIVE_CONFIG;
  const r = raw as Partial<InternalArchivePageConfig>;
  return {
    ...DEFAULT_INTERNAL_ARCHIVE_CONFIG,
    ...r,
    showRosterCard: r.showRosterCard !== undefined ? Boolean(r.showRosterCard) : true,
    showRegistrationDocs: r.showRegistrationDocs !== undefined ? Boolean(r.showRegistrationDocs) : true,
    showAnnualReturns: r.showAnnualReturns !== undefined ? Boolean(r.showAnnualReturns) : true,
    showFilingGuides: r.showFilingGuides !== undefined ? Boolean(r.showFilingGuides) : true,
    registrationDocs: Array.isArray(r.registrationDocs)
      ? r.registrationDocs
      : DEFAULT_INTERNAL_ARCHIVE_CONFIG.registrationDocs,
    annualReturns: Array.isArray(r.annualReturns)
      ? r.annualReturns
      : DEFAULT_INTERNAL_ARCHIVE_CONFIG.annualReturns,
    filingGuides: Array.isArray(r.filingGuides) ? r.filingGuides : DEFAULT_INTERNAL_ARCHIVE_CONFIG.filingGuides,
  };
}

export function resolvePartnersConfig(raw?: Record<string, unknown> | null): PartnersPageConfig {
  if (!raw) return DEFAULT_PARTNERS_CONFIG;
  const r = raw as Partial<PartnersPageConfig>;
  return {
    ...DEFAULT_PARTNERS_CONFIG,
    ...r,
    overrideCtaEmail: Boolean(r.overrideCtaEmail),
    partners: Array.isArray(r.partners) ? r.partners : DEFAULT_PARTNERS_CONFIG.partners,
  };
}
