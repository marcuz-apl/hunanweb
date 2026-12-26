import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, Film, HardDrive, ImagePlus, Pencil } from 'lucide-react';
import { api, formatBytes, formatDate, type PostSummary } from '../lib/api';

export function DashboardPage() {
  const [stats, setStats] = useState<{
    publishedPosts: number;
    draftPosts: number;
    pages: number;
    mediaTotal: number;
    imagesTotal: number;
    videosTotal: number;
    categoriesTotal: number;
    commentsTotal: number;
    storageBytes: number;
  } | null>(null);
  const [recent, setRecent] = useState<PostSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getAdminStats()
      .then((res) => {
        setStats(res.stats);
        setRecent(res.recentPosts);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Dashboard</h1>
          <p className="mt-1 text-sm text-[#6B655D]">
            Manage Western Canada Hunan Association posts, pages, media, and settings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/media"
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-white px-4 py-2.5 text-sm font-medium text-[#181715] hover:border-[#181715]"
          >
            <ImagePlus className="h-4 w-4 text-[#C42026]" />
            Upload Media
          </Link>
          <Link
            to="/admin/posts/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D]"
          >
            <FilePlus2 className="h-4 w-4" />
            New Post
          </Link>
        </div>
      </div>

      {loading || !stats ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-[#EAE6DF]" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-5">
            <div className="text-xs font-medium text-[#6B655D]">Published Posts</div>
            <div className="mt-2 text-3xl font-semibold text-[#181715] tabular-nums">{stats.publishedPosts}</div>
            <div className="mt-1 text-xs text-[#7B746B] tabular-nums">
              {stats.draftPosts} drafts · {stats.pages} pages
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-5">
            <div className="text-xs font-medium text-[#6B655D]">Images & Documents</div>
            <div className="mt-2 text-3xl font-semibold text-[#181715] tabular-nums">{stats.imagesTotal}</div>
            <div className="mt-1 text-xs text-[#7B746B] tabular-nums">{stats.mediaTotal} total media files</div>
          </div>

          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#6B655D]">
              <span>Archived Videos</span>
              <Film className="h-4 w-4 text-[#C42026]" />
            </div>
            <div className="mt-2 text-3xl font-semibold text-[#181715] tabular-nums">{stats.videosTotal}</div>
            <div className="mt-1 text-xs text-[#7B746B]">Stored in ./media/video/</div>
          </div>

          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[#6B655D]">
              <span>Local Media Storage</span>
              <HardDrive className="h-4 w-4 text-[#7B746B]" />
            </div>
            <div className="mt-2 text-3xl font-semibold text-[#181715] tabular-nums">
              {formatBytes(stats.storageBytes)}
            </div>
            <div className="mt-1 text-xs text-[#7B746B] tabular-nums">
              {stats.categoriesTotal} categories · {stats.commentsTotal} comments
            </div>
          </div>
        </div>
      )}

      {/* Recent Content */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
        <div className="flex items-center justify-between border-b border-[#EFEBE4] px-6 py-4">
          <h2 className="font-editorial text-lg font-semibold text-[#181715]">Recently Updated Content</h2>
          <Link to="/admin/posts" className="text-xs font-medium text-[#C42026] hover:underline">
            Manage all posts →
          </Link>
        </div>
        <div className="divide-y divide-[#F0ECE5]">
          {recent.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-[#FAF8F5]">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#F3EFE9] px-1.5 py-0.5 text-[11px] font-medium uppercase text-[#5E5952]">
                    {item.type}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      item.status === 'published'
                        ? 'bg-emerald-50 text-emerald-700'
                        : item.status === 'draft'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {item.status}
                  </span>
                  <Link
                    to={`/admin/${item.type === 'page' ? 'pages' : 'posts'}/${item.id}/edit`}
                    className="truncate text-sm font-medium text-[#181715] hover:text-[#C42026]"
                  >
                    {item.title}
                  </Link>
                </div>
                <div className="mt-0.5 text-xs text-[#7B746B] tabular-nums">
                  Published {formatDate(item.published_at)}
                </div>
              </div>
              <Link
                to={`/admin/${item.type === 'page' ? 'pages' : 'posts'}/${item.id}/edit`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E5E0D8] px-3 py-1.5 text-xs font-medium text-[#3A3733] hover:border-[#181715]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
