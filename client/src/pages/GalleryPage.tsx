import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ExternalLink, Film, Image as ImageIcon, Play } from 'lucide-react';
import { api, formatDate, type MediaItem, type Paginated, type SiteData } from '../lib/api';
import { Lightbox } from '../components/Lightbox';
import { VideoModal } from '../components/VideoModal';

interface GalleryPageProps {
  site: SiteData | null;
}

export function GalleryPage({ site }: GalleryPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'image' ? 'image' : 'video';
  const year = searchParams.get('year') || '';
  const page = Math.max(1, Number(searchParams.get('page') || 1) || 1);

  const [data, setData] = useState<Paginated<MediaItem> | null>(null);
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
  }, [tab, year, page]);

  const setParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next);
  };

  const photoItems = tab === 'image' ? data?.items || [] : [];

  return (
    <div>
      {/* Gallery Header */}
      <section className={tab === 'video' ? 'bg-[#141312] text-white' : 'border-b border-[#E6E1D9] bg-[#FAF8F5]'}>
        <div className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-8 lg:px-12 xl:px-16">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <h1 className={`font-editorial text-4xl font-semibold ${tab === 'video' ? 'text-white' : 'text-[#181715]'}`}>
                {tab === 'video' ? 'Community Video Theater' : 'Community Photo Archive'}
              </h1>
              <p className={`mt-2 text-sm sm:text-base ${tab === 'video' ? 'text-[#B5AEA4]' : 'text-[#5E5952]'}`}>
                {tab === 'video'
                  ? 'High-definition stage performances, festival celebrations, and recorded milestones.'
                  : 'Browse preserved photographs from Western Canada Hunan Association gatherings.'}
              </p>
            </div>

            <div className="inline-flex rounded-full border border-[#D8D1C6]/30 bg-black/5 p-1 self-start">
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
                Videos
              </button>
              <button
                type="button"
                onClick={() => setParams({ tab: 'image', page: null })}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  tab === 'image'
                    ? 'bg-[#181715] text-white'
                    : tab === 'video'
                      ? 'text-[#C8C2B8] hover:text-white'
                      : 'text-[#4A4640] hover:text-[#181715]'
                }`}
              >
                <ImageIcon className="h-4 w-4" />
                Photos
              </button>
            </div>
          </div>

          {/* Year Filter */}
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setParams({ year: null, page: null })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                !year
                  ? 'bg-[#C42026] text-white'
                  : tab === 'video'
                    ? 'border border-white/15 text-[#D2CCC2] hover:bg-white/10'
                    : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
              }`}
            >
              All Years
            </button>
            {(site?.years || []).map((y) => (
              <button
                key={y.year}
                type="button"
                onClick={() => setParams({ year: y.year, page: null })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                  year === y.year
                    ? 'bg-[#C42026] text-white'
                    : tab === 'video'
                      ? 'border border-white/15 text-[#D2CCC2] hover:bg-white/10'
                      : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
                }`}
              >
                {y.year}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className={tab === 'video' ? 'bg-[#141312] pb-16 text-white' : 'py-12'}>
        <div className="mx-auto w-full max-w-[1680px] px-4 sm:px-8 lg:px-12 xl:px-16">
          {loading ? (
            <div className="grid gap-8 lg:gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className={`aspect-video animate-pulse rounded-2xl ${tab === 'video' ? 'bg-white/10' : 'bg-[#EFEBE4]'}`}
                />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="py-16 text-center text-sm opacity-75">
              No {tab === 'video' ? 'videos' : 'photos'} found for this filter.
            </div>
          ) : tab === 'video' ? (
            <div className="grid gap-8 lg:gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((v) => (
                <div
                  key={v.id}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-[#1D1B19] hover:border-white/25 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setActiveVideo(v)}
                    className="relative block aspect-video w-full overflow-hidden bg-black cursor-pointer"
                  >
                    {v.poster_path ? (
                      <img
                        src={v.poster_path}
                        alt={v.post_title || v.title}
                        loading="lazy"
                        className="h-full w-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-105 group-hover:opacity-100"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#25221F]">
                        <Film className="h-10 w-10 text-white/30" />
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/10 transition-colors">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#C42026] text-white shadow-lg transition-transform group-hover:scale-110">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </span>
                    </div>
                  </button>
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#A39C92] tabular-nums">
                      <span>{formatDate(v.post_date || v.uploaded_at)}</span>
                      {v.post_id && v.post_slug && (
                        <Link
                          to={`/post/${v.post_id}/${encodeURIComponent(v.post_slug)}`}
                          className="inline-flex items-center gap-1 text-[#D8D2C8] hover:text-white"
                        >
                          Story <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                    <h3 className="mt-1 font-editorial text-base font-semibold text-white line-clamp-1">
                      {v.post_title || v.title}
                    </h3>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="columns-2 gap-6 space-y-6 sm:columns-3 lg:columns-4">
              {photoItems.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="group relative block w-full break-inside-avoid overflow-hidden rounded-xl border border-[#E6E1D9] bg-white cursor-zoom-in"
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
                        <div className="text-[11px] text-[#D6D0C6] tabular-nums">{formatDate(img.post_date)}</div>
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
                className={`inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed ${
                  tab === 'video'
                    ? 'border-white/20 text-white hover:bg-white/10'
                    : 'border-[#DFD9D0] bg-white text-[#181715] hover:border-[#181715]'
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <span className="px-4 text-sm opacity-80 tabular-nums">
                Page {data.page} of {data.totalPages}
              </span>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
                onClick={() => setParams({ page: String(data.page + 1) })}
                className={`inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed ${
                  tab === 'video'
                    ? 'border-white/20 text-white hover:bg-white/10'
                    : 'border-[#DFD9D0] bg-white text-[#181715] hover:border-[#181715]'
                }`}
              >
                Next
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
          caption: p.post_title ? `${p.post_title} (${formatDate(p.post_date || p.uploaded_at)})` : p.title,
        }))}
        index={lightboxIdx}
        onChangeIndex={setLightboxIdx}
      />
    </div>
  );
}
