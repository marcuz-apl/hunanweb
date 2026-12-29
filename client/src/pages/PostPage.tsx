import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Check, ChevronLeft, ChevronRight, Clock, Link2, MessageSquare, User } from 'lucide-react';
import { api, postPath, type CommentItem, type PostDetail, type SiteData } from '../lib/api';
import { applySiteEmails, getSiteEmails } from '../lib/emails';
import { useI18n } from '../lib/i18n';
import { Lightbox, type LightboxImage } from '../components/Lightbox';
import { PollWidget } from '../components/PollWidget';

type ContentSegment = { kind: 'html'; html: string } | { kind: 'poll'; pollId: number };

function splitHtmlWithPolls(html: string): ContentSegment[] {
  const re = /<p>\s*\[\[poll:(\d+)\]\]\s*<\/p>|\[\[poll:(\d+)\]\]/gi;
  const segments: ContentSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'html', html: html.slice(lastIndex, match.index) });
    }
    const pollId = Number(match[1] || match[2]);
    if (Number.isInteger(pollId) && pollId > 0) {
      segments.push({ kind: 'poll', pollId });
    }
    lastIndex = re.lastIndex;
  }
  if (lastIndex < html.length) {
    segments.push({ kind: 'html', html: html.slice(lastIndex) });
  }
  return segments.length > 0 ? segments : [{ kind: 'html', html }];
}

export function PostPage({ site }: { site?: SiteData | null }) {
  const { t, catLabel, fmtDate } = useI18n();
  const emails = getSiteEmails(site?.settings);
  const { id } = useParams();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [prev, setPrev] = useState<{ id: number; slug: string; title: string; published_at: string; cover_image: string } | null>(null);
  const [next, setNext] = useState<{ id: number; slug: string; title: string; published_at: string; cover_image: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lightboxImages, setLightboxImages] = useState<LightboxImage[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const proseRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError('');
    window.scrollTo({ top: 0 });
    api
      .getPost(id)
      .then((res) => {
        if (!active) return;
        setPost(res.post);
        setComments(res.comments);
        setPrev(res.prev);
        setNext(res.next);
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
  }, [id]);

  // Reading progress indicator
  useEffect(() => {
    const onScroll = () => {
      const el = document.documentElement;
      const total = el.scrollHeight - el.clientHeight;
      setProgress(total > 0 ? Math.min(100, (el.scrollTop / total) * 100) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Wire click-to-zoom Lightbox on every image inside article prose
  useEffect(() => {
    const root = proseRef.current;
    if (!root || !post) return;
    const imgs = Array.from(root.querySelectorAll('img'));
    const list: LightboxImage[] = imgs.map((img) => ({
      src: img.getAttribute('src') || '',
      caption: img.getAttribute('alt') || img.closest('figure')?.querySelector('figcaption')?.textContent || '',
    }));
    setLightboxImages(list);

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
  }, [post]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-8 lg:px-12">
        <div className="h-8 w-3/4 animate-pulse rounded-lg bg-[#EBE6DE]" />
        <div className="mt-6 h-96 animate-pulse rounded-2xl bg-[#EFEBE4]" />
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-20 text-center sm:px-8 lg:px-12">
        <h1 className="font-editorial text-3xl font-semibold text-[#181715]">{t.post.notFoundTitle}</h1>
        <p className="mt-2 text-sm text-[#5E5952]">{error || t.post.notFoundDesc}</p>
        <Link
          to="/posts"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#C42026] px-5 py-2.5 text-sm font-medium text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.post.backBtn}
        </Link>
      </div>
    );
  }

  const showFeaturedBanner =
    post.featured_image && !post.content_html.includes(post.featured_image);

  return (
    <>
      <div
        className="fixed top-0 left-0 z-50 h-0.5 bg-[#C42026] transition-[width] duration-75"
        style={{ width: `${progress}%` }}
      />

      <div className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-8 lg:px-12 lg:py-14">
        <Link
          to="/posts"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6B655D] hover:text-[#C42026] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.post.backToStories}
        </Link>

        <article className="mt-5 rounded-2xl border border-[#E6E1D9] bg-white p-6 sm:p-10 lg:p-12">
          <header className="border-b border-[#EFEBE4] pb-7">
          <div className="flex flex-wrap items-center gap-2">
            {post.categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${encodeURIComponent(cat.slug)}`}
                className="rounded-full bg-[#C42026]/10 px-3 py-1 text-xs font-medium text-[#B41E24] hover:bg-[#C42026] hover:text-white transition-colors"
              >
                {catLabel(cat.slug, cat.name)}
              </Link>
            ))}
            {post.tags.map((tag) => (
              <Link
                key={tag.id}
                to={`/tag/${encodeURIComponent(tag.slug)}`}
                className="rounded-full border border-[#E2DCD2] bg-white px-2.5 py-1 text-xs text-[#5E5952] hover:border-[#181715]"
              >
                #{tag.name}
              </Link>
            ))}
          </div>

          <h1 className="mt-4 font-editorial text-3xl font-semibold leading-tight text-[#181715] sm:text-4xl lg:text-[2.6rem]">
            {post.title}
          </h1>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-sm text-[#5E5952]">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="h-4 w-4 text-[#8A8379]" />
                {fmtDate(post.published_at)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <User className="h-4 w-4 text-[#8A8379]" />
                {post.author_name}
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="h-4 w-4 text-[#8A8379]" />
                {t.card.minRead(post.reading_minutes)}
              </span>
            </div>

            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD9D0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#3A3733] hover:border-[#181715] transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Link2 className="h-3.5 w-3.5" />}
              {copied ? t.post.linkCopied : t.post.shareLink}
            </button>
          </div>
        </header>

        {showFeaturedBanner && (
          <figure className="mt-8 overflow-hidden rounded-2xl border border-[#E6E1D9] bg-[#FAF8F5]">
            <img
              src={post.featured_image}
              alt={post.title}
              onClick={() => {
                setLightboxImages([{ src: post.featured_image, caption: post.title }]);
                setLightboxIdx(0);
              }}
              className="max-h-[620px] w-full cursor-zoom-in object-contain"
            />
          </figure>
        )}

        <div ref={proseRef} className="article-prose prose prose-stone mt-8 max-w-none">
          {splitHtmlWithPolls(applySiteEmails(post.content_html, emails)).map((seg, idx) =>
            seg.kind === 'poll' ? (
              <PollWidget key={`poll-${seg.pollId}-${idx}`} pollId={seg.pollId} embedded />
            ) : (
              <div key={`html-${idx}`} dangerouslySetInnerHTML={{ __html: seg.html }} />
            )
          )}
        </div>
        </article>

        {/* Archived Comments */}
        {comments.length > 0 && (
          <section className="mt-14 border-t border-[#E6E1D9] pt-8">
            <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
              <MessageSquare className="h-5 w-5 text-[#C42026]" />
              {t.post.archivedComments(comments.length)}
            </h2>
            <div className="mt-4 space-y-4">
              {comments.map((cm) => (
                <div key={cm.id} className="rounded-xl border border-[#E6E1D9] bg-white p-5">
                  <div className="flex items-center justify-between text-xs text-[#6B655D]">
                    <span className="font-semibold text-[#181715]">{cm.author_name}</span>
                    <span className="tabular-nums">{fmtDate(cm.created_at)}</span>
                  </div>
                  <div
                    className="prose prose-sm prose-stone mt-2 max-w-none"
                    dangerouslySetInnerHTML={{ __html: cm.content_html }}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Newer (Left) / Older (Right) Navigation */}
        {(prev || next) && (
          <nav className="mt-14 grid gap-4 border-t border-[#E6E1D9] pt-8 sm:grid-cols-2">
            {next ? (
              <Link
                to={postPath(next)}
                className="group flex flex-col justify-between rounded-2xl border border-[#E6E1D9] bg-white p-5 hover:border-[#C42026]/50 transition-colors"
              >
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#7B746B]">
                  <ChevronLeft className="h-3.5 w-3.5" />
                  {t.post.newerStory} · {fmtDate(next.published_at)}
                </span>
                <span className="mt-2 font-editorial text-base font-semibold text-[#181715] group-hover:text-[#C42026] line-clamp-2">
                  {next.title}
                </span>
              </Link>
            ) : (
              <div />
            )}
            {prev && (
              <Link
                to={postPath(prev)}
                className="group flex flex-col justify-between rounded-2xl border border-[#E6E1D9] bg-white p-5 text-right hover:border-[#C42026]/50 transition-colors"
              >
                <span className="inline-flex items-center justify-end gap-1 text-xs font-medium text-[#7B746B]">
                  {t.post.olderStory} · {fmtDate(prev.published_at)}
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
                <span className="mt-2 font-editorial text-base font-semibold text-[#181715] group-hover:text-[#C42026] line-clamp-2">
                  {prev.title}
                </span>
              </Link>
            )}
          </nav>
        )}
      </div>

      <Lightbox images={lightboxImages} index={lightboxIdx} onChangeIndex={setLightboxIdx} />
    </>
  );
}
