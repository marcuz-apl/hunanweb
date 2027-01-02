import { useEffect, useRef, useState } from 'react';
import { Check, Copy, FileText, Film, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react';
import { api, formatBytes, formatDate, type AuthUser, type MediaItem } from '../lib/api';
import { useAdminDialog } from './AdminDialog';

export function MediaLibraryPage({ user }: { user?: AuthUser }) {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAlt, setEditAlt] = useState('');
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminMedia({ kind: kind || undefined, q: q.trim() || undefined, page, limit: 12 });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [kind, q, page]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      await api.uploadMedia(files);
      setPage(1);
      await load();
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

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await api.syncMedia();
      await load();
      await alertDialog({
        title: 'Media Sync Complete',
        message: `Synced ${res.synced} file${res.synced === 1 ? '' : 's'} from ./media/images/ and ./media/video/.`,
        tone: 'success',
      });
    } finally {
      setSyncing(false);
    }
  };

  const openDetail = (item: MediaItem) => {
    setSelected(item);
    setEditTitle(item.title);
    setEditAlt(item.alt_text);
    setCopied(false);
  };

  const canModifySelected =
    !selected ||
    user?.role !== 'eventmgr' ||
    Number(selected.uploaded_by) === Number(user.id);

  const saveDetail = async () => {
    if (!selected || !canModifySelected) return;
    const res = await api.updateMedia(selected.id, { title: editTitle, alt_text: editAlt });
    setSelected(res.item);
    setItems((prev) => prev.map((i) => (i.id === res.item.id ? res.item : i)));
  };

  const deleteSelected = async () => {
    if (!selected || !canModifySelected) return;
    const ok = await confirmDialog({
      title: 'Delete Media File',
      message: `Permanently delete "${selected.filename}"?`,
      detail: 'This deletes the file from both disk (./media/) and the database and cannot be undone.',
      confirmLabel: 'Delete File',
    });
    if (!ok) return;
    await api.deleteMedia(selected.id);
    setSelected(null);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Media Library</h1>
          <p className="mt-1 text-sm text-[#6B655D] tabular-nums">
            {total} files stored in <code>./media/images/</code> and <code>./media/video/</code>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-white px-4 py-2.5 text-sm font-medium text-[#181715] hover:border-[#181715] cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            Sync Folder
          </button>
          <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            {uploading ? 'Uploading...' : 'Upload Files'}
          </button>
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging ? 'border-[#C42026] bg-[#C42026]/5' : 'border-[#DCD6CC] bg-white'
        }`}
      >
        <p className="text-sm text-[#5E5952]">
          Drag and drop images, videos, or PDFs here — images save to <code>media/images/YYYY/MM/</code> and videos save to <code>media/video/YYYY/MM/</code>.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {[
            { val: '', label: 'All' },
            { val: 'image', label: 'Images' },
            { val: 'video', label: 'Videos' },
            { val: 'document', label: 'Documents' },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => {
                setKind(t.val);
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                kind === t.val
                  ? 'bg-[#181715] text-white'
                  : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
          {totalPages > 1 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:border-[#181715]"
              >
                Prev
              </button>
              <span className="whitespace-nowrap text-xs text-[#5E5952] tabular-nums">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:border-[#181715]"
              >
                Next
              </button>
            </div>
          )}

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search media..."
              className="w-full rounded-xl border border-[#DDD7CE] bg-white py-2 pr-8 pl-9 text-sm focus:border-[#C42026] focus:outline-none"
            />
            {q && (
              <button
                type="button"
                onClick={() => {
                  setQ('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#8A8379] hover:text-[#181715] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="aspect-square animate-pulse rounded-xl bg-[#EAE6DF]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openDetail(item)}
              className="group overflow-hidden rounded-xl border border-[#E5E0D8] bg-white text-left hover:border-[#C42026] transition-colors cursor-pointer"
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
                  <div className="flex h-full w-full items-center justify-center text-[#5E5952]">
                    <FileText className="h-7 w-7" />
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <div className="truncate text-xs font-medium text-[#181715]">{item.title || item.filename}</div>
                <div className="mt-0.5 text-[11px] text-[#7B746B] tabular-nums">{formatBytes(item.size_bytes)}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onClick={() => setSelected(null)}>
          <div
            className="grid w-full max-w-3xl overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white md:grid-cols-12 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-center bg-[#141312] p-4 md:col-span-7">
              {selected.media_kind === 'image' ? (
                <img src={selected.file_path} alt={selected.alt_text} className="max-h-[60vh] rounded-lg object-contain" />
              ) : selected.media_kind === 'video' ? (
                <video src={selected.file_path} poster={selected.poster_path || undefined} controls className="max-h-[60vh] w-full rounded-lg" />
              ) : (
                <div className="text-center text-white">
                  <FileText className="mx-auto h-12 w-12 opacity-60" />
                  <a href={selected.file_path} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm underline">
                    Open Document
                  </a>
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between p-5 md:col-span-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <h3 className="font-editorial text-lg font-semibold">Media Details</h3>
                  <button type="button" onClick={() => setSelected(null)} className="p-1 hover:bg-[#F6F5F2] rounded cursor-pointer">
                    <X className="h-4.5 w-4.5" />
                  </button>
                </div>

                <div className="text-xs text-[#6B655D] space-y-1 tabular-nums">
                  <div>File: {selected.filename}</div>
                  <div>Type: {selected.mime_type}</div>
                  <div>Size: {formatBytes(selected.size_bytes)}</div>
                  <div>Date: {formatDate(selected.uploaded_at)}</div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Local URL</label>
                  <div className="mt-1 flex gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={selected.file_path}
                      className="w-full rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(selected.file_path);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                      className="rounded-lg border border-[#DDD7CE] px-2.5 py-1.5 hover:bg-[#FAF8F5] cursor-pointer"
                      aria-label="Copy URL"
                    >
                      {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Title</label>
                  <input
                    type="text"
                    value={editTitle}
                    disabled={!canModifySelected}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DDD7CE] px-3 py-1.5 text-sm disabled:bg-[#FAF8F5] disabled:text-[#7B746B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Alt Text</label>
                  <input
                    type="text"
                    value={editAlt}
                    disabled={!canModifySelected}
                    onChange={(e) => setEditAlt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DDD7CE] px-3 py-1.5 text-sm disabled:bg-[#FAF8F5] disabled:text-[#7B746B]"
                  />
                </div>
                {selected.uploaded_by_username && (
                  <div className="text-[11px] text-[#7B746B]">
                    Uploaded by: <strong className="text-[#181715]">{selected.uploaded_by_username}</strong>
                  </div>
                )}
                {!canModifySelected && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                    Event Managers can view all media, but can only rename or delete files they uploaded themselves.
                  </div>
                )}
              </div>

              {canModifySelected && (
              <div className="mt-6 flex items-center justify-between border-t border-[#EFEBE4] pt-4">
                <button
                  type="button"
                  onClick={deleteSelected}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-800 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete File
                </button>
                <button
                  type="button"
                  onClick={saveDetail}
                  className="rounded-xl bg-[#181715] px-4 py-2 text-xs font-medium text-white hover:bg-[#C42026] cursor-pointer"
                >
                  Save Metadata
                </button>
              </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
