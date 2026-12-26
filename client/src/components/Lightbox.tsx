import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface LightboxImage {
  src: string;
  caption?: string;
}

interface LightboxProps {
  images: LightboxImage[];
  index: number | null;
  onChangeIndex: (idx: number | null) => void;
}

export function Lightbox({ images, index, onChangeIndex }: LightboxProps) {
  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChangeIndex(null);
      else if (e.key === 'ArrowRight') onChangeIndex((index + 1) % images.length);
      else if (e.key === 'ArrowLeft') onChangeIndex((index - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, images.length, onChangeIndex]);

  if (index === null || !images[index]) return null;
  const current = images[index];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#100F0E]/95 p-4 backdrop-blur-sm"
      onClick={() => onChangeIndex(null)}
    >
      <div className="absolute top-4 right-4 left-4 flex items-center justify-between text-sm text-[#D6D0C6]">
        <span className="tabular-nums">
          {index + 1} / {images.length}
        </span>
        <button
          type="button"
          onClick={() => onChangeIndex(null)}
          className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition-colors cursor-pointer"
          aria-label="Close lightbox"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((index - 1 + images.length) % images.length);
            }}
            className="absolute left-3 sm:left-6 rounded-full bg-white/10 p-3 text-white hover:bg-white/20 transition-colors cursor-pointer"
            aria-label="Previous image"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((index + 1) % images.length);
            }}
            className="absolute right-3 sm:right-6 rounded-full bg-white/10 p-3 text-white hover:bg-white/20 transition-colors cursor-pointer"
            aria-label="Next image"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}

      <div className="flex max-h-[82vh] max-w-[90vw] flex-col items-center" onClick={(e) => e.stopPropagation()}>
        <img
          src={current.src}
          alt={current.caption || ''}
          className="max-h-[76vh] max-w-full rounded-lg object-contain"
        />
        {current.caption && (
          <p className="mt-3 max-w-2xl text-center text-sm text-[#D6D0C6]">{current.caption}</p>
        )}
      </div>
    </div>
  );
}
