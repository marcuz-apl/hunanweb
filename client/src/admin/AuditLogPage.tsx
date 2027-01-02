import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Search, Shield, X } from 'lucide-react';
import { api, type AuditLogItem } from '../lib/api';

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

function actionBadgeClass(action: string): string {
  if (action.includes('delete') || action.includes('purge') || action.includes('revoke')) {
    return 'bg-red-50 text-[#B31C22] ring-1 ring-red-200/70';
  }
  if (action.startsWith('security.') || action.startsWith('auth.') || action.startsWith('backup.')) {
    return 'bg-amber-50 text-amber-900 ring-1 ring-amber-200/80';
  }
  if (action.includes('create') || action.includes('upload') || action.includes('add')) {
    return 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/70';
  }
  return 'bg-[#F3EFE9] text-[#3A3733] ring-1 ring-[#E2DCD2]';
}

export interface AuditLogStats {
  totalEvents: number;
  last24h: number;
  uniqueActors: number;
  securityEvents: number;
}

export function AuditLogPage({
  onStatsChange,
}: {
  onStatsChange?: (stats: AuditLogStats) => void;
} = {}) {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [actors, setActors] = useState<string[]>([]);
  const [actor, setActor] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminAuditLogs({
        q: q.trim() || undefined,
        actor: actor || undefined,
        page,
        limit: 10,
      });
      setItems(res.items);
      setActors(res.actors);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      if (res.stats) onStatsChange?.(res.stats);
      if (page > res.totalPages && res.totalPages >= 1) {
        setPage(res.totalPages);
      }
    } finally {
      setLoading(false);
    }
  }, [q, actor, page]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  return (
    <div className="space-y-6">
      {/* Title Row with inline Pagination, Actor Filter & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Audit Log</h1>
          <p className="mt-0.5 text-xs text-[#6B655D] tabular-nums">
            {total} recorded admin &amp; editor action{total === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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

          <select
            aria-label="Filter by account"
            value={actor}
            onChange={(e) => {
              setActor(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs font-medium text-[#3A3733] focus:border-[#C42026] focus:outline-none cursor-pointer"
          >
            <option value="">All Accounts</option>
            {actors.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search action, target, IP..."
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

          <button
            type="button"
            onClick={() => load()}
            title="Refresh audit log"
            className="rounded-xl border border-[#DDD7CE] bg-white p-2 text-[#5E5952] hover:border-[#181715] hover:text-[#181715] cursor-pointer transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Audit Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EFEBE4] bg-[#FAF8F5] text-xs font-semibold uppercase tracking-wide text-[#6B655D]">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE5]">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-[#7B746B]">
                    Loading audit log...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-[#7B746B]">
                    {q.trim() || actor
                      ? 'No audit events match your filter.'
                      : 'No admin actions recorded yet.'}
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#4A4640] tabular-nums">
                      {formatDateTime(item.created_at)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#181715]">
                          {item.actor_username}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                            item.actor_role === 'editor'
                              ? 'bg-sky-50 text-sky-800 ring-1 ring-sky-200/80'
                              : 'bg-[#F5F1EA] text-[#5E5952]'
                          }`}
                        >
                          <Shield className="h-2.5 w-2.5" />
                          {item.actor_role}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${actionBadgeClass(item.action)}`}
                      >
                        {item.action}
                      </span>
                    </td>
                    <td className="max-w-md truncate px-4 py-3 text-xs text-[#2E2B28]" title={item.target_label}>
                      {item.target_type && (
                        <span className="mr-1.5 rounded bg-[#EFECE6] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[#6B655D]">
                          {item.target_type}
                        </span>
                      )}
                      {item.target_label || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#5E5952]">
                      {item.ip_address || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
