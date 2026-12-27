import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowUpDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { api, type Paginated, type PostSummary, type SiteData } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { PostCard } from '../components/PostCard';

interface ArchivePageProps {
  site: SiteData | null;
  mode: 'all' | 'category' | 'tag' | 'year';
}

export function ArchivePage({ site, mode }: ArchivePageProps) {
  const { t, catLabel } = useI18n();
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') || '';
  const sort = searchParams.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const page = Math.max(1, Number(searchParams.get('page') || 1) || 1);

  const [inputVal, setInputVal] = useState(q);
  const [data, setData] = useState<Paginated<PostSummary> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setInputVal(q);
  }, [q]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getPosts({
        q: q || undefined,
        category: mode === 'category' ? params.slug : undefined,
        tag: mode === 'tag' ? params.slug : undefined,
        year: mode === 'year' ? params.year : undefined,
        sort,
        page,
        limit: 12,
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
  }, [mode, params.slug, params.year, q, sort, page]);

  const activeCategory =
    mode === 'category' ? site?.categories.find((c) => c.slug === params.slug) : undefined;
  const activeTag = mode === 'tag' ? site?.tags.find((t) => t.slug === params.slug) : undefined;

  let heading = t.archive.allHeading;
  let subtitle = t.archive.allSubtitle;
  if (mode === 'category') {
    const localized = catLabel(params.slug || '', activeCategory?.name || params.slug || '');
    heading = localized;
    subtitle = activeCategory?.description || t.archive.categorySubtitle(localized);
  } else if (mode === 'tag') {
    heading = `#${activeTag?.name || params.slug}`;
    subtitle = t.archive.tagSubtitle(activeTag?.name || params.slug || '');
  } else if (mode === 'year') {
    heading = t.archive.yearHeading(params.year || '');
    subtitle = t.archive.yearSubtitle(params.year || '');
  } else if (q) {
    heading = t.archive.searchHeading(q);
    subtitle = t.archive.searchSubtitle;
  }

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next);
  };

  const onSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({ q: inputVal.trim() || null, page: null });
  };

  return (
    <div className="mx-auto w-full max-w-[1680px] px-4 py-12 sm:px-8 lg:px-12 xl:px-16">
      <div className="border-b border-[#E6E1D9] pb-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <h1 className="font-editorial text-4xl font-semibold text-[#181715]">{heading}</h1>
            <p className="mt-2 text-base text-[#5E5952]">{subtitle}</p>
          </div>

          <form onSubmit={onSearchSubmit} className="flex w-full max-w-md items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
              <input
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                placeholder={t.archive.filterPlaceholder}
                className="w-full rounded-full border border-[#DFD9D0] bg-white py-2.5 pr-9 pl-10 text-sm text-[#181715] placeholder:text-[#8E877D] focus:border-[#C42026] focus:outline-none"
              />
              {inputVal && (
                <button
                  type="button"
                  onClick={() => {
                    setInputVal('');
                    updateParams({ q: null, page: null });
                  }}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[#8A8379] hover:text-[#181715] cursor-pointer"
                  aria-label="Clear filter"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => updateParams({ sort: sort === 'newest' ? 'oldest' : 'newest', page: null })}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD9D0] bg-white px-4 py-2.5 text-sm font-medium text-[#3A3733] hover:border-[#181715] transition-colors cursor-pointer shrink-0"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              {sort === 'newest' ? t.archive.newest : t.archive.oldest}
            </button>
          </form>
        </div>

        {/* Category & Year Filter Strips */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Link
            to="/posts"
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              mode === 'all'
                ? 'bg-[#181715] text-white'
                : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
            }`}
          >
            {t.archive.all} ({site?.stats.posts ?? 0})
          </Link>
          {(site?.categories || [])
            .filter((c) => (c.post_count || 0) > 0)
            .map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${encodeURIComponent(cat.slug)}`}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                  mode === 'category' && params.slug === cat.slug
                    ? 'bg-[#C42026] text-white'
                    : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#C42026] hover:text-[#C42026]'
                }`}
              >
                {catLabel(cat.slug, cat.name)} ({cat.post_count})
              </Link>
            ))}
          <span className="mx-1 h-4 w-px bg-[#DFD9D0]" />
          {(site?.years || []).map((y) => (
            <Link
              key={y.year}
              to={`/year/${y.year}`}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                mode === 'year' && params.year === y.year
                  ? 'bg-[#181715] text-white'
                  : 'border border-[#E2DCD2] bg-white text-[#5E5952] hover:border-[#181715]'
              }`}
            >
              {y.year}
            </Link>
          ))}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl bg-[#EFEBE4]" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="mt-16 rounded-2xl border border-[#E6E1D9] bg-white p-12 text-center">
          <h2 className="font-editorial text-2xl font-semibold text-[#181715]">{t.archive.emptyTitle}</h2>
          <p className="mt-2 text-sm text-[#5E5952]">{t.archive.emptyDesc}</p>
          <Link
            to="/posts"
            className="mt-5 inline-flex rounded-full bg-[#C42026] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D]"
          >
            {t.archive.viewAll}
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 text-xs text-[#6B655D] tabular-nums">
            {t.archive.showing((data.page - 1) * data.limit + 1, Math.min(data.page * data.limit, data.total), data.total)}
          </div>

          <div className="mt-6 grid gap-8 lg:gap-10 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>

          {data.totalPages > 1 && (
            <div className="mt-12 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => updateParams({ page: String(data.page - 1) })}
                className="inline-flex items-center gap-1 rounded-full border border-[#DFD9D0] bg-white px-4 py-2 text-sm font-medium text-[#181715] disabled:opacity-40 hover:border-[#181715] cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-4 w-4" />
                {t.archive.previous}
              </button>
              <span className="px-4 text-sm text-[#5E5952] tabular-nums">
                {t.archive.pageOf(data.page, data.totalPages)}
              </span>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
                onClick={() => updateParams({ page: String(data.page + 1) })}
                className="inline-flex items-center gap-1 rounded-full border border-[#DFD9D0] bg-white px-4 py-2 text-sm font-medium text-[#181715] disabled:opacity-40 hover:border-[#181715] cursor-pointer disabled:cursor-not-allowed"
              >
                {t.archive.next}
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
