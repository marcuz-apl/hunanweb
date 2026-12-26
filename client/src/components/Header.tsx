import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, Search, X } from 'lucide-react';
import type { SiteData } from '../lib/api';

interface HeaderProps {
  site: SiteData | null;
  onOpenSearch: () => void;
}

export function Header({ site, onOpenSearch }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [orgOpen, setOrgOpen] = useState(false);
  const orgRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    setOrgOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (orgRef.current && !orgRef.current.contains(e.target as Node)) {
        setOrgOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const siteName = site?.settings.site_name || 'Western Canada Hunan Association';
  const siteNameZh = site?.settings.site_name_zh || '加西湖南同乡会';
  const logoPath = site?.settings.logo_path || '/media/images/2017/08/sun_red_white.png';
  const orgPages = (site?.pages || []).filter((p) => p.slug !== 'about');

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `px-2.5 py-2 text-sm font-medium rounded-full whitespace-nowrap transition-colors ${
      isActive
        ? 'text-[#C42026] bg-[#C42026]/8'
        : 'text-[#3A3733] hover:text-[#181715] hover:bg-[#181715]/5'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E1D9]/90 bg-[#FAF8F5]/88 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3 min-w-0 lg:shrink-0 group">
          <img
            src={logoPath}
            alt={siteName}
            className="h-10 w-10 shrink-0 rounded-full object-contain bg-white p-0.5 ring-1 ring-[#E6E1D9] transition-transform duration-300 group-hover:scale-105"
          />
          <div className="min-w-0">
            <div className="font-editorial text-sm sm:text-base font-semibold leading-tight text-[#181715] truncate lg:whitespace-nowrap">
              {siteName}
            </div>
            <div className="text-xs text-[#6B655D] leading-tight truncate">{siteNameZh}</div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          <NavLink to="/" end className={navClass}>
            Home
          </NavLink>
          <NavLink to="/posts" className={navClass}>
            Stories
          </NavLink>
          <NavLink to="/category/events" className={navClass}>
            Events
          </NavLink>
          <NavLink to="/category/training" className={navClass}>
            Training
          </NavLink>
          <NavLink to="/gallery" className={navClass}>
            Gallery
          </NavLink>
          <NavLink to="/page/about" className={navClass}>
            About
          </NavLink>

          {orgPages.length > 0 && (
            <div ref={orgRef} className="relative">
              <button
                type="button"
                onClick={() => setOrgOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium rounded-full text-[#3A3733] hover:text-[#181715] hover:bg-[#181715]/5 transition-colors cursor-pointer"
              >
                Organization
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${orgOpen ? 'rotate-180' : ''}`} />
              </button>
              {orgOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl border border-[#E6E1D9] bg-white py-1.5 shadow-lg shadow-black/5">
                  {orgPages.map((pg) => (
                    <Link
                      key={pg.id}
                      to={`/page/${encodeURIComponent(pg.slug)}`}
                      className="block px-4 py-2 text-sm text-[#2E2B28] hover:bg-[#FAF8F5] hover:text-[#C42026] transition-colors"
                    >
                      {pg.title}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-2 rounded-full border border-[#DFD9D0] bg-white px-3.5 py-1.5 text-sm text-[#5E5952] hover:border-[#C42026]/40 hover:text-[#181715] transition-colors cursor-pointer"
            aria-label="Search archive"
          >
            <Search className="h-4 w-4 text-[#8A8379]" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="hidden md:inline-flex items-center rounded border border-[#E6E1D9] bg-[#FAF8F5] px-1.5 py-0.5 text-[11px] font-medium text-[#7B746B]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DFD9D0] bg-white text-[#2E2B28] cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="lg:hidden border-t border-[#E6E1D9] bg-[#FAF8F5] px-4 py-4">
          <div className="flex flex-col gap-1">
            {[
              { to: '/', label: 'Home' },
              { to: '/posts', label: 'Stories' },
              { to: '/category/events', label: 'Events' },
              { to: '/category/training', label: 'Training' },
              { to: '/gallery', label: 'Photo & Video Gallery' },
              { to: '/page/about', label: 'About' },
              ...orgPages.map((pg) => ({ to: `/page/${encodeURIComponent(pg.slug)}`, label: pg.title })),
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#2E2B28] hover:bg-white hover:text-[#C42026]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
