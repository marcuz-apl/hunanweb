import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Globe, Lock, Menu, Search, UserCheck, X } from 'lucide-react';
import type { Announcement, SiteData } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { getClientBrand } from '../lib/brand';
import { AnnouncementBell, HeaderRsvpBadge } from './AnnouncementBell';

interface HeaderProps {
  site: SiteData | null;
  announcements: Announcement[];
  onOpenSearch: () => void;
}

export function Header({ site, announcements, onOpenSearch }: HeaderProps) {
  const { lang, setLang, t, pageLabel, secondaryLabel } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [orgOpen, setOrgOpen] = useState(false);
  const orgRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const handleContactClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    setOrgOpen(false);
    if (location.pathname === '/') {
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (location.hash !== '#contact') {
        navigate('/#contact', { replace: true });
      }
    } else {
      navigate('/#contact');
    }
  };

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

  const brand = getClientBrand(site?.settings);
  const siteName = brand.siteName;
  const siteNameZh = brand.siteNameZh;
  const logoPath = brand.logoPath;
  const assocPages = site?.pages || [];
  const isAssocActive = location.pathname.startsWith('/page/') || location.pathname === '/member';

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `px-1.5 xl:px-2.5 py-1.5 text-[14px] xl:text-[16px] font-medium rounded-full whitespace-nowrap transition-colors ${
      isActive
        ? 'text-[#C42026] bg-[#C42026]/8'
        : 'text-[#3A3733] hover:text-[#181715] hover:bg-[#181715]/5'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E1D9]/90 bg-[#FAF8F5]/88 backdrop-blur-md">
      <div className="mx-auto flex min-h-16 sm:min-h-18 w-full max-w-[1680px] items-center justify-between gap-1.5 xl:gap-3 px-3 py-2 sm:px-6 lg:px-4 xl:px-8 2xl:px-14">
        <Link to="/" className="flex min-w-0 shrink items-center lg:shrink-0 group">
          {logoPath ? (
            <img
              src={logoPath}
              alt={`${siteName} ${siteNameZh}`}
              className="h-8 max-w-[132px] sm:h-11 sm:max-w-none lg:h-9 xl:h-11 2xl:h-14 w-auto rounded-lg object-contain object-left ring-1 ring-black/10 transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <span className="font-editorial text-lg font-semibold text-[#181715] truncate">
              {lang === 'zh' ? siteNameZh : siteName}
            </span>
          )}
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1">
          <NavLink to="/" end className={navClass}>
            {t.nav.home}
          </NavLink>
          <NavLink to="/posts" className={navClass}>
            {t.nav.stories}
          </NavLink>
          <NavLink to="/category/events" className={navClass}>
            {t.nav.events}
          </NavLink>
          <NavLink to="/category/training" className={navClass}>
            {t.nav.training}
          </NavLink>
          <NavLink to="/gallery" className={navClass}>
            {t.nav.gallery}
          </NavLink>
          <a
            href="/#contact"
            onClick={handleContactClick}
            className={`px-1.5 xl:px-2.5 py-1.5 text-[14px] xl:text-[16px] font-medium rounded-full whitespace-nowrap transition-colors ${
              location.pathname === '/' && location.hash === '#contact'
                ? 'text-[#C42026] bg-[#C42026]/8'
                : 'text-[#3A3733] hover:text-[#181715] hover:bg-[#181715]/5'
            }`}
          >
            {t.nav.contact}
          </a>

          {assocPages.length > 0 && (
            <div ref={orgRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setOrgOpen((v) => !v)}
                className={`inline-flex items-center gap-1 whitespace-nowrap px-1.5 xl:px-2.5 py-1.5 text-[14px] xl:text-[16px] font-medium rounded-full transition-colors cursor-pointer ${
                  isAssocActive
                    ? 'text-[#C42026] bg-[#C42026]/8'
                    : 'text-[#3A3733] hover:text-[#181715] hover:bg-[#181715]/5'
                }`}
              >
                {t.nav.association}
                <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${orgOpen ? 'rotate-180' : ''}`} />
              </button>
              {orgOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#E6E1D9] bg-white py-1.5 shadow-lg shadow-black/5">
                  {(() => {
                    const hasMembers = assocPages.some((p) => p.slug.toLowerCase() === 'members');
                    const memberLink = (
                      <Link
                        key="member-portal"
                        to="/member"
                        className={`flex items-center justify-between gap-2 px-4 py-2 text-sm font-medium transition-colors ${
                          location.pathname === '/member'
                            ? 'bg-[#FDF2F2] text-[#C42026]'
                            : 'text-[#0B4F8A] hover:bg-[#EFF6FF] hover:text-[#083B68]'
                        }`}
                      >
                        <span>{lang === 'zh' ? '会员自助中心' : 'Member Portal'}</span>
                        <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                    );
                    return (
                      <>
                        {assocPages.map((pg) => {
                          const slugLower = pg.slug.toLowerCase();
                          const isRestricted = slugLower === 'internalarchive';
                          return (
                            <div key={pg.id}>
                              <Link
                                to={`/page/${encodeURIComponent(pg.slug)}`}
                                className="flex items-center justify-between gap-2 px-4 py-2 text-sm text-[#2E2B28] hover:bg-[#FAF8F5] hover:text-[#C42026] transition-colors"
                              >
                                <span>{pageLabel(pg.slug, pg.title)}</span>
                                {isRestricted && (
                                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#8A8379]" aria-label="Restricted" />
                                )}
                              </Link>
                              {slugLower === 'members' && memberLink}
                            </div>
                          );
                        })}
                        {!hasMembers && memberLink}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          )}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <HeaderRsvpBadge announcements={announcements} />
          <AnnouncementBell announcements={announcements} />

          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center justify-between gap-2 rounded-full border border-[#DFD9D0] bg-white px-2.5 sm:px-3 py-1.5 text-sm text-[#5E5952] sm:w-40 lg:w-auto xl:w-44 2xl:w-56 hover:border-[#C42026]/40 hover:text-[#181715] transition-colors cursor-pointer"
            aria-label={t.nav.searchAria}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Search className="h-4 w-4 shrink-0 text-[#8A8379]" />
              <span className="hidden sm:inline lg:hidden xl:inline truncate">{t.nav.searchPlaceholder}</span>
            </span>
            <kbd className="hidden 2xl:inline-flex shrink-0 items-center rounded border border-[#E6E1D9] bg-[#FAF8F5] px-1.5 py-0.5 text-[11px] font-medium text-[#7B746B]">
              ⌘K
            </kbd>
          </button>

          {/* Single-Button Bilingual EN ↔ Secondary Language Toggler */}
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}
            title={lang === 'en' ? `Switch to ${secondaryLabel}` : 'Switch to English'}
            aria-label={lang === 'en' ? `Switch language to ${secondaryLabel}` : 'Switch language to English'}
            className={`inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              lang === 'zh'
                ? 'border-[#C42026]/30 bg-[#FDF2F2] text-[#C42026] hover:border-[#C42026]'
                : 'border-[#DFD9D0] bg-white text-[#181715] hover:border-[#181715]'
            }`}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span>{lang === 'en' ? 'EN' : secondaryLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DFD9D0] bg-white text-[#2E2B28] cursor-pointer"
            aria-label={t.nav.toggleMenu}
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
              { to: '/', label: t.nav.home },
              { to: '/posts', label: t.nav.stories },
              { to: '/category/events', label: t.nav.events },
              { to: '/category/training', label: t.nav.training },
              { to: '/gallery', label: t.nav.photoVideoGallery },
              { to: '/#contact', label: t.nav.contact, isContact: true },
              ...assocPages.flatMap((pg) => {
                const slugLower = pg.slug.toLowerCase();
                const entry = {
                  to: `/page/${encodeURIComponent(pg.slug)}`,
                  label: pageLabel(pg.slug, pg.title),
                  isContact: false,
                  isRestricted: slugLower === 'internalarchive',
                };
                if (slugLower === 'members') {
                  return [
                    entry,
                    {
                      to: '/member',
                      label: lang === 'zh' ? '会员自助中心' : 'Member Portal',
                      isContact: false,
                      isRestricted: false,
                    },
                  ];
                }
                return [entry];
              }),
              ...(!assocPages.some((p) => p.slug.toLowerCase() === 'members')
                ? [
                    {
                      to: '/member',
                      label: lang === 'zh' ? '会员自助中心' : 'Member Portal',
                      isContact: false,
                      isRestricted: false,
                    },
                  ]
                : []),
            ].map((item) =>
              'isContact' in item && item.isContact ? (
                <a
                  key={item.to}
                  href="/#contact"
                  onClick={handleContactClick}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#2E2B28] hover:bg-white hover:text-[#C42026]"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-[#2E2B28] hover:bg-white hover:text-[#C42026]"
                >
                  <span>{item.label}</span>
                  {'isRestricted' in item && item.isRestricted && (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#8A8379]" aria-label="Restricted" />
                  )}
                </Link>
              )
            )}
          </div>
        </div>
      )}
    </header>
  );
}
