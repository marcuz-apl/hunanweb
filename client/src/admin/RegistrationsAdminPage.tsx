import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Link2,
  Mail,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api, formatDate, type GuestRecord, type MemberRegistration, type MemberUpdateLinkResult } from '../lib/api';

type MemberStatus = 'registered' | 'pending' | 'observer';
type FeeStatus = 'pending' | 'paid' | 'volunteer';

interface EditFormState {
  membership_id: string;
  name: string;
  email: string;
  phone: string;
  wechat_id: string;
  whatsapp_id: string;
  hometown: string;
  payment_method: string;
  payment_status: FeeStatus;
  member_status: MemberStatus;
  notes: string;
}

const EMPTY_FORM: EditFormState = {
  membership_id: '',
  name: '',
  email: '',
  phone: '',
  wechat_id: '',
  whatsapp_id: '',
  hometown: '',
  payment_method: 'E-transfer',
  payment_status: 'paid',
  member_status: 'registered',
  notes: '',
};

const FEE_LABELS: Record<FeeStatus, string> = {
  pending: 'Unpaid',
  paid: 'Paid',
  volunteer: 'Volunteer',
};

const STATUS_BADGE: Record<MemberStatus, string> = {
  registered: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80',
  pending: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80',
  observer: 'bg-stone-100 text-stone-700 ring-1 ring-stone-200',
};

export function RegistrationsAdminPage() {
  const [items, setItems] = useState<MemberRegistration[]>([]);
  const [statusCounts, setStatusCounts] = useState({ all: 0, registered: 0, pending: 0, observer: 0 });
  const [incompleteCount, setIncompleteCount] = useState(0);
  const [memberStatusFilter, setMemberStatusFilter] = useState('');
  const [feeFilter, setFeeFilter] = useState('');
  const [tierFilter, setTierFilter] = useState('');
  const [missingFilter, setMissingFilter] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'members' | 'guests'>('members');
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [guestTotal, setGuestTotal] = useState(0);
  const [guestsLoading, setGuestsLoading] = useState(false);

  // 1-Click Update Link Modal
  const [linkMember, setLinkMember] = useState<MemberRegistration | null>(null);
  const [linkData, setLinkData] = useState<MemberUpdateLinkResult | null>(null);
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkErr, setLinkErr] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  // Batch Email Reminders Modal
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchNote, setBatchNote] = useState('');
  const [batchSending, setBatchSending] = useState(false);
  const [batchResult, setBatchResult] = useState<{
    totalMatched: number;
    sent: number;
    failed: number;
    skippedNoEmail: number;
    errors: string[];
  } | null>(null);
  const [batchErr, setBatchErr] = useState('');

  // Add / Edit Member Modal
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<EditFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [modalErr, setModalErr] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminRegistrations({
        member_status: memberStatusFilter || undefined,
        fee: feeFilter || undefined,
        tier: tierFilter || undefined,
        missing: missingFilter || undefined,
        q: q.trim() || undefined,
      });
      setItems(res.items);
      if (res.statusCounts) setStatusCounts(res.statusCounts);
      if (typeof res.incompleteCount === 'number') setIncompleteCount(res.incompleteCount);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [memberStatusFilter, feeFilter, tierFilter, missingFilter, q]);

  const loadGuests = async () => {
    setGuestsLoading(true);
    try {
      const res = await api.getAdminGuests(q.trim() || undefined);
      setGuests(res.items);
      setGuestTotal(res.total);
    } finally {
      setGuestsLoading(false);
    }
  };

  useEffect(() => {
    loadGuests();
  }, [q]);

  const handlePromoteGuest = async (g: GuestRecord) => {
    if (!confirm(`Promote "${g.name}" from Guest to Association Member (assigning a Membership ID)?`)) return;
    await api.promoteGuestToMember(g.id);
    await Promise.all([load(), loadGuests()]);
  };

  const handleDeleteGuest = async (g: GuestRecord) => {
    if (!confirm(`Remove guest "${g.name}" from the Guests list?`)) return;
    await api.deleteAdminGuest(g.id);
    loadGuests();
  };

  const openUpdateLinkModal = async (member: MemberRegistration, sendEmail = false) => {
    setLinkMember(member);
    setLinkErr('');
    setCopiedKey('');
    setLinkLoading(true);
    try {
      const res = await api.createRegistrationUpdateLink(member.id, { send_email: sendEmail });
      setLinkData(res);
      if (res.email_error) setLinkErr(res.email_error);
    } catch (err) {
      setLinkErr(err instanceof Error ? err.message : 'Failed to generate update link');
    } finally {
      setLinkLoading(false);
    }
  };

  const copyLinkText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? '' : cur)), 2000);
    } catch {
      setLinkErr('Clipboard copy failed; please copy manually.');
    }
  };

  const changeFeeStatus = async (id: number, payment_status: FeeStatus) => {
    const res = await api.updateRegistration(id, { payment_status });
    setItems((prev) => prev.map((r) => (r.id === id ? res.item : r)));
  };

  const changeMemberStatus = async (id: number, member_status: MemberStatus) => {
    await api.updateRegistration(id, { member_status });
    load();
  };

  const remove = async (item: MemberRegistration) => {
    if (!confirm(`Remove "${item.name}" from Association Member Registrations?`)) return;
    await api.deleteRegistration(item.id);
    load();
  };

  const openAddModal = () => {
    setModalMode('add');
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalErr('');
  };

  const openEditModal = (item: MemberRegistration) => {
    setModalMode('edit');
    setEditingId(item.id);
    setForm({
      membership_id: item.membership_id || '',
      name: item.name || '',
      email: item.email || '',
      phone: item.phone || '',
      wechat_id: item.wechat_id || '',
      whatsapp_id: item.whatsapp_id || '',
      hometown: item.hometown || '',
      payment_method: item.payment_method || '',
      payment_status: item.payment_status || 'pending',
      member_status: item.member_status || 'pending',
      notes: item.notes || '',
    });
    setModalErr('');
  };

  const saveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalErr('');
    setSaving(true);
    try {
      if (modalMode === 'add') {
        await api.createAdminRegistration(form);
      } else if (modalMode === 'edit' && editingId !== null) {
        await api.updateRegistration(editingId, form);
      }
      setModalMode(null);
      load();
    } catch (err) {
      setModalErr(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-editorial text-3xl font-semibold text-[#181715]">
              {activeTab === 'guests' ? 'Event Guests Directory' : 'Association Member Registrations'}
            </h1>
            <div className="inline-flex rounded-xl border border-[#E2DCD2] bg-[#FAF8F5] p-1">
              <button
                type="button"
                onClick={() => setActiveTab('members')}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                  activeTab === 'members' ? 'bg-[#C42026] text-white' : 'text-[#4A4640] hover:text-[#181715]'
                }`}
              >
                Members ({statusCounts.all})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('guests')}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                  activeTab === 'guests' ? 'bg-[#C42026] text-white' : 'text-[#4A4640] hover:text-[#181715]'
                }`}
              >
                Guests ({guestTotal})
              </button>
            </div>
          </div>
          <p className="mt-1 text-sm text-[#6B655D] tabular-nums">
            {activeTab === 'guests'
              ? `${guests.length} non-member event guests recorded from RSVPs & Door Check-In (no Membership ID).`
              : `${items.length} shown · ${statusCounts.all} total records from /page/members & manual entries.`}
          </p>
        </div>
        {activeTab === 'members' && (
          <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setBatchOpen(true);
              setBatchResult(null);
              setBatchErr('');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-white px-4 py-2.5 text-sm font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
          >
            <Mail className="h-4 w-4 text-[#C42026]" />
            Send Batch Email
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Add Member
          </button>
          <a
            href="/api/admin/registrations/export.csv"
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-white px-4 py-2.5 text-sm font-medium text-[#181715] hover:border-[#181715]"
          >
            <Download className="h-4 w-4 text-[#C42026]" />
            Export CSV
          </a>
        </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {activeTab === 'members' ? (
          <div className="flex flex-wrap items-center gap-2">
          {[
            { val: '', label: 'All', count: statusCounts.all },
            { val: 'registered', label: 'Registered', count: statusCounts.registered },
            { val: 'pending', label: 'Pending', count: statusCounts.pending },
            { val: 'observer', label: 'Observer', count: statusCounts.observer },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => setMemberStatusFilter(t.val)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer tabular-nums transition-colors ${
                memberStatusFilter === t.val
                  ? 'bg-[#181715] text-white'
                  : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
              }`}
            >
              {t.label} ({t.count})
            </button>
          ))}

          <select
            aria-label="Filter by fee status"
            value={feeFilter}
            onChange={(e) => setFeeFilter(e.target.value)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer focus:outline-none ${
              feeFilter
                ? 'border-[#C42026] bg-[#FDF2F2] text-[#C42026]'
                : 'border-[#E2DCD2] bg-white text-[#3A3733] hover:border-[#181715]'
            }`}
          >
            <option value="">All Fees</option>
            <option value="paid">Fee: Paid</option>
            <option value="pending">Fee: Unpaid</option>
            <option value="volunteer">Fee: Volunteer</option>
          </select>

          <select
            aria-label="Filter by membership tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer focus:outline-none ${
              tierFilter
                ? 'border-[#C42026] bg-[#FDF2F2] text-[#C42026]'
                : 'border-[#E2DCD2] bg-white text-[#3A3733] hover:border-[#181715]'
            }`}
          >
            <option value="">All Tiers</option>
            <option value="1">Tier 1 (Paid/Vol)</option>
            <option value="2">Tier 2 (Unpaid)</option>
          </select>

          <select
            aria-label="Filter by missing profile info"
            value={missingFilter}
            onChange={(e) => setMissingFilter(e.target.value)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer focus:outline-none ${
              missingFilter
                ? 'border-[#C42026] bg-[#FDF2F2] text-[#C42026]'
                : 'border-[#E2DCD2] bg-white text-[#3A3733] hover:border-[#181715]'
            }`}
          >
            <option value="">All Info ({statusCounts.all})</option>
            <option value="any">Incomplete ({incompleteCount})</option>
            <option value="wechat">Missing WeChat ID</option>
            <option value="email">Missing Email</option>
            <option value="phone">Missing Phone#</option>
          </select>
        </div>
        ) : (
          <div className="text-xs text-[#6B655D]">
            Promote any guest to assign a <code>YYYYNNN</code> Membership ID and move them to the Members list.
          </div>
        )}

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ID, name, phone, WeChat..."
            className="w-full rounded-xl border border-[#DDD7CE] bg-white py-2 pr-3 pl-9 text-sm focus:border-[#C42026] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      {activeTab === 'guests' ? (
        <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EFEBE4] bg-[#FAF8F5] text-[11px] uppercase tracking-tight text-[#6B655D]">
                <tr>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="whitespace-nowrap px-2 py-2.5">Phone#</th>
                  <th className="px-3 py-2.5">WeChat</th>
                  <th className="px-2 py-2.5">WhatsApp</th>
                  <th className="px-3 py-2.5">Last Event</th>
                  <th className="whitespace-nowrap px-2 py-2.5 text-center">Check-Ins</th>
                  <th className="whitespace-nowrap px-2 py-2.5">Last Seen</th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE5]">
                {guestsLoading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-sm text-[#7B746B]">
                      Loading...
                    </td>
                  </tr>
                ) : guests.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-sm text-[#7B746B]">
                      No non-member guests recorded yet.
                    </td>
                  </tr>
                ) : (
                  guests.map((g) => (
                    <tr key={g.id} className="hover:bg-[#FAF8F5]">
                      <td className="max-w-[140px] truncate px-3 py-2.5 font-medium text-[#181715]" title={g.name}>
                        {g.name}
                      </td>
                      <td className="max-w-[160px] truncate px-3 py-2.5 text-[11px] text-[#3A3733]" title={g.email || undefined}>
                        {g.email || '—'}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2.5 font-mono text-[11px] text-[#3A3733] tabular-nums">
                        {g.phone || '—'}
                      </td>
                      <td className="max-w-[100px] truncate px-3 py-2.5 text-[11px] text-[#3A3733]" title={g.wechat_id || undefined}>
                        {g.wechat_id || '—'}
                      </td>
                      <td className="max-w-[100px] truncate px-2 py-2.5 text-[11px] text-[#3A3733]" title={g.whatsapp_id || undefined}>
                        {g.whatsapp_id || '—'}
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-2.5 text-[11px] text-[#5E5952]" title={g.last_event_title || undefined}>
                        {g.last_event_title || '—'}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2.5 text-center font-semibold tabular-nums">
                        {g.events_attended}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2.5 font-mono text-[11px] text-[#5E5952] tabular-nums" title={formatDate(g.last_seen_at)}>
                        {g.last_seen_at ? g.last_seen_at.slice(0, 10) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePromoteGuest(g)}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                            title="Promote to Member"
                          >
                            <UserPlus className="h-3 w-3" />
                            Promote to Member
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGuest(g)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-1.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                            title="Remove guest"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
      <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EFEBE4] bg-[#FAF8F5] text-[11px] uppercase tracking-tight text-[#6B655D]">
              <tr>
                <th className="whitespace-nowrap px-2 py-2.5">ID</th>
                <th className="px-2 py-2.5">Name</th>
                <th className="px-2 py-2.5">Email</th>
                <th className="whitespace-nowrap px-1.5 py-2.5">Phone#</th>
                <th className="px-2 py-2.5">WeChat</th>
                <th className="px-1.5 py-2.5">WhatsApp</th>
                <th className="px-2 py-2.5">Hometown</th>
                <th className="whitespace-nowrap px-1.5 py-2.5">Fee</th>
                <th className="whitespace-nowrap px-1.5 py-2.5 text-center">Tier</th>
                <th className="whitespace-nowrap px-1.5 py-2.5">Status</th>
                <th className="whitespace-nowrap px-1.5 py-2.5">Date</th>
                <th className="whitespace-nowrap px-2 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE5]">
              {loading ? (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-sm text-[#7B746B]">
                    Loading...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-sm text-[#7B746B]">
                    No member registrations match your filters.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const mStatus: MemberStatus = item.member_status || 'pending';
                  const shortDate = item.registered_at ? item.registered_at.slice(0, 10) : '—';
                  return (
                    <tr key={item.id} className="hover:bg-[#FAF8F5]">
                      <td className="whitespace-nowrap px-2 py-2 font-mono text-[11px] font-semibold text-[#5E5952] tabular-nums">
                        {item.membership_id || `#${item.id}`}
                      </td>
                      <td className="max-w-[130px] px-2 py-2">
                        <div className="truncate font-medium text-[#181715]" title={item.name}>
                          {item.name}
                        </div>
                        {item.notes && (
                          <div className="truncate text-[10px] text-[#8A8379] italic" title={item.notes}>
                            {item.notes}
                          </div>
                        )}
                      </td>
                      <td className="max-w-[160px] truncate whitespace-nowrap px-2 py-2 text-[11px] text-[#3A3733]" title={item.email || undefined}>
                        {item.email && item.email.includes('@') ? (
                          <a href={`mailto:${item.email}`} className="hover:text-[#C42026] hover:underline">
                            {item.email}
                          </a>
                        ) : (
                          <span className="text-[#8A8379]">{item.email || '—'}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-1.5 py-2 font-mono text-[11px] text-[#3A3733] tabular-nums">
                        {item.phone || '—'}
                      </td>
                      <td className="max-w-[96px] truncate whitespace-nowrap px-2 py-2 text-[11px] text-[#3A3733]" title={item.wechat_id || undefined}>
                        {item.wechat_id || '—'}
                      </td>
                      <td className="max-w-[74px] truncate whitespace-nowrap px-1.5 py-2 text-[11px] text-[#3A3733]" title={item.whatsapp_id || undefined}>
                        {item.whatsapp_id || '—'}
                      </td>
                      <td className="max-w-[78px] truncate whitespace-nowrap px-2 py-2 text-[11px] text-[#3A3733]" title={item.hometown || undefined}>
                        {item.hometown || '—'}
                      </td>
                      <td className="whitespace-nowrap px-1.5 py-2">
                        <select
                          aria-label={`Fee status for ${item.name}`}
                          title={item.payment_method || undefined}
                          value={item.payment_status}
                          onChange={(e) => changeFeeStatus(item.id, e.target.value as FeeStatus)}
                          className={`w-[78px] rounded-md border px-1 py-0.5 text-[11px] font-medium cursor-pointer ${
                            item.payment_status === 'paid'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : item.payment_status === 'volunteer'
                                ? 'border-sky-200 bg-sky-50 text-sky-800'
                                : 'border-[#DDD7CE] bg-white text-[#4A4640]'
                          }`}
                        >
                          <option value="pending">{FEE_LABELS.pending}</option>
                          <option value="paid">{FEE_LABELS.paid}</option>
                          <option value="volunteer">{FEE_LABELS.volunteer}</option>
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-1.5 py-2 text-center">
                        {(() => {
                          const tierVal =
                            item.tier ?? (item.payment_status === 'paid' || item.payment_status === 'volunteer' ? 1 : 2);
                          return (
                            <span
                              className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                                tierVal === 1
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80'
                              }`}
                            >
                              {tierVal}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="whitespace-nowrap px-1.5 py-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[mStatus]}`}
                        >
                          {mStatus}
                        </span>
                      </td>
                      <td
                        className="whitespace-nowrap px-1.5 py-2 font-mono text-[11px] text-[#5E5952] tabular-nums"
                        title={formatDate(item.registered_at)}
                      >
                        {shortDate}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          {mStatus === 'pending' && (
                            <button
                              type="button"
                              onClick={() => changeMemberStatus(item.id, 'registered')}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Approve
                            </button>
                          )}
                          {mStatus === 'observer' && (
                            <button
                              type="button"
                              onClick={() => changeMemberStatus(item.id, 'registered')}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reinstate
                            </button>
                          )}
                          {mStatus === 'registered' && (
                            <button
                              type="button"
                              onClick={() => changeMemberStatus(item.id, 'observer')}
                              className="inline-flex items-center gap-1 rounded-md border border-[#DDD7CE] bg-[#FAF8F5] px-1.5 py-1 text-[11px] font-medium text-[#4A4640] hover:border-[#181715] hover:text-[#181715] cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              Observe
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openUpdateLinkModal(item, false)}
                            className="rounded-md p-1 text-[#6B655D] hover:bg-[#EFECE6] hover:text-[#C42026] cursor-pointer"
                            title="1-Click Update Link (WeChat / WhatsApp / Email)"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="rounded-md p-1 text-[#6B655D] hover:bg-[#EFECE6] hover:text-[#181715] cursor-pointer"
                            title="Edit member details"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(item)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-1.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                            title="Remove member"
                          >
                            <Trash2 className="h-3 w-3" />
                            Remove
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
      )}

      {/* Add / Edit Member Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalMode(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFEBE4] pb-3">
              <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                {modalMode === 'add' ? 'Add Association Member' : 'Edit Member Details'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#F5F1EA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={saveModal} className="mt-4 space-y-4">
              {modalErr && (
                <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs text-red-700">{modalErr}</div>
              )}

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Membership ID</label>
                  <input
                    type="text"
                    value={form.membership_id}
                    onChange={(e) => setForm({ ...form, membership_id: e.target.value })}
                    placeholder="Auto (e.g. 2026001) if blank"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 font-mono text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Phone#</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">WeChat</label>
                  <input
                    type="text"
                    value={form.wechat_id}
                    onChange={(e) => setForm({ ...form, wechat_id: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">WhatsApp</label>
                  <input
                    type="text"
                    value={form.whatsapp_id}
                    onChange={(e) => setForm({ ...form, whatsapp_id: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Hometown</label>
                  <input
                    type="text"
                    value={form.hometown}
                    onChange={(e) => setForm({ ...form, hometown: e.target.value })}
                    placeholder="e.g., Changsha, Hunan"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Fee</label>
                  <select
                    value={form.payment_status}
                    onChange={(e) => setForm({ ...form, payment_status: e.target.value as FeeStatus })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm"
                  >
                    <option value="paid">Paid</option>
                    <option value="pending">Unpaid</option>
                    <option value="volunteer">Volunteer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Membership Status</label>
                  <select
                    value={form.member_status}
                    onChange={(e) => setForm({ ...form, member_status: e.target.value as MemberStatus })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm"
                  >
                    <option value="registered">Registered</option>
                    <option value="pending">Pending</option>
                    <option value="observer">Observer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Payment Method</label>
                <input
                  type="text"
                  value={form.payment_method}
                  onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Internal Notes (Secretary / Treasurer)</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="e.g., 2026 e-transfer verified, or Mid-Autumn volunteer"
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[#EFEBE4] pt-4">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-xl border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#5E5952] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#C42026] px-5 py-2 text-xs font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : modalMode === 'add' ? 'Add Member' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 1-Click Personal Profile Update Link Modal */}
      {linkMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFEBE4] pb-3">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                  1-Click Digital Card &amp; Profile Update Link
                </h2>
                <p className="mt-0.5 text-xs text-[#6B655D]">
                  {linkMember.name} {linkMember.membership_id ? `(${linkMember.membership_id})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLinkMember(null);
                  setLinkData(null);
                  setLinkErr('');
                }}
                className="rounded-lg p-1.5 text-[#6B655D] hover:bg-[#F3EFEA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {(() => {
                const missing: string[] = [];
                if (!linkMember.wechat_id?.trim()) missing.push('WeChat ID');
                if (!linkMember.email?.trim()) missing.push('Email');
                if (!linkMember.phone?.trim()) missing.push('Phone#');
                if (!linkMember.whatsapp_id?.trim()) missing.push('WhatsApp');
                return missing.length > 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    Missing fields on file: <strong>{missing.join(', ')}</strong>
                  </div>
                ) : (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                    Core contact fields are filled — member can still update any detail via this link.
                  </div>
                );
              })()}

              {linkErr && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {linkErr}
                </div>
              )}

              {linkLoading ? (
                <div className="py-8 text-center text-sm text-[#7B746B]">Generating personal link...</div>
              ) : linkData ? (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B655D]">
                      Personal Update URL (valid 14 days)
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={linkData.url}
                        className="w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 font-mono text-xs text-[#181715]"
                      />
                      <button
                        type="button"
                        onClick={() => copyLinkText('url', linkData.url)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs font-medium text-[#181715] hover:border-[#181715] cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copiedKey === 'url' ? 'Copied!' : 'Copy URL'}
                      </button>
                      <a
                        href={linkData.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open Digital Membership Card & Update Form"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#C42026] bg-[#FDF2F2] px-3 py-2 text-xs font-semibold text-[#C42026] hover:bg-[#C42026] hover:text-white transition-colors"
                      >
                        Open
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => copyLinkText('wechat', linkData.wechat_text)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedKey === 'wechat' ? 'Copied for WeChat!' : 'Copy for WeChat'}
                    </button>

                    <a
                      href={linkData.whatsapp_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-4 py-2 text-xs font-semibold text-[#181715] hover:border-emerald-600 hover:text-emerald-700"
                    >
                      WhatsApp
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>

                    {linkMember.email && linkMember.email.includes('@') && (
                      <button
                        type="button"
                        onClick={() => openUpdateLinkModal(linkMember, true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E181D] cursor-pointer"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {linkData.emailed ? 'Email Sent ✓' : 'Send Email'}
                      </button>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Batch Member Renewal / Profile Update Email Modal */}
      {batchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#EFEBE4] pb-3">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                  Send Batch Profile Update &amp; Renewal Emails
                </h2>
                <p className="mt-0.5 text-xs text-[#6B655D]">
                  Sends a personalized 1-click update &amp; Digital Card link to matching members with an email on file.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBatchOpen(false)}
                className="rounded-lg p-1.5 text-[#6B655D] hover:bg-[#F3EFEA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-[#ECE7DF] bg-[#FAF8F5] px-3.5 py-2.5 text-xs text-[#4A4640]">
                Active filters:{' '}
                <strong>
                  Status: {memberStatusFilter || 'All'} · Fee: {feeFilter || 'All'} · Info: {missingFilter || 'All'}
                </strong>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3A3733]">
                  Optional Custom Note (appended to email)
                </label>
                <textarea
                  rows={3}
                  value={batchNote}
                  onChange={(e) => setBatchNote(e.target.value)}
                  placeholder="e.g., Please add your WeChat ID before our upcoming Spring Festival celebration!"
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-xs focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>

              {batchErr && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {batchErr}
                </div>
              )}

              {batchResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 space-y-1">
                  <div>
                    Matched: <strong>{batchResult.totalMatched}</strong> · Sent: <strong>{batchResult.sent}</strong> ·
                    Skipped (no email): <strong>{batchResult.skippedNoEmail}</strong> · Failed:{' '}
                    <strong>{batchResult.failed}</strong>
                  </div>
                  {batchResult.errors.length > 0 && (
                    <div className="text-[11px] text-red-700">{batchResult.errors[0]}</div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-[#EFEBE4] pt-4">
                <button
                  type="button"
                  onClick={() => setBatchOpen(false)}
                  className="rounded-xl border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#5E5952] cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={batchSending}
                  onClick={async () => {
                    setBatchSending(true);
                    setBatchErr('');
                    try {
                      const res = await api.batchSendRegistrationUpdateLinks({
                        member_status: memberStatusFilter || undefined,
                        fee: feeFilter || undefined,
                        missing: missingFilter || undefined,
                        custom_note: batchNote.trim() || undefined,
                      });
                      setBatchResult(res);
                    } catch (err) {
                      setBatchErr(err instanceof Error ? err.message : 'Batch send failed');
                    } finally {
                      setBatchSending(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-5 py-2 text-xs font-semibold text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {batchSending ? 'Sending...' : 'Send Emails'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
