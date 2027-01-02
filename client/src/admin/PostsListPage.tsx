import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FilePlus2,
  Filter,
  GripVertical,
  Layers,
  Pencil,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { api, formatDate, postPath, type PostSummary, type Taxonomy } from '../lib/api';
import { getInteractivePageMeta } from './interactivePages';
import { useAdminDialog } from './AdminDialog';

interface PostsListPageProps {
  type: 'post' | 'page';
}

export function PostsListPage({ type }: PostsListPageProps) {
  const { confirmDialog } = useAdminDialog();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const status = searchParams.get('status') || '';
  const category = searchParams.get('category') || '';
  const q = searchParams.get('q') || '';
  const page = Math.max(1, Number(searchParams.get('page') || 1) || 1);

  const [items, setItems] = useState<PostSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [statusCounts, setStatusCounts] = useState({ all: 0, published: 0, draft: 0, archived: 0 });
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [categories, setCategories] = useState<Taxonomy[]>([]);
  const [loading, setLoading] = useState(true);

  // Drag-and-drop state for Pages sequence reordering
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);
  const [orderNotice, setOrderNotice] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  const base = type === 'page' ? '/admin/pages' : '/admin/posts';
  const label = type === 'page' ? 'Pages' : 'Posts';
  const currentListUrl = `${location.pathname}${location.search}`;
  const hasActiveFilters = Boolean(status || category || q.trim());
  const canReorder = type === 'page' && !hasActiveFilters && totalPages === 1 && items.length > 1;

  const updateQuery = (updates: Record<string, string | number | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '' || (k === 'page' && Number(v) <= 1)) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    }
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    try {
      sessionStorage.setItem(`admin_list_return_${type}`, currentListUrl);
    } catch {
      // ignore storage errors
    }
  }, [type, currentListUrl]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminPosts({
        type,
        status: status || undefined,
        category: category || undefined,
        q: q.trim() || undefined,
        page,
        limit: type === 'page' ? 50 : 10,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      if (res.statusCounts) setStatusCounts(res.statusCounts);
      if (res.categoryCounts) setCategoryCounts(res.categoryCounts);
      if (page > res.totalPages && res.totalPages >= 1) {
        updateQuery({ page: res.totalPages });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (type === 'post') {
      api.getAdminCategories().then((r) => setCategories(r.items)).catch(() => {});
    }
  }, [type]);

  useEffect(() => {
    load();
  }, [type, status, category, q, page]);

  const toggleFeatured = async (item: PostSummary) => {
    await api.updateAdminPost(item.id, { is_featured: !item.is_featured });
    load();
  };

  const handleDelete = async (item: PostSummary) => {
    const ok = await confirmDialog({
      title: `Delete ${type === 'page' ? 'Page' : 'Post'}`,
      message: `Delete "${item.title}"?`,
      detail: 'This permanently removes this entry and cannot be undone.',
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    await api.deleteAdminPost(item.id);
    load();
  };

  const persistPageOrder = async (nextItems: PostSummary[]) => {
    const prev = items;
    setItems(nextItems.map((it, idx) => ({ ...it, sort_order: idx + 1 })));
    setSavingOrder(true);
    setOrderNotice('');
    try {
      await api.reorderAdminPages(nextItems.map((it) => it.id));
      setOrderNotice('Page sequence saved — Association menu & sidebar updated.');
    } catch (err) {
      setItems(prev);
      setOrderNotice(err instanceof Error ? err.message : 'Failed to save page sequence');
    } finally {
      setSavingOrder(false);
    }
  };

  const movePage = (fromIndex: number, toIndex: number) => {
    if (!canReorder || fromIndex === toIndex || toIndex < 0 || toIndex >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    persistPageOrder(next);
  };

  const handleDropOnRow = (targetId: number) => {
    if (!canReorder || draggedId === null || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = items.findIndex((it) => it.id === draggedId);
    const toIdx = items.findIndex((it) => it.id === targetId);
    setDraggedId(null);
    setDragOverId(null);
    if (fromIdx !== -1 && toIdx !== -1) {
      movePage(fromIdx, toIdx);
    }
  };

  const visibleCategories = categories.filter(
    (c) => (categoryCounts[c.slug] ?? c.post_count ?? 0) > 0 || category === c.slug
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">{label}</h1>
          <p className="mt-1 text-sm text-[#6B655D] tabular-nums">
            {total} {hasActiveFilters ? 'matching' : 'total'} {label.toLowerCase()}
            {type === 'page' && (
              <span className="ml-2 text-xs text-[#8A8379]">
                · Drag rows by the grip handle to arrange the live Association menu order
              </span>
            )}
          </p>
        </div>
        <Link
          to={`${base}/new`}
          state={{ returnTo: currentListUrl }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D]"
        >
          <FilePlus2 className="h-4 w-4" />
          New {type === 'page' ? 'Page' : 'Post'}
        </Link>
      </div>

      {/* Top Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { val: '', label: 'All', count: statusCounts.all },
            { val: 'published', label: 'Published', count: statusCounts.published },
            { val: 'draft', label: 'Drafts', count: statusCounts.draft },
            { val: 'archived', label: 'Archived', count: statusCounts.archived },
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => updateQuery({ status: tab.val || null, page: null })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer tabular-nums transition-colors ${
                status === tab.val
                  ? 'bg-[#181715] text-white'
                  : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}

          {type === 'post' && visibleCategories.length > 0 && (
            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => updateQuery({ category: e.target.value || null, page: null })}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer focus:outline-none ${
                category
                  ? 'border-[#C42026] bg-[#FDF2F2] text-[#C42026]'
                  : 'border-[#E2DCD2] bg-white text-[#3A3733] hover:border-[#181715]'
              }`}
            >
              <option value="">All Categories</option>
              {visibleCategories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name} ({categoryCounts[c.slug] ?? c.post_count ?? 0})
                </option>
              ))}
              {(categoryCounts.__none__ ?? 0) > 0 && (
                <option value="__none__">No Category ({categoryCounts.__none__})</option>
              )}
            </select>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => updateQuery({ status: null, category: null, q: null, page: null })}
              className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#5E5952] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Clear Filters
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
          {totalPages > 1 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateQuery({ page: page - 1 })}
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
                onClick={() => updateQuery({ page: page + 1 })}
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
              onChange={(e) => updateQuery({ q: e.target.value || null, page: null })}
              placeholder={`Search ${label.toLowerCase()}...`}
              className="w-full rounded-xl border border-[#DDD7CE] bg-white py-2 pr-8 pl-9 text-sm focus:border-[#C42026] focus:outline-none"
            />
            {q && (
              <button
                type="button"
                onClick={() => updateQuery({ q: null, page: null })}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#8A8379] hover:text-[#181715] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {type === 'page' && (orderNotice || (hasActiveFilters && items.length > 0)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E1D9] bg-[#FAF8F5] px-4 py-2.5 text-xs">
          {orderNotice ? (
            <span className="font-medium text-emerald-700">{orderNotice}</span>
          ) : (
            <span className="text-[#6B655D]">
              Clear active filters to drag-and-drop reorder the live page sequence.
            </span>
          )}
          {savingOrder && <span className="text-[#8A8379]">Saving order...</span>}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EFEBE4] bg-[#FAF8F5] text-xs uppercase text-[#6B655D]">
              <tr>
                {type === 'post' ? (
                  <th className="w-10 px-4 py-3 text-center">Pin</th>
                ) : (
                  <th className="w-28 px-4 py-3">Order</th>
                )}
                <th className="px-4 py-3">Title</th>
                {type === 'post' ? (
                  <th className="px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <Filter className={`h-3.5 w-3.5 shrink-0 ${category ? 'text-[#C42026]' : 'text-[#8A8379]'}`} />
                      <select
                        aria-label="Filter table by category"
                        value={category}
                        onChange={(e) => updateQuery({ category: e.target.value || null, page: null })}
                        className={`rounded-lg border px-2 py-1 text-xs font-semibold normal-case cursor-pointer focus:outline-none ${
                          category
                            ? 'border-[#C42026] bg-[#FDF2F2] text-[#C42026]'
                            : 'border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
                        }`}
                      >
                        <option value="">Categories: All</option>
                        {visibleCategories.map((c) => (
                          <option key={c.id} value={c.slug}>
                            {c.name} ({categoryCounts[c.slug] ?? c.post_count ?? 0})
                          </option>
                        ))}
                        {(categoryCounts.__none__ ?? 0) > 0 && (
                          <option value="__none__">No Category ({categoryCounts.__none__})</option>
                        )}
                      </select>
                    </div>
                  </th>
                ) : (
                  <th className="px-4 py-3">Layout</th>
                )}
                <th className="px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <Filter className={`h-3.5 w-3.5 shrink-0 ${status ? 'text-[#C42026]' : 'text-[#8A8379]'}`} />
                    <select
                      aria-label="Filter table by status"
                      value={status}
                      onChange={(e) => updateQuery({ status: e.target.value || null, page: null })}
                      className={`rounded-lg border px-2 py-1 text-xs font-semibold normal-case cursor-pointer focus:outline-none ${
                        status
                          ? 'border-[#C42026] bg-[#FDF2F2] text-[#C42026]'
                          : 'border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
                      }`}
                    >
                      <option value="">Status: All ({statusCounts.all})</option>
                      <option value="published">Published ({statusCounts.published})</option>
                      <option value="draft">Draft ({statusCounts.draft})</option>
                      <option value="archived">Archived ({statusCounts.archived})</option>
                    </select>
                  </div>
                </th>
                <th className="px-4 py-3">Published</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE5]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#7B746B]">
                    Loading...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#7B746B]">
                    No {label.toLowerCase()} match your filters.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const publicHref =
                    type === 'page' ? `/page/${encodeURIComponent(item.slug)}` : postPath(item);
                  const interactiveMeta = type === 'page' ? getInteractivePageMeta(item.slug) : null;
                  const isDragged = draggedId === item.id;
                  const isDragOver = dragOverId === item.id && draggedId !== item.id;

                  return (
                    <tr
                      key={item.id}
                      draggable={canReorder}
                      onDragStart={(e) => {
                        if (!canReorder) return;
                        setDraggedId(item.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', String(item.id));
                      }}
                      onDragOver={(e) => {
                        if (!canReorder) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverId !== item.id) setDragOverId(item.id);
                      }}
                      onDragLeave={() => {
                        if (dragOverId === item.id) setDragOverId(null);
                      }}
                      onDrop={(e) => {
                        if (!canReorder) return;
                        e.preventDefault();
                        handleDropOnRow(item.id);
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverId(null);
                      }}
                      className={`transition-colors ${
                        isDragged
                          ? 'opacity-45 bg-[#FAF8F5]'
                          : isDragOver
                            ? 'bg-[#FDF2F2] ring-2 ring-inset ring-[#C42026]/50'
                            : 'hover:bg-[#FAF8F5]'
                      }`}
                    >
                      {type === 'post' ? (
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => toggleFeatured(item)}
                            title={item.is_featured ? 'Unpin from Homepage Hero' : 'Pin to Homepage Hero'}
                            className={`p-1 cursor-pointer ${
                              item.is_featured ? 'text-amber-500' : 'text-[#CFC8BE] hover:text-amber-500'
                            }`}
                          >
                            <Star className={`h-4 w-4 ${item.is_featured ? 'fill-current' : ''}`} />
                          </button>
                        </td>
                      ) : (
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span
                              title={canReorder ? 'Drag to reorder page' : 'Clear filters to reorder'}
                              className={`inline-flex items-center rounded p-1 ${
                                canReorder
                                  ? 'cursor-grab active:cursor-grabbing text-[#8A8379] hover:bg-[#EFEBE4] hover:text-[#181715]'
                                  : 'text-[#D6D0C7]'
                              }`}
                            >
                              <GripVertical className="h-4 w-4" />
                            </span>
                            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#F3EFE9] px-1.5 text-xs font-semibold text-[#3A3733] tabular-nums">
                              {idx + 1}
                            </span>
                            {canReorder && (
                              <div className="flex flex-col">
                                <button
                                  type="button"
                                  disabled={idx === 0 || savingOrder}
                                  onClick={() => movePage(idx, idx - 1)}
                                  aria-label={`Move ${item.title} up`}
                                  className="text-[#8A8379] hover:text-[#181715] disabled:opacity-25 cursor-pointer disabled:cursor-default"
                                >
                                  <ChevronUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === items.length - 1 || savingOrder}
                                  onClick={() => movePage(idx, idx + 1)}
                                  aria-label={`Move ${item.title} down`}
                                  className="text-[#8A8379] hover:text-[#181715] disabled:opacity-25 cursor-pointer disabled:cursor-default"
                                >
                                  <ChevronDown className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      )}

                      <td className="px-4 py-3">
                        <Link
                          to={`${base}/${item.id}/edit`}
                          state={{ returnTo: currentListUrl }}
                          className="font-medium text-[#181715] hover:text-[#C42026] line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        <div className="text-xs text-[#8A8379] truncate max-w-xl">
                          {type === 'page' ? `/page/${item.slug}` : `/${item.slug}`}
                        </div>
                      </td>

                      {type === 'post' ? (
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {item.categories.map((c) => {
                              const isActiveCat = category === c.slug;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() =>
                                    updateQuery({ category: isActiveCat ? null : c.slug, page: null })
                                  }
                                  title={isActiveCat ? 'Clear category filter' : `Filter by ${c.name}`}
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                                    isActiveCat
                                      ? 'bg-[#C42026] text-white'
                                      : 'bg-[#F3EFE9] text-[#5E5952] hover:bg-[#E7E0D6] hover:text-[#181715]'
                                  }`}
                                >
                                  {c.name}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      ) : (
                        <td className="whitespace-nowrap px-4 py-3">
                          {interactiveMeta ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#C42026] ring-1 ring-[#F4DADA]">
                                <Layers className="h-3 w-3" />
                                Interactive App Page
                              </span>
                              {interactiveMeta.manageTo && (
                                <Link
                                  to={interactiveMeta.manageTo}
                                  className="text-xs font-medium text-[#5E5952] underline decoration-[#CFC8BE] hover:text-[#C42026]"
                                >
                                  {interactiveMeta.manageLabel}
                                </Link>
                              )}
                            </div>
                          ) : (
                            <span className="rounded-full bg-[#F3EFE9] px-2.5 py-0.5 text-[11px] font-medium text-[#5E5952]">
                              Custom Rich Text
                            </span>
                          )}
                        </td>
                      )}

                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuery({ status: status === item.status ? null : item.status, page: null })
                          }
                          title={
                            status === item.status
                              ? 'Clear status filter'
                              : `Filter by status: ${item.status}`
                          }
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                            item.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : item.status === 'draft'
                                ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          } ${status === item.status ? 'ring-1 ring-[#C42026]' : ''}`}
                        >
                          {item.status}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-[#5E5952] tabular-nums">
                        {formatDate(item.published_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {item.status === 'published' && (
                            <Link
                              to={publicHref}
                              target="_blank"
                              title="View live"
                              className="rounded-lg p-1.5 text-[#6B655D] hover:bg-[#EFECE6] hover:text-[#181715]"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          )}
                          <Link
                            to={`${base}/${item.id}/edit`}
                            state={{ returnTo: currentListUrl }}
                            title={interactiveMeta ? 'Edit page settings' : 'Edit'}
                            className="rounded-lg p-1.5 text-[#6B655D] hover:bg-[#EFECE6] hover:text-[#181715]"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            title="Delete"
                            className="rounded-lg p-1.5 text-[#6B655D] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
