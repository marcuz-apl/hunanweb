import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import type { SiteData } from '../lib/api';
import { useI18n } from '../lib/i18n';

interface FooterProps {
  site: SiteData | null;
}

export function Footer({ site }: FooterProps) {
  const { lang, t, pageLabel } = useI18n();
  const siteName = site?.settings.site_name || 'Western Canada Hunan Association';
  const siteNameZh = site?.settings.site_name_zh || '加西湖南同乡会';
  const logoPath = site?.settings.logo_path || '/hawc_banner.png';
  const tagline =
    lang === 'zh'
      ? site?.settings.site_tagline_zh || t.footer.defaultTagline
      : site?.settings.site_tagline || t.footer.defaultTagline;
  const footerText =
    lang === 'zh'
      ? site?.settings.footer_text_zh || t.footer.defaultFooter
      : site?.settings.footer_text || t.footer.defaultFooter;

  return (
    <footer className="mt-24 border-t border-[#E6E1D9] bg-[#F3EFE9]/70">
      <div className="mx-auto w-full max-w-[1680px] px-4 py-14 sm:px-8 lg:px-12 xl:px-16">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <img
              src={logoPath}
              alt={`${siteName} ${siteNameZh}`}
              className="h-13 w-auto rounded-lg object-contain ring-1 ring-black/10"
            />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#5E5952]">{tagline}</p>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-sans text-sm font-semibold text-[#181715]">{t.footer.explore}</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#5E5952]">
              <li><Link to="/posts" className="hover:text-[#C42026]">{t.footer.allStories}</Link></li>
              <li><Link to="/category/events" className="hover:text-[#C42026]">{t.footer.communityEvents}</Link></li>
              <li><Link to="/category/training" className="hover:text-[#C42026]">{t.footer.trainingWebinars}</Link></li>
              <li><Link to="/gallery" className="hover:text-[#C42026]">{t.footer.gallery}</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-sans text-sm font-semibold text-[#181715]">{t.footer.association}</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#5E5952]">
              {(site?.pages || []).map((pg) => (
                <li key={pg.id}>
                  <Link to={`/page/${encodeURIComponent(pg.slug)}`} className="hover:text-[#C42026]">
                    {pageLabel(pg.slug, pg.title)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-sans text-sm font-semibold text-[#181715]">{t.footer.archiveYears}</h3>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(site?.years || []).map((y) => (
                <Link
                  key={y.year}
                  to={`/year/${y.year}`}
                  className="rounded-md border border-[#E2DCD2] bg-white px-2.5 py-1 text-xs font-medium text-[#4A4640] tabular-nums hover:border-[#C42026] hover:text-[#C42026] transition-colors"
                >
                  {y.year}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#E6E1D9] pt-6 text-xs text-[#6B655D] sm:flex-row sm:items-center">
          <div>{footerText}</div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-[#6B655D] hover:text-[#C42026] transition-colors"
          >
            <Lock className="h-3.5 w-3.5" />
            {t.footer.adminPanel}
          </Link>
        </div>
      </div>
    </footer>
  );
}
