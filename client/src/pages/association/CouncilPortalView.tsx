import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { api, type CouncilPortalStatus } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

interface CouncilPortalViewProps {
  access: CouncilPortalStatus;
  onAccessChanged: () => void;
}

const REGISTRATION_DOCS = [
  { title: 'Certificate of Incorporation', date: '2017-11-24', href: '/media/docs/council/11_HAWC_Certificate_of_Incorporation_2017.11.24.pdf' },
  { title: 'Notice of Address', date: '2017-11-24', href: '/media/docs/council/12_HAWC_Notice_of_Address_2017.11.24.pdf' },
  { title: 'Application Form', date: '2017-11-24', href: '/media/docs/council/13_HAWC_Application_Form_2017.11.24.pdf' },
  { title: 'NAICS Alberta Reservation Report', date: '2017-11-24', href: '/media/docs/council/14_HAWC_NAICS_Alberta_Reservation_Report_2017.11.24.pdf' },
  { title: 'Association Bylaws', date: '2017-11-24', href: '/media/docs/council/15_HAWC_Bylaws_2017.11.24.pdf' },
  { title: 'Corporate Non-Profit Search', date: '2018-03-09', href: '/media/docs/council/16_HAWC_Corporation_Non-profit_Search_2018.03.09.pdf' },
];

const ANNUAL_RETURNS = [
  { year: '2018', label: 'Society Annual Return — 30 Nov 2018', href: '/media/docs/council/HAWC_Society_Annual_Return_2018.11.30.pdf', local: true },
  { year: '2019', label: 'Society Annual Return — 30 Nov 2019', href: '/media/docs/council/HAWC_Society_Annual_Return_2019.11.30.pdf', local: true },
  { year: '2020', label: 'Society Annual Return — 30 Nov 2020', href: '/media/docs/council/HAWC_Society_Annual_Return_2020.11.30.pdf', local: true },
  { year: '2021', label: 'Society Annual Return — 30 Nov 2021', note: 'Mailed & emailed to Service Alberta (2022-01-03)', href: '/media/docs/council/HAWC_Society_Annual_Return_2021.11.30.pdf', local: true },
  { year: '2022', label: 'Society Annual Return — Resubmission (3 May 2022)', note: 'Resubmitted 3 years of returns lost by Canada Post', href: 'https://drive.google.com/drive/folders/1UyPIwUQGwNeJNUrvbRApOS_sNmhwKPBD', local: false },
  { year: '2022', label: 'Society Revival Completed (8 July 2022)', note: 'All previous Annual Returns validated', href: 'https://drive.google.com/drive/folders/1bTmdOEAfGWvJY9iQRKfO9rQ1kc7wzRKo', local: false },
  { year: '2022', label: 'Society Annual Return — 30 Nov 2022', note: 'Due before Jan 31, 2023', href: '', local: false },
  { year: '2023', label: 'Society Annual Return — 30 Nov 2023', note: 'Due before Jan 31, 2024', href: '', local: false },
];

export function CouncilPortalView({ access, onAccessChanged }: CouncilPortalViewProps) {
  const { lang } = useI18n();
  const zh = lang === 'zh';
  const [email, setEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.unlockCouncilPortal(email.trim(), passcode.trim() || undefined);
      setEmail('');
      setPasscode('');
      onAccessChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access denied');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLock = async () => {
    await api.lockCouncilPortal();
    onAccessChanged();
  };

  if (!access.authorized) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#E6E1D9] bg-white p-8 sm:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FDF2F2] text-[#C42026] ring-1 ring-[#F4DADA]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-editorial text-3xl font-semibold text-[#181715]">
            {zh ? '理事会内部专区' : 'Council Portal'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5E5952]">
            {zh
              ? '本页面仅供加西湖南同乡会理事会成员查阅内部注册文件与年报。请输入管理员已授权的理事邮箱进入。'
              : 'This workspace is restricted to authorized HAWC Council Committee members. Enter your authorized Council email address to unlock internal filings and documents.'}
          </p>
        </div>

        <form onSubmit={handleUnlock} className="mt-7 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#3A3733]">
              {zh ? '授权理事邮箱' : 'Authorized Council Email'}
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your.email@example.com"
              className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
            />
          </div>

          {access.requirePasscode && (
            <div>
              <label className="block text-xs font-semibold text-[#3A3733]">
                {zh ? '理事会访问口令' : 'Council Passcode'}
              </label>
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={zh ? '请输入理事会口令' : 'Enter Council passcode'}
                className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#C42026] px-6 py-3 text-sm font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting ? (zh ? '验证中...' : 'Verifying...') : zh ? '进入理事专区' : 'Unlock Council Portal'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#7B746B]">
          {zh
            ? '需要添加或更新授权邮箱？请联系会长或网站管理员在管理后台操作。'
            : 'Need access? Ask the President or Media Officer to add your email in Admin → Council Access.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Clean Executive Header (no top photo) */}
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-9">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/70">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {access.isAdmin
                ? zh
                  ? '管理员身份已解锁'
                  : 'Unlocked as Site Admin'
                : `${zh ? '已验证理事：' : 'Authorized:'} ${access.email}`}
            </div>
            <h1 className="mt-3 font-editorial text-3xl font-semibold text-[#181715] sm:text-4xl">
              {zh ? '理事会内部工作台' : 'Council Committee Portal'}
            </h1>
            <p className="mt-2 max-w-3xl text-sm text-[#5E5952]">
              {zh
                ? '仅供加西湖南同乡会理事会成员内部查阅与使用。请勿向非理事会成员外传内部文件与访问凭证。'
                : 'Confidential workspace for HAWC Council Committee members only. Please do not share internal documents or access credentials with non-council parties.'}
            </p>
          </div>

          {!access.isAdmin && (
            <button
              type="button"
              onClick={handleLock}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#4A4640] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              {zh ? '退出锁定' : 'Lock Portal'}
            </button>
          )}
        </div>
      </section>

      {/* Tasks & Roster + Shared Drive */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#E6E1D9] bg-white p-6 sm:p-7">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#181715]">
            <ClipboardList className="h-4.5 w-4.5 text-[#C42026]" />
            {zh ? '理事会任务与名册' : 'Council Tasks & Roster'}
          </div>
          <p className="mt-2.5 text-sm text-[#5E5952]">
            {zh
              ? '请理事成员及时更新 Team Roster 通讯名册及年度活动排期表。'
              : 'Council members: please keep your details updated in the Team Roster and Annual Schedule workbook.'}
          </p>
          <a
            href="/media/docs/council/HAWCTeamRosterSchedule2020-2025.xlsx"
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            HAWCTeamRosterSchedule2020-2025.xlsx
          </a>
        </section>

        <section className="rounded-2xl border border-[#E6E1D9] bg-white p-6 sm:p-7">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#181715]">
            <FolderOpen className="h-4.5 w-4.5 text-[#C42026]" />
            {zh ? '活动资料与财务云盘' : 'Events & Fees Cloud Drive'}
          </div>
          <p className="mt-2.5 text-sm text-[#5E5952]">
            {zh
              ? '历史活动记录、财务收支及共享文件夹存档于协会 Google Drive。'
              : 'Event records, fee ledgers, and shared archives are accessible via the HunanAsso Google Drive.'}
          </p>
          <a
            href="https://drive.google.com/drive/folders/1LuR9z6K310mDJMRJ34tDSaiAEEl7lFCQ"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#181715] hover:border-[#181715] transition-colors"
          >
            HunanAsso Google Drive
            <ExternalLink className="h-4 w-4" />
          </a>
        </section>
      </div>

      {/* 2017 Registration Documents Grid */}
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-8">
        <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
          {zh ? '协会注册与章程文件 (2017–2018)' : 'Registration & Governance Documents (2017–2018)'}
        </h2>
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {REGISTRATION_DOCS.map((doc) => (
            <a
              key={doc.href}
              href={doc.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-3.5 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 hover:border-[#C42026] hover:bg-white transition-colors"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FDF2F2] text-[#C42026]">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#181715] group-hover:text-[#C42026] leading-snug">
                  {doc.title}
                </div>
                <div className="mt-1 text-xs text-[#7B746B] tabular-nums">PDF · {doc.date}</div>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* Society Annual Returns */}
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-8">
        <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
          {zh ? '阿省非营利社团年度申报记录 (Society Annual Returns)' : 'Society Annual Returns (2018–2023)'}
        </h2>
        <div className="mt-5 divide-y divide-[#F0ECE5]">
          {ANNUAL_RETURNS.map((item, idx) => (
            <div key={`${item.year}-${idx}`} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="rounded-md bg-[#F3EFE9] px-2 py-0.5 text-xs font-semibold text-[#4A4640] tabular-nums">
                    {item.year}
                  </span>
                  <span className="text-sm font-medium text-[#181715]">{item.label}</span>
                </div>
                {item.note && <div className="mt-1 text-xs text-[#6B655D]">{item.note}</div>}
              </div>
              {item.href ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026]"
                >
                  {item.local ? <FileText className="h-3.5 w-3.5" /> : <ExternalLink className="h-3.5 w-3.5" />}
                  {item.local ? (zh ? '查看 PDF' : 'View PDF') : zh ? '打开云盘' : 'Open Drive'}
                </a>
              ) : (
                <span className="text-xs text-[#8E877D]">{zh ? '待归档' : 'Pending archive'}</span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Alberta Government Filing Resources */}
      <section className="rounded-2xl border border-[#E6E1D9] bg-[#FAF6F0] p-7 sm:p-8">
        <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
          {zh ? '阿尔伯塔省 Society 申报指南与官方表格' : 'Alberta Society Filing Guides & Official Forms'}
        </h2>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl bg-white p-5 ring-1 ring-[#EAE3D9]">
            <h3 className="text-sm font-semibold text-[#181715]">1. Filing a Society Annual Return</h3>
            <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-sm text-[#4A4640]">
              <li>Hold an Annual General Meeting (AGM) with Council Members.</li>
              <li>Prepare Financial Balance Sheets per Association Bylaws.</li>
              <li>
                Complete{' '}
                <a
                  href="https://cfr.forms.gov.ab.ca/Form/REG3185.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[#C42026] hover:underline"
                >
                  Society Annual Return Form (REG3185)
                </a>
                .
              </li>
              <li>File at any Alberta Registry office (service fee applies).</li>
            </ol>
            <a
              href="https://www.alberta.ca/corporations-cooperatives-organizations-annual-returns.aspx"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#C42026] hover:underline"
            >
              Government of Alberta Annual Returns Guide <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="rounded-xl bg-white p-5 ring-1 ring-[#EAE3D9]">
            <h3 className="text-sm font-semibold text-[#181715]">2. Updating Directors, Address, or Bylaws</h3>
            <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-sm text-[#4A4640]">
              <li>Hold a General Meeting with Council Members.</li>
              <li>
                Complete applicable forms:{' '}
                <a href="https://cfr.forms.gov.ab.ca/Form/REG12362.pdf" target="_blank" rel="noopener noreferrer" className="text-[#C42026] hover:underline">
                  Change of Directors (REG12362)
                </a>
                ,{' '}
                <a href="https://cfr.forms.gov.ab.ca/Form/REG0022.pdf" target="_blank" rel="noopener noreferrer" className="text-[#C42026] hover:underline">
                  Change of Address (REG0022)
                </a>
                , or Bylaws amendment.
              </li>
              <li>Mail 2 signed copies to Service Alberta, PO Box 1007 Station Main, Edmonton AB T5J 4W6.</li>
            </ol>
            <a
              href="https://www.alberta.ca/corporations-cooperatives-organizations-change-notices.aspx"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#C42026] hover:underline"
            >
              Government of Alberta Change Notices Guide <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
