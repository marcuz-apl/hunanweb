import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Mail, MailOpen, Search, Trash2 } from 'lucide-react';
import { api, formatDate, type ContactMessage } from '../lib/api';

const STATUS_BADGE: Record<ContactMessage['status'], string> = {
  unread: 'bg-red-50 text-[#C42026] ring-1 ring-red-200/70',
  read: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/70',
  resolved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70',
};

export function MessagesAdminPage() {
  const [items, setItems] = useState<ContactMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminMessages({ status: statusFilter || undefined, q: q.trim() || undefined });
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const setStatus = async (item: ContactMessage, status: ContactMessage['status']) => {
    await api.updateAdminMessageStatus(item.id, status);
    load();
  };

  const remove = async (item: ContactMessage) => {
    if (!confirm(`Delete message from ${item.name} (${item.email})?`)) return;
    await api.deleteAdminMessage(item.id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Contact Messages</h1>
          <p className="mt-1 text-sm text-[#6B655D]">
            Messages submitted via the Landing Page Contact Us form.{' '}
            <span className="font-medium text-[#181715] tabular-nums">{unreadCount} unread</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['', 'unread', 'read', 'resolved'] as const).map((st) => (
            <button
              key={st || 'all'}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#181715] text-white'
                  : 'border border-[#DDD7CE] bg-white text-[#4A4640] hover:border-[#181715]'
              }`}
            >
              {st || 'All'}
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by sender, email, subject, or message..."
          className="w-full rounded-xl border border-[#DDD7CE] bg-white py-2.5 pr-4 pl-10 text-sm focus:border-[#C42026] focus:outline-none"
        />
      </div>

      {/* Messages List */}
      <div className="space-y-4">
        {loading ? (
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-10 text-center text-sm text-[#7B746B]">
            Loading messages...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-12 text-center text-sm text-[#7B746B]">
            No contact messages yet.
          </div>
        ) : (
          items.map((item) => (
            <article
              key={item.id}
              className={`rounded-2xl border bg-white p-6 transition-colors ${
                item.status === 'unread' ? 'border-[#C42026]/35 shadow-xs' : 'border-[#E5E0D8]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-semibold text-[#181715]">
                      {item.subject || '(No Subject)'}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${STATUS_BADGE[item.status]}`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B655D]">
                    <span className="font-medium text-[#3A3733]">{item.name}</span>
                    <a href={`mailto:${item.email}`} className="text-[#C42026] hover:underline">
                      {item.email}
                    </a>
                    <span className="tabular-nums">{formatDate(item.created_at)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`mailto:${item.email}?subject=${encodeURIComponent(`Re: ${item.subject || 'Western Canada Hunan Association'}`)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Reply
                  </a>
                  {item.status !== 'read' && (
                    <button
                      type="button"
                      onClick={() => setStatus(item, 'read')}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs font-medium text-[#4A4640] hover:border-[#181715] cursor-pointer"
                    >
                      <MailOpen className="h-3.5 w-3.5" />
                      Mark Read
                    </button>
                  )}
                  {item.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => setStatus(item, 'resolved')}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolve
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(item)}
                    className="rounded-lg p-1.5 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    title="Delete message"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <p className="mt-4 whitespace-pre-wrap rounded-xl bg-[#FAF8F5] p-4 text-sm leading-relaxed text-[#3A3733]">
                {item.message}
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
