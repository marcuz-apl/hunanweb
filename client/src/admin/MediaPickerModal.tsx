import { useEffect, useRef, useState } from 'react';
import { Film, FileText, Search, Upload, X } from 'lucide-react';
import { api, formatBytes, type MediaItem } from '../lib/api';
import { useAdminDialog } from './AdminDialog';

interface MediaPickerModalProps {
  open: boolean;
  kind?: 'image' | 'video' | 'all';
  onClose: () => void;
  onSelect: (item: MediaItem) => void;
}

export function MediaPickerModal({ open, kind = 'all', onClose, onSelect }: MediaPickerModalProps) {
  const { alertDialog } = useAdminDialog();
  const [filter, setFilter] = useState<string>(kind === 'all' ? '' : kind);
  const [q, setQ] = useState('');
  const [items, setItems] = useState<MediaItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFilter(kind === 'all' ? '' : kind);
    setPage(1);
  }, [kind, open]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminMedia({ kind: filter || undefined, q: q.trim() || undefined, page, limit: 24 });
      setItems(res.items);
      setTotalPages(res.totalPages);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    load();
  }, [open, filter, q, page]);

  if (!open) return null;

  const onUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const res = await api.uploadMedia(files);
      if (res.items[0]) {
        onSelect(res.items[0]);
        onClose();
      } else {
        load();
      }
    } catch (err) {
      await alertDialog({
        title: 'Upload Failed',
        message: err instanceof Error ? err.message : 'Upload failed',
        tone: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs" onClick={onClose}>
      <div
        className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EFEBE4] px-5 py-4">
          <h2 className="font-editorial text-xl font-semibold text-[#181715]">Select or Upload Media</h2>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => onUpload(e.target.files)}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#9E181D] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Uploading...' : 'Upload New'}
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-[#F6F5F2] cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-[#EFEBE4] bg-[#FAF8F5] px-5 py-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search filename or title..."
              className="w-full rounded-lg border border-[#DDD7CE] bg-white py-1.5 pr-3 pl-9 text-sm focus:border-[#C42026] focus:outline-none"
            />
          </div>
          {kind === 'all' && (
            <div className="flex gap-1">
              {[
                { val: '', label: 'All' },
                { val: 'image', label: 'Images' },
                { val: 'video', label: 'Videos' },
                { val: 'document', label: 'Docs' },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => {
                    setFilter(t.val);
                    setPage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    filter === t.val ? 'bg-[#181715] text-white' : 'bg-white border border-[#E5E0D8] text-[#4A4640]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="aspect-square animate-pulse rounded-xl bg-[#EFEBE4]" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#6B655D]">No media files found.</div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] text-left hover:border-[#C42026] transition-colors cursor-pointer"
                >
                  <div className="aspect-square w-full overflow-hidden bg-[#EFEBE4]">
                    {item.media_kind === 'image' ? (
                      <img src={item.file_path} alt={item.alt_text} loading="lazy" className="h-full w-full object-cover" />
                    ) : item.media_kind === 'video' ? (
                      item.poster_path ? (
                        <img src={item.poster_path} alt={item.title} loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#181715] text-white/70">
                          <Film className="h-7 w-7" />
                        </div>
                      )
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#6B655D]">
                        <FileText className="h-7 w-7" />
                      </div>
                    )}
                  </div>
                  <div className="p-2">
                    <div className="truncate text-xs font-medium text-[#181715]">{item.title || item.filename}</div>
                    <div className="text-[11px] text-[#7B746B] tabular-nums">{formatBytes(item.size_bytes)}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#EFEBE4] px-5 py-3 text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-[#DDD7CE] px-3 py-1.5 disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="tabular-nums text-[#5E5952]">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[#DDD7CE] px-3 py-1.5 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
