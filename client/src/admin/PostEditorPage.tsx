import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, ChevronDown, ExternalLink, Image as ImageIcon, Layers, Save, Trash2 } from 'lucide-react';
import { api, postPath, type Taxonomy } from '../lib/api';
import { TipTapEditor } from './TipTapEditor';
import { MediaPickerModal } from './MediaPickerModal';
import { getInteractivePageMeta } from './interactivePages';

interface PostEditorPageProps {
  type: 'post' | 'page';
}

function toDateTimeLocal(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function PostEditorPage({ type }: PostEditorPageProps) {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const listBase = type === 'page' ? '/admin/pages' : '/admin/posts';
  const returnTo =
    (location.state as { returnTo?: string } | null)?.returnTo ||
    (() => {
      try {
        return sessionStorage.getItem(`admin_list_return_${type}`) || listBase;
      } catch {
        return listBase;
      }
    })();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [status, setStatus] = useState<'published' | 'draft' | 'archived'>('published');
  const [publishedLocal, setPublishedLocal] = useState(() => toDateTimeLocal(new Date().toISOString()));
  const [featuredImage, setFeaturedImage] = useState('');
  const [authorName, setAuthorName] = useState('Western Canada Hunan Association');
  const [isFeatured, setIsFeatured] = useState(false);
  const [selectedCats, setSelectedCats] = useState<number[]>([]);
  const [selectedTags, setSelectedTags] = useState<number[]>([]);

  const [allCats, setAllCats] = useState<Taxonomy[]>([]);
  const [allTags, setAllTags] = useState<Taxonomy[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showLegacyHtml, setShowLegacyHtml] = useState(false);

  const interactivePageMeta = type === 'page' && isEdit ? getInteractivePageMeta(slug) : null;

  useEffect(() => {
    Promise.all([api.getAdminCategories(), api.getAdminTags()])
      .then(([cRes, tRes]) => {
        setAllCats(cRes.items);
        setAllTags(tRes.items);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getAdminPost(id)
      .then(({ post }) => {
        setTitle(post.title);
        setSlug(post.slug);
        setExcerpt(post.excerpt);
        setContentHtml(post.content_html);
        setStatus(post.status);
        setPublishedLocal(toDateTimeLocal(post.published_at));
        setFeaturedImage(post.featured_image);
        setAuthorName(post.author_name);
        setIsFeatured(post.is_featured);
        setSelectedCats(post.categories.map((c) => c.id));
        setSelectedTags(post.tags.map((t) => t.id));
      })
      .finally(() => setLoading(false));
  }, [id]);

  const toggleId = (list: number[], val: number) =>
    list.includes(val) ? list.filter((x) => x !== val) : [...list, val];

  const persistPost = async (returnAfterSave: boolean) => {
    if (!title.trim()) {
      alert('Title is required');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const publishedAt = publishedLocal ? new Date(publishedLocal).toISOString() : new Date().toISOString();
      const payload = {
        type,
        title: title.trim(),
        slug: slug.trim() || undefined,
        excerpt: excerpt.trim(),
        content_html: contentHtml,
        status,
        published_at: publishedAt,
        featured_image: featuredImage.trim(),
        author_name: authorName.trim() || 'Western Canada Hunan Association',
        is_featured: isFeatured,
        category_ids: selectedCats,
        tag_ids: selectedTags,
      };
      if (isEdit && id) {
        const res = await api.updateAdminPost(id, payload);
        setSlug(res.post.slug);
        if (returnAfterSave) {
          navigate(returnTo);
          return;
        }
        setMessage('Saved changes.');
      } else {
        const res = await api.createAdminPost(payload);
        if (returnAfterSave) {
          navigate(returnTo);
          return;
        }
        navigate(`${listBase}/${res.post.id}/edit`, { replace: true, state: { returnTo } });
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistPost(true);
  };

  const handleDelete = async () => {
    if (!id || !confirm(`Delete "${title}" permanently?`)) return;
    await api.deleteAdminPost(id);
    navigate(returnTo);
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-[#6B655D]">Loading editor...</div>;
  }

  const liveHref =
    isEdit && id
      ? type === 'page'
        ? `/page/${encodeURIComponent(slug)}`
        : postPath({ id: Number(id), slug })
      : null;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to={returnTo}
            className="rounded-xl border border-[#DDD7CE] bg-white p-2 text-[#4A4640] hover:border-[#181715]"
            aria-label="Back to list"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-editorial text-2xl font-semibold text-[#181715]">
              {isEdit ? `Edit ${type === 'page' ? 'Page' : 'Post'}` : `New ${type === 'page' ? 'Page' : 'Post'}`}
            </h1>
            {message && <div className="text-xs font-medium text-emerald-700">{message}</div>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {liveHref && status === 'published' && (
            <Link
              to={liveHref}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-2 text-sm font-medium text-[#3A3733] hover:border-[#181715]"
            >
              View Live
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          {isEdit && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => persistPost(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-4 py-2 text-sm font-medium text-[#181715] hover:border-[#181715] disabled:opacity-60 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            Save
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-5 py-2 text-sm font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save & Return'}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Writing Column */}
        <div className="space-y-4 lg:col-span-8">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (English or 中文)..."
            className="w-full rounded-2xl border border-[#DDD7CE] bg-white px-5 py-3.5 font-editorial text-2xl font-semibold text-[#181715] placeholder:text-[#A39C92] focus:border-[#C42026] focus:outline-none"
          />

          {interactivePageMeta ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E5D7C6] bg-[#FAF6F0] p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F2] text-[#C42026] ring-1 ring-[#F4DADA]">
                    <Layers className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                      Modern Interactive Association Page ({interactivePageMeta.label})
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-[#5E5952]">
                      {interactivePageMeta.description}
                    </p>
                    <p className="mt-2 text-xs text-[#6B655D]">
                      This page uses a bespoke interactive layout rather than the archived 2017–2021 WordPress HTML.
                      Changes here update its <strong>Title</strong>, <strong>Status</strong>, <strong>URL Slug</strong>,
                      and <strong>Excerpt</strong>; drag-and-drop on the <strong>Pages</strong> table controls its
                      menu sequence.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {liveHref && (
                    <Link
                      to={liveHref}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#181715] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C42026] transition-colors"
                    >
                      Open Live Interactive Page
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  {interactivePageMeta.manageTo && (
                    <Link
                      to={interactivePageMeta.manageTo}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C42026] bg-white px-4 py-2 text-xs font-semibold text-[#C42026] hover:bg-[#FDF2F2] transition-colors"
                    >
                      {interactivePageMeta.manageLabel} →
                    </Link>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E0D8] bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowLegacyHtml((v) => !v)}
                  className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-semibold text-[#5E5952] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <span>Archived Legacy WordPress HTML (Reference Only — Not Rendered on Live Page)</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${showLegacyHtml ? 'rotate-180' : ''}`}
                  />
                </button>
                {showLegacyHtml && (
                  <div className="border-t border-[#EFEBE4] p-4">
                    <TipTapEditor value={contentHtml} onChange={setContentHtml} />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <TipTapEditor value={contentHtml} onChange={setContentHtml} />
          )}

          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-5">
            <label className="block text-xs font-semibold text-[#4A4640]">Excerpt (optional)</label>
            <textarea
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              rows={3}
              placeholder="Short summary shown on story cards (auto-generated if left blank)..."
              className="mt-2 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Right Inspector Sidebar */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#181715]">Publishing</h2>

            <div>
              <label className="block text-xs font-medium text-[#5E5952]">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'published' | 'draft' | 'archived')}
                className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5952]">Publish Date &amp; Time</label>
              <input
                type="datetime-local"
                value={publishedLocal}
                onChange={(e) => setPublishedLocal(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5952]">URL Slug</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="auto-generated-from-title"
                className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E5952]">Author</label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm"
              />
            </div>

            {type === 'post' && (
              <label className="flex items-center gap-2.5 pt-1 text-sm text-[#2E2B28] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#C42026]"
                />
                Pin as Homepage Featured Story
              </label>
            )}
          </div>

          {/* Featured Image */}
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#181715]">Featured Cover Image</h2>
            {featuredImage ? (
              <div className="space-y-2">
                <img
                  src={featuredImage}
                  alt="Cover preview"
                  className="aspect-[16/10] w-full rounded-xl object-cover border border-[#E5E0D8]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="flex-1 rounded-xl border border-[#DDD7CE] py-1.5 text-xs font-medium hover:border-[#181715] cursor-pointer"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeaturedImage('')}
                    className="rounded-xl border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#D2C9BC] bg-[#FAF8F5] py-6 text-xs font-medium text-[#5E5952] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
              >
                <ImageIcon className="h-4 w-4" />
                Choose from Media Library
              </button>
            )}
          </div>

          {/* Categories & Tags */}
          {type === 'post' && (
            <div className="rounded-2xl border border-[#E5E0D8] bg-white p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-[#181715]">Categories</h2>
                <div className="mt-2.5 space-y-1.5">
                  {allCats.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-sm text-[#3A3733] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedCats.includes(c.id)}
                        onChange={() => setSelectedCats((prev) => toggleId(prev, c.id))}
                        className="h-4 w-4 accent-[#C42026]"
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#EFEBE4] pt-4">
                <h2 className="text-sm font-semibold text-[#181715]">Tags</h2>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {allTags.map((t) => {
                    const active = selectedTags.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTags((prev) => toggleId(prev, t.id))}
                        className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-[#C42026] text-white'
                            : 'border border-[#E2DCD2] bg-[#FAF8F5] text-[#4A4640]'
                        }`}
                      >
                        #{t.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <MediaPickerModal
        open={pickerOpen}
        kind="image"
        onClose={() => setPickerOpen(false)}
        onSelect={(item) => setFeaturedImage(item.file_path)}
      />
    </form>
  );
}
