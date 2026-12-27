import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { api, type SiteData } from './lib/api';
import { I18nProvider } from './lib/i18n';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { SearchModal } from './components/SearchModal';
import { HomePage } from './pages/HomePage';
import { ArchivePage } from './pages/ArchivePage';
import { PostPage } from './pages/PostPage';
import { StaticPage } from './pages/StaticPage';
import { GalleryPage } from './pages/GalleryPage';

const AdminRoutes = lazy(() => import('./admin/AdminRoutes'));

function PublicShell() {
  const [site, setSite] = useState<SiteData | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    api.getSite().then(setSite).catch(() => {});
  }, []);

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
      <Header site={site} onOpenSearch={() => setSearchOpen(true)} />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage site={site} />} />
          <Route path="/posts" element={<ArchivePage site={site} mode="all" />} />
          <Route path="/category/:slug" element={<ArchivePage site={site} mode="category" />} />
          <Route path="/tag/:slug" element={<ArchivePage site={site} mode="tag" />} />
          <Route path="/year/:year" element={<ArchivePage site={site} mode="year" />} />
          <Route path="/post/:id" element={<PostPage />} />
          <Route path="/post/:id/:slug" element={<PostPage />} />
          <Route path="/page/:slug" element={<StaticPage />} />
          <Route path="/gallery" element={<GalleryPage site={site} />} />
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
