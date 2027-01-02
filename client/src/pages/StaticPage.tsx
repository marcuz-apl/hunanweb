import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Calendar, Lock, UserCheck } from 'lucide-react';
import { api, type CouncilPortalStatus, type PostDetail, type SiteData } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { applySiteEmails, getSiteEmails } from '../lib/emails';
import { getClientBrand } from '../lib/brand';
import { Lightbox, type LightboxImage } from '../components/Lightbox';
import { WhoWeAreView } from './association/WhoWeAreView';
import { CouncilView } from './association/CouncilView';
import { JoinUsView } from './association/JoinUsView';
import { PartnersView } from './association/PartnersView';
import { SupportUsView } from './association/SupportUsView';
import { CouncilPortalView } from './association/CouncilPortalView';

export function StaticPage({ site }: { site?: SiteData | null }) {
  const { lang, t, pageLabel, fmtDate } = useI18n();
  const emails = getSiteEmails(site?.settings);
  const { slug } = useParams();
  const [page, setPage] = useState<(PostDetail & { locked?: boolean }) | null>(null);
  const [pages, setPages] = useState<Array<{ id: number; slug: string; title: string }>>([]);
  const [councilAccess, setCouncilAccess] = useState<CouncilPortalStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lightboxImages, setLightboxImages] = useState<LightboxImage[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const proseRef = useRef<HTMLDivElement>(null);

  const loadPage = useCallback(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .getPage(slug)
      .then((res) => {
        if (!active) return;
        setPage(res.page);
        setPages(res.pages);
        setCouncilAccess(res.councilAccess || null);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    return loadPage();
  }, [loadPage]);

  useEffect(() => {
    const root = proseRef.current;
    if (!root || !page) return;
    const imgs = Array.from(root.querySelectorAll('img'));
    setLightboxImages(imgs.map((img) => ({ src: img.getAttribute('src') || '', caption: img.getAttribute('alt') || '' })));
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'IMG') {
        const idx = imgs.indexOf(target as HTMLImageElement);
        if (idx !== -1) {
          e.preventDefault();
          setLightboxIdx(idx);
        }
      }
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [page]);

  const normalizedSlug = (slug || '').toLowerCase();

  if (normalizedSlug === 'orgchart') return <Navigate to="/page/councildir" replace />;
  if (normalizedSlug === 'partnership') return <Navigate to="/page/partners" replace />;

  const renderSpecialized = () => {
    const cfg = page?.page_config ?? null;
    if (normalizedSlug === 'about') return <WhoWeAreView config={cfg} />;
    if (normalizedSlug === 'councildir') return <CouncilView />;
    if (normalizedSlug === 'members') {
      return <JoinUsView config={cfg} emails={emails} joinBannerPath={getClientBrand(site?.settings).joinBannerPath} />;
    }
    if (normalizedSlug === 'partners') return <PartnersView config={cfg} emails={emails} />;
    if (normalizedSlug === 'support') return <SupportUsView config={cfg} emails={emails} />;
    if (normalizedSlug === 'internalarchive' || normalizedSlug === 'council') {
      return (
        <CouncilPortalView
          config={cfg}
          access={
            councilAccess || {
              authorized: false,
              isAdmin: false,
              email: null,
              requirePasscode: false,
            }
          }
          onAccessChanged={() => {
            loadPage();
          }}
        />
      );
    }
    return null;
  };

  const specialized = page ? renderSpecialized() : null;

  return (
    <div className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-6 lg:px-8 xl:px-10 2xl:px-16">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-10">
        {/* Sidebar Association Page Switcher — aligned edge-to-edge with Header banner */}
        <aside className="w-full lg:w-[228px] xl:w-[266px] 2xl:w-[304px] lg:shrink-0">
          <div className="sticky top-26 rounded-2xl border border-[#E6E1D9] bg-white p-4">
            <h2 className="px-3 pb-2 font-sans text-xs font-semibold uppercase tracking-wider text-[#7B746B]">
              {t.page.sidebarTitle}
            </h2>
            <nav className="space-y-1">
              {(() => {
                const hasMembers = pages.some((p) => p.slug.toLowerCase() === 'members');
                const memberPortalItem = (
                  <Link
                    key="member-portal"
                    to="/member"
                    className="flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#0B4F8A] hover:bg-[#EFF6FF] hover:text-[#083B68] transition-colors"
                  >
                    <span>{lang === 'zh' ? '会员自助中心' : 'Member Portal'}</span>
                    <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                );
                return (
                  <>
                    {pages.map((pg) => {
                      const slugLower = pg.slug.toLowerCase();
                      const active = slugLower === normalizedSlug;
                      const isRestricted = slugLower === 'internalarchive';
                      return (
                        <div key={pg.id} className="space-y-1">
                          <Link
                            to={`/page/${encodeURIComponent(pg.slug)}`}
                            className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                              active
                                ? 'bg-[#C42026]/10 text-[#C42026]'
                                : 'text-[#3A3733] hover:bg-[#FAF8F5] hover:text-[#181715]'
                            }`}
                          >
                            <span>{pageLabel(pg.slug, pg.title)}</span>
                            {isRestricted && (
                              <Lock className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#C42026]' : 'text-[#8A8379]'}`} aria-label="Restricted" />
                            )}
                          </Link>
                          {slugLower === 'members' && memberPortalItem}
                        </div>
                      );
                    })}
                    {!hasMembers && memberPortalItem}
                  </>
                );
              })()}
            </nav>
          </div>
        </aside>

        {/* Page Content */}
        <div className="min-w-0 flex-1">
          {loading ? (
            <div className="h-96 animate-pulse rounded-2xl bg-[#EFEBE4]" />
          ) : error || !page ? (
            <div className="rounded-2xl border border-[#E6E1D9] bg-white p-12 text-center">
              <h1 className="font-editorial text-2xl font-semibold text-[#181715]">{t.page.notFound}</h1>
              <p className="mt-2 text-sm text-[#5E5952]">{error}</p>
            </div>
          ) : specialized ? (
            specialized
          ) : (
            <article className="rounded-2xl border border-[#E6E1D9] bg-white p-6 sm:p-10">
              <header className="border-b border-[#EFEBE4] pb-6">
                <h1 className="font-editorial text-3xl font-semibold text-[#181715] sm:text-4xl">
                  {pageLabel(page.slug, page.title)}
                </h1>
                <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#6B655D] tabular-nums">
                  <Calendar className="h-3.5 w-3.5" />
                  {t.page.updated} {fmtDate(page.updated_at || page.published_at)}
                </div>
              </header>
              <div
                ref={proseRef}
                className="article-prose prose prose-stone mt-8 max-w-none"
                dangerouslySetInnerHTML={{ __html: applySiteEmails(page.content_html, emails) }}
              />
            </article>
          )}
        </div>
      </div>

      <Lightbox images={lightboxImages} index={lightboxIdx} onChangeIndex={setLightboxIdx} />
    </div>
  );
}
