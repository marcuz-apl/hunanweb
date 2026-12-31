import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, Lock } from 'lucide-react';
import type { SiteData } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { AboutPortalModal } from './AboutPortalModal';
import { getSiteEmails } from '../lib/emails';
import { getClientBrand } from '../lib/brand';

interface FooterProps {
  site: SiteData | null;
}

export function Footer({ site }: FooterProps) {
  const { lang, t } = useI18n();
  const [aboutOpen, setAboutOpen] = useState(false);
  const brand = getClientBrand(site?.settings);
  const currentYear = new Date().getFullYear();
  const displayTitle = lang === 'zh' ? brand.siteNameZh : brand.siteName;
  const copyrightRange = brand.establishedYear ? `${brand.establishedYear}–${currentYear}` : `${currentYear}`;

  return (
    <>
      <footer className="mt-16 border-t border-[#E5DDD2] bg-[#F2ECE2]/85">
        <div className="mx-auto grid w-full max-w-[1680px] grid-cols-1 items-center gap-4 px-4 py-6 text-center sm:px-8 lg:grid-cols-[1fr_auto_1fr] lg:px-12 lg:text-left xl:px-16">
          {/* Left: Portal Tag */}
          <div className="text-xs font-medium tracking-wide text-[#6B645B] lg:justify-self-start">
            {lang === 'zh' ? '数字社区门户与档案' : 'Digital Community Portal & Archive'}
            {site?.version && (
              <span className="ml-2 rounded-full bg-white/80 px-2 py-0.5 font-mono text-[11px] text-[#7B746B] ring-1 ring-[#DDD5C9]">
                {site.version}
              </span>
            )}
          </div>

          {/* Center: Emblem + Dynamic Copyright + Association Title */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 lg:justify-self-center">
            {brand.faviconPath && (
              <img
                src={brand.faviconPath}
                alt={displayTitle}
                className="h-7 w-7 shrink-0 rounded-md object-cover ring-1 ring-black/10"
              />
            )}
            <div className="text-xs sm:text-sm text-[#4A453E] leading-snug">
              <span className="font-semibold text-[#181715] tabular-nums">© {copyrightRange}</span>
              <span className="mx-2 text-[#C2B9AC]">·</span>
              <span>{displayTitle}</span>
            </div>
          </div>

          {/* Right: About Portal + Admin Shortcut */}
          <div className="flex items-center justify-center gap-2 lg:justify-end lg:justify-self-end">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D4CBBF] bg-white px-3.5 py-1.5 text-xs font-medium text-[#33302C] shadow-2xs hover:border-[#C42026] hover:text-[#C42026] transition-colors cursor-pointer"
            >
              <Info className="h-3.5 w-3.5" />
              {lang === 'zh' ? '关于门户' : 'About'}
            </button>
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

      <AboutPortalModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        version={site?.version}
        contactEmail={getSiteEmails(site?.settings).contactEmail}
        stats={site?.stats}
        settings={site?.settings}
      />
    </>
  );
}
