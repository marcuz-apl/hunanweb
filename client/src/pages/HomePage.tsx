import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Film, Pause, Play } from 'lucide-react';
import { api, formatDate, type HomeData, type MediaItem, type SiteData } from '../lib/api';
import { PostCard } from '../components/PostCard';
import { VideoModal } from '../components/VideoModal';

interface HomePageProps {
  site: SiteData | null;
}

const HERO_SLIDES = [
  {
    src: '/media/images/2018/06/mmexport15298880315531476788854.jpg',
    caption: 'Summer Gathering in Calgary',
    position: 'object-center',
  },
  {
    src: '/media/images/2018/05/mmexport1525734461201455545776.jpg',
    caption: 'Cultural Showcase & Community Leaders',
    position: 'object-top',
  },
  {
    src: '/media/images/2023/07/b-event-01.jpg',
    caption: 'Summer BBQ & Community Gathering · Calgary',
    position: 'object-center',
  },
  {
    src: '/media/images/2019/08/img_5489-2.jpg',
    caption: 'Western Canada Summer BBQ',
    position: 'object-center',
  },
  {
    src: '/media/images/2019/08/img_5078.jpg',
    caption: 'Family Camping & Fellowship',
    position: 'object-center',
  },
  {
    src: '/media/images/2018/08/mmexport15352434578191720446509.jpg',
    caption: 'Community Sports & Friendship',
    position: 'object-center',
  },
];

export function HomePage({ site }: HomePageProps) {
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState<MediaItem | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setSlideIdx((i) => (i + 1) % HERO_SLIDES.length);
    }, 6200);
    return () => clearInterval(timer);
  }, [paused]);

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

  const allStories = [
    ...(data?.featured ? [data.featured] : []),
    ...(data?.recent || []).filter((p) => p.id !== data?.featured?.id),
  ];
  const leadPost = allStories[0] || null;
  const gridPosts = allStories.slice(1, 7);

  return (
    <div>
      {/* Full-Width Center-Aligned Bright Joyful Slideshow Hero */}
      <section className="relative flex min-h-[540px] lg:min-h-[620px] w-full items-center justify-center overflow-hidden bg-[#2A221D] text-center text-white">
        {/* Animated Ken Burns Photo Reel Background */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {HERO_SLIDES.map((slide, idx) => {
            const isActive = idx === slideIdx;
            const kbClass = idx % 2 === 0 ? 'hero-kb-a' : 'hero-kb-b';
            return (
              <div
                key={slide.src}
                className={`absolute inset-0 transition-opacity duration-[1400ms] ease-in-out ${
                  isActive ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <img
                  src={slide.src}
                  alt=""
                  className={`h-full w-full object-cover brightness-[1.06] saturate-[1.08] ${slide.position} ${isActive && !paused ? kbClass : ''}`}
                />
              </div>
            );
          })}
          {/* Light warm translucent veil preserving bright sunshine while keeping text crisp */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#2A1D17]/32 via-[#241A15]/24 to-[#1F1612]/50" />
        </div>

        {/* Centered Editorial Content */}
        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-4 py-20 sm:px-6 lg:py-28">
          <h1 className="font-editorial text-4xl font-semibold leading-[1.08] tracking-tight text-white [text-shadow:0_2px_20px_rgba(20,14,10,0.5)] sm:text-5xl lg:text-[3.85rem]">
            {heroTitle}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base font-medium leading-relaxed text-white/95 [text-shadow:0_1px_14px_rgba(20,14,10,0.55)] sm:text-lg lg:text-xl">
            {heroSubtitle}
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to="/posts"
              className="inline-flex items-center gap-2 rounded-full bg-[#C42026] px-7 py-3 text-sm font-medium text-white shadow-lg shadow-black/20 hover:bg-[#A6191F] transition-colors"
            >
              Explore Stories
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/gallery?tab=video"
              className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/20 px-6 py-3 text-sm font-medium text-white backdrop-blur-md hover:bg-white/30 transition-colors"
            >
              <Film className="h-4 w-4" />
              Watch Videos
            </Link>
            <Link
              to="/page/members"
              className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-5 py-3 text-sm font-medium text-white backdrop-blur-xs hover:bg-black/28 transition-colors"
            >
              Membership →
            </Link>
          </div>

          {site && (
            <div className="mt-12 inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-full border border-white/25 bg-black/22 px-6 py-2.5 text-xs sm:text-sm text-white backdrop-blur-md">
              <div>
                <span className="font-semibold text-white tabular-nums">{site.stats.posts}</span> Stories
              </div>
              <span className="hidden sm:inline text-white/40">·</span>
              <div>
                <span className="font-semibold text-white tabular-nums">{site.stats.images}</span> Photos
              </div>
              <span className="hidden sm:inline text-white/40">·</span>
              <div>
                <span className="font-semibold text-white tabular-nums">{site.stats.videos}</span> Videos
              </div>
              <span className="hidden sm:inline text-white/40">·</span>
              <div className="tabular-nums text-white/90">2017 – 2026</div>
            </div>
          )}
        </div>

        {/* Bottom Slide Controls & Subtle Caption */}
        <div className="absolute inset-x-0 bottom-5 z-10 flex items-center justify-between px-4 sm:px-8 lg:px-14">
          <div className="hidden sm:block text-xs text-white/70 truncate max-w-[240px]">
            {HERO_SLIDES[slideIdx].caption}
          </div>

          <div className="mx-auto sm:mx-0 flex items-center gap-2">
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.src}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Show slide ${idx + 1}: ${s.caption}`}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === slideIdx ? 'w-8 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play background slideshow' : 'Pause background slideshow'}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/30 px-3 py-1.5 text-xs text-white/85 backdrop-blur-sm hover:bg-black/50 transition-colors cursor-pointer"
          >
            {paused ? <Play className="h-3 w-3 fill-current" /> : <Pause className="h-3 w-3" />}
            {paused ? 'Play' : 'Pause'}
          </button>
        </div>
      </section>

      {/* Latest Stories — Asymmetric Lead + Responsive Grid */}
      <section className="mx-auto w-full max-w-[1680px] px-4 py-16 sm:px-8 lg:px-12 xl:px-16">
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
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-[#EFEBE4]" />
            ))}
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            {leadPost && <PostCard post={leadPost} variant="lead" />}
            <div className="grid gap-8 lg:gap-10 sm:grid-cols-2 lg:grid-cols-3">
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
          <div className="mx-auto w-full max-w-[1680px] px-4 py-16 sm:px-8 lg:px-12 xl:px-16">
            <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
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
          <div className="mx-auto w-full max-w-[1680px] px-4 py-16 sm:px-8 lg:px-12 xl:px-16">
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

            <div className="mt-10 grid gap-8 lg:gap-10 sm:grid-cols-2 lg:grid-cols-3">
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
        <section className="mx-auto w-full max-w-[1680px] px-4 pt-16 sm:px-8 lg:px-12 xl:px-16">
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
