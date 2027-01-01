import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ExternalLink, Film, Image as ImageIcon, Play } from 'lucide-react';
import { api, type MediaItem, type Paginated, type SiteData } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { Lightbox } from '../components/Lightbox';
import { VideoModal } from '../components/VideoModal';

interface GalleryPageProps {
  site: SiteData | null;
}

export function GalleryPage({ site }: GalleryPageProps) {
  const { t, fmtDate } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'image' ? 'image' : 'video';
  const year = searchParams.get('year') || '';
  const rawScope = searchParams.get('scope');
  const scope: 'all' | 'quoted' | 'unquoted' =
    rawScope === 'quoted' || rawScope === 'unquoted' ? rawScope : 'all';
  const page = Math.max(1, Number(searchParams.get('page') || 1) || 1);

  const [data, setData] = useState<(Paginated<MediaItem> & { years?: string[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState<MediaItem | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getGallery({
        kind: tab,
        year: year || undefined,
        scope,
        page,
        limit: tab === 'video' ? 24 : 36,
      })
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, year, scope, page]);

  const setParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next);
  };

  const photoItems = tab === 'image' ? data?.items || [] : [];
  const yearOptions =
    data?.years && data.years.length > 0
      ? data.years
      : (site?.years || []).map((y) => y.year);

  return (
    <div className="border-b border-[#E2D8C8] bg-[#EFE7DA] text-[#181715]">
      {/* Gallery Header */}
      <section className="border-b border-[#E2D8C8]/75">
        <div className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-8 lg:px-12 xl:px-16">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <h1 className="font-editorial text-4xl font-semibold text-[#181715]">
                {tab === 'video' ? t.gallery.videoTitle : t.gallery.photoTitle}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-[#5E574E]">
                {tab === 'video' ? t.gallery.videoDesc : t.gallery.photoDesc}
              </p>
            </div>

            <div className="inline-flex self-start rounded-full border border-[#D8CFC2] bg-white/90 p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setParams({ tab: 'video', page: null })}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  tab === 'video'
                    ? 'bg-[#C42026] text-white'
                    : 'text-[#4A4640] hover:text-[#181715]'
                }`}
              >
                <Film className="h-4 w-4" />
                {t.gallery.videosTab}
              </button>
              <button
                type="button"
                onClick={() => setParams({ tab: 'image', page: null })}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  tab === 'image'
                    ? 'bg-[#181715] text-white'
                    : 'text-[#4A4640] hover:text-[#181715]'
                }`}
              >
                <ImageIcon className="h-4 w-4" />
                {t.gallery.photosTab}
              </button>
            </div>
          </div>

          {/* Year & Quote Scope Filters */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setParams({ year: null, page: null })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  !year
                    ? 'bg-[#C42026] text-white'
                    : 'border border-[#DDD3C5] bg-white/90 text-[#4A4640] hover:border-[#181715] hover:text-[#181715]'
                }`}
              >
                {t.gallery.allYears}
              </button>
              {yearOptions.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setParams({ year: yr, page: null })}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                    year === yr
                      ? 'bg-[#C42026] text-white'
                      : 'border border-[#DDD3C5] bg-white/90 text-[#4A4640] hover:border-[#181715] hover:text-[#181715]'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 rounded-full border border-[#DDD3C5] bg-white/80 p-1">
              {(
                [
                  { id: 'all', label: t.gallery.scopeAll },
                  { id: 'quoted', label: t.gallery.scopeQuoted },
                  { id: 'unquoted', label: t.gallery.scopeUnquoted },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setParams({ scope: opt.id === 'all' ? null : opt.id, page: null })}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    scope === opt.id
                      ? 'bg-[#181715] text-white'
                      : 'text-[#5E574E] hover:text-[#181715]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-12 pb-16">
        <div className="mx-auto w-full max-w-[1680px] px-4 sm:px-8 lg:px-12 xl:px-16">
          {loading ? (
            <div className="grid gap-8 lg:gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="aspect-video animate-pulse rounded-2xl bg-[#E4DACB]"
                />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#5E574E]">
              {tab === 'video' ? t.gallery.emptyVideos : t.gallery.emptyPhotos}
            </div>
          ) : tab === 'video' ? (
            <div className="grid gap-8 lg:gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((v) => (
                <div
                  key={v.id}
                  className="group overflow-hidden rounded-2xl border border-[#E2D8C8] bg-white shadow-xs transition-all hover:border-[#C42026]/40 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => setActiveVideo(v)}
                    className="relative block aspect-video w-full overflow-hidden bg-[#2C2722] cursor-pointer"
                  >
                    {v.poster_path ? (
                      <img
                        src={v.poster_path}
                        alt={v.post_title || v.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#3A332D]">
                        <Film className="h-10 w-10 text-white/40" />
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/5 transition-colors">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#C42026] text-white shadow-lg transition-transform group-hover:scale-110">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </span>
                    </div>
                  </button>
                  <div className="p-4.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#7B746B] tabular-nums">
                      <span>{fmtDate(v.post_date || v.uploaded_at)}</span>
                      {v.post_id && v.post_slug && (
                        <Link
                          to={`/post/${v.post_id}/${encodeURIComponent(v.post_slug)}`}
                          className="inline-flex items-center gap-1 font-medium text-[#5E574E] hover:text-[#C42026] transition-colors"
                        >
                          {t.gallery.storyLink} <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                    <h3 className="mt-1 font-editorial text-base font-semibold text-[#181715] line-clamp-1 group-hover:text-[#C42026] transition-colors">
                      {v.post_title || v.title}
                    </h3>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="columns-1 gap-7 space-y-7 sm:columns-2 lg:columns-3">
              {photoItems.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="group relative block w-full break-inside-avoid overflow-hidden rounded-xl border border-[#E2D8C8] bg-white shadow-xs cursor-zoom-in"
                >
                  <img
                    src={img.file_path}
                    alt={img.alt_text || img.title}
                    loading="lazy"
                    className="w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  {img.post_title && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-3 text-left opacity-0 transition-opacity group-hover:opacity-100">
                      <div className="text-xs font-medium text-white line-clamp-1">{img.post_title}</div>
                      {img.post_date && (
                        <div className="text-[11px] text-[#D6D0C6] tabular-nums">{fmtDate(img.post_date)}</div>
                      )}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}

          {data && data.totalPages > 1 && (
            <div className="mt-12 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => setParams({ page: String(data.page - 1) })}
                className="inline-flex items-center gap-1 rounded-full border border-[#D4C8B8] bg-white px-4 py-2 text-sm font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
                {t.archive.previous}
              </button>
              <span className="px-4 text-sm text-[#4A453E] tabular-nums">
                {t.archive.pageOf(data.page, data.totalPages)}
              </span>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
                onClick={() => setParams({ page: String(data.page + 1) })}
                className="inline-flex items-center gap-1 rounded-full border border-[#D4C8B8] bg-white px-4 py-2 text-sm font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                {t.archive.next}
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </section>

      <VideoModal video={activeVideo} onClose={() => setActiveVideo(null)} />
      <Lightbox
        images={photoItems.map((p) => ({
          src: p.file_path,
          caption: p.post_title ? `${p.post_title} (${fmtDate(p.post_date || p.uploaded_at)})` : p.title,
        }))}
        index={lightboxIdx}
        onChangeIndex={setLightboxIdx}
      />
    </div>
  );
}
