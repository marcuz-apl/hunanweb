import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import type { SiteData } from '../lib/api';

interface FooterProps {
  site: SiteData | null;
}

export function Footer({ site }: FooterProps) {
  const siteName = site?.settings.site_name || 'Western Canada Hunan Association';
  const siteNameZh = site?.settings.site_name_zh || '加西湖南同乡会';
  const logoPath = site?.settings.logo_path || '/media/images/2017/08/sun_red_white.png';
  const footerText =
    site?.settings.footer_text || 'Western Canada Hunan Association (加西湖南同乡会) · Digital Community Archive & Portal';

  return (
    <footer className="mt-24 border-t border-[#E6E1D9] bg-[#F3EFE9]/70">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <img
                src={logoPath}
                alt={siteName}
                className="h-11 w-11 rounded-full bg-white p-0.5 ring-1 ring-[#E6E1D9]"
              />
              <div>
                <div className="font-editorial text-lg font-semibold text-[#181715]">{siteName}</div>
                <div className="text-sm text-[#6B655D]">{siteNameZh}</div>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#5E5952]">
              {site?.settings.site_tagline ||
                'Connecting Hunanese families, culture, learning, and community across Western Canada since 2017.'}
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-sans text-sm font-semibold text-[#181715]">Explore</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#5E5952]">
              <li><Link to="/posts" className="hover:text-[#C42026]">All Stories</Link></li>
              <li><Link to="/category/events" className="hover:text-[#C42026]">Community Events</Link></li>
              <li><Link to="/category/training" className="hover:text-[#C42026]">Training & Webinars</Link></li>
              <li><Link to="/gallery" className="hover:text-[#C42026]">Photo & Video Gallery</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-sans text-sm font-semibold text-[#181715]">Association</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#5E5952]">
              {(site?.pages || []).map((pg) => (
                <li key={pg.id}>
                  <Link to={`/page/${encodeURIComponent(pg.slug)}`} className="hover:text-[#C42026]">
                    {pg.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-sans text-sm font-semibold text-[#181715]">Archive Years</h3>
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
            Admin Panel
          </Link>
        </div>
      </div>
    </footer>
  );
}
