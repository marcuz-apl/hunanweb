import { useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { api, formatDate, type CommentItem, type Taxonomy } from '../lib/api';
import { useAdminDialog } from './AdminDialog';

export function TaxonomiesPage() {
  const { confirmDialog } = useAdminDialog();
  const [tab, setTab] = useState<'categories' | 'tags' | 'comments'>('categories');
  const [categories, setCategories] = useState<Taxonomy[]>([]);
  const [tags, setTags] = useState<Taxonomy[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newTagName, setNewTagName] = useState('');

  const loadAll = async () => {
    const [c, t, cm] = await Promise.all([
      api.getAdminCategories(),
      api.getAdminTags(),
      api.getAdminComments(),
    ]);
    setCategories(c.items);
    setTags(t.items);
    setComments(cm.items);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await api.createCategory({ name: newCatName.trim(), description: newCatDesc.trim() });
    setNewCatName('');
    setNewCatDesc('');
    loadAll();
  };

  const addTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    await api.createTag({ name: newTagName.trim() });
    setNewTagName('');
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Categories, Tags &amp; Comments</h1>
        <p className="mt-1 text-sm text-[#6B655D]">Organize community stories and moderate archived comments.</p>
      </div>

      <div className="flex gap-2">
        {[
          { id: 'categories', label: `Categories (${categories.length})` },
          { id: 'tags', label: `Tags (${tags.length})` },
          { id: 'comments', label: `Comments (${comments.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as 'categories' | 'tags' | 'comments')}
            className={`rounded-full px-4 py-2 text-xs font-medium cursor-pointer ${
              tab === item.id
                ? 'bg-[#181715] text-white'
                : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'categories' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={addCategory} className="rounded-2xl border border-[#E5E0D8] bg-white p-5 space-y-3 lg:col-span-4 self-start">
            <h2 className="text-sm font-semibold text-[#181715]">Add Category</h2>
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Category name"
              className="w-full rounded-xl border border-[#DDD7CE] px-3.5 py-2 text-sm"
            />
            <textarea
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              rows={2}
              placeholder="Short description (optional)"
              className="w-full rounded-xl border border-[#DDD7CE] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E181D] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create Category
            </button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white lg:col-span-8">
            <div className="divide-y divide-[#F0ECE5]">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div>
                    <div className="font-medium text-sm text-[#181715]">
                      {cat.name}{' '}
                      <span className="ml-1 text-xs text-[#7B746B] tabular-nums">({cat.post_count} posts)</span>
                    </div>
                    <div className="text-xs text-[#8A8379]">/{cat.slug}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmDialog({
                        title: 'Delete Category',
                        message: `Delete category "${cat.name}"?`,
                        detail: 'Posts assigned to this category will keep their content without this category tag.',
                        confirmLabel: 'Delete Category',
                      });
                      if (!ok) return;
                      await api.deleteCategory(cat.id);
                      loadAll();
                    }}
                    className="rounded-lg p-1.5 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'tags' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={addTag} className="rounded-2xl border border-[#E5E0D8] bg-white p-5 space-y-3 lg:col-span-4 self-start">
            <h2 className="text-sm font-semibold text-[#181715]">Add Tag</h2>
            <input
              type="text"
              required
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="Tag name"
              className="w-full rounded-xl border border-[#DDD7CE] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E181D] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create Tag
            </button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white lg:col-span-8">
            <div className="divide-y divide-[#F0ECE5]">
              {tags.map((tag) => (
                <div key={tag.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div>
                    <div className="font-medium text-sm text-[#181715]">
                      #{tag.name}{' '}
                      <span className="ml-1 text-xs text-[#7B746B] tabular-nums">({tag.post_count} posts)</span>
                    </div>
                    <div className="text-xs text-[#8A8379]">/{tag.slug}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmDialog({
                        title: 'Delete Tag',
                        message: `Delete tag "#${tag.name}"?`,
                        detail: 'This removes the tag from all tagged posts.',
                        confirmLabel: 'Delete Tag',
                      });
                      if (!ok) return;
                      await api.deleteTag(tag.id);
                      loadAll();
                    }}
                    className="rounded-lg p-1.5 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'comments' && (
        <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
          <div className="divide-y divide-[#F0ECE5]">
            {comments.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#7B746B]">No comments yet.</div>
            ) : (
              comments.map((cm) => (
                <div key={cm.id} className="flex items-start justify-between gap-4 p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655D]">
                      <span className="font-semibold text-[#181715]">{cm.author_name}</span>
                      <span>on</span>
                      <span className="font-medium text-[#C42026]">{cm.post_title}</span>
                      <span className="tabular-nums">· {formatDate(cm.created_at)}</span>
                      <span className="rounded-full bg-[#F3EFE9] px-2 py-0.5 text-[11px]">{cm.status}</span>
                    </div>
                    <div
                      className="prose prose-sm prose-stone mt-2 max-w-none"
                      dangerouslySetInnerHTML={{ __html: cm.content_html }}
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {cm.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.updateCommentStatus(cm.id, 'approved');
                          loadAll();
                        }}
                        className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                        title="Approve"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirmDialog({
                          title: 'Delete Comment',
                          message: `Delete comment from "${cm.author_name}"?`,
                          detail: 'This permanently deletes this comment and cannot be undone.',
                          confirmLabel: 'Delete Comment',
                        });
                        if (!ok) return;
                        await api.deleteComment(cm.id);
                        loadAll();
                      }}
                      className="rounded-lg p-1.5 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
