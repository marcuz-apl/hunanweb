import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Clock,
  FilePlus2,
  FileText,
  HardDrive,
  ImagePlus,
  LayoutDashboard,
  MapPin,
  Pencil,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api, formatBytes, formatDate, type PostSummary } from '../lib/api';
import { AreaTrendChart, CHART_PALETTE, DonutChart, YearBarChart } from './DashboardCharts';

type DashboardResponse = Awaited<ReturnType<typeof api.getAdminStats>>;

export function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'recent'>('overview');
  const [locationMode, setLocationMode] = useState<'region' | 'country'>('region');
  const [trendRange, setTrendRange] = useState<'14d' | '30d' | 'all'>('30d');

  useEffect(() => {
    api
      .getAdminStats()
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, []);

  const stats = data?.stats;
  const charts = data?.charts;
  const recent = data?.recentPosts || [];

  const locationRows =
    locationMode === 'country'
      ? charts?.visitorLocationsByCountry || []
      : charts?.visitorLocationsByRegion || [];

  const locationSlices = locationRows.map((r, i) => ({
    label: r.label,
    value: r.count,
    color: r.label === 'Other' ? '#78716C' : CHART_PALETTE[i % CHART_PALETTE.length],
  }));

  const trendData = (() => {
    const all = charts?.visitorTrend || [];
    if (trendRange === '14d') return all.slice(-14);
    if (trendRange === '30d') return all.slice(-30);
    return all;
  })();

  const memberSlices = [
    { label: 'Active / Paid', value: stats?.membersPaid || 0, color: '#059669' },
    { label: 'Pending', value: stats?.membersPending || 0, color: '#D97706' },
    { label: 'Expiring / Due', value: stats?.membersExpiring || 0, color: '#C42026' },
  ];

  const mediaSlices = (charts?.mediaByKind || []).map((m, idx) => ({
    label: m.label,
    value: m.count,
    sublabel: formatBytes(m.bytes),
    color: ['#C42026', '#0284C7', '#D97706'][idx] || '#78716C',
  }));

  return (
    <div className="space-y-3.5">
      {/* Compact single-row header with tabs + quick actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-editorial text-2xl font-semibold text-[#181715]">Dashboard</h1>
          <div className="inline-flex rounded-xl border border-[#E5E0D8] bg-[#F5F1EB] p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-white text-[#181715] shadow-xs'
                  : 'text-[#6B655D] hover:text-[#181715]'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-[#C42026]" />
              Overview &amp; Charts
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('recent')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors cursor-pointer ${
                activeTab === 'recent'
                  ? 'bg-white text-[#181715] shadow-xs'
                  : 'text-[#6B655D] hover:text-[#181715]'
              }`}
            >
              <Clock className="h-3.5 w-3.5 text-[#C42026]" />
              Recent Content
              {recent.length > 0 && (
                <span className="rounded-full bg-[#EFEBE4] px-1.5 py-0.2 text-[10px] font-semibold text-[#4A4640] tabular-nums">
                  {recent.length}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/media"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-1.5 text-xs font-medium text-[#181715] hover:border-[#181715]"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#C42026]" />
            Upload Media
          </Link>
          <Link
            to="/admin/posts/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#9E181D]"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            New Post
          </Link>
        </div>
      </div>

      {loading || !stats ? (
        <div className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-[#EAE6DF]" />
            ))}
          </div>
          <div className="grid gap-3.5 lg:grid-cols-2">
            <div className="h-52 animate-pulse rounded-2xl bg-[#EAE6DF]" />
            <div className="h-52 animate-pulse rounded-2xl bg-[#EAE6DF]" />
          </div>
          <div className="grid gap-3.5 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-2xl bg-[#EAE6DF]" />
            ))}
          </div>
        </div>
      ) : activeTab === 'overview' ? (
        <div className="space-y-4">
          {/* Row 1: Slim 4-card KPI strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              to="/admin/posts"
              className="group flex items-center gap-3 rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5 transition-colors hover:border-[#C42026]/50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FDF2F2] text-[#C42026]">
                <FileText className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#6B655D]">Published Posts</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-bold text-[#181715] tabular-nums">{stats.publishedPosts}</span>
                  <span className="truncate text-[11px] text-[#7B746B] tabular-nums">
                    {stats.draftPosts} drafts · {stats.pages} pages
                  </span>
                </div>
              </div>
            </Link>

            <Link
              to="/admin/registrations"
              className="group flex items-center gap-3 rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5 transition-colors hover:border-emerald-500/50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Users className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#6B655D]">Registered Members</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-bold text-[#181715] tabular-nums">{stats.membersTotal}</span>
                  <span className="truncate text-[11px] text-[#7B746B] tabular-nums">
                    {stats.membersPaid} active · {stats.membersPending} pending
                  </span>
                </div>
              </div>
            </Link>

            <Link
              to="/admin/activity"
              className="group flex items-center gap-3 rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5 transition-colors hover:border-sky-500/50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                <Activity className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#6B655D]">Portal Visits</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-bold text-[#181715] tabular-nums">{stats.visitsTotal}</span>
                  <span className="truncate text-[11px] text-[#7B746B] tabular-nums">
                    {stats.pageViewsTotal} views · {stats.uniqueVisitorsTotal} IPs
                  </span>
                </div>
              </div>
            </Link>

            <Link
              to="/admin/media"
              className="group flex items-center gap-3 rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5 transition-colors hover:border-amber-500/50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <HardDrive className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#6B655D]">Media &amp; Storage</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-bold text-[#181715] tabular-nums">
                    {formatBytes(stats.storageBytes)}
                  </span>
                  <span className="truncate text-[11px] text-[#7B746B] tabular-nums">
                    {stats.mediaTotal} files
                  </span>
                </div>
              </div>
            </Link>
          </div>

          {/* Row 2: Visitor Intelligence (2 columns) */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Visitor Locations Donut + Ranked Bars */}
            <section className="flex min-h-[320px] flex-col justify-between rounded-2xl border border-[#E5E0D8] bg-white p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#C42026]" />
                  <h2 className="text-sm font-semibold text-[#181715]">Visitor Locations</h2>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] p-0.5 text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={() => setLocationMode('region')}
                      className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                        locationMode === 'region'
                          ? 'bg-white text-[#181715] shadow-xs'
                          : 'text-[#6B655D] hover:text-[#181715]'
                      }`}
                    >
                      City / Region
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocationMode('country')}
                      className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                        locationMode === 'country'
                          ? 'bg-white text-[#181715] shadow-xs'
                          : 'text-[#6B655D] hover:text-[#181715]'
                      }`}
                    >
                      Country
                    </button>
                  </div>
                  <Link
                    to="/admin/activity"
                    className="text-[11px] font-medium text-[#C42026] hover:underline"
                  >
                    Logs →
                  </Link>
                </div>
              </div>
              <div className="my-auto">
                <DonutChart
                  slices={locationSlices}
                  centerLabel="visits"
                  size={200}
                  strokeWidth={30}
                  showBars
                  emptyText="No visitor location logs recorded yet."
                />
              </div>
            </section>

            {/* Visitor Traffic Trend */}
            <section className="flex min-h-[320px] flex-col justify-between rounded-2xl border border-[#E5E0D8] bg-white p-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-[#C42026]" />
                  <h2 className="text-sm font-semibold text-[#181715]">Visitor Traffic Trend</h2>
                </div>
                <div className="inline-flex rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] p-0.5 text-[11px] font-medium">
                  {(['14d', '30d', 'all'] as const).map((range) => (
                    <button
                      key={range}
                      type="button"
                      onClick={() => setTrendRange(range)}
                      className={`rounded-md px-2 py-0.5 uppercase transition-colors cursor-pointer ${
                        trendRange === range
                          ? 'bg-white text-[#181715] shadow-xs'
                          : 'text-[#6B655D] hover:text-[#181715]'
                      }`}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              </div>
              <div className="my-auto">
                <AreaTrendChart data={trendData} height={248} />
              </div>
            </section>
          </div>

          {/* Row 3: Community & Archive Breakdown (3 columns) */}
          <div className="grid gap-4 md:grid-cols-3">
            {/* Members & Dues */}
            <section className="flex min-h-[280px] flex-col justify-between rounded-2xl border border-[#E5E0D8] bg-white p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-emerald-700" />
                  <h2 className="text-sm font-semibold text-[#181715]">Members &amp; Dues</h2>
                </div>
                <Link
                  to="/admin/registrations"
                  className="text-[11px] font-medium text-[#C42026] hover:underline"
                >
                  Manage →
                </Link>
              </div>
              <div className="my-auto">
                <DonutChart
                  slices={memberSlices}
                  centerLabel="members"
                  size={164}
                  strokeWidth={25}
                  emptyText="No member registrations yet."
                />
              </div>
            </section>

            {/* Archive Publishing History by Year */}
            <section className="flex min-h-[280px] flex-col justify-between rounded-2xl border border-[#E5E0D8] bg-white p-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[#C42026]" />
                  <h2 className="text-sm font-semibold text-[#181715]">Posts by Year</h2>
                </div>
                <span className="text-[11px] text-[#7B746B] tabular-nums">
                  {stats.publishedPosts} total
                </span>
              </div>
              <div className="my-auto">
                <YearBarChart data={charts?.postsByYear || []} height={208} />
              </div>
            </section>

            {/* Media & Storage Mix */}
            <section className="flex min-h-[280px] flex-col justify-between rounded-2xl border border-[#E5E0D8] bg-white p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-amber-700" />
                  <h2 className="text-sm font-semibold text-[#181715]">Media &amp; Storage</h2>
                </div>
                <Link to="/admin/media" className="text-[11px] font-medium text-[#C42026] hover:underline">
                  Library →
                </Link>
              </div>
              <div className="my-auto">
                <DonutChart
                  slices={mediaSlices}
                  centerLabel="files"
                  size={164}
                  strokeWidth={25}
                  emptyText="No media uploaded yet."
                />
              </div>
            </section>
          </div>
        </div>
      ) : (
        /* Tab 2: Recently Updated Content */
        <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
          <div className="flex items-center justify-between border-b border-[#EFEBE4] px-5 py-3.5">
            <h2 className="font-editorial text-lg font-semibold text-[#181715]">Recently Updated Content</h2>
            <Link to="/admin/posts" className="text-xs font-medium text-[#C42026] hover:underline">
              Manage all posts →
            </Link>
          </div>
          <div className="divide-y divide-[#F0ECE5]">
            {recent.map((item: PostSummary) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-[#FAF8F5]"
              >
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
      )}
    </div>
  );
}
