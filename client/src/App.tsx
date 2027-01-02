import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { api, type Announcement, type SiteData } from './lib/api';
import { I18nProvider, useI18n } from './lib/i18n';
import { useVisitorTracker } from './lib/visitorTracker';
import { Header } from './components/Header';
import { AnnouncementTopBanner } from './components/AnnouncementBell';
import { Footer } from './components/Footer';
import { SearchModal } from './components/SearchModal';
import { HomePage } from './pages/HomePage';
import { ArchivePage } from './pages/ArchivePage';
import { PostPage } from './pages/PostPage';
import { StaticPage } from './pages/StaticPage';
import { GalleryPage } from './pages/GalleryPage';
import { RsvpPage } from './pages/RsvpPage';
import { CheckInPage } from './pages/CheckInPage';
import { PollPage } from './pages/PollPage';
import { MemberPortalPage } from './pages/MemberPortalPage';

const AdminRoutes = lazy(() => import('./admin/AdminRoutes'));

function PublicShell() {
  const location = useLocation();
  const { setSecondaryLang } = useI18n();
  useVisitorTracker(location.pathname);
  const [site, setSite] = useState<SiteData | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    api
      .getSite()
      .then((res) => {
        setSite(res);
        setSecondaryLang(res.settings?.secondary_lang);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [location.pathname, location.hash]);

  useEffect(() => {
    api
      .getPublicAnnouncements()
      .then((res) => setAnnouncements(res.items || []))
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <AnnouncementTopBanner announcements={announcements} />
      <Header site={site} announcements={announcements} onOpenSearch={() => setSearchOpen(true)} />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage site={site} />} />
          <Route path="/posts" element={<ArchivePage site={site} mode="all" />} />
          <Route path="/category/:slug" element={<ArchivePage site={site} mode="category" />} />
          <Route path="/tag/:slug" element={<ArchivePage site={site} mode="tag" />} />
          <Route path="/year/:year" element={<ArchivePage site={site} mode="year" />} />
          <Route path="/post/:id" element={<PostPage site={site} />} />
          <Route path="/post/:id/:slug" element={<PostPage site={site} />} />
          <Route path="/page/:slug" element={<StaticPage site={site} />} />
          <Route path="/gallery" element={<GalleryPage site={site} />} />
          <Route path="/rsvp/:id" element={<RsvpPage />} />
          <Route path="/checkin/:id" element={<CheckInPage />} />
          <Route path="/poll/:id" element={<PollPage />} />
          <Route path="/member" element={<MemberPortalPage site={site} />} />
          <Route path="*" element={<HomePage site={site} />} />
        </Routes>
      </main>
      <Footer site={site} />
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/admin/*"
            element={
              <Suspense
                fallback={
                  <div className="flex min-h-screen items-center justify-center bg-[#F7F6F3] text-sm text-[#5E5952]">
                    Loading Admin Studio...
                  </div>
                }
              >
                <AdminRoutes />
              </Suspense>
            }
          />
          <Route path="/*" element={<PublicShell />} />
        </Routes>
      </BrowserRouter>
    </I18nProvider>
  );
}
