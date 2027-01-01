export interface FilingDocEntry {
  title: string;
  date: string;
  relPath: string;
}

export interface AnnualReturnEntry {
  year: string;
  label: string;
  note?: string;
  relPath?: string;
  localFolder?: string;
}

export const LEGACY_CONTACT_EMAIL_RE = /info@(?:hunan\.ca|example\.org)/gi;
export const LEGACY_FINANCE_EMAIL_RE = /finance@(?:hunan\.ca|example\.org)/gi;

export const PRESET_REGISTRATION_DOCS: FilingDocEntry[] = [
  {
    title: 'Certificate of Incorporation',
    date: '2017-11-24',
    relPath: '1_Reg-n-Annual-Return/1_Registration_Nov2017/11_HAWC_Certificate of Incorporation_2017.11.24.pdf',
  },
  {
    title: 'Notice of Address',
    date: '2017-11-24',
    relPath: '1_Reg-n-Annual-Return/1_Registration_Nov2017/12_HAWC_Notice of Address_2017.11.24.pdf',
  },
  {
    title: 'Application Form',
    date: '2017-11-24',
    relPath: '1_Reg-n-Annual-Return/1_Registration_Nov2017/13_HAWC_Application Form_2017.11.24.pdf',
  },
  {
    title: 'NAICS Alberta Reservation Report',
    date: '2017-11-24',
    relPath: '1_Reg-n-Annual-Return/1_Registration_Nov2017/14_HAWC_NAICS Alberta Reservation Report_2017.11.24.pdf',
  },
  {
    title: 'Association Bylaws',
    date: '2017-11-24',
    relPath: '1_Reg-n-Annual-Return/1_Registration_Nov2017/15_HAWC_Bylaws_2017.11.24.pdf',
  },
  {
    title: 'Corporate Non-Profit Search',
    date: '2018-03-09',
    relPath: '1_Reg-n-Annual-Return/1_Registration_Nov2017/16_HAWC_Corporation Non-profit Search_2018.03.09.pdf',
  },
];

export const PRESET_TEAM_ROSTER_REL_PATH = '0_Admin/HAWC Team Roster & Schedule 2020-2025.xlsx';

export const PRESET_ANNUAL_RETURNS: AnnualReturnEntry[] = [
  {
    year: '2018',
    label: 'Society Annual Return — 30 Nov 2018',
    relPath: '1_Reg-n-Annual-Return/3_Society_Annual_Return_Filed/HAWC_Society_Annual_Return_2018.11.30.pdf',
  },
  {
    year: '2019',
    label: 'Society Annual Return — 30 Nov 2019',
    note: 'Signed & scanned filing copy (browser-ready PDF)',
    relPath: '1_Reg-n-Annual-Return/4 Society Revival (Completed 2022.7.8)/2022.6.15 Submitted/HAWC_Society_Annual_Return_2019.11.30.pdf',
  },
  {
    year: '2020',
    label: 'Society Annual Return — 30 Nov 2020',
    note: 'Signed & scanned filing copy (browser-ready PDF)',
    relPath: '1_Reg-n-Annual-Return/4 Society Revival (Completed 2022.7.8)/2022.6.15 Submitted/HAWC_Society_Annual_Return_2020.11.30.pdf',
  },
  {
    year: '2021',
    label: 'Society Annual Return — 30 Nov 2021',
    note: 'Mailed & emailed to Service Alberta (2022-01-03)',
    relPath: '1_Reg-n-Annual-Return/3_Society_Annual_Return_Filed/HAWC_Society_Annual_Return_2021.11.30.pdf',
  },
  {
    year: '2022',
    label: 'Society Annual Return — Resubmission (3 May 2022)',
    note: 'Resubmitted 3 years of returns lost by Canada Post',
    localFolder: '1_Reg-n-Annual-Return/4 Society Revival (Completed 2022.7.8)/2022.5.3 Society-Annual-Return-Resubmitted',
  },
  {
    year: '2022',
    label: 'Society Revival Completed (8 July 2022)',
    note: 'All previous Annual Returns validated',
    localFolder: '1_Reg-n-Annual-Return/4 Society Revival (Completed 2022.7.8)/2022.7.8 Certificate of Revival',
  },
  {
    year: '2022',
    label: 'Society Annual Return — 30 Nov 2022',
    note: 'Preparation & filing records archived locally',
    localFolder: '1_Reg-n-Annual-Return/2_Society_Annual_Return_Prep/Year End 2022',
  },
  {
    year: '2023',
    label: 'Society Annual Return — 30 Nov 2023',
    note: 'Preparation & filing records archived locally',
    localFolder: '1_Reg-n-Annual-Return/2_Society_Annual_Return_Prep/Year End 2023',
  },
];

export interface FilingGuideCard {
  heading: string;
  steps: Array<{ text: string; links?: Array<{ label: string; href: string }> }>;
  guideLabel: string;
  guideHref: string;
}

export const PRESET_FILING_GUIDES_TITLE = {
  en: 'Alberta Society Filing Guides & Official Forms',
  zh: '阿尔伯塔省 Society 申报指南与官方表格',
};

export const PRESET_FILING_GUIDES: FilingGuideCard[] = [
  {
    heading: '1. Filing a Society Annual Return',
    steps: [
      { text: 'Hold an Annual General Meeting (AGM) with Council Members.' },
      { text: 'Prepare Financial Balance Sheets per Association Bylaws.' },
      {
        text: 'Complete ',
        links: [{ label: 'Society Annual Return Form (REG3185)', href: 'https://cfr.forms.gov.ab.ca/Form/REG3185.pdf' }],
      },
      { text: 'File at any Alberta Registry office (service fee applies).' },
    ],
    guideLabel: 'Government of Alberta Annual Returns Guide',
    guideHref: 'https://www.alberta.ca/corporations-cooperatives-organizations-annual-returns.aspx',
  },
  {
    heading: '2. Updating Directors, Address, or Bylaws',
    steps: [
      { text: 'Hold a General Meeting with Council Members.' },
      {
        text: 'Complete applicable forms: ',
        links: [
          { label: 'Change of Directors (REG12362)', href: 'https://cfr.forms.gov.ab.ca/Form/REG12362.pdf' },
          { label: 'Change of Address (REG0022)', href: 'https://cfr.forms.gov.ab.ca/Form/REG0022.pdf' },
        ],
      },
      { text: 'Mail 2 signed copies to Service Alberta, PO Box 1007 Station Main, Edmonton AB T5J 4W6.' },
    ],
    guideLabel: 'Government of Alberta Change Notices Guide',
    guideHref: 'https://www.alberta.ca/corporations-cooperatives-organizations-change-notices.aspx',
  },
];
