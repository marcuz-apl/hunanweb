import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Film, Pause, Play } from 'lucide-react';
import { api, type HeroSlide, type HomeData, type MediaItem, type SiteData } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { getClientBrand } from '../lib/brand';
import { PostCard } from '../components/PostCard';
import { VideoModal } from '../components/VideoModal';
import { ContactSection } from '../components/ContactSection';
import { getSiteEmails } from '../lib/emails';

interface HomePageProps {
  site: SiteData | null;
}

const FALLBACK_HERO_SLIDES: HeroSlide[] = [
  {
    src: '/media/images/2018/06/celebrate_the_beginning_of_summer_2018_photo_13.jpg',
    captionEn: 'Summer Community Gathering',
    captionZh: '夏日乡亲联谊',
    position: 'object-center',
  },
  {
    src: '/media/images/2018/05/tundra_swan_art_school_10th_anniversary_photo_5.jpg',
    captionEn: 'Cultural Showcase & Community Leaders',
    captionZh: '社区文化展示与各界嘉宾',
    position: 'object-top',
  },
  {
    src: '/media/images/2023/07/summer_summons_photo_3.jpg',
    captionEn: 'Summer BBQ & Community Gathering',
    captionZh: '夏日烧烤聚会',
    position: 'object-center',
  },
  {
    src: '/media/images/2019/08/the_most_inviting_all_lamb_bbq_ever_in_summer_2019_photo_55.jpg',
    captionEn: 'Summer BBQ',
    captionZh: '夏日郊游烤全羊',
    position: 'object-center',
  },
  {
    src: '/media/images/2019/08/camping_at_oliver_bc_never_disappoints_us_photo_7.jpg',
    captionEn: 'Family Camping & Fellowship',
    captionZh: '奥利弗家庭露营欢聚',
    position: 'object-center',
  },
  {
    src: '/media/images/2018/08/soccer_game_photo_2.jpg',
    captionEn: 'Community Sports & Friendship',
    captionZh: '社区足球友谊赛',
    position: 'object-center',
  },
];

export function HomePage({ site }: HomePageProps) {
  const { lang, t, fmtDate } = useI18n();
  const location = useLocation();
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState<MediaItem | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (location.hash === '#contact') {
      const timer = setTimeout(() => {
        document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [location.hash, loading]);

  const slides = data?.heroSlides && data.heroSlides.length > 0 ? data.heroSlides : FALLBACK_HERO_SLIDES;
  const safeIdx = slides.length > 0 ? slideIdx % slides.length : 0;
  const activeSlide = slides[safeIdx] || FALLBACK_HERO_SLIDES[0];

  useEffect(() => {
    setSlideIdx((prev) => (prev >= slides.length ? 0 : prev));
  }, [slides.length]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((i) => (i + 1) % slides.length);
    }, 4600);
    return () => clearInterval(timer);
  }, [paused, slides.length]);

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

  const brand = getClientBrand(site?.settings);
  const heroTitle =
    lang === 'zh'
      ? brand.siteNameZh
      : site?.settings.hero_title || brand.siteName;
  const heroSubtitle =
    lang === 'zh'
      ? site?.settings.hero_subtitle_zh || brand.taglineZh
      : site?.settings.hero_subtitle || brand.tagline;

  const allStories = [
    ...(data?.featured ? [data.featured] : []),
    ...(data?.recent || []).filter((p) => p.id !== data?.featured?.id),
  ];
  const leadPost = allStories[0] || null;
  const gridPosts = allStories.slice(1, 4);

  return (
    <div>
      {/* Full-Width Center-Aligned Bright Joyful Slideshow Hero */}
      <section className="relative flex min-h-[540px] lg:min-h-[620px] w-full items-center justify-center overflow-hidden bg-[#2A221D] text-center text-white">
        {/* Animated Ken Burns Photo Reel Background */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {slides.map((slide, idx) => {
            const isActive = idx === safeIdx;
            const kbClass = idx % 2 === 0 ? 'hero-kb-a' : 'hero-kb-b';
            return (
              <div
                key={`${slide.src}-${idx}`}
                className={`absolute inset-0 transition-opacity duration-[900ms] ease-in-out ${
                  isActive ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <img
                  src={slide.src}
                  alt=""
                  className={`h-full w-full object-cover brightness-[1.06] saturate-[1.08] ${slide.position || 'object-center'} ${isActive && !paused ? kbClass : ''}`}
                />
              </div>
            );
          })}
          {/* Subtle animated warm sunlight glow */}
          <div className="hero-sun-glow absolute -inset-12 mix-blend-screen" />
          {/* Light warm translucent veil preserving bright sunshine while keeping text crisp */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#2A1D17]/32 via-[#241A15]/24 to-[#1F1612]/50" />
        </div>

        {/* Centered Editorial Content */}
        <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-center px-4 py-20 sm:px-6 lg:py-28">
          <h1
            className={`font-editorial font-semibold leading-[1.08] tracking-tight text-white [text-shadow:0_2px_20px_rgba(20,14,10,0.5)] ${
              lang === 'zh'
                ? 'text-4xl sm:text-5xl lg:text-[3.85rem]'
                : 'text-balance text-4xl sm:text-5xl lg:whitespace-nowrap lg:text-[clamp(2.35rem,4vw,3.45rem)]'
            }`}
          >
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
              {t.hero.exploreStories}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/gallery?tab=video"
              className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/20 px-6 py-3 text-sm font-medium text-white backdrop-blur-md hover:bg-white/30 transition-colors"
            >
              <Film className="h-4 w-4" />
              {t.hero.watchVideos}
            </Link>
            <Link
              to="/page/members"
              className="inline-flex items-center gap-1.5 rounded-full bg-black/15 px-5 py-3 text-sm font-medium text-white backdrop-blur-xs hover:bg-black/28 transition-colors"
            >
              {t.hero.membership}
            </Link>
          </div>

          {site && (
            <div className="mt-12 inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-full border border-white/25 bg-black/22 px-6 py-2.5 text-xs sm:text-sm text-white backdrop-blur-md">
              <div>
                <span className="font-semibold text-white tabular-nums">{site.stats.posts}</span> {t.hero.stories}
              </div>
              <span className="hidden sm:inline text-white/40">·</span>
              <div>
                <span className="font-semibold text-white tabular-nums">{site.stats.images}</span> {t.hero.photos}
              </div>
              <span className="hidden sm:inline text-white/40">·</span>
              <div>
                <span className="font-semibold text-white tabular-nums">{site.stats.videos}</span> {t.hero.videos}
              </div>
              <span className="hidden sm:inline text-white/40">·</span>
              <div className="tabular-nums text-white/90">
                {site.years && site.years.length > 0 ? site.years[site.years.length - 1].year : '2016'} – {new Date().getFullYear()}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Slide Controls & Subtle Caption */}
        <div className="absolute inset-x-0 bottom-5 z-10 flex items-center justify-between px-4 sm:px-8 lg:px-14">
          <div className="hidden sm:block text-xs text-white/85 [text-shadow:0_1px_6px_rgba(0,0,0,0.6)] truncate max-w-[260px]">
            {lang === 'zh'
              ? activeSlide.captionZh || activeSlide.captionEn
              : activeSlide.captionEn || activeSlide.captionZh}
          </div>

          <div className="mx-auto sm:mx-0 flex items-center gap-2">
            {slides.map((s, idx) => (
              <button
                key={`${s.src}-${idx}`}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Slide ${idx + 1}: ${lang === 'zh' ? s.captionZh || s.captionEn : s.captionEn || s.captionZh}`}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === safeIdx ? 'w-8 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? t.hero.playAria : t.hero.pauseAria}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/25 px-3 py-1.5 text-xs text-white/90 backdrop-blur-sm hover:bg-black/45 transition-colors cursor-pointer"
          >
            {paused ? <Play className="h-3 w-3 fill-current" /> : <Pause className="h-3 w-3" />}
            {paused ? t.hero.play : t.hero.pause}
          </button>
        </div>

        {/* Live Bottom Slide Progress Bar */}
        {slides.length > 1 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[3px] bg-white/15" aria-hidden="true">
            <div
              key={`${safeIdx}-${paused ? 'paused' : 'play'}`}
              className={`h-full w-full bg-gradient-to-r from-[#F6C453] via-white to-[#E63946] ${
                paused ? 'scale-x-0' : 'hero-progress-bar'
              }`}
            />
          </div>
        )}
      </section>

      {/* Latest Stories — Asymmetric Lead + Responsive Grid */}
      <section className="mx-auto w-full max-w-[1680px] px-4 py-16 sm:px-8 lg:px-12 xl:px-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-editorial text-3xl font-semibold text-[#181715]">{t.home.latestStories}</h2>
          <Link
            to="/posts"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C42026] hover:text-[#9E181D] transition-colors"
          >
            {t.home.allStories}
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
                <PostCard key={p.id} post={p} variant="minimal" />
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
                    {t.home.communityEvents}
                  </h2>
                  <Link
                    to="/category/events"
                    className="text-sm font-medium text-[#C42026] hover:underline"
                  >
                    {t.home.browseEvents}
                  </Link>
                </div>
                <p className="mt-3 text-sm text-[#5E5952]">{t.home.eventsDesc}</p>
                <div className="mt-4">
                  {data.events.map((p) => (
                    <PostCard key={p.id} post={p} variant="compact" />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between border-b-2 border-[#181715] pb-3">
                  <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                    {t.home.trainingWebinars}
                  </h2>
                  <Link
                    to="/category/training"
                    className="text-sm font-medium text-[#C42026] hover:underline"
                  >
                    {t.home.browseTraining}
                  </Link>
                </div>
                <p className="mt-3 text-sm text-[#5E5952]">{t.home.trainingDesc}</p>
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

      {/* Warm Sandstone Video Archive Band */}
      {!loading && data && data.videos.length > 0 && (
        <section className="border-b border-[#E2D8C8] bg-[#EFE7DA] text-[#181715]">
          <div className="mx-auto w-full max-w-[1680px] px-4 py-16 sm:px-8 lg:px-12 xl:px-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-editorial text-3xl font-semibold text-[#181715]">
                  {t.home.videoArchive}
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[#5E574E]">
                  {t.home.videoArchiveDesc}
                </p>
              </div>
              <Link
                to="/gallery?tab=video"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D4C8B8] bg-white/85 px-4 py-2 text-sm font-medium text-[#181715] hover:border-[#C42026] hover:bg-[#C42026] hover:text-white transition-colors"
              >
                {t.home.allVideos}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid gap-8 lg:gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {data.videos.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setActiveVideo(v)}
                  className="group text-left overflow-hidden rounded-2xl border border-[#E2D8C8] bg-white shadow-xs transition-all hover:border-[#C42026]/40 hover:shadow-md cursor-pointer"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-[#2C2722]">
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
                  </div>
                  <div className="p-4.5">
                    <div className="text-xs text-[#7B746B] tabular-nums">
                      {fmtDate(v.post_date || v.uploaded_at)}
                    </div>
                    <h3 className="mt-1 font-editorial text-base font-semibold text-[#181715] line-clamp-1 group-hover:text-[#C42026] transition-colors">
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
                  {t.home.browseByYear}
                </h2>
                <p className="mt-1 text-sm text-[#5E5952]">
                  {t.home.browseByYearDesc}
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

      {/* Contact Us (Form + Location Map) */}
      <ContactSection
        contactEmail={getSiteEmails(site?.settings).contactEmail}
        locationQuery={site ? brand.siteLocation : ''}
        locationLabelZh={site ? brand.siteLocationZh : ''}
      />

      <VideoModal video={activeVideo} onClose={() => setActiveVideo(null)} />
    </div>
  );
}
