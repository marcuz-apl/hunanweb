import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, Calendar, ExternalLink, Lock, MapPin, Megaphone, Vote, X } from 'lucide-react';
import { api, type Announcement, type AnnouncementCategoryColor, type PollItem } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { VenueMapLink } from './VenueMapLink';
import { buildMapLinks } from '../lib/maps';

const SEEN_KEY = 'portal_seen_announcement_ids';
const DISMISSED_BANNER_KEY = 'portal_dismissed_banner_ids';

export const CATEGORY_COLOR_BADGE_MAP: Record<AnnouncementCategoryColor, string> = {
  crimson: 'bg-[#FDF2F2] text-[#B41E24] ring-1 ring-[#F3D2D2]',
  indigo: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80',
  amber: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80',
  emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80',
  sky: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/80',
  violet: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200/80',
  stone: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200',
};

export const ANNOUNCEMENT_CATEGORY_META: Record<
  string,
  { en: string; zh: string; badgeCls: string }
> = {
  event: {
    en: 'Event',
    zh: '社区活动',
    badgeCls: CATEGORY_COLOR_BADGE_MAP.crimson,
  },
  training: {
    en: 'Training',
    zh: '培训讲座',
    badgeCls: CATEGORY_COLOR_BADGE_MAP.indigo,
  },
  meeting: {
    en: 'Committee Meeting',
    zh: '理事会会议',
    badgeCls: CATEGORY_COLOR_BADGE_MAP.amber,
  },
  notice: {
    en: 'Notice',
    zh: '重要通知',
    badgeCls: CATEGORY_COLOR_BADGE_MAP.stone,
  },
};

export function getAnnouncementCategoryDisplay(item: {
  category: string;
  category_label_en?: string;
  category_label_zh?: string;
  category_color?: AnnouncementCategoryColor;
}): { en: string; zh: string; badgeCls: string } {
  const fallback = ANNOUNCEMENT_CATEGORY_META[item.category];
  const en = item.category_label_en || fallback?.en || item.category;
  const zh = item.category_label_zh || fallback?.zh || en;
  const badgeCls =
    (item.category_color && CATEGORY_COLOR_BADGE_MAP[item.category_color]) ||
    fallback?.badgeCls ||
    CATEGORY_COLOR_BADGE_MAP.stone;
  return { en, zh, badgeCls };
}

function readIdSet(key: string): Set<number> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(Number).filter(Number.isFinite)) : new Set();
  } catch {
    return new Set();
  }
}

function writeIdSet(key: string, set: Set<number>) {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    // ignore storage quota errors
  }
}

function isExternalLink(url: string): boolean {
  return /^https?:\/\//i.test(url) || /^mailto:/i.test(url);
}

interface AnnouncementBellProps {
  announcements: Announcement[];
}

export function AnnouncementBell({ announcements }: AnnouncementBellProps) {
  const { isZh: zh, lang } = useI18n();
  const isSec = lang === 'zh';
  const [open, setOpen] = useState(false);
  const [seenIds, setSeenIds] = useState<Set<number>>(() => readIdSet(SEEN_KEY));
  const [polls, setPolls] = useState<PollItem[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .getPublicPolls()
      .then((res) => setPolls((res.items || []).filter((p) => !p.is_closed)))
      .catch(() => {});
  }, [announcements]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const unreadCount = useMemo(
    () => announcements.filter((a) => !seenIds.has(a.id)).length,
    [announcements, seenIds]
  );

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && announcements.length > 0) {
      const merged = new Set(seenIds);
      announcements.forEach((a) => merged.add(a.id));
      setSeenIds(merged);
      writeIdSet(SEEN_KEY, merged);
    }
  };

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={zh ? '查看活动与公告' : 'View events and notices'}
        aria-expanded={open}
        title={
          announcements.length > 0
            ? zh
              ? `${announcements.length} 条最新活动与公告`
              : `${announcements.length} active event${announcements.length === 1 ? '' : 's'} & notice${announcements.length === 1 ? '' : 's'}`
            : zh
              ? '活动与公告'
              : 'Events & Notices'
        }
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
          open
            ? 'border-[#C42026] bg-[#FDF2F2] text-[#C42026]'
            : unreadCount > 0
              ? 'border-[#DFD9D0] bg-white text-[#181715] hover:border-[#C42026]/60 hover:text-[#C42026]'
              : 'border-[#DFD9D0] bg-white text-[#5E5952] hover:border-[#C42026]/40 hover:text-[#181715]'
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#C42026] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[#FAF8F5] tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[400px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-[#E6E1D9] bg-white shadow-2xl shadow-black/10">
          <div className="flex items-center justify-between border-b border-[#EFEBE4] bg-[#FAF8F5] px-4 py-3">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#C42026]" />
              <span className="font-editorial text-base font-semibold text-[#181715]">
                {zh ? '活动与公告' : 'Events & Notices'}
              </span>
              {announcements.length > 0 && (
                <span className="rounded-full bg-[#EFECE6] px-2 py-0.5 text-[11px] font-semibold text-[#5E5952] tabular-nums">
                  {announcements.length}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-[#7B746B] hover:bg-[#EFECE6] hover:text-[#181715] cursor-pointer"
              aria-label={zh ? '关闭通知' : 'Close announcements'}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {announcements.length === 0 && polls.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <Bell className="mx-auto h-7 w-7 text-[#C8C0B4]" />
              <p className="mt-2.5 text-sm font-medium text-[#3A3733]">
                {zh ? '当前暂无最新活动或公告' : 'No active events or notices right now'}
              </p>
              <p className="mt-1 text-xs text-[#7B746B]">
                {zh
                  ? '最新活动、培训讲座与理事会通知将在此显示。'
                  : 'Upcoming events, trainings, and community notices will appear here.'}
              </p>
            </div>
          ) : (
            <div className="max-h-[70vh] divide-y divide-[#F0ECE5] overflow-y-auto">
              {polls.map((poll) => {
                const pTitle = isSec ? poll.title_zh || poll.title : poll.title || poll.title_zh;
                return (
                  <div key={`poll-${poll.id}`} className="px-4 py-3.5 bg-[#FDF9F5] hover:bg-[#FAF4EC] transition-colors">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F2] px-2 py-0.5 text-[10px] font-semibold text-[#B41E24] ring-1 ring-[#F3D2D2]">
                        <Vote className="h-2.5 w-2.5" />
                        {zh ? '在线投票' : 'Live Poll'}
                      </span>
                      {poll.audience === 'council' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#181715] px-2 py-0.5 text-[10px] font-semibold text-white">
                          <Lock className="h-2.5 w-2.5" />
                          {zh ? '理事内部' : 'Council Only'}
                        </span>
                      )}
                      <span className="text-[11px] text-[#6B655D] tabular-nums">
                        {zh ? `${poll.totalVoters} 人已投` : `${poll.totalVoters} voted`}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-semibold leading-snug text-[#181715]">{pTitle}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <Link
                        to={`/poll/${poll.id}`}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#C42026] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#9E181D] transition-colors"
                      >
                        {zh ? '参与投票' : 'Vote Now'}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                      {poll.linked_post_id && poll.linked_post_slug && (
                        <Link
                          to={`/post/${poll.linked_post_id}/${encodeURIComponent(poll.linked_post_slug)}`}
                          onClick={() => setOpen(false)}
                          className="text-xs font-medium text-[#5E5952] hover:text-[#C42026] hover:underline"
                        >
                          {zh ? '查看投票文章' : 'Read Poll Post'}
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
              {announcements.map((item) => {
                const cat = getAnnouncementCategoryDisplay(item);
                const displayTitle = isSec ? item.title_zh || item.title : item.title || item.title_zh;
                const displayBody = isSec ? item.body_zh || item.body : item.body || item.body_zh;
                const displayLinkLabel =
                  (isSec ? item.link_label_zh || item.link_label : item.link_label || item.link_label_zh) ||
                  (zh ? '查看详情' : 'View Details');

                return (
                  <div key={item.id} className="px-4 py-3.5 hover:bg-[#FCFBF9] transition-colors">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${cat.badgeCls}`}
                      >
                        {zh ? cat.zh : cat.en}
                      </span>
                      {item.audience === 'council' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#181715] px-2 py-0.5 text-[10px] font-semibold text-white">
                          <Lock className="h-2.5 w-2.5" />
                          {zh ? '理事内部' : 'Council Only'}
                        </span>
                      )}
                      {item.event_date && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B655D]">
                          <Calendar className="h-3 w-3 text-[#C42026]" />
                          {item.event_date}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 text-sm font-semibold leading-snug text-[#181715]">
                      {displayTitle}
                    </div>
                    {displayBody && (
                      <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#5E5952]">
                        {displayBody}
                      </p>
                    )}

                    <VenueMapLink
                      venue={item.venue}
                      venueAddress={item.venue_address}
                      zh={zh}
                      variant="compact"
                    />

                    {(item.link_url || item.rsvp_enabled) && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-3">
                        {item.rsvp_enabled && (
                          <Link
                            to={`/rsvp/${item.id}`}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#C42026] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#9E181D] transition-colors"
                          >
                            {zh ? '立即报名 (RSVP)' : 'RSVP Now'}
                            {typeof item.rsvp_guests === 'number' && item.rsvp_guests > 0 && (
                              <span className="rounded-full bg-white/20 px-1.5 py-0.2 text-[10px] tabular-nums">
                                {item.rsvp_guests}
                              </span>
                            )}
                          </Link>
                        )}
                        {item.link_url &&
                          (isExternalLink(item.link_url) ? (
                            <a
                              href={item.link_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setOpen(false)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C42026] hover:underline"
                            >
                              {displayLinkLabel}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <Link
                              to={item.link_url}
                              onClick={() => setOpen(false)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C42026] hover:underline"
                            >
                              {displayLinkLabel}
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                          ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface AnnouncementTopBannerProps {
  announcements: Announcement[];
}

export function AnnouncementTopBanner({ announcements }: AnnouncementTopBannerProps) {
  const { isZh: zh, lang } = useI18n();
  const isSec = lang === 'zh';
  const [dismissedIds, setDismissedIds] = useState<Set<number>>(() => readIdSet(DISMISSED_BANNER_KEY));

  const pinned = useMemo(
    () => announcements.find((a) => a.is_banner && !dismissedIds.has(a.id)) || null,
    [announcements, dismissedIds]
  );

  if (!pinned) return null;

  const cat = getAnnouncementCategoryDisplay(pinned);
  const displayTitle = isSec ? pinned.title_zh || pinned.title : pinned.title || pinned.title_zh;
  const displayLinkLabel =
    (isSec ? pinned.link_label_zh || pinned.link_label : pinned.link_label || pinned.link_label_zh) ||
    (zh ? '了解详情' : 'Learn More');
  const bannerMapLinks = buildMapLinks(pinned.venue_address || '', pinned.venue || '');

  const dismiss = () => {
    const next = new Set(dismissedIds);
    next.add(pinned.id);
    setDismissedIds(next);
    writeIdSet(DISMISSED_BANNER_KEY, next);
  };

  return (
    <div className="relative z-50 bg-[#9E181D] text-white">
      <div className="mx-auto flex w-full max-w-[1680px] items-center justify-between gap-3 px-3 py-2 text-xs sm:px-6 lg:px-6 xl:px-8 2xl:px-14">
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center sm:justify-start sm:text-left">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
            <Megaphone className="h-3 w-3" />
            {zh ? cat.zh : cat.en}
          </span>
          {pinned.audience === 'council' && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-semibold">
              <Lock className="h-2.5 w-2.5" />
              {zh ? '理事内部' : 'Council Only'}
            </span>
          )}
          <span className="font-medium leading-snug text-white">{displayTitle}</span>
          {pinned.event_date && (
            <span className="text-white/85">· {pinned.event_date}</span>
          )}
          {bannerMapLinks && (
            <a
              href={bannerMapLinks.primaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={pinned.venue_address || pinned.venue}
              className="inline-flex shrink-0 items-center gap-1 text-white/95 underline decoration-white/55 underline-offset-2 hover:decoration-white"
            >
              <MapPin className="h-3 w-3" />
              <span>{pinned.venue || pinned.venue_address}</span>
            </a>
          )}
          {pinned.rsvp_enabled && (
            <Link
              to={`/rsvp/${pinned.id}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#9E181D] hover:bg-white/90 transition-colors"
            >
              {zh ? '立即报名' : 'RSVP'}
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
          {pinned.link_url &&
            (isExternalLink(pinned.link_url) ? (
              <a
                href={pinned.link_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-semibold underline decoration-white/60 underline-offset-2 hover:decoration-white"
              >
                {displayLinkLabel}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <Link
                to={pinned.link_url}
                className="inline-flex shrink-0 items-center gap-1 font-semibold underline decoration-white/60 underline-offset-2 hover:decoration-white"
              >
                {displayLinkLabel}
                <ArrowRight className="h-3 w-3" />
              </Link>
            ))}
        </div>

        <button
          type="button"
          onClick={dismiss}
          aria-label={zh ? '关闭横幅通知' : 'Dismiss banner announcement'}
          className="shrink-0 rounded-full p-1 text-white/80 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

interface HeaderRsvpBadgeProps {
  announcements: Announcement[];
}

export function HeaderRsvpBadge({ announcements }: HeaderRsvpBadgeProps) {
  const { isZh: zh, lang } = useI18n();
  const isSec = lang === 'zh';
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const rsvpEvents = useMemo(() => {
    const nowIso = new Date().toISOString();
    return announcements.filter(
      (a) =>
        Boolean(a.rsvp_enabled) &&
        Boolean(a.is_active) &&
        (!a.starts_at || a.starts_at <= nowIso) &&
        (!a.expires_at || a.expires_at >= nowIso)
    );
  }, [announcements]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (rsvpEvents.length === 0) return null;

  const pillClasses =
    'inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#C42026] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold tracking-wide text-white shadow-sm shadow-[#C42026]/20 hover:bg-[#9E181D] transition-colors whitespace-nowrap cursor-pointer';

  const pulseDot = (
    <span className="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/80 opacity-75" />
      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
    </span>
  );

  if (rsvpEvents.length === 1) {
    const ev = rsvpEvents[0];
    const title = isSec ? ev.title_zh || ev.title : ev.title || ev.title_zh;
    return (
      <Link
        to={`/rsvp/${ev.id}`}
        title={title}
        aria-label={zh ? `活动报名：${title}` : `RSVP: ${title}`}
        className={pillClasses}
      >
        {pulseDot}
        <span>{zh ? '报名' : 'RSVP'}</span>
      </Link>
    );
  }

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={zh ? `${rsvpEvents.length} 个活动开放报名` : `${rsvpEvents.length} events open for RSVP`}
        className={pillClasses}
      >
        {pulseDot}
        <span>{zh ? '报名' : 'RSVP'}</span>
        <span className="rounded-full bg-white/20 px-1.5 py-0.2 text-[10px] font-bold tabular-nums">
          {rsvpEvents.length}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2.5 w-[min(92vw,340px)] overflow-hidden rounded-2xl border border-[#E6E1D9] bg-white shadow-xl shadow-black/10 z-50">
          <div className="flex items-center justify-between border-b border-[#EFEBE4] bg-[#FAF8F5] px-4 py-2.5">
            <span className="font-editorial text-sm font-semibold text-[#181715]">
              {zh ? '开放报名的活动' : 'Open Event RSVPs'}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-[#7B746B] hover:bg-[#EFECE6] cursor-pointer"
              aria-label={zh ? '关闭' : 'Close'}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="max-h-72 divide-y divide-[#F0ECE5] overflow-y-auto">
            {rsvpEvents.map((ev) => {
              const title = isSec ? ev.title_zh || ev.title : ev.title || ev.title_zh;
              return (
                <Link
                  key={ev.id}
                  to={`/rsvp/${ev.id}`}
                  onClick={() => setOpen(false)}
                  className="block px-4 py-3 hover:bg-[#FAF8F5] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold leading-snug text-[#181715]">{title}</span>
                    <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C42026]" />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#6B655D]">
                    {ev.event_date && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-[#C42026]" />
                        {ev.event_date}
                      </span>
                    )}
                    {typeof ev.rsvp_guests === 'number' && (
                      <span className="tabular-nums">
                        {zh ? `${ev.rsvp_guests} 人已报名` : `${ev.rsvp_guests} attending`}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
