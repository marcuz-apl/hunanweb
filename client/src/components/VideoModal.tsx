import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, X } from 'lucide-react';
import { type MediaItem } from '../lib/api';
import { useI18n } from '../lib/i18n';

interface VideoModalProps {
  video: MediaItem | null;
  onClose: () => void;
}

export function VideoModal({ video, onClose }: VideoModalProps) {
  const { t, fmtDate } = useI18n();
  useEffect(() => {
    if (!video) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [video, onClose]);

  if (!video) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D0C0B]/92 p-3 sm:p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-[94vw] max-w-[1440px] overflow-hidden rounded-2xl border border-white/10 bg-[#181715] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5 sm:px-6">
          <div className="min-w-0">
            <h3 className="font-editorial text-lg font-semibold truncate">
              {video.post_title || video.title}
            </h3>
            {video.post_date && (
              <div className="text-xs text-[#A9A298] tabular-nums">{fmtDate(video.post_date)}</div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {video.post_id && video.post_slug && (
              <Link
                to={`/post/${video.post_id}/${encodeURIComponent(video.post_slug)}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-colors"
              >
                {t.gallery.viewStory}
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition-colors cursor-pointer"
              aria-label="Close video"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
        <div className="flex items-center justify-center bg-black">
          <video
            key={video.file_path}
            src={video.file_path}
            poster={video.poster_path || undefined}
            controls
            autoPlay
            playsInline
            className="max-h-[82vh] w-full object-contain"
          />
        </div>
      </div>
    </div>
  );
}
