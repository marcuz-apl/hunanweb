import { Link } from 'react-router-dom';
import { Lock, Mail, MapPin } from 'lucide-react';
import type { SiteData } from '../lib/api';
import { useI18n } from '../lib/i18n';

interface FooterProps {
  site: SiteData | null;
}

export function Footer({ site }: FooterProps) {
  const { lang, t } = useI18n();
  const siteName = site?.settings.site_name || 'Western Canada Hunan Association';
  const siteNameZh = site?.settings.site_name_zh || '加西湖南同乡会';
  const currentYear = new Date().getFullYear();
  const bilingualTitle =
    lang === 'zh' ? `${siteNameZh} (${siteName})` : `${siteName} (${siteNameZh})`;

  return (
    <footer className="mt-16 border-t border-[#E5DDD2] bg-[#F2ECE2]/85">
      <div className="mx-auto grid w-full max-w-[1680px] grid-cols-1 items-center gap-4 px-4 py-6 text-center sm:px-8 lg:grid-cols-[1fr_auto_1fr] lg:px-12 lg:text-left xl:px-16">
        {/* Left: Portal Tag */}
        <div className="text-xs font-medium tracking-wide text-[#6B645B] lg:justify-self-start">
          {lang === 'zh' ? '数字社区门户与档案' : 'Digital Community Portal & Archive'}
        </div>

        {/* Center: Emblem + Dynamic Copyright + Bilingual Association Title */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 lg:justify-self-center">
          <img
            src="/hawc_icon.png"
            alt={`${siteName} ${siteNameZh}`}
            className="h-7 w-7 shrink-0 rounded-md object-contain bg-white p-0.5 ring-1 ring-black/10"
          />
          <div className="text-xs sm:text-sm text-[#4A453E] leading-snug">
            <span className="font-semibold text-[#181715] tabular-nums">© 2017–{currentYear}</span>
            <span className="mx-2 text-[#C2B9AC]">·</span>
            <span>{bilingualTitle}</span>
          </div>
        </div>

        {/* Right: Location, Email & Admin Shortcut */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[#5E574E] lg:justify-end lg:justify-self-end">
          <span className="hidden xl:inline-flex items-center gap-1.5 text-[#6B645B]">
            <MapPin className="h-3.5 w-3.5 text-[#C42026]/80" />
            {lang === 'zh' ? '加拿大 · 卡尔加里' : 'Calgary, Alberta'}
          </span>

          <a
            href="mailto:info@hunan.ca"
            className="inline-flex items-center gap-1.5 font-medium text-[#4A453E] hover:text-[#C42026] transition-colors"
          >
            <Mail className="h-3.5 w-3.5 text-[#C42026]/80" />
            info@hunan.ca
          </a>

          <span className="hidden sm:inline-block h-4 w-px bg-[#D8CFC2]" aria-hidden="true" />

          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4CBBF] bg-white px-3.5 py-1.5 text-xs font-medium text-[#33302C] shadow-2xs hover:border-[#C42026] hover:bg-[#C42026] hover:text-white transition-colors"
          >
            <Lock className="h-3.5 w-3.5" />
            {t.footer.adminPanel}
          </Link>
        </div>
      </div>
    </footer>
  );
}
