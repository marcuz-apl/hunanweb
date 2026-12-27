import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ExternalLink, FilePlus2, Pencil, Search, Star, Trash2 } from 'lucide-react';
import { api, formatDate, postPath, type PostSummary, type Taxonomy } from '../lib/api';

interface PostsListPageProps {
  type: 'post' | 'page';
}

export function PostsListPage({ type }: PostsListPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const status = searchParams.get('status') || '';
  const category = searchParams.get('category') || '';
  const q = searchParams.get('q') || '';
  const page = Math.max(1, Number(searchParams.get('page') || 1) || 1);

  const [items, setItems] = useState<PostSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [categories, setCategories] = useState<Taxonomy[]>([]);
  const [loading, setLoading] = useState(true);

  const base = type === 'page' ? '/admin/pages' : '/admin/posts';
  const label = type === 'page' ? 'Pages' : 'Posts';
  const currentListUrl = `${location.pathname}${location.search}`;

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
        limit: 10,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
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
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    await api.deleteAdminPost(item.id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">{label}</h1>
          <p className="mt-1 text-sm text-[#6B655D] tabular-nums">{total} total {label.toLowerCase()}</p>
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

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { val: '', label: 'All' },
            { val: 'published', label: 'Published' },
            { val: 'draft', label: 'Drafts' },
            { val: 'archived', label: 'Archived' },
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => updateQuery({ status: tab.val || null, page: null })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                status === tab.val
                  ? 'bg-[#181715] text-white'
                  : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
              }`}
            >
              {tab.label}
            </button>
          ))}

          {type === 'post' && categories.length > 0 && (
            <select
              value={category}
              onChange={(e) => updateQuery({ category: e.target.value || null, page: null })}
              className="rounded-full border border-[#E2DCD2] bg-white px-3.5 py-1.5 text-xs text-[#3A3733]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
          <input
            type="text"
            value={q}
            onChange={(e) => updateQuery({ q: e.target.value || null, page: null })}
            placeholder={`Search ${label.toLowerCase()}...`}
            className="w-full rounded-xl border border-[#DDD7CE] bg-white py-2 pr-3 pl-9 text-sm focus:border-[#C42026] focus:outline-none"
          />
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => updateQuery({ page: page - 1 })}
            className="rounded-xl border border-[#DDD7CE] bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:border-[#181715]"
          >
            Previous
          </button>
          <span className="text-xs text-[#5E5952] tabular-nums">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => updateQuery({ page: page + 1 })}
            className="rounded-xl border border-[#DDD7CE] bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:border-[#181715]"
          >
            Next
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EFEBE4] bg-[#FAF8F5] text-xs uppercase text-[#6B655D]">
              <tr>
                {type === 'post' && <th className="w-10 px-4 py-3 text-center">Pin</th>}
                <th className="px-4 py-3">Title</th>
                {type === 'post' && <th className="px-4 py-3">Categories</th>}
                <th className="px-4 py-3">Status</th>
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
                items.map((item) => {
                  const publicHref =
                    type === 'page' ? `/page/${encodeURIComponent(item.slug)}` : postPath(item);
                  return (
                    <tr key={item.id} className="hover:bg-[#FAF8F5]">
                      {type === 'post' && (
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
                      )}
                      <td className="px-4 py-3">
                        <Link
                          to={`${base}/${item.id}/edit`}
                          state={{ returnTo: currentListUrl }}
                          className="font-medium text-[#181715] hover:text-[#C42026] line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        <div className="text-xs text-[#8A8379] truncate max-w-md">/{item.slug}</div>
                      </td>
                      {type === 'post' && (
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {item.categories.map((c) => (
                              <span
                                key={c.id}
                                className="rounded-full bg-[#F3EFE9] px-2 py-0.5 text-[11px] text-[#5E5952]"
                              >
                                {c.name}
                              </span>
                            ))}
                          </div>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            item.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700'
                              : item.status === 'draft'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {item.status}
                        </span>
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
                            title="Edit"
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
