import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Globe,
  MapPin,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api, type VisitorLogItem, type VisitorLogStats, type VisitorTopLocation } from '../lib/api';

export function formatVisitorDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const remS = s % 60;
  if (m < 60) return remS > 0 ? `${m}m ${remS}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return remM > 0 ? `${h}h ${remM}m` : `${h}h`;
}

function formatDuration(seconds: number): string {
  return formatVisitorDuration(seconds);
}

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(d);
}

export function VisitorsAdminPage({
  onStatsChange,
  onTopLocationsChange,
  locationFilter,
  onLocationFilterChange,
  hideInlineStats = false,
  hideInlineTopLocations = false,
}: {
  onStatsChange?: (stats: VisitorLogStats) => void;
  onTopLocationsChange?: (locs: VisitorTopLocation[]) => void;
  locationFilter?: string;
  onLocationFilterChange?: (val: string) => void;
  hideInlineStats?: boolean;
  hideInlineTopLocations?: boolean;
} = {}) {
  const [items, setItems] = useState<VisitorLogItem[]>([]);
  const [topLocations, setTopLocations] = useState<VisitorTopLocation[]>([]);
  const [stats, setStats] = useState<VisitorLogStats>({
    totalVisits: 0,
    zeroStayCount: 0,
    uniqueCountries: 0,
    uniqueRegions: 0,
    avgDurationSeconds: 0,
  });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);
  const [notice, setNotice] = useState('');
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    detail?: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmErr, setConfirmErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminVisitors({
        q: q.trim() || undefined,
        page,
        limit: 10,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setStats(res.stats);
      onStatsChange?.(res.stats);
      const locs = res.topLocations || [];
      setTopLocations(locs);
      onTopLocationsChange?.(locs);
      if (page > res.totalPages && res.totalPages >= 1) {
        setPage(res.totalPages);
      }
    } finally {
      setLoading(false);
    }
  }, [q, page]);

  useEffect(() => {
    if (locationFilter !== undefined && locationFilter !== q) {
      setQ(locationFilter);
      setPage(1);
    }
  }, [locationFilter]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const handleDeleteZeroStay = () => {
    if (stats.zeroStayCount <= 0) return;
    setConfirmErr('');
    setConfirmAction({
      title: 'Delete 0s Stay Records',
      message: `Delete all ${stats.zeroStayCount} visitor record${stats.zeroStayCount === 1 ? '' : 's'} with 0s stay?`,
      detail: 'This removes automated bounce/bot visits with zero active stay time and cannot be undone.',
      confirmLabel: 'Delete 0s Records',
      onConfirm: async () => {
        setCleaning(true);
        setNotice('');
        try {
          const res = await api.deleteZeroStayVisitors();
          setNotice(`Deleted ${res.deleted} zero-second stay record${res.deleted === 1 ? '' : 's'}.`);
          setPage(1);
          await load();
        } finally {
          setCleaning(false);
        }
      },
    });
  };

  const handleDeleteRow = (item: VisitorLogItem) => {
    setConfirmErr('');
    setConfirmAction({
      title: 'Delete Visitor Record',
      message: `Delete visitor record ${item.short_guid} (${item.ip_address})?`,
      detail: 'This permanently removes this visit entry from the Visitor Log.',
      confirmLabel: 'Delete Record',
      onConfirm: async () => {
        setNotice('');
        await api.deleteAdminVisitor(item.id);
        await load();
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Title Row with inline Pagination, Delete 0s Stay, and Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Visitor Log</h1>
          <p className="mt-0.5 text-xs text-[#6B655D] tabular-nums">
            {total} {q.trim() ? 'matching' : 'recorded'} public portal visit{total === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* <- Prev Page X of Y Next -> */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs font-medium text-[#181715] hover:border-[#181715] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="whitespace-nowrap px-1.5 text-xs text-[#5E5952] tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs font-medium text-[#181715] hover:border-[#181715] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Delete records of 0s stay */}
          <button
            type="button"
            disabled={cleaning || stats.zeroStayCount === 0}
            onClick={handleDeleteZeroStay}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F0CFCB] bg-[#FDF4F4] px-3.5 py-2 text-xs font-medium text-[#B31C22] hover:bg-[#FCE8E8] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {cleaning
              ? 'Deleting...'
              : `Delete records of 0s stay${stats.zeroStayCount > 0 ? ` (${stats.zeroStayCount})` : ''}`}
          </button>

          {/* Export CSV */}
          <a
            href="/api/admin/visitors/export.csv"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-2 text-xs font-medium text-[#181715] hover:border-[#181715] transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-[#C42026]" />
            Export CSV
          </a>

          {/* Search box */}
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                onLocationFilterChange?.(e.target.value);
                setPage(1);
              }}
              placeholder="Search GUID, IP, country..."
              className="w-full rounded-xl border border-[#DDD7CE] bg-white py-2 pr-8 pl-9 text-sm focus:border-[#C42026] focus:outline-none"
            />
            {q && (
              <button
                type="button"
                onClick={() => {
                  setQ('');
                  onLocationFilterChange?.('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#8A8379] hover:text-[#181715] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => load()}
            title="Refresh visitor log"
            className="rounded-xl border border-[#DDD7CE] bg-white p-2 text-[#5E5952] hover:border-[#181715] hover:text-[#181715] cursor-pointer transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Slim Reach Summary Strip (hidden when rendered in ActivityLogsPage tab bar) */}
      {!hideInlineStats && (
      <div className="grid gap-2.5 grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Visits', val: String(stats.totalVisits), icon: Users, accent: 'text-[#181715]' },
          { label: 'Countries', val: String(stats.uniqueCountries), icon: Globe, accent: 'text-[#C42026]' },
          { label: 'Regions', val: String(stats.uniqueRegions), icon: MapPin, accent: 'text-[#181715]' },
          {
            label: 'Avg. Stay',
            val: formatDuration(stats.avgDurationSeconds),
            icon: Clock,
            accent: 'text-emerald-700',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E0D8] bg-white px-3.5 py-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Icon className="h-3.5 w-3.5 shrink-0 text-[#8A8379]" />
                <span className="truncate text-xs font-medium text-[#6B655D]">{card.label}</span>
              </div>
              <span className={`shrink-0 font-editorial text-lg font-semibold leading-none tabular-nums ${card.accent}`}>
                {card.val}
              </span>
            </div>
          );
        })}
      </div>
      )}

      {/* Top Visitor Locations Breakdown (hidden when rendered as dropdown in ActivityLogsPage tab bar) */}
      {!hideInlineTopLocations && topLocations.length > 0 && (
        <div className="rounded-xl border border-[#E5E0D8] bg-white px-3.5 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-[#7B746B]">
              Top Locations:
            </span>
            {topLocations.map((loc) => {
              const filterVal = loc.region && loc.region !== 'LAN' ? loc.region : loc.country;
              const label =
                loc.region && loc.region !== loc.country ? `${loc.country} · ${loc.region}` : loc.country;
              const active = q.trim().toLowerCase() === filterVal.toLowerCase();
              return (
                <button
                  key={`${loc.country}|${loc.region}`}
                  type="button"
                  onClick={() => {
                    setQ(active ? '' : filterVal);
                    setPage(1);
                  }}
                  title={`Filter table by ${label}`}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C42026] text-white'
                      : 'border border-[#E5E0D8] bg-[#FAF8F5] text-[#2E2B28] hover:border-[#C42026]'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-[#EFECE6] text-[#5E5952]'
                    }`}
                  >
                    {loc.visits} ({loc.percent}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* Visitor Log Table (10 records per page) */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EFEBE4] bg-[#FAF8F5] text-xs font-semibold uppercase tracking-wide text-[#6B655D]">
              <tr>
                <th className="px-4 py-3">GUID</th>
                <th className="px-4 py-3">IP Address</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">State / Province</th>
                <th className="px-4 py-3">Visited At</th>
                <th className="px-4 py-3 text-center">Views</th>
                <th className="px-4 py-3">Stay</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE5]">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#7B746B]">
                    Loading visitor log...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#7B746B]">
                    {q.trim()
                      ? 'No visitor records match your search.'
                      : 'No public portal visits recorded yet. Open the live site to see visits appear here.'}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        title={`Full GUID: ${item.guid}`}
                        className="inline-flex rounded-md bg-[#F3EFE9] px-2 py-0.5 font-mono text-xs font-semibold text-[#181715]"
                      >
                        {item.short_guid}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#2E2B28]">
                      {item.ip_address || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-[#181715]">
                          {item.country || 'Unknown'}
                        </span>
                        {item.country_code && item.country_code !== 'LO' && (
                          <span className="rounded bg-[#EFECE6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#5E5952]">
                            {item.country_code}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-[#4A4640]">
                      {item.region || '—'}
                      {item.city && item.city !== item.region && (
                        <span className="ml-1.5 text-xs text-[#8A8379]">({item.city})</span>
                      )}
                    </td>
                    <td
                      className="whitespace-nowrap px-4 py-3 text-xs text-[#4A4640] tabular-nums"
                      title={`Entry: ${item.entry_path}${item.last_path && item.last_path !== item.entry_path ? ` → ${item.last_path}` : ''}`}
                    >
                      {formatDateTime(item.visited_at)}
                    </td>
                    <td
                      className="whitespace-nowrap px-4 py-3 text-center tabular-nums"
                      title={`Entry: ${item.entry_path}${item.last_path && item.last_path !== item.entry_path ? ` → Last: ${item.last_path}` : ''}`}
                    >
                      <span
                        className={`inline-flex min-w-[2rem] items-center justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                          item.page_views >= 5
                            ? 'bg-[#FDF2F2] text-[#C42026] ring-1 ring-[#F4DADA]'
                            : item.page_views >= 2
                              ? 'bg-[#F3EFE9] text-[#181715]'
                              : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {item.page_views}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.duration_seconds <= 0
                            ? 'bg-stone-100 text-stone-500'
                            : item.duration_seconds >= 60
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                              : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/70'
                        }`}
                      >
                        {formatDuration(item.duration_seconds)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(item)}
                        title="Delete record"
                        className="rounded-lg p-1.5 text-[#7B746B] hover:bg-red-50 hover:text-[#C42026] cursor-pointer transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Styled Confirmation Popup Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => {
            if (!confirmBusy) setConfirmAction(null);
          }}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFEBE4] bg-[#FAF8F5] px-5 py-3.5">
              <h3 className="font-editorial text-lg font-semibold text-[#181715]">
                {confirmAction.title}
              </h3>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmAction(null)}
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#EFECE6] cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <p className="text-sm font-medium text-[#181715]">{confirmAction.message}</p>
              {confirmAction.detail && (
                <p className="text-xs leading-relaxed text-[#6B655D]">{confirmAction.detail}</p>
              )}
              {confirmErr && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {confirmErr}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={() => setConfirmAction(null)}
                  className="rounded-xl border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#5E5952] hover:border-[#181715] cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={async () => {
                    setConfirmBusy(true);
                    setConfirmErr('');
                    try {
                      await confirmAction.onConfirm();
                      setConfirmAction(null);
                    } catch (err) {
                      setConfirmErr(err instanceof Error ? err.message : 'Delete failed');
                    } finally {
                      setConfirmBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E181D] disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {confirmBusy ? 'Deleting...' : confirmAction.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
