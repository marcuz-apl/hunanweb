import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Film, Play } from 'lucide-react';
import { api, formatDate, postPath, type HomeData, type MediaItem, type SiteData } from '../lib/api';
import { PostCard } from '../components/PostCard';
import { VideoModal } from '../components/VideoModal';

interface HomePageProps {
  site: SiteData | null;
}

export function HomePage({ site }: HomePageProps) {
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState<MediaItem | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getHome()
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const heroTitle = site?.settings.hero_title || 'Western Canada Hunan Association';
  const heroSubtitle =
    site?.settings.hero_subtitle ||
    '加西湖南同乡会 — Community stories, cultural celebrations, professional seminars, and shared memories in Calgary & Western Canada.';

  const featured = data?.featured || null;
  const leadPost = data?.recent?.[0] || null;
  const gridPosts = (data?.recent || []).slice(1, 7);

  return (
    <div>
      {/* Editorial Split Hero */}
      <section className="border-b border-[#E6E1D9] bg-[#FAF8F5]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <h1 className="font-editorial text-4xl font-semibold leading-[1.12] tracking-tight text-[#181715] sm:text-5xl lg:text-[3.35rem]">
                {heroTitle}
              </h1>
              <div className="mt-4">
                <img
                  src={site?.settings.logo_path || '/media/images/2017/08/sun_red_white.png'}
                  alt="加西湖南同乡会 Western Canada Hunan Association Banner"
                  className="h-14 sm:h-16 w-auto rounded-lg object-contain ring-1 ring-black/10"
                />
              </div>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#524E48] sm:text-lg">
                {heroSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/posts"
                  className="inline-flex items-center gap-2 rounded-full bg-[#C42026] px-6 py-3 text-sm font-medium text-white hover:bg-[#9E181D] transition-colors"
                >
                  Explore Stories
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/gallery?tab=video"
                  className="inline-flex items-center gap-2 rounded-full border border-[#D8D1C6] bg-white px-5 py-3 text-sm font-medium text-[#181715] hover:border-[#181715] transition-colors"
                >
                  <Film className="h-4 w-4 text-[#C42026]" />
                  Watch Videos
                </Link>
                <Link
                  to="/page/members"
                  className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-medium text-[#4A4640] hover:text-[#C42026] transition-colors"
                >
                  Membership →
                </Link>
              </div>

              {site && (
                <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[#E6E1D9] pt-6 text-sm text-[#5E5952]">
                  <div>
                    <span className="font-semibold text-[#181715] tabular-nums">{site.stats.posts}</span> Stories
                  </div>
                  <div>
                    <span className="font-semibold text-[#181715] tabular-nums">{site.stats.images}</span> Photos
                  </div>
                  <div>
                    <span className="font-semibold text-[#181715] tabular-nums">{site.stats.videos}</span> Videos
                  </div>
                  <div className="tabular-nums">2017 – 2026</div>
                </div>
              )}
            </div>

            {/* Featured Spotlight */}
            <div className="lg:col-span-6">
              {loading ? (
                <div className="aspect-[16/11] w-full animate-pulse rounded-2xl bg-[#EBE6DE]" />
              ) : featured ? (
                <Link
                  to={postPath(featured)}
                  className="group relative block overflow-hidden rounded-2xl bg-[#141312] aspect-[16/11]"
                >
                  {featured.cover_image ? (
                    <img
                      src={featured.cover_image}
                      alt={featured.title}
                      className="h-full w-full object-cover opacity-90 transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="h-full w-full bg-[#1F1D1B]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#100F0E] via-[#100F0E]/75 to-[#100F0E]/15" />
                  <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-white">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#E3DDD3]">
                      <span className="rounded-full bg-[#C42026] px-2.5 py-0.5 font-medium text-white">
                        Featured
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDate(featured.published_at)}
                      </span>
                    </div>
                    <h2 className="mt-3 font-editorial text-2xl font-semibold leading-snug text-white sm:text-3xl group-hover:text-[#F6D5D6] transition-colors">
                      {featured.title}
                    </h2>
                    <p className="mt-2 text-sm text-[#D6D0C6] line-clamp-2">{featured.excerpt}</p>
                  </div>
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Latest Stories — Asymmetric Lead + 3-col Grid */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-editorial text-3xl font-semibold text-[#181715]">Latest Stories</h2>
          <Link
            to="/posts"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C42026] hover:text-[#9E181D] transition-colors"
          >
            All stories
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-[#EFEBE4]" />
            ))}
          </div>
        ) : (
          <div className="mt-8 space-y-8">
            {leadPost && <PostCard post={leadPost} variant="lead" />}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {gridPosts.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Community Pillars: Events & Training */}
      {!loading && data && (
        <section className="border-y border-[#E6E1D9] bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
              <div>
                <div className="flex items-baseline justify-between border-b-2 border-[#181715] pb-3">
                  <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                    Community Events
                  </h2>
                  <Link
                    to="/category/events"
                    className="text-sm font-medium text-[#C42026] hover:underline"
                  >
                    Browse Events →
                  </Link>
                </div>
                <p className="mt-3 text-sm text-[#5E5952]">
                  Spring Festival galas, summer lamb BBQs, ice lantern festivals, and cultural gatherings across Calgary.
                </p>
                <div className="mt-4">
                  {data.events.map((p) => (
                    <PostCard key={p.id} post={p} variant="compact" />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between border-b-2 border-[#181715] pb-3">
                  <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                    Training & Webinars
                  </h2>
                  <Link
                    to="/category/training"
                    className="text-sm font-medium text-[#C42026] hover:underline"
                  >
                    Browse Training →
                  </Link>
                </div>
                <p className="mt-3 text-sm text-[#5E5952]">
                  Youth Python workshops, annual tax and financial planning seminars, and community learning sessions.
                </p>
                <div className="mt-4">
                  {data.training.map((p) => (
                    <PostCard key={p.id} post={p} variant="compact" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Dark Obsidian Cinema Video Reel */}
      {!loading && data && data.videos.length > 0 && (
        <section className="bg-[#141312] text-[#FAF8F5]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-editorial text-3xl font-semibold text-white">
                  Community Video Archive
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[#B3ACA2]">
                  Stage performances, festival highlights, and recorded moments preserved in high definition.
                </p>
              </div>
              <Link
                to="/gallery?tab=video"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-white hover:bg-white/10 transition-colors"
              >
                All Videos
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.videos.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setActiveVideo(v)}
                  className="group text-left overflow-hidden rounded-2xl border border-white/10 bg-[#1D1B19] transition-colors hover:border-white/25 cursor-pointer"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-black">
                    {v.poster_path ? (
                      <img
                        src={v.poster_path}
                        alt={v.post_title || v.title}
                        loading="lazy"
                        className="h-full w-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-105 group-hover:opacity-100"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#24211E]">
                        <Film className="h-10 w-10 text-white/30" />
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/10 transition-colors">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#C42026] text-white shadow-lg transition-transform group-hover:scale-110">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </span>
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="text-xs text-[#A39C92] tabular-nums">
                      {formatDate(v.post_date || v.uploaded_at)}
                    </div>
                    <h3 className="mt-1 font-editorial text-base font-semibold text-white line-clamp-1 group-hover:text-[#F6D5D6] transition-colors">
                      {v.post_title || v.title}
                    </h3>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Yearly Archive Timeline */}
      {!loading && data && data.years.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#E6E1D9] bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                  Browse by Year
                </h2>
                <p className="mt-1 text-sm text-[#5E5952]">
                  Step back through eight years of Western Canada Hunan Association milestones.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {data.years.map((y) => (
                  <Link
                    key={y.year}
                    to={`/year/${y.year}`}
                    className="inline-flex items-center gap-2 rounded-full border border-[#E2DCD2] bg-[#FAF8F5] px-4 py-2 text-sm font-medium text-[#181715] hover:border-[#C42026] hover:bg-[#C42026] hover:text-white transition-colors tabular-nums"
                  >
                    <span>{y.year}</span>
                    <span className="text-xs opacity-70">{y.post_count}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      <VideoModal video={activeVideo} onClose={() => setActiveVideo(null)} />
    </div>
  );
}
