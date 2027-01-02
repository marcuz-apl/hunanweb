import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Lock,
  MapPin,
  Megaphone,
  PauseCircle,
  Pencil,
  Pin,
  PlayCircle,
  Plus,
  QrCode,
  Search,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  api,
  formatDate,
  type Announcement,
  type AnnouncementAudience,
  type AnnouncementCategory,
  type AnnouncementCategoryColor,
  type AnnouncementCategoryItem,
  type EventRsvpItem,
} from '../lib/api';
import { CATEGORY_COLOR_BADGE_MAP, getAnnouncementCategoryDisplay } from '../components/AnnouncementBell';
import { useAdminDialog } from './AdminDialog';
import { VenueMapLink } from '../components/VenueMapLink';

const CATEGORY_COLOR_OPTIONS: Array<{ value: AnnouncementCategoryColor; label: string }> = [
  { value: 'crimson', label: 'Crimson' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'amber', label: 'Amber' },
  { value: 'emerald', label: 'Emerald' },
  { value: 'sky', label: 'Sky' },
  { value: 'violet', label: 'Violet' },
  { value: 'stone', label: 'Stone' },
];

interface FormState {
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  title: string;
  title_zh: string;
  body: string;
  body_zh: string;
  event_date: string;
  venue: string;
  venue_address: string;
  link_url: string;
  link_label: string;
  link_label_zh: string;
  is_banner: boolean;
  is_active: boolean;
  rsvp_enabled: boolean;
  rsvp_capacity: string;
  ticket_price_dollars: string;
  starts_at: string;
  expires_at: string;
}

const EMPTY_FORM: FormState = {
  category: 'event',
  audience: 'public',
  title: '',
  title_zh: '',
  body: '',
  body_zh: '',
  event_date: '',
  venue: '',
  venue_address: '',
  link_url: '',
  link_label: '',
  link_label_zh: '',
  is_banner: false,
  is_active: true,
  rsvp_enabled: false,
  rsvp_capacity: '',
  ticket_price_dollars: '',
  starts_at: '',
  expires_at: '',
};

const EMPTY_CAT_FORM = {
  label_en: '',
  label_zh: '',
  color: 'emerald' as AnnouncementCategoryColor,
  has_venue: true,
};

function toDateTimeLocal(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDateTimeLocal(val: string): string {
  if (!val.trim()) return '';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

function getScheduleStatus(item: Announcement): { label: string; cls: string } {
  if (!item.is_active) {
    return { label: 'Paused', cls: 'bg-stone-100 text-stone-600 ring-1 ring-stone-200' };
  }
  const now = new Date().toISOString();
  if (item.starts_at && item.starts_at > now) {
    return { label: 'Scheduled', cls: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/80' };
  }
  if (item.expires_at && item.expires_at < now) {
    return { label: 'Expired', cls: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80' };
  }
  return { label: 'Live Now', cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80' };
}

export function AnnouncementsAdminPage({
  isAdmin = true,
  canManageRsvps = isAdmin,
}: {
  isAdmin?: boolean;
  canManageRsvps?: boolean;
}) {
  const { confirmDialog } = useAdminDialog();
  const [items, setItems] = useState<Announcement[]>([]);
  const [categories, setCategories] = useState<AnnouncementCategoryItem[]>([]);
  const [counts, setCounts] = useState({ all: 0, live: 0, banner: 0, council: 0 });
  const [categoryFilter, setCategoryFilter] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [modalErr, setModalErr] = useState('');
  const [copiedRsvpId, setCopiedRsvpId] = useState<number | null>(null);

  // Quick inline category creator inside Add/Edit modal
  const [showInlineCatAdd, setShowInlineCatAdd] = useState(false);
  const [inlineCatForm, setInlineCatForm] = useState(EMPTY_CAT_FORM);
  const [inlineCatSaving, setInlineCatSaving] = useState(false);
  const [inlineCatErr, setInlineCatErr] = useState('');

  // Manage Categories modal (admin only)
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatForm, setNewCatForm] = useState(EMPTY_CAT_FORM);
  const [catSaving, setCatSaving] = useState(false);
  const [catErr, setCatErr] = useState('');

  // Admin RSVP attendee modal
  const [rsvpTarget, setRsvpTarget] = useState<Announcement | null>(null);
  const [rsvpItems, setRsvpItems] = useState<EventRsvpItem[]>([]);
  const [rsvpSummary, setRsvpSummary] = useState({
    totalResponses: 0,
    attendingResponses: 0,
    attendingGuests: 0,
    cancelledCount: 0,
    checkedInResponses: 0,
    checkedInGuests: 0,
  });
  const [rsvpLoading, setRsvpLoading] = useState(false);
  const [rsvpSearch, setRsvpSearch] = useState('');
  const [showDoorQr, setShowDoorQr] = useState(false);
  const [doorQrNonce, setDoorQrNonce] = useState(0);
  const [copiedCheckIn, setCopiedCheckIn] = useState(false);

  // Auto-refresh RSVP & Check-In status every 4s while the RSVP / Door QR modal is open
  useEffect(() => {
    if (!rsvpTarget) return;
    const targetId = rsvpTarget.id;
    const timer = window.setInterval(() => {
      api
        .getAdminEventRsvps(targetId)
        .then((res) => {
          setRsvpItems(res.items);
          setRsvpSummary({
            ...res.summary,
            checkedInResponses: res.summary.checkedInResponses ?? 0,
            checkedInGuests: res.summary.checkedInGuests ?? 0,
          });
        })
        .catch(() => {});
    }, 4000);
    return () => window.clearInterval(timer);
  }, [rsvpTarget?.id]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminAnnouncements({
        category: categoryFilter || undefined,
        audience: audienceFilter || undefined,
        q: q.trim() || undefined,
      });
      setItems(res.items);
      if (Array.isArray(res.categories)) setCategories(res.categories);
      setCounts(res.counts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [categoryFilter, audienceFilter, q]);

  const selectedCategoryMeta = useMemo(
    () => categories.find((c) => c.slug === form.category),
    [categories, form.category]
  );

  const showVenueBox = Boolean(
    selectedCategoryMeta
      ? selectedCategoryMeta.has_venue
      : ['event', 'training', 'meeting'].includes(form.category)
  ) || Boolean(form.venue.trim() || form.venue_address.trim());

  const openAdd = () => {
    setModalMode('add');
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalErr('');
    setShowInlineCatAdd(false);
    setInlineCatForm(EMPTY_CAT_FORM);
    setInlineCatErr('');
  };

  const openEdit = (item: Announcement) => {
    setModalMode('edit');
    setEditingId(item.id);
    setForm({
      category: item.category,
      audience: item.audience,
      title: item.title,
      title_zh: item.title_zh,
      body: item.body,
      body_zh: item.body_zh,
      event_date: item.event_date,
      venue: item.venue || '',
      venue_address: item.venue_address || '',
      link_url: item.link_url,
      link_label: item.link_label,
      link_label_zh: item.link_label_zh,
      is_banner: item.is_banner,
      is_active: item.is_active,
      rsvp_enabled: Boolean(item.rsvp_enabled),
      rsvp_capacity: item.rsvp_capacity && item.rsvp_capacity > 0 ? String(item.rsvp_capacity) : '',
      ticket_price_dollars:
        item.ticket_price_cents && item.ticket_price_cents > 0
          ? (item.ticket_price_cents / 100).toFixed(2)
          : '',
      starts_at: toDateTimeLocal(item.starts_at),
      expires_at: toDateTimeLocal(item.expires_at),
    });
    setModalErr('');
    setShowInlineCatAdd(false);
    setInlineCatErr('');
  };

  const handleCreateCategory = async (
    payload: typeof EMPTY_CAT_FORM,
    source: 'modal' | 'inline'
  ) => {
    if (!payload.label_en.trim() && !payload.label_zh.trim()) {
      if (source === 'inline') setInlineCatErr('Enter an English or Chinese category name.');
      else setCatErr('Enter an English or Chinese category name.');
      return;
    }
    if (source === 'inline') {
      setInlineCatSaving(true);
      setInlineCatErr('');
    } else {
      setCatSaving(true);
      setCatErr('');
    }
    try {
      const res = await api.createAdminAnnouncementCategory({
        label_en: payload.label_en.trim(),
        label_zh: payload.label_zh.trim(),
        color: payload.color,
        has_venue: payload.has_venue,
      });
      setCategories((prev) => [...prev, res.item]);
      if (source === 'inline') {
        setForm((prev) => ({ ...prev, category: res.item.slug }));
        setInlineCatForm(EMPTY_CAT_FORM);
        setShowInlineCatAdd(false);
      } else {
        setNewCatForm(EMPTY_CAT_FORM);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create category';
      if (source === 'inline') setInlineCatErr(msg);
      else setCatErr(msg);
    } finally {
      if (source === 'inline') setInlineCatSaving(false);
      else setCatSaving(false);
    }
  };

  const handleDeleteCategory = async (cat: AnnouncementCategoryItem) => {
    const ok = await confirmDialog({
      title: 'Delete Custom Category',
      message: `Delete custom category "${cat.label_en}"?`,
      detail: 'Any existing entries using this category will be reassigned to Notice.',
      confirmLabel: 'Delete Category',
    });
    if (!ok) return;
    setCatErr('');
    try {
      await api.deleteAdminAnnouncementCategory(cat.id);
      if (categoryFilter === cat.slug) setCategoryFilter('');
      await load();
    } catch (err) {
      setCatErr(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const openRsvpModal = async (item: Announcement, withDoorQr = false) => {
    setRsvpTarget(item);
    setShowDoorQr(withDoorQr);
    setDoorQrNonce((n) => n + 1);
    setRsvpLoading(true);
    try {
      const res = await api.getAdminEventRsvps(item.id);
      setRsvpItems(res.items);
      setRsvpSummary({
        ...res.summary,
        checkedInResponses: res.summary.checkedInResponses ?? 0,
        checkedInGuests: res.summary.checkedInGuests ?? 0,
      });
    } finally {
      setRsvpLoading(false);
    }
  };

  const toggleRsvpStatus = async (r: EventRsvpItem) => {
    const nextStatus = r.status === 'attending' ? 'cancelled' : 'attending';
    await api.updateAdminRsvp(r.id, { status: nextStatus });
    if (rsvpTarget) {
      await openRsvpModal(rsvpTarget);
      await load();
    }
  };

  const toggleRsvpCheckIn = async (r: EventRsvpItem) => {
    await api.updateAdminRsvp(r.id, { checked_in: !r.checked_in });
    if (rsvpTarget) {
      await openRsvpModal(rsvpTarget);
    }
  };

  const deleteRsvpRow = async (r: EventRsvpItem) => {
    const ok = await confirmDialog({
      title: 'Delete RSVP Entry',
      message: `Delete RSVP from "${r.name}"?`,
      detail: 'This removes their RSVP response and guest count from this event.',
      confirmLabel: 'Delete RSVP',
    });
    if (!ok) return;
    await api.deleteAdminRsvp(r.id);
    if (rsvpTarget) {
      await openRsvpModal(rsvpTarget);
      await load();
    }
  };

  const copyRsvpLink = (id: number) => {
    const url = `${window.location.origin}/rsvp/${id}`;
    navigator.clipboard?.writeText(url);
    setCopiedRsvpId(id);
    setTimeout(() => setCopiedRsvpId((cur) => (cur === id ? null : cur)), 1800);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalErr('');
    if (!form.title.trim() && !form.title_zh.trim()) {
      setModalErr('Please enter an English or Chinese title.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        category: form.category,
        audience: form.audience,
        title: form.title.trim(),
        title_zh: form.title_zh.trim(),
        body: form.body.trim(),
        body_zh: form.body_zh.trim(),
        event_date: form.event_date.trim(),
        venue: form.venue.trim(),
        venue_address: form.venue_address.trim(),
        link_url: form.link_url.trim(),
        link_label: form.link_label.trim(),
        link_label_zh: form.link_label_zh.trim(),
        is_banner: form.is_banner,
        is_active: form.is_active,
        rsvp_enabled: form.rsvp_enabled,
        rsvp_capacity: form.rsvp_enabled ? Math.max(0, Number(form.rsvp_capacity) || 0) : 0,
        ticket_price_cents: form.rsvp_enabled
          ? Math.max(0, Math.round((parseFloat(form.ticket_price_dollars || '0') || 0) * 100))
          : 0,
        starts_at: fromDateTimeLocal(form.starts_at),
        expires_at: fromDateTimeLocal(form.expires_at),
      };
      if (modalMode === 'add') {
        await api.createAdminAnnouncement(payload);
      } else if (modalMode === 'edit' && editingId !== null) {
        await api.updateAdminAnnouncement(editingId, payload);
      }
      setModalMode(null);
      await load();
    } catch (err) {
      setModalErr(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: Announcement) => {
    await api.updateAdminAnnouncement(item.id, { is_active: !item.is_active });
    await load();
  };

  const toggleBanner = async (item: Announcement) => {
    await api.updateAdminAnnouncement(item.id, { is_banner: !item.is_banner });
    await load();
  };

  const remove = async (item: Announcement) => {
    const ok = await confirmDialog({
      title: 'Delete Event / Notice',
      message: `Delete "${item.title || item.title_zh}"?`,
      detail: 'This permanently deletes this entry and any attached RSVP responses.',
      confirmLabel: 'Delete Entry',
    });
    if (!ok) return;
    await api.deleteAdminAnnouncement(item.id);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-editorial text-3xl font-semibold text-[#181715]">
            <Megaphone className="h-7 w-7 text-[#C42026]" />
            Events &amp; Notices
          </h1>
          <p className="mt-1 text-sm text-[#6B655D] tabular-nums">
            Publish Events, Trainings, Committee Meetings, custom categories, GPS venues, and RSVPs to the Header Bell &amp; Top Banner.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setCatErr('');
                setNewCatForm(EMPTY_CAT_FORM);
                setCatModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#181715] hover:border-[#181715] cursor-pointer"
            >
              <Tag className="h-4 w-4 text-[#C42026]" />
              Manage Categories
            </button>
          )}
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Event / Notice
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className={`grid gap-4 sm:grid-cols-2 ${isAdmin ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        {[
          { label: 'Total Entries', val: counts.all, icon: Megaphone, accent: 'text-[#181715]' },
          { label: 'Live in Header Bell', val: counts.live, icon: Bell, accent: 'text-emerald-700' },
          { label: 'Pinned as Top Banner', val: counts.banner, icon: Pin, accent: 'text-[#C42026]' },
          ...(isAdmin
            ? [{ label: 'Council Only', val: counts.council, icon: Lock, accent: 'text-amber-800' }]
            : []),
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center justify-between rounded-2xl border border-[#E5E0D8] bg-white p-4"
            >
              <div>
                <div className="text-xs font-medium text-[#6B655D]">{card.label}</div>
                <div className={`mt-1 font-editorial text-2xl font-semibold tabular-nums ${card.accent}`}>
                  {card.val}
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF8F5] text-[#6B655D] ring-1 ring-[#ECE6DD]">
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter('')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              categoryFilter === ''
                ? 'bg-[#181715] text-white'
                : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => setCategoryFilter(c.slug)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                categoryFilter === c.slug
                  ? 'bg-[#181715] text-white'
                  : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
              }`}
            >
              {c.label_en}
            </button>
          ))}

          {isAdmin && (
            <select
              aria-label="Filter by audience"
              value={audienceFilter}
              onChange={(e) => setAudienceFilter(e.target.value)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium cursor-pointer focus:outline-none ${
                audienceFilter
                  ? 'border-[#C42026] bg-[#FDF2F2] text-[#C42026]'
                  : 'border-[#E2DCD2] bg-white text-[#3A3733] hover:border-[#181715]'
              }`}
            >
              <option value="">All Audiences</option>
              <option value="public">Public</option>
              <option value="council">Council Only</option>
            </select>
          )}
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search events, venues, notices..."
            className="w-full rounded-xl border border-[#DDD7CE] bg-white py-2 pr-3 pl-9 text-sm focus:border-[#C42026] focus:outline-none"
          />
        </div>
      </div>

      {/* Events & Notices List */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-10 text-center text-sm text-[#7B746B]">
            Loading events &amp; notices...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-12 text-center">
            <Bell className="mx-auto h-9 w-9 text-[#C8C0B4]" />
            <h2 className="mt-3 font-editorial text-xl font-semibold text-[#181715]">No events or notices yet</h2>
            <p className="mt-1 text-sm text-[#6B655D]">
              Click <strong>New Event / Notice</strong> to publish upcoming Events, Trainings, or Committee Meetings to the Header Bell.
            </p>
          </div>
        ) : (
          items.map((item) => {
            const cat = getAnnouncementCategoryDisplay(item);
            const sched = getScheduleStatus(item);
            return (
              <div
                key={item.id}
                className={`rounded-2xl border bg-white p-5 transition-colors ${
                  item.is_active ? 'border-[#E5E0D8]' : 'border-[#ECE7E0] bg-[#FAF8F5]/70 opacity-85'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cat.badgeCls}`}
                      >
                        {cat.en}
                        {cat.zh && cat.zh !== cat.en ? ` / ${cat.zh}` : ''}
                      </span>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sched.cls}`}>
                        {sched.label}
                      </span>
                      {item.audience === 'council' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#181715] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          <Lock className="h-3 w-3" />
                          Council Only
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F1EA] px-2.5 py-0.5 text-[11px] font-medium text-[#5E5952]">
                          <Globe className="h-3 w-3" />
                          Public
                        </span>
                      )}
                      {item.is_banner && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#C42026] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          <Pin className="h-3 w-3" />
                          Top Banner
                        </span>
                      )}
                      {item.rsvp_enabled && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200/80 tabular-nums">
                          <Users className="h-3 w-3" />
                          RSVP: {item.rsvp_guests ?? 0}
                          {item.rsvp_capacity && item.rsvp_capacity > 0 ? ` / ${item.rsvp_capacity}` : ''} guests
                        </span>
                      )}
                      {item.event_date && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5E5952]">
                          <Calendar className="h-3.5 w-3.5 text-[#C42026]" />
                          {item.event_date}
                        </span>
                      )}
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <div className="font-semibold text-[#181715]">{item.title || '—'}</div>
                        {item.body && (
                          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#5E5952]">{item.body}</p>
                        )}
                      </div>
                      {(item.title_zh || item.body_zh) && (
                        <div className="md:border-l md:border-[#EFEBE4] md:pl-4">
                          <div className="font-semibold text-[#181715]">{item.title_zh || '—'}</div>
                          {item.body_zh && (
                            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#5E5952]">
                              {item.body_zh}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <VenueMapLink venue={item.venue} venueAddress={item.venue_address} variant="compact" />

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-[#7B746B]">
                      {item.link_url && (
                        <span className="inline-flex min-w-0 items-center gap-1 font-mono text-[#4A4640] break-all">
                          <ExternalLink className="h-3 w-3 shrink-0 text-[#C42026]" />
                          {item.link_label || 'Link'}: {item.link_url}
                        </span>
                      )}
                      {item.starts_at && <span>Starts: {formatDate(item.starts_at)}</span>}
                      {item.expires_at && <span>Expires: {formatDate(item.expires_at)}</span>}
                      <span>Updated: {formatDate(item.updated_at)}</span>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex max-w-full flex-wrap items-center gap-1.5">
                    {item.rsvp_enabled && (
                      <>
                        <button
                          type="button"
                          onClick={() => copyRsvpLink(item.id)}
                          title="Copy shareable RSVP link for WeChat/WhatsApp"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
                        >
                          {copiedRsvpId === item.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-700" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              RSVP Link
                            </>
                          )}
                        </button>
                        {canManageRsvps ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openRsvpModal(item, false)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer tabular-nums"
                            >
                              <Users className="h-3.5 w-3.5" />
                              RSVPs ({item.rsvp_guests ?? 0})
                            </button>
                            <button
                              type="button"
                              onClick={() => openRsvpModal(item, true)}
                              title="Open Venue Door Check-In QR Poster"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#C42026] bg-[#FDF2F2] px-2.5 py-1.5 text-xs font-semibold text-[#C42026] hover:bg-[#C42026] hover:text-white transition-colors cursor-pointer"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              Door Check-In QR
                            </button>
                          </>
                        ) : (
                          <a
                            href={`/api/public/events-notices/${item.id}/checkin-qr.png`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open Venue Door Check-In QR Poster"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#C42026] bg-[#FDF2F2] px-2.5 py-1.5 text-xs font-semibold text-[#C42026] hover:bg-[#C42026] hover:text-white transition-colors"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            Door Check-In QR
                          </a>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleActive(item)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        item.is_active
                          ? 'border-[#DDD7CE] bg-[#FAF8F5] text-[#4A4640] hover:border-[#181715]'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      {item.is_active ? (
                        <>
                          <PauseCircle className="h-3.5 w-3.5" />
                          Pause
                        </>
                      ) : (
                        <>
                          <PlayCircle className="h-3.5 w-3.5" />
                          Activate
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBanner(item)}
                      title={item.is_banner ? 'Remove from Top Banner' : 'Pin as Urgent Top Banner'}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        item.is_banner
                          ? 'border-[#C42026] bg-[#FDF2F2] text-[#C42026]'
                          : 'border-[#DDD7CE] bg-white text-[#4A4640] hover:border-[#C42026] hover:text-[#C42026]'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                      {item.is_banner ? 'Unpin Banner' : 'Top Banner'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="rounded-lg border border-[#DDD7CE] bg-white p-1.5 text-[#5E5952] hover:border-[#181715] hover:text-[#181715] cursor-pointer"
                      title="Edit entry"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalMode(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFEBE4] pb-3">
              <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                {modalMode === 'add' ? 'New Event / Notice' : 'Edit Event / Notice'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#F5F1EA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              {modalErr && (
                <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs text-red-700">{modalErr}</div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-[#4A4640]">Category *</label>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowInlineCatAdd((v) => !v);
                          setInlineCatErr('');
                        }}
                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#C42026] hover:underline cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        {showInlineCatAdd ? 'Close' : 'Add Category'}
                      </button>
                    )}
                  </div>
                  <select
                    value={form.category}
                    onChange={(e) => {
                      const nextCat = e.target.value as AnnouncementCategory;
                      setForm((prev) => ({ ...prev, category: nextCat }));
                    }}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm"
                  >
                    {categories.length > 0 ? (
                      categories.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.label_en}
                          {c.label_zh && c.label_zh !== c.label_en ? ` (${c.label_zh})` : ''}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="event">Event (社区活动)</option>
                        <option value="training">Training (培训讲座)</option>
                        <option value="meeting">Committee Meeting (理事会会议)</option>
                        <option value="notice">Notice (重要通知)</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Audience *</label>
                  <select
                    value={isAdmin ? form.audience : 'public'}
                    disabled={!isAdmin}
                    onChange={(e) => setForm({ ...form, audience: e.target.value as AnnouncementAudience })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm disabled:opacity-75"
                  >
                    <option value="public">Public (Visible to all website visitors)</option>
                    {isAdmin && (
                      <option value="council">Council Only (Logged-in Admins &amp; Council Portal members)</option>
                    )}
                  </select>
                  {isAdmin && form.category === 'meeting' && form.audience === 'public' && (
                    <p className="mt-1 text-[11px] text-amber-700">
                      Tip: Switch Audience to <strong>Council Only</strong> if this meeting includes private Zoom links or board notes.
                    </p>
                  )}
                </div>
              </div>

              {/* Inline Quick Category Creator */}
              {isAdmin && showInlineCatAdd && (
                <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#181715]">Quick Add Custom Category</span>
                    <button
                      type="button"
                      onClick={() => setShowInlineCatAdd(false)}
                      className="text-xs text-[#7B746B] hover:text-[#181715] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  {inlineCatErr && <div className="text-xs text-red-700">{inlineCatErr}</div>}
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <input
                      type="text"
                      value={inlineCatForm.label_en}
                      onChange={(e) => setInlineCatForm({ ...inlineCatForm, label_en: e.target.value })}
                      placeholder="English name (e.g., Sports)"
                      className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs focus:border-[#C42026] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={inlineCatForm.label_zh}
                      onChange={(e) => setInlineCatForm({ ...inlineCatForm, label_zh: e.target.value })}
                      placeholder="Secondary language category name"
                      className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs focus:border-[#C42026] focus:outline-none"
                    />
                    <select
                      value={inlineCatForm.color}
                      onChange={(e) =>
                        setInlineCatForm({ ...inlineCatForm, color: e.target.value as AnnouncementCategoryColor })
                      }
                      className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                    >
                      {CATEGORY_COLOR_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          Badge: {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-[#4A4640] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inlineCatForm.has_venue}
                        onChange={(e) => setInlineCatForm({ ...inlineCatForm, has_venue: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#C42026]"
                      />
                      Enable Venue &amp; GPS address field
                    </label>
                    <button
                      type="button"
                      disabled={inlineCatSaving}
                      onClick={() => handleCreateCategory(inlineCatForm, 'inline')}
                      className="rounded-lg bg-[#181715] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#C42026] disabled:opacity-60 cursor-pointer"
                    >
                      {inlineCatSaving ? 'Adding...' : 'Save & Select Category'}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Title (English)</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., 2026 Summer BBQ & Family Picnic"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Title (Secondary Language)</label>
                  <input
                    type="text"
                    value={form.title_zh}
                    onChange={(e) => setForm({ ...form, title_zh: e.target.value })}
                    placeholder="例如：2026 社区夏日烧烤联谊"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col">
                  <label className="block text-xs font-medium text-[#4A4640]">Message / Details (English)</label>
                  <textarea
                    rows={3}
                    value={form.body}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                    placeholder="Short description, schedule, or registration instructions..."
                    className="mt-1 w-full flex-1 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col">
                  <label className="block text-xs font-medium text-[#4A4640]">Message / Details (Secondary Language)</label>
                  <textarea
                    rows={3}
                    value={form.body_zh}
                    onChange={(e) => setForm({ ...form, body_zh: e.target.value })}
                    placeholder="活动简介、流程或报名说明..."
                    className="mt-1 w-full flex-1 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              </div>

              {/* Venue & GPS Box (Event, Training, Committee Meeting, and custom categories with has_venue) */}
              {showVenueBox && (
                <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] p-4 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#181715]">
                    <MapPin className="h-3.5 w-3.5 text-[#C42026]" />
                    Venue &amp; GPS Navigation (Optional)
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#4A4640]">Venue Name</label>
                      <input
                        type="text"
                        value={form.venue}
                        onChange={(e) => setForm({ ...form, venue: e.target.value })}
                        placeholder="e.g., Bowness Park Picnic Site #3"
                        className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-sm focus:border-[#C42026] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A4640]">
                        GPS Address or Coordinates (Lat, Lng)
                      </label>
                      <input
                        type="text"
                        value={form.venue_address}
                        onChange={(e) => setForm({ ...form, venue_address: e.target.value })}
                        placeholder="e.g., 123 Main St, City, Province or 51.0972, -114.2185"
                        className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-sm focus:border-[#C42026] focus:outline-none"
                      />
                    </div>
                  </div>
                  {(form.venue.trim() || form.venue_address.trim()) && (
                    <div className="border-t border-[#E6E0D6] pt-2">
                      <div className="text-[11px] font-medium text-[#7B746B]">Live Map / GPS Preview:</div>
                      <VenueMapLink venue={form.venue} venueAddress={form.venue_address} variant="compact" />
                    </div>
                  )}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Event Date / Time Badge (Optional)</label>
                  <input
                    type="text"
                    value={form.event_date}
                    onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                    placeholder="e.g., Sat, Jul 18 · 11:30 AM – 4:00 PM"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Action Link URL (Optional)</label>
                  <input
                    type="text"
                    value={form.link_url}
                    onChange={(e) => setForm({ ...form, link_url: e.target.value })}
                    placeholder="/page/members, /post/2263/..., or https://..."
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 font-mono text-xs focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Link Label (English, Optional)</label>
                  <input
                    type="text"
                    value={form.link_label}
                    onChange={(e) => setForm({ ...form, link_label: e.target.value })}
                    placeholder="e.g., Register Now"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Link Label (Secondary Language, Optional)</label>
                  <input
                    type="text"
                    value={form.link_label_zh}
                    onChange={(e) => setForm({ ...form, link_label_zh: e.target.value })}
                    placeholder="例如：立即报名"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    Starts At (Optional — leave blank to publish now)
                  </label>
                  <input
                    type="datetime-local"
                    min="1900-01-01T00:00"
                    max="9999-12-31T23:59"
                    value={form.starts_at}
                    onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    Auto-Expires At (Optional — auto-hides after event)
                  </label>
                  <input
                    type="datetime-local"
                    min="1900-01-01T00:00"
                    max="9999-12-31T23:59"
                    value={form.expires_at}
                    onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-[#EFEBE4] bg-[#FAF8F5] px-4 py-3">
                <div className="flex flex-wrap items-center gap-6">
                  <label className="flex items-center gap-2 text-sm font-medium text-[#181715] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                      className="h-4 w-4 accent-[#C42026]"
                    />
                    Active (show in Header Bell)
                  </label>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#181715] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_banner}
                      onChange={(e) => setForm({ ...form, is_banner: e.target.checked })}
                      className="h-4 w-4 accent-[#C42026]"
                    />
                    Highlight as Urgent Top Banner
                  </label>
                  <label className="flex items-center gap-2 text-sm font-medium text-[#181715] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.rsvp_enabled}
                      onChange={(e) => setForm({ ...form, rsvp_enabled: e.target.checked })}
                      className="h-4 w-4 accent-[#C42026]"
                    />
                    Enable Event RSVP Sign-Up Sheet
                  </label>
                </div>

                {form.rsvp_enabled && (
                  <div className="flex flex-wrap items-center gap-4 border-t border-[#E6E0D6] pt-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-[#4A4640]">
                        Max Seat Capacity (0 = unlimited):
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={form.rsvp_capacity}
                        onChange={(e) => setForm({ ...form, rsvp_capacity: e.target.value })}
                        placeholder="Unlimited"
                        className="w-28 rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs tabular-nums focus:border-[#C42026] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-[#4A4640]">Ticket Price ($):</label>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        max={10000}
                        value={form.ticket_price_dollars}
                        onChange={(e) => setForm({ ...form, ticket_price_dollars: e.target.value })}
                        placeholder="0.00 (Free)"
                        className="w-28 rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs tabular-nums focus:border-[#C42026] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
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
                  {saving ? 'Saving...' : modalMode === 'add' ? 'Publish Entry' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Categories Modal (Admin Only) */}
      {isAdmin && catModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setCatModalOpen(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFEBE4] pb-3">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                  Events &amp; Notices Categories
                </h2>
                <p className="mt-0.5 text-xs text-[#6B655D]">
                  Add custom bilingual categories (e.g. Sports, Volunteering, Gala) and toggle GPS Venue support.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#F5F1EA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {catErr && <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs text-red-700">{catErr}</div>}

            <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] p-4 space-y-3">
              <div className="text-xs font-semibold text-[#181715]">Add New Category</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-[#4A4640]">Name (English) *</label>
                  <input
                    type="text"
                    value={newCatForm.label_en}
                    onChange={(e) => setNewCatForm({ ...newCatForm, label_en: e.target.value })}
                    placeholder="e.g., Sports & Recreation"
                    className="mt-1 w-full rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-sm focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4A4640]">Name (Secondary Language)</label>
                  <input
                    type="text"
                    value={newCatForm.label_zh}
                    onChange={(e) => setNewCatForm({ ...newCatForm, label_zh: e.target.value })}
                    placeholder="例如：文体活动"
                    className="mt-1 w-full rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-sm focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={newCatForm.color}
                    onChange={(e) =>
                      setNewCatForm({ ...newCatForm, color: e.target.value as AnnouncementCategoryColor })
                    }
                    className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  >
                    {CATEGORY_COLOR_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        Badge: {c.label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 text-xs text-[#4A4640] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newCatForm.has_venue}
                      onChange={(e) => setNewCatForm({ ...newCatForm, has_venue: e.target.checked })}
                      className="h-3.5 w-3.5 accent-[#C42026]"
                    />
                    Include Venue &amp; GPS box
                  </label>
                </div>
                <button
                  type="button"
                  disabled={catSaving}
                  onClick={() => handleCreateCategory(newCatForm, 'modal')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C42026] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {catSaving ? 'Adding...' : 'Add Category'}
                </button>
              </div>
            </div>

            <div className="divide-y divide-[#F0ECE5] rounded-xl border border-[#E5E0D8]">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${CATEGORY_COLOR_BADGE_MAP[cat.color]}`}
                    >
                      {cat.label_en}
                      {cat.label_zh && cat.label_zh !== cat.label_en ? ` / ${cat.label_zh}` : ''}
                    </span>
                    <span className="font-mono text-[11px] text-[#8A8379]">{cat.slug}</span>
                    {cat.has_venue && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-medium text-[#5E5952] ring-1 ring-[#E6E0D6]">
                        <MapPin className="h-2.5 w-2.5 text-[#C42026]" />
                        Venue / GPS
                      </span>
                    )}
                  </div>
                  {cat.is_system ? (
                    <span className="text-[11px] text-[#9E978D]">Built-in</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Admin Event RSVP Attendee List Modal (only closes via X button) */}
      {rsvpTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            className="max-h-[88vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white shadow-2xl flex flex-col"
          >
            <div className="border-b border-[#EFEBE4] bg-[#FAF8F5] px-4 sm:px-6 py-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2
                  className="min-w-0 flex-1 truncate font-editorial text-lg sm:text-xl font-semibold text-[#181715]"
                  title={`Event Check-In — ${rsvpTarget.title || rsvpTarget.title_zh}`}
                >
                  Event Check-In — {rsvpTarget.title || rsvpTarget.title_zh}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setRsvpTarget(null);
                    setShowDoorQr(false);
                    setRsvpSearch('');
                  }}
                  className="shrink-0 rounded-lg p-1.5 text-[#7B746B] hover:bg-[#EFECE6] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live
                  </span>
                  <p className="text-xs text-[#6B655D] tabular-nums">
                    {rsvpSummary.attendingGuests} attending guest{rsvpSummary.attendingGuests === 1 ? '' : 's'} (
                    {rsvpSummary.attendingResponses} response{rsvpSummary.attendingResponses === 1 ? '' : 's'})
                    {' · '}
                    <span className="font-semibold text-emerald-700">
                      {rsvpSummary.checkedInGuests} checked in
                    </span>
                    {rsvpSummary.cancelledCount > 0 ? ` · ${rsvpSummary.cancelledCount} cancelled` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDoorQr((v) => {
                        if (!v) setDoorQrNonce((n) => n + 1);
                        return !v;
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      showDoorQr
                        ? 'border-[#C42026] bg-[#C42026] text-white'
                        : 'border-[#C42026] bg-[#FDF2F2] text-[#C42026] hover:bg-[#C42026] hover:text-white'
                    }`}
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    Door Check-In QR
                  </button>
                  <a
                    href={`/api/admin/events-notices/${rsvpTarget.id}/rsvps/export.csv`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:border-[#181715]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#C42026]" />
                    Export CSV
                  </a>
                </div>
              </div>
            </div>

            {showDoorQr && (
              <div className="shrink-0 flex flex-wrap items-center gap-4 border-b border-[#EFEBE4] bg-[#FDFBF9] px-6 py-4">
                <img
                  key={`${rsvpTarget.id}-${rsvpTarget.is_active ? 1 : 0}-${doorQrNonce}`}
                  src={`/api/public/events-notices/${rsvpTarget.id}/checkin-qr.png?v=${rsvpTarget.is_active ? 1 : 0}&t=${doorQrNonce}`}
                  alt="Venue Door Check-In QR"
                  className="mx-auto sm:mx-0 h-52 w-52 sm:h-56 sm:w-56 shrink-0 rounded-2xl border border-[#E5E0D8] bg-white p-2.5 object-contain shadow-sm"
                />
                <div className="min-w-0 flex-1 space-y-2 text-xs">
                  <div className="font-semibold text-[#181715]">
                    Venue Door Self Check-In QR Poster
                  </div>
                  <p className="text-[#5E5952]">
                    Print or display this QR code at the venue entrance. Guests scan it with WeChat or their phone camera to check in automatically by Name, WeChat ID, Phone#, or Email.
                  </p>
                  {!rsvpTarget.is_active && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                      This event is currently Inactive — you can preview and print this QR poster now, and guests will be able to check in once the event is activated.
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`/api/public/events-notices/${rsvpTarget.id}/checkin-qr.png`}
                      download={`event-${rsvpTarget.id}-checkin-qr.png`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#C42026] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#9E181D]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Save QR Poster PNG
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/checkin/${rsvpTarget.id}`;
                        navigator.clipboard?.writeText(url).catch(() => {});
                        setCopiedCheckIn(true);
                        setTimeout(() => setCopiedCheckIn(false), 1800);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:border-[#181715] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedCheckIn ? 'Copied!' : 'Copy Check-In Link'}
                    </button>
                    <a
                      href={`/checkin/${rsvpTarget.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:border-[#181715]"
                    >
                      Open Page
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            )}

            <div className="border-b border-[#EFEBE4] bg-white px-6 py-2.5">
              <div className="relative max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8379]" />
                <input
                  type="text"
                  value={rsvpSearch}
                  onChange={(e) => setRsvpSearch(e.target.value)}
                  placeholder="Search attendee name, WeChat, phone..."
                  className="w-full rounded-lg border border-[#DDD7CE] bg-[#FAF8F5] py-1.5 pr-3 pl-8 text-xs focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-y-auto overflow-x-auto flex-1">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 border-b border-[#EFEBE4] bg-[#FAF8F5] text-[10px] font-semibold uppercase tracking-tight text-[#6B655D]">
                  <tr>
                    <th className="whitespace-nowrap px-2 py-2">Name</th>
                    <th className="whitespace-nowrap px-1.5 py-2 text-center">Qty</th>
                    <th className="whitespace-nowrap px-2 py-2">Contact</th>
                    <th className="hidden sm:table-cell whitespace-nowrap px-2 py-2">Note</th>
                    <th className="whitespace-nowrap px-1.5 py-2">Status</th>
                    <th className="whitespace-nowrap px-2 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE5]">
                  {rsvpLoading ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-[#7B746B]">
                        Loading RSVPs...
                      </td>
                    </tr>
                  ) : rsvpItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-[#7B746B]">
                        No RSVPs submitted yet. Copy the RSVP Link and share it in WeChat!
                      </td>
                    </tr>
                  ) : (
                    rsvpItems
                      .filter((r) => {
                        const q = rsvpSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          r.name.toLowerCase().includes(q) ||
                          (r.wechat_id || '').toLowerCase().includes(q) ||
                          (r.whatsapp_id || '').toLowerCase().includes(q) ||
                          (r.phone || '').toLowerCase().includes(q) ||
                          (r.email || '').toLowerCase().includes(q)
                        );
                      })
                      .map((r) => (
                      <tr key={r.id} className={r.status === 'cancelled' ? 'bg-stone-50 opacity-70' : 'bg-white'}>
                        <td className="max-w-[88px] whitespace-nowrap px-1.5 py-1.5 font-medium text-[#181715]">
                          <div className="max-w-[84px] truncate" title={r.name}>{r.name}</div>
                          <div className="text-[10px] text-[#8A8379] tabular-nums">{r.created_at.slice(0, 10)}</div>
                        </td>
                        <td className="whitespace-nowrap px-1 py-1.5 text-center font-semibold tabular-nums">
                          {r.guests}
                        </td>
                        <td className="max-w-[92px] whitespace-nowrap px-1.5 py-1.5 text-[#4A4640]">
                          {r.wechat_id && (
                            <div className="max-w-[88px] truncate font-mono" title={`WeChat: ${r.wechat_id}`}>
                              WX:{r.wechat_id}
                            </div>
                          )}
                          {r.whatsapp_id && (
                            <div className="max-w-[88px] truncate font-mono" title={`WhatsApp: ${r.whatsapp_id}`}>
                              WA:{r.whatsapp_id}
                            </div>
                          )}
                          {r.phone && <div className="max-w-[88px] truncate font-mono" title={r.phone}>{r.phone}</div>}
                          {r.email && <div className="max-w-[88px] truncate" title={r.email}>{r.email}</div>}
                          {!r.wechat_id && !r.whatsapp_id && !r.email && !r.phone && (
                            <span className="text-[#9E978D]">—</span>
                          )}
                        </td>
                        <td className="hidden sm:table-cell max-w-[68px] truncate whitespace-nowrap px-1.5 py-1.5 text-[#5E5952]" title={r.note || undefined}>
                          {r.note || '—'}
                        </td>
                        <td className="whitespace-nowrap px-1.5 py-1.5">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                              r.status === 'attending'
                                ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/70'
                                : 'bg-stone-200 text-stone-600'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {r.status === 'attending' && (
                              <button
                                type="button"
                                onClick={() => toggleRsvpCheckIn(r)}
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer transition-colors ${
                                  r.checked_in
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                    : 'border-[#DDD7CE] bg-white text-[#3A3733] hover:border-emerald-600 hover:text-emerald-700'
                                }`}
                              >
                                {r.checked_in ? 'Checked In ✓' : 'Check In'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleRsvpStatus(r)}
                              className="rounded-md border border-[#DDD7CE] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#3A3733] hover:border-[#181715] cursor-pointer"
                            >
                              {r.status === 'attending' ? 'Cancel' : 'Restore'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteRsvpRow(r)}
                              title="Delete RSVP"
                              className="rounded-lg p-1 text-[#7B746B] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
        </div>
      )}
    </div>
  );
}
