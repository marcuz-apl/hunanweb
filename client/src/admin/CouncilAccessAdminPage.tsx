import { useEffect, useState } from 'react';
import { KeyRound, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api, formatDate, type CouncilAccessEmail } from '../lib/api';

export function CouncilAccessAdminPage() {
  const [items, setItems] = useState<CouncilAccessEmail[]>([]);
  const [requirePasscode, setRequirePasscode] = useState(false);
  const [hasPasscode, setHasPasscode] = useState(false);
  const [newPasscode, setNewPasscode] = useState('');
  const [secMsg, setSecMsg] = useState('');

  const [email, setEmail] = useState('');
  const [memberName, setMemberName] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    const res = await api.getAdminCouncilAccess();
    setItems(res.items);
    setRequirePasscode(res.requirePasscode);
    setHasPasscode(res.hasPasscode);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await api.addCouncilAccessEmail({ email: email.trim(), member_name: memberName.trim() });
      setEmail('');
      setMemberName('');
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to add email');
    }
  };

  const toggleActive = async (item: CouncilAccessEmail) => {
    await api.updateCouncilAccessEmail(item.id, { is_active: !item.is_active });
    load();
  };

  const remove = async (item: CouncilAccessEmail) => {
    if (!confirm(`Revoke and delete access for ${item.email}?`)) return;
    await api.deleteCouncilAccessEmail(item.id);
    load();
  };

  const saveSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecMsg('');
    const res = await api.updateCouncilAccessSettings({
      requirePasscode,
      passcode: newPasscode.trim() || undefined,
    });
    setRequirePasscode(res.requirePasscode);
    setHasPasscode(res.hasPasscode);
    setNewPasscode('');
    setSecMsg('Council Portal security settings saved.');
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Council Portal Access</h1>
        <p className="mt-1 text-sm text-[#6B655D]">
          Control which Council members can unlock <code>/page/council</code> and download protected internal PDFs in <code>/media/docs/council/</code>. Logged-in site Admins always have access automatically.
        </p>
      </div>

      {/* Add Authorized Email */}
      <form onSubmit={handleAdd} className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#181715]">
          <ShieldCheck className="h-4.5 w-4.5 text-[#C42026]" />
          Add Authorized Council Member Email
        </h2>
        {err && <div className="rounded-xl bg-red-50 px-3.5 py-2 text-sm text-red-700">{err}</div>}
        <div className="grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            placeholder="Member name (e.g., Rena Hu)"
            className="sm:col-span-4 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="council.member@example.com"
            className="sm:col-span-5 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
          />
          <button
            type="submit"
            className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C42026] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Grant Access
          </button>
        </div>
      </form>

      {/* Authorized Email Pool Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white">
        <div className="border-b border-[#EFEBE4] px-6 py-4">
          <h2 className="font-editorial text-lg font-semibold text-[#181715]">
            Authorized Email Pool ({items.filter((i) => i.is_active).length} active)
          </h2>
        </div>
        <div className="divide-y divide-[#F0ECE5]">
          {items.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-[#7B746B]">
              No council emails added yet. Add a member&apos;s email above so they can unlock <code>/page/council</code>.
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-[#FAF8F5]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-[#181715]">{item.email}</span>
                    {item.member_name && <span className="text-xs text-[#6B655D]">({item.member_name})</span>}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        item.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {item.is_active ? 'Active' : 'Revoked'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#7B746B] tabular-nums">
                    Added {formatDate(item.created_at)}
                    {item.last_access_at ? ` · Last accessed ${formatDate(item.last_access_at)}` : ' · Never accessed yet'}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleActive(item)}
                    className="rounded-xl border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs font-medium text-[#3A3733] hover:border-[#181715] cursor-pointer"
                  >
                    {item.is_active ? 'Revoke' : 'Restore'}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item)}
                    className="rounded-lg p-1.5 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Optional Passcode Toggle */}
      <form onSubmit={saveSecurity} className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#181715]">
          <KeyRound className="h-4.5 w-4.5 text-[#C42026]" />
          Optional Extra Protection (Recommended for Public Hosting)
        </div>
        <p className="text-xs leading-relaxed text-[#6B655D]">
          By default, Council members unlock the portal using their authorized email alone. When you deploy the site publicly on the internet, you can enable a shared Council Passcode below so knowing a member&apos;s email alone isn&apos;t enough.
        </p>

        <label className="flex items-center gap-2.5 text-sm font-medium text-[#181715] cursor-pointer">
          <input
            type="checkbox"
            checked={requirePasscode}
            onChange={(e) => setRequirePasscode(e.target.checked)}
            className="h-4 w-4 accent-[#C42026]"
          />
          Require Council Passcode in addition to Authorized Email
        </label>

        {requirePasscode && (
          <div className="max-w-sm">
            <label className="block text-xs font-medium text-[#4A4640]">
              {hasPasscode ? 'Update Council Passcode (leave blank to keep current)' : 'Set Council Passcode'}
            </label>
            <input
              type="text"
              required={!hasPasscode}
              value={newPasscode}
              onChange={(e) => setNewPasscode(e.target.value)}
              placeholder={hasPasscode ? '••••••••' : 'Enter a shared council passcode'}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
            />
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs font-medium text-emerald-700">{secMsg}</span>
          <button
            type="submit"
            className="rounded-xl bg-[#181715] px-5 py-2 text-sm font-medium text-white hover:bg-[#C42026] cursor-pointer"
          >
            Save Security Setting
          </button>
        </div>
      </form>
    </div>
  );
}
