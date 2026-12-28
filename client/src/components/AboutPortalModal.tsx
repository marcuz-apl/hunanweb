import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, ExternalLink, Mail, Scale, Server, ShieldCheck, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';

interface AboutPortalModalProps {
  open: boolean;
  onClose: () => void;
  version?: string;
  contactEmail?: string;
  stats?: { posts: number; pages: number; images: number; videos: number };
}

export function AboutPortalModal({ open, onClose, version, contactEmail = 'info@hunan.ca', stats }: AboutPortalModalProps) {
  const { lang } = useI18n();
  const zh = lang === 'zh';
  const currentYear = new Date().getFullYear();
  const appVersion = version || '';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-portal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[564px] overflow-hidden rounded-2xl border border-[#E6E1D9] bg-white shadow-2xl shadow-black/20"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Brand Header */}
        <div className="relative border-b border-[#EFEBE4] bg-[#FAF8F5] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            aria-label={zh ? '关闭' : 'Close'}
            className="absolute top-3.5 right-3.5 rounded-lg p-1.5 text-[#7B746B] hover:bg-[#EFECE6] hover:text-[#181715] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-3 sm:gap-4 pr-7 sm:pr-8">
            <img
              src="/hawc_icon.png?v=2"
              alt="Western Canada Hunan Association"
              className="h-10 w-10 sm:h-13 sm:w-13 shrink-0 rounded-xl object-cover ring-1 ring-black/10"
            />
            <div className="flex min-w-0 flex-wrap sm:flex-nowrap items-start gap-x-2.5 gap-y-1 sm:gap-3">
              <div className="inline-flex min-w-0 flex-col">
                <h2
                  id="about-portal-title"
                  className="font-editorial text-[19px] sm:text-[26.5px] leading-tight font-semibold tracking-normal text-[#181715] sm:whitespace-nowrap"
                >
                  {zh ? '加西湖南同乡会数字门户' : 'HAWC Community Portal'}
                </h2>
                <p className="mt-0.5 text-[12px] sm:text-[17px] leading-snug font-medium tracking-[0.02em] sm:tracking-[0.024em] text-[#5E5952] sm:whitespace-nowrap">
                  Western Canada Hunan Association
                </p>
              </div>
              {appVersion && (
                <span className="mt-0.5 sm:mt-1.5 inline-flex shrink-0 items-center rounded-full bg-[#C42026] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                  {appVersion}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-4">
          <p className="text-sm leading-relaxed text-[#4A4640]">
            {zh
              ? '本门户是一个自主托管的双语社区网站与数字档案平台，完整保存自 2017 年以来加西湖南同乡会的社区故事、活动照片、高清视频、培训讲座与理事会治理文档。'
              : 'A self-hosted bilingual community portal and digital archive preserving stories, cultural celebrations, HD videos, workshops, and society records of the Western Canada Hunan Association since 2017.'}
          </p>

          {stats && (
            <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-[#EFEBE4] bg-[#FAF8F5] p-3 text-center">
              <div>
                <div className="font-editorial text-lg font-semibold text-[#181715] tabular-nums">{stats.posts}</div>
                <div className="text-[11px] text-[#6B655D]">{zh ? '社区文章' : 'Stories'}</div>
              </div>
              <div className="border-x border-[#E8E2D9]">
                <div className="font-editorial text-lg font-semibold text-[#181715] tabular-nums">{stats.images}</div>
                <div className="text-[11px] text-[#6B655D]">{zh ? '珍藏照片' : 'Photos'}</div>
              </div>
              <div>
                <div className="font-editorial text-lg font-semibold text-[#181715] tabular-nums">{stats.videos}</div>
                <div className="text-[11px] text-[#6B655D]">{zh ? '高清视频' : 'HD Videos'}</div>
              </div>
            </div>
          )}

          <dl className="divide-y divide-[#F0ECE5] rounded-xl border border-[#ECE6DD] px-4 text-xs">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="inline-flex shrink-0 items-center gap-1.5 text-[#6B655D]">
                <Building2 className="h-3.5 w-3.5 text-[#C42026]" />
                {zh ? '注册协会' : 'Society'}
              </dt>
              <dd className="text-right font-medium text-[#181715]">
                Hunan Association of Western Canada
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="inline-flex shrink-0 items-center gap-1.5 text-[#6B655D]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#C42026]" />
                {zh ? '注册编号' : 'Registry'}
              </dt>
              <dd className="text-right font-mono text-[11px] font-medium text-[#181715]">
                Alberta Societies Act · #5021045017
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="inline-flex shrink-0 items-center gap-1.5 text-[#6B655D]">
                <Server className="h-3.5 w-3.5 text-[#C42026]" />
                {zh ? '技术架构' : 'Platform'}
              </dt>
              <dd className="text-right font-mono text-[11px] text-[#3A3733]">
                React · TypeScript · Express · SQLite3
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="inline-flex items-center gap-1.5 text-[#6B655D]">
                <Scale className="h-3.5 w-3.5 text-[#C42026]" />
                {zh ? '开源许可' : 'License'}
              </dt>
              <dd className="text-right">
                <a
                  href="https://www.apache.org/licenses/LICENSE-2.0"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#C42026] hover:underline"
                >
                  Apache License 2.0
                  <ExternalLink className="h-3 w-3" />
                </a>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="inline-flex items-center gap-1.5 text-[#6B655D]">
                <Mail className="h-3.5 w-3.5 text-[#C42026]" />
                {zh ? '联系邮箱' : 'Contact'}
              </dt>
              <dd className="text-right">
                <a href={`mailto:${contactEmail}`} className="font-medium text-[#181715] hover:text-[#C42026] hover:underline">
                  {contactEmail}
                </a>
              </dd>
            </div>
          </dl>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEBE4] bg-[#FAF8F5] px-6 py-3.5">
          <span className="text-xs text-[#7B746B] tabular-nums">
            © 2017–{currentYear} {zh ? '加西湖南同乡会' : 'HAWC'}
          </span>
          <div className="flex items-center gap-2">
            <Link
              to="/page/about"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-white px-3.5 py-1.5 text-xs font-medium text-[#3A3733] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
            >
              {zh ? '关于我们' : 'Who We Are'}
              <ArrowRight className="h-3 w-3" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#181715] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#C42026] transition-colors cursor-pointer"
            >
              {zh ? '关闭' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
