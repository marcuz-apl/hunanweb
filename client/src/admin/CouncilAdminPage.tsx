import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { api, type CouncilRoleEntry, type CouncilTerm } from '../lib/api';
import { useAdminDialog } from './AdminDialog';

interface TermDraft {
  id?: number;
  title: string;
  period: string;
  note: string;
  is_current: boolean;
  sort_order: number;
  roles: CouncilRoleEntry[];
}

const EMPTY_DRAFT: TermDraft = {
  title: '',
  period: '',
  note: '',
  is_current: false,
  sort_order: 1,
  roles: [
    { role: 'President', members: '' },
    { role: 'Vice President', members: '' },
    { role: 'Secretary', members: '' },
    { role: 'Treasurer', members: '' },
  ],
};

export function CouncilAdminPage({ embedded = false }: { embedded?: boolean }) {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [terms, setTerms] = useState<CouncilTerm[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<TermDraft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminCouncilTerms();
      setTerms(res.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => setDraft({ ...EMPTY_DRAFT, roles: EMPTY_DRAFT.roles.map((r) => ({ ...r })) });

  const openEdit = (t: CouncilTerm) =>
    setDraft({
      id: t.id,
      title: t.title,
      period: t.period,
      note: t.note,
      is_current: t.is_current,
      sort_order: t.sort_order,
      roles: t.roles.length > 0 ? t.roles.map((r) => ({ ...r })) : [{ role: 'President', members: '' }],
    });

  const saveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draft) return;
    setSaving(true);
    try {
      const payload = {
        title: draft.title.trim(),
        period: draft.period.trim(),
        note: draft.note.trim(),
        is_current: draft.is_current,
        sort_order: Number(draft.sort_order) || 0,
        roles: draft.roles.filter((r) => r.role.trim() !== ''),
      };
      if (draft.id) {
        await api.updateCouncilTerm(draft.id, payload);
      } else {
        await api.createCouncilTerm(payload);
      }
      setDraft(null);
      await load();
    } catch (err) {
      await alertDialog({
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Save failed',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const removeTerm = async (t: CouncilTerm) => {
    const ok = await confirmDialog({
      title: 'Delete Council Card',
      message: `Delete "${t.title} (${t.period})"?`,
      detail: 'This permanently removes this Council term card and cannot be undone.',
      confirmLabel: 'Delete Card',
    });
    if (!ok) return;
    await api.deleteCouncilTerm(t.id);
    load();
  };

  return (
    <div className={embedded ? 'rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-5' : 'space-y-6'}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          {embedded ? (
            <h3 className="font-editorial text-xl font-semibold text-[#181715]">Council Cards</h3>
          ) : (
            <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Council Cards</h1>
          )}
          <p className="mt-1 text-xs sm:text-sm text-[#6B655D]">
            Add, edit, reorder, or delete the Council term cards displayed on <code>/page/councildir</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#9E181D] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Council Card
        </button>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl bg-[#EAE6DF]" />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {terms.map((term) => (
            <div
              key={term.id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-5 ${
                term.is_current ? 'border-[#C42026]/50' : 'border-[#E5E0D8]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-editorial text-xl font-semibold text-[#181715]">{term.title}</h2>
                      {term.is_current && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#C42026] px-2.5 py-0.5 text-[11px] font-medium text-white">
                          <Award className="h-3 w-3" />
                          Current
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[#6B655D] tabular-nums">
                      {term.period} · Order #{term.sort_order} · {term.roles.length} roles
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(term)}
                      className="rounded-lg p-1.5 text-[#5E5952] hover:bg-[#F3EFE9] hover:text-[#181715] cursor-pointer"
                      title="Edit card"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTerm(term)}
                      className="rounded-lg p-1.5 text-[#5E5952] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      title="Delete card"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {term.note && <p className="mt-2 text-xs text-[#6B655D]">{term.note}</p>}

                <div className="mt-4 space-y-1 border-t border-[#F0ECE5] pt-3 text-xs">
                  {term.roles.slice(0, 5).map((r, i) => (
                    <div key={`${r.role}-${i}`} className="flex justify-between gap-2">
                      <span className="font-medium text-[#5E5952]">{r.role}</span>
                      <span className="text-[#181715] truncate max-w-[60%]">{r.members}</span>
                    </div>
                  ))}
                  {term.roles.length > 5 && (
                    <div className="pt-1 text-[11px] text-[#8A8379]">+{term.roles.length - 5} more roles...</div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Editor Modal (portaled to body so it never nests inside outer page forms) */}
      {draft &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            onClick={() => setDraft(null)}
          >
          <form
            onSubmit={saveDraft}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EFEBE4] px-6 py-4">
              <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                {draft.id ? 'Edit Council Card' : 'New Council Card'}
              </h2>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="rounded-lg p-1.5 hover:bg-[#F6F5F2] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Council Title *</label>
                  <input
                    type="text"
                    required
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    placeholder="e.g., The 11th Council"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Term Period *</label>
                  <input
                    type="text"
                    required
                    value={draft.period}
                    onChange={(e) => setDraft({ ...draft, period: e.target.value })}
                    placeholder="e.g., 2027.1 ~ 2029.1"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3 items-center">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#4A4640]">Note (optional)</label>
                  <input
                    type="text"
                    value={draft.note}
                    onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                    placeholder="e.g., Elected at Annual Meeting..."
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Display Order</label>
                  <input
                    type="number"
                    value={draft.sort_order}
                    onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-[#2E2B28] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.is_current}
                  onChange={(e) => setDraft({ ...draft, is_current: e.target.checked })}
                  className="h-4 w-4 accent-[#C42026]"
                />
                Mark as Current Council Term
              </label>

              {/* Roles Editor */}
              <div className="border-t border-[#EFEBE4] pt-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#5E5952]">
                    Roles &amp; Officers
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, roles: [...draft.roles, { role: '', members: '' }] })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] px-2.5 py-1 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Role
                  </button>
                </div>

                <div className="mt-3 space-y-2">
                  {draft.roles.map((r, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={r.role}
                        onChange={(e) => {
                          const next = [...draft.roles];
                          next[idx] = { ...next[idx], role: e.target.value };
                          setDraft({ ...draft, roles: next });
                        }}
                        placeholder="Role (e.g., President)"
                        className="w-44 shrink-0 rounded-lg border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={r.members}
                        onChange={(e) => {
                          const next = [...draft.roles];
                          next[idx] = { ...next[idx], members: e.target.value };
                          setDraft({ ...draft, roles: next });
                        }}
                        placeholder="Member names..."
                        className="flex-1 rounded-lg border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = draft.roles.filter((_, i) => i !== idx);
                          setDraft({ ...draft, roles: next });
                        }}
                        className="rounded-lg p-1.5 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        aria-label="Remove role"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#EFEBE4] bg-[#FAF8F5] px-6 py-3.5">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="rounded-xl border border-[#DDD7CE] bg-white px-4 py-2 text-sm font-medium text-[#4A4640] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-5 py-2 text-sm font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Card'}
              </button>
            </div>
          </form>
        </div>,
          document.body
        )}
    </div>
  );
}
