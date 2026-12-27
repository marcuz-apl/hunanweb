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
  const footerText =
    lang === 'zh'
      ? site?.settings.footer_text_zh || t.footer.defaultFooter
      : site?.settings.footer_text || t.footer.defaultFooter;
  const yearNow = new Date().getFullYear();

  return (
    <footer className="mt-16 border-t border-[#E5DDD2] bg-[#F2ECE2]/85">
      <div className="mx-auto flex w-full max-w-[1680px] flex-col items-start justify-between gap-4 px-4 py-6 sm:px-8 lg:flex-row lg:items-center lg:px-12 xl:px-16">
        {/* Left: Emblem + Association Copyright */}
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/hawc_icon.png"
            alt={`${siteName} ${siteNameZh}`}
            className="h-7 w-7 shrink-0 rounded-md object-contain bg-white p-0.5 ring-1 ring-black/10"
          />
          <div className="text-xs sm:text-sm text-[#4A453E] leading-snug">
            <span className="font-medium text-[#181715] tabular-nums">© 2017–{yearNow}</span>
            <span className="mx-2 text-[#C2B9AC]">·</span>
            <span>{footerText}</span>
          </div>
        </div>

        {/* Right: Location, Email & Admin Shortcut */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5E574E] shrink-0">
          <span className="hidden md:inline-flex items-center gap-1.5 text-[#6B645B]">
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
