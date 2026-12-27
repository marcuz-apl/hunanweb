import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, FileText, Film, Search, X } from 'lucide-react';
import { api, postPath } from '../lib/api';
import { useI18n } from '../lib/i18n';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

interface SearchHit {
  kind: 'post' | 'page' | 'video';
  title: string;
  subtitle: string;
  to: string;
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const { t, fmtDate, pageLabel } = useI18n();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setQuery('');
      setHits([]);
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setHits([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.search(trimmed);
        if (cancelled) return;
        const combined: SearchHit[] = [
          ...res.posts.map((p) => ({
            kind: 'post' as const,
            title: p.title,
            subtitle: fmtDate(p.published_at),
            to: postPath(p),
          })),
          ...res.pages.map((pg) => ({
            kind: 'page' as const,
            title: pageLabel(pg.slug, pg.title),
            subtitle: t.search.pageSubtitle,
            to: `/page/${encodeURIComponent(pg.slug)}`,
          })),
          ...res.videos.map((v) => ({
            kind: 'video' as const,
            title: v.post_title || v.title,
            subtitle: t.search.videoSubtitle,
            to: v.post_id && v.post_slug ? `/post/${v.post_id}/${encodeURIComponent(v.post_slug)}` : '/gallery?tab=video',
          })),
        ];
        setHits(combined);
        setActiveIdx(0);
      } catch {
        if (!cancelled) setHits([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 140);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  if (!open) return null;

  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(hits.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (hits[activeIdx]) {
        go(hits[activeIdx].to);
      } else if (query.trim()) {
        go(`/posts?q=${encodeURIComponent(query.trim())}`);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-20 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#E6E1D9] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-[#EFEBE4] px-4 py-3.5">
          <Search className="h-5 w-5 text-[#8A8379] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search.placeholder}
            className="w-full bg-transparent text-base text-[#181715] placeholder:text-[#8E877D] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7B746B] hover:bg-[#FAF8F5] hover:text-[#181715] cursor-pointer"
            aria-label="Close search"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {!query.trim() && (
            <div className="px-4 py-8 text-center text-sm text-[#7B746B]">
              {t.search.tryPrefix}{' '}
              <button type="button" onClick={() => setQuery('Webinar')} className="font-medium text-[#C42026] hover:underline cursor-pointer">Webinar</button>,{' '}
              <button type="button" onClick={() => setQuery('Python')} className="font-medium text-[#C42026] hover:underline cursor-pointer">Python</button>,{' '}
              <button type="button" onClick={() => setQuery('元宵')} className="font-medium text-[#C42026] hover:underline cursor-pointer">元宵</button>{' '}
              {t.search.or}{' '}
              <button type="button" onClick={() => setQuery('BBQ')} className="font-medium text-[#C42026] hover:underline cursor-pointer">BBQ</button>.
            </div>
          )}

          {query.trim() && loading && (
            <div className="px-4 py-8 text-center text-sm text-[#7B746B]">{t.search.searching}</div>
          )}

          {query.trim() && !loading && hits.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-[#7B746B]">{t.search.noMatches(query)}</div>
          )}

          {hits.map((hit, idx) => (
            <button
              key={`${hit.kind}-${hit.to}-${idx}`}
              type="button"
              onClick={() => go(hit.to)}
              onMouseEnter={() => setActiveIdx(idx)}
              className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                idx === activeIdx ? 'bg-[#FAF8F5] text-[#C42026]' : 'text-[#181715] hover:bg-[#FAF8F5]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F3EFE9] text-[#5E5952]">
                  {hit.kind === 'video' ? <Film className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{hit.title}</div>
                  <div className="text-xs text-[#7B746B] tabular-nums">{hit.subtitle}</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 opacity-50" />
            </button>
          ))}
        </div>

        {query.trim() && (
          <div className="flex items-center justify-between border-t border-[#EFEBE4] bg-[#FAF8F5] px-4 py-2.5 text-xs text-[#6B655D]">
            <span>{t.search.keyHint}</span>
            <button
              type="button"
              onClick={() => go(`/posts?q=${encodeURIComponent(query.trim())}`)}
              className="font-medium text-[#C42026] hover:underline cursor-pointer"
            >
              {t.search.viewAll}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
