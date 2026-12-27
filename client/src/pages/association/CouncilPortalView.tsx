import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Cloud,
  Download,
  ExternalLink,
  Eye,
  File,
  FileSpreadsheet,
  FileText,
  Film,
  Folder,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  api,
  formatBytes,
  type CouncilDocsSource,
  type CouncilDriveNode,
  type CouncilPortalStatus,
} from '../../lib/api';
import { DocumentPreviewModal } from '../../components/DocumentPreviewModal';
import { useI18n } from '../../lib/i18n';

interface CouncilPortalViewProps {
  access: CouncilPortalStatus;
  onAccessChanged: () => void;
}

const REGISTRATION_DOCS = [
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

const TEAM_ROSTER_REL_PATH = '0_Admin/HAWC Team Roster & Schedule 2020-2025.xlsx';

const ANNUAL_RETURNS: Array<{
  year: string;
  label: string;
  note?: string;
  relPath?: string;
  localFolder?: string;
}> = [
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

function countFiles(nodes: CouncilDriveNode[]): number {
  let total = 0;
  for (const n of nodes) {
    if (n.kind === 'file') total += 1;
    else if (n.children) total += countFiles(n.children);
  }
  return total;
}

function flattenFiles(nodes: CouncilDriveNode[]): CouncilDriveNode[] {
  const out: CouncilDriveNode[] = [];
  for (const n of nodes) {
    if (n.kind === 'file') out.push(n);
    else if (n.children) out.push(...flattenFiles(n.children));
  }
  return out;
}

function findFolderByPath(nodes: CouncilDriveNode[], targetPath: string): CouncilDriveNode | null {
  if (!targetPath) return null;
  for (const n of nodes) {
    if (n.kind === 'folder') {
      if (n.relPath === targetPath) return n;
      if (n.children) {
        const hit = findFolderByPath(n.children, targetPath);
        if (hit) return hit;
      }
    }
  }
  return null;
}

function fileIcon(ext?: string) {
  const e = (ext || '').toLowerCase();
  if (['.xlsx', '.xls', '.csv'].includes(e)) return <FileSpreadsheet className="h-4 w-4 text-emerald-700 shrink-0" />;
  if (['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(e)) return <ImageIcon className="h-4 w-4 text-sky-700 shrink-0" />;
  if (['.mp4', '.webm'].includes(e)) return <Film className="h-4 w-4 text-amber-700 shrink-0" />;
  if (['.pdf', '.doc', '.docx', '.txt'].includes(e)) return <FileText className="h-4 w-4 text-[#C42026] shrink-0" />;
  return <File className="h-4 w-4 text-[#6B655D] shrink-0" />;
}

export function CouncilPortalView({ access, onAccessChanged }: CouncilPortalViewProps) {
  const { lang } = useI18n();
  const zh = lang === 'zh';
  const [email, setEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Local Council Drive Explorer & Google Drive Backup state
  const [tree, setTree] = useState<CouncilDriveNode[]>([]);
  const [docsSource, setDocsSource] = useState<CouncilDocsSource>('both');
  const [driveUrl, setDriveUrl] = useState('');
  const [driveAccount, setDriveAccount] = useState('');
  const [treeLoading, setTreeLoading] = useState(false);
  const [currentFolderPath, setCurrentFolderPath] = useState('');
  const [fileQuery, setFileQuery] = useState('');
  const [previewRelPath, setPreviewRelPath] = useState<string | null>(null);
  const explorerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!access.authorized) {
      setTree([]);
      return;
    }
    setTreeLoading(true);
    api
      .getCouncilPortalFiles()
      .then((res) => {
        setTree(res.items);
        setDocsSource(res.docsSource);
        setDriveUrl(res.driveUrl);
        setDriveAccount(res.driveAccount);
      })
      .catch(() => setTree([]))
      .finally(() => setTreeLoading(false));
  }, [access.authorized]);

  const showLocal = docsSource === 'local' || docsSource === 'both';
  const showDrive = (docsSource === 'drive' || docsSource === 'both') && Boolean(driveUrl);

  const totalFiles = useMemo(() => countFiles(tree), [tree]);
  const allFlatFiles = useMemo(() => flattenFiles(tree), [tree]);

  const visibleNodes = useMemo(() => {
    const q = fileQuery.trim().toLowerCase();
    if (q) {
      return allFlatFiles.filter(
        (f) => f.name.toLowerCase().includes(q) || f.relPath.toLowerCase().includes(q)
      );
    }
    if (!currentFolderPath) return tree;
    const found = findFolderByPath(tree, currentFolderPath);
    return found?.children || [];
  }, [tree, allFlatFiles, currentFolderPath, fileQuery]);

  const breadcrumbs = useMemo(() => {
    if (!currentFolderPath) return [];
    const parts = currentFolderPath.split('/');
    return parts.map((name, idx) => ({
      name,
      path: parts.slice(0, idx + 1).join('/'),
    }));
  }, [currentFolderPath]);

  const jumpToLocalFolder = (folderPath: string) => {
    setFileQuery('');
    setCurrentFolderPath(folderPath);
    setTimeout(() => {
      explorerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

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
    if (access.isAdmin) {
      await Promise.allSettled([api.logout(), api.lockCouncilPortal()]);
    } else {
      await api.lockCouncilPortal();
    }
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
          <div className="flex-1 min-w-0">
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
            <p className="mt-2 text-sm text-[#5E5952]">
              {zh
                ? '仅供加西湖南同乡会理事会成员内部查阅与使用。所有历史注册文件、年报、会议纪要及财务文档均已归档至本地安全目录。'
                : 'Confidential workspace for HAWC Council Committee members only. All society filings, annual returns, meeting minutes, and financial archives are hosted locally under protected access.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLock}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#CFC7BC] bg-[#EAE3D8] px-4 py-2 text-xs font-semibold text-[#262320] shadow-xs hover:border-[#C42026] hover:bg-[#C42026] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {access.isAdmin
              ? zh
                ? '退出管理员登录'
                : 'Sign Out (Admin)'
              : zh
                ? '退出锁定'
                : 'Lock Portal'}
          </button>
        </div>
      </section>

      {/* Tasks & Roster + Local Events & Fees Shortcut */}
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
          <button
            type="button"
            onClick={() => setPreviewRelPath(TEAM_ROSTER_REL_PATH)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            HAWC Team Roster &amp; Schedule 2020-2025.xlsx
          </button>
        </section>

        <section className="rounded-2xl border border-[#E6E1D9] bg-white p-6 sm:p-7">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#181715]">
            <FolderOpen className="h-4.5 w-4.5 text-[#C42026]" />
            {zh ? '活动资料、财务与云端备份' : 'Events, Finance & Board Archives'}
          </div>
          <p className="mt-2.5 text-sm text-[#5E5952]">
            {docsSource === 'drive'
              ? zh
                ? '当前文档库已切换为 Google Drive 云端模式，请通过下方链接直接访问协会理事会共享云盘。'
                : 'Council archives are currently configured to use the Google Drive cloud repository directly.'
              : docsSource === 'both'
                ? zh
                  ? `本地服务器已归档全部 5 大目录（共 ${totalFiles} 份文档），同时保留 Google Drive 云端备份并行访问。`
                  : `All 5 folders (${totalFiles} files) are archived locally on this server alongside the Google Drive cloud backup.`
                : zh
                  ? `原 Google Drive 全部 5 大目录（共 ${totalFiles} 份文档）已完整下载至本地 ./media/docs/drive/，点击下方直接浏览。`
                  : `All 5 folders (${totalFiles} files) from the Council Google Drive are archived locally under ./media/docs/drive/ — browse directly below.`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {showLocal && (
              <button
                type="button"
                onClick={() => jumpToLocalFolder('')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2 text-sm font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors cursor-pointer"
              >
                <HardDrive className="h-4 w-4 text-[#C42026]" />
                {zh ? '浏览本地目录 ↓' : 'Browse Local Archive ↓'}
              </button>
            )}
            {showDrive && (
              <a
                href={driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2 text-sm font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
              >
                <Cloud className="h-4 w-4 text-sky-700" />
                {zh ? 'Google Drive 云端备份' : 'Google Drive Backup'}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          {showDrive && driveAccount && (
            <p className="mt-2.5 text-xs text-[#7B746B]">
              {zh ? 'Google Drive 关联管理账号：' : 'Google Drive account:'}{' '}
              <span className="font-medium text-[#4A4640]">{driveAccount}</span>
            </p>
          )}
        </section>
      </div>

      {/* Interactive Local Council Document Explorer (or Google Drive Cloud Card) */}
      {showLocal ? (
        <section ref={explorerRef} className="scroll-mt-24 rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFEBE4] pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                  {zh ? '理事会本地文档库' : 'Local Council Document Archive'}
                </h2>
                {showDrive && (
                  <a
                    href={driveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-3 py-1 text-xs font-medium text-sky-800 ring-1 ring-sky-200/70 hover:bg-sky-100 transition-colors"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    {zh ? 'Google Drive 备份' : 'Google Drive Backup'}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <p className="mt-1 text-xs text-[#6B655D] tabular-nums">
                {zh
                  ? `本地安全归档目录：./media/docs/drive/ · 共 ${totalFiles} 个文件`
                  : `Hosted locally at ./media/docs/drive/ · ${totalFiles} archived files`}
                {showDrive && driveAccount ? ` · Backup: ${driveAccount}` : ''}
              </p>
            </div>

            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
              <input
                type="text"
                value={fileQuery}
                onChange={(e) => setFileQuery(e.target.value)}
                placeholder={zh ? '搜索本地文档文件名...' : 'Search archived files...'}
                className="w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] py-2 pr-8 pl-9 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
              />
              {fileQuery && (
                <button
                  type="button"
                  onClick={() => setFileQuery('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#8A8379] hover:text-[#181715] cursor-pointer"
                  aria-label="Clear file search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Breadcrumb Trail */}
          {!fileQuery.trim() && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setCurrentFolderPath('')}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                  !currentFolderPath
                    ? 'bg-[#181715] text-white'
                    : 'bg-[#FAF8F5] text-[#4A4640] hover:bg-[#EFEBE4]'
                }`}
              >
                {zh ? '全部目录 (Root)' : 'All Folders (Root)'}
              </button>
              {breadcrumbs.map((bc, idx) => (
                <span key={bc.path} className="inline-flex items-center gap-1.5">
                  <ChevronRight className="h-3.5 w-3.5 text-[#A39C92]" />
                  <button
                    type="button"
                    onClick={() => setCurrentFolderPath(bc.path)}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      idx === breadcrumbs.length - 1
                        ? 'bg-[#C42026]/10 text-[#C42026]'
                        : 'bg-[#FAF8F5] text-[#4A4640] hover:bg-[#EFEBE4]'
                    }`}
                  >
                    {bc.name}
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Folder & File List */}
          <div className="mt-4 overflow-hidden rounded-xl border border-[#ECE6DD]">
            {treeLoading ? (
              <div className="p-8 text-center text-sm text-[#7B746B]">Loading local archive...</div>
            ) : visibleNodes.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#7B746B]">
                {zh ? '该目录下暂无匹配文件。' : 'No files or folders found.'}
              </div>
            ) : (
              <div className="divide-y divide-[#F2EEE8]">
                {visibleNodes.map((node) =>
                  node.kind === 'folder' ? (
                    <button
                      key={node.relPath}
                      type="button"
                      onClick={() => setCurrentFolderPath(node.relPath)}
                      className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-[#FAF8F5] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Folder className="h-4.5 w-4.5 shrink-0 text-amber-600" />
                        <span className="text-sm font-medium text-[#181715] truncate">{node.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs text-[#7B746B] tabular-nums">
                        <span>{countFiles(node.children || [])} {zh ? '个文件' : 'files'}</span>
                        <ChevronRight className="h-4 w-4 text-[#A39C92]" />
                      </div>
                    </button>
                  ) : (
                    <div
                      key={node.relPath}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#FAF8F5] transition-colors group"
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewRelPath(node.relPath)}
                        className="flex min-w-0 flex-1 items-center gap-3 py-0.5 text-left cursor-pointer"
                      >
                        {fileIcon(node.ext)}
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#181715] group-hover:text-[#C42026] truncate">
                            {node.name}
                          </div>
                          {fileQuery.trim() && (
                            <div className="text-[11px] text-[#8A8379] truncate">{node.relPath}</div>
                          )}
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-xs text-[#7B746B] tabular-nums">
                          {formatBytes(node.size_bytes || 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewRelPath(node.relPath)}
                          title={zh ? '在线预览' : 'Preview'}
                          aria-label={`${zh ? '预览' : 'Preview'} ${node.name}`}
                          className="rounded-lg p-1.5 text-[#7B746B] hover:bg-[#EFEBE4] hover:text-[#C42026] transition-colors cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {node.url && (
                          <a
                            href={node.url}
                            download={node.name}
                            title={zh ? '下载文件' : 'Download'}
                            aria-label={`${zh ? '下载' : 'Download'} ${node.name}`}
                            className="rounded-lg p-1.5 text-[#7B746B] hover:bg-[#EFEBE4] hover:text-[#181715] transition-colors"
                          >
                            <Download className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </section>
      ) : showDrive ? (
        <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                {zh ? '理事会 Google Drive 云端文档库' : 'Council Google Drive Cloud Archive'}
              </h2>
              <p className="mt-1.5 text-sm text-[#5E5952]">
                {zh
                  ? '管理员当前设置为仅使用 Google Drive 云端文档库。可随时在 Admin → Council Access 切换为本地或并行模式。'
                  : 'Currently set to Google Drive Only mode. Admins can switch back to Local or Parallel mode anytime in Admin → Council Access.'}
              </p>
              {driveAccount && (
                <p className="mt-1.5 text-xs text-[#7B746B]">
                  {zh ? '关联 Google 账号：' : 'Associated Google Account:'}{' '}
                  <span className="font-medium text-[#4A4640]">{driveAccount}</span>
                </p>
              )}
            </div>
            <a
              href={driveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#C42026] px-6 py-3 text-sm font-medium text-white hover:bg-[#9E181D] transition-colors"
            >
              <Cloud className="h-4 w-4" />
              {zh ? '打开 Google Drive 文件夹' : 'Open Google Drive Folder'}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>
      ) : null}

      {/* 2017 Registration Documents Grid */}
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-8">
        <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
          {zh ? '协会注册与章程文件 (2017–2018)' : 'Registration & Governance Documents (2017–2018)'}
        </h2>
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {REGISTRATION_DOCS.map((doc) => (
            <button
              key={doc.relPath}
              type="button"
              onClick={() => setPreviewRelPath(doc.relPath)}
              className="group flex items-start gap-3.5 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 text-left hover:border-[#C42026] hover:bg-white transition-colors cursor-pointer"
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
            </button>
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
              {item.relPath ? (
                <button
                  type="button"
                  onClick={() => setPreviewRelPath(item.relPath!)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {zh ? '在线预览 PDF' : 'Preview PDF'}
                </button>
              ) : item.localFolder ? (
                <div className="flex flex-wrap items-center gap-2">
                  {showLocal && (
                    <button
                      type="button"
                      onClick={() => jumpToLocalFolder(item.localFolder!)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
                    >
                      <Folder className="h-3.5 w-3.5 text-amber-600" />
                      {zh ? '打开本地目录' : 'Open Local Folder'}
                    </button>
                  )}
                  {showDrive && (
                    <a
                      href={driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] bg-white px-3.5 py-1.5 text-xs font-medium text-[#4A4640] hover:border-sky-600 hover:text-sky-700"
                    >
                      <Cloud className="h-3.5 w-3.5 text-sky-600" />
                      Drive <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ) : null}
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

      <DocumentPreviewModal relPath={previewRelPath} onClose={() => setPreviewRelPath(null)} />
    </div>
  );
}
