import { useEffect, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import { api, formatDate, type MemberRegistration } from '../lib/api';

export function RegistrationsAdminPage() {
  const [items, setItems] = useState<MemberRegistration[]>([]);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminRegistrations({
        status: status || undefined,
        q: q.trim() || undefined,
      });
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [status, q]);

  const changeStatus = async (id: number, payment_status: 'pending' | 'paid' | 'volunteer') => {
    const res = await api.updateRegistration(id, { payment_status });
    setItems((prev) => prev.map((r) => (r.id === id ? res.item : r)));
  };

  const remove = async (item: MemberRegistration) => {
    if (!confirm(`Delete registration for "${item.name}"?`)) return;
    await api.deleteRegistration(item.id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Member Registrations</h1>
          <p className="mt-1 text-sm text-[#6B655D] tabular-nums">
            {items.length} local submissions from the <code>/page/members</code> Join Us form.
          </p>
        </div>
        <a
          href="/api/admin/registrations/export.csv"
          className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-white px-4 py-2.5 text-sm font-medium text-[#181715] hover:border-[#181715]"
        >
          <Download className="h-4 w-4 text-[#C42026]" />
          Export CSV
        </a>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {[
            { val: '', label: 'All' },
            { val: 'pending', label: 'Pending' },
            { val: 'paid', label: 'Paid' },
            { val: 'volunteer', label: 'Volunteer' },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => setStatus(t.val)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                status === t.val
                  ? 'bg-[#181715] text-white'
                  : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email, WeChat..."
            className="w-full rounded-xl border border-[#DDD7CE] bg-white py-2 pr-3 pl-9 text-sm focus:border-[#C42026] focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EFEBE4] bg-[#FAF8F5] text-xs uppercase text-[#6B655D]">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Hometown / Address</th>
                <th className="px-4 py-3">Fee / Status</th>
                <th className="px-4 py-3">Date</th>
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
                    No registrations submitted yet.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF8F5]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#181715]">{item.name}</div>
                      <div className="text-xs text-[#7B746B]">{item.email}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4A4640] space-y-0.5">
                      {item.phone && <div>Tel: {item.phone}</div>}
                      {item.wechat_id && <div>WeChat: {item.wechat_id}</div>}
                      {item.whatsapp_id && <div>WhatsApp: {item.whatsapp_id}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4A4640] max-w-xs">
                      {item.hometown && <div className="font-medium">{item.hometown}</div>}
                      {item.address && <div className="text-[#7B746B] truncate">{item.address}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs text-[#6B655D] mb-1">{item.payment_method || '—'}</div>
                      <select
                        value={item.payment_status}
                        onChange={(e) =>
                          changeStatus(item.id, e.target.value as 'pending' | 'paid' | 'volunteer')
                        }
                        className="rounded-lg border border-[#DDD7CE] bg-white px-2 py-1 text-xs font-medium"
                      >
                        <option value="pending">Pending</option>
                        <option value="paid">Paid</option>
                        <option value="volunteer">Volunteer</option>
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#5E5952] tabular-nums">
                      {formatDate(item.registered_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => remove(item)}
                        className="rounded-lg p-1.5 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        title="Delete"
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
    </div>
  );
}
