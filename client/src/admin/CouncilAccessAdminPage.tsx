import { useEffect, useState } from 'react';
import { Cloud, ExternalLink, HardDrive, KeyRound, Layers, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api, formatDate, type CouncilAccessEmail, type CouncilDocsSource } from '../lib/api';
import { useAdminDialog } from './AdminDialog';

export function CouncilAccessAdminPage() {
  const { confirmDialog } = useAdminDialog();
  const [items, setItems] = useState<CouncilAccessEmail[]>([]);
  const [requirePasscode, setRequirePasscode] = useState(false);
  const [hasPasscode, setHasPasscode] = useState(false);
  const [newPasscode, setNewPasscode] = useState('');
  const [secMsg, setSecMsg] = useState('');

  // Document Storage & Google Drive Backup settings
  const [docsSource, setDocsSource] = useState<CouncilDocsSource>('both');
  const [driveUrl, setDriveUrl] = useState('');
  const [driveAccount, setDriveAccount] = useState('');
  const [localFileCount, setLocalFileCount] = useState(0);
  const [docsMsg, setDocsMsg] = useState('');

  const [email, setEmail] = useState('');
  const [memberName, setMemberName] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    const res = await api.getAdminCouncilAccess();
    setItems(res.items);
    setRequirePasscode(res.requirePasscode);
    setHasPasscode(res.hasPasscode);
    setDocsSource(res.docsSource);
    setDriveUrl(res.driveUrl);
    setDriveAccount(res.driveAccount);
    setLocalFileCount(res.localFileCount);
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
    const ok = await confirmDialog({
      title: 'Revoke Council Access',
      message: `Revoke and delete access for "${item.email}"?`,
      detail: 'Active Council Portal sessions for this email will be invalidated immediately.',
      confirmLabel: 'Revoke & Delete',
    });
    if (!ok) return;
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

  const saveDocsSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocsMsg('');
    const res = await api.updateCouncilDocsSettings({
      docsSource,
      driveUrl: driveUrl.trim(),
      driveAccount: driveAccount.trim(),
    });
    setDocsSource(res.docsSource);
    setDriveUrl(res.driveUrl);
    setDriveAccount(res.driveAccount);
    setDocsMsg('Document storage & Google Drive backup settings saved.');
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Council Portal Access</h1>
        <p className="mt-1 text-sm text-[#6B655D]">
          Control which Council members can unlock <code>/page/internalarchive</code>, access protected internal files in <code>/media/docs/</code>, and switch between the Local Server Archive and Google Drive Backup. Logged-in site Admins always have access automatically.
        </p>
      </div>

      {/* Document Archive Storage & Google Drive Backup */}
      <form onSubmit={saveDocsSettings} className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#181715]">
              <Layers className="h-4.5 w-4.5 text-[#C42026]" />
              Document Storage Source &amp; Google Drive Backup
            </h2>
            <p className="mt-1 text-xs text-[#6B655D]">
              Keep Council records hosted locally alongside this server, link the Google Drive cloud backup, or run both in parallel.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 tabular-nums ring-1 ring-emerald-200/70">
            <HardDrive className="h-3.5 w-3.5" />
            {localFileCount} local files in ./media/docs/drive/
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              value: 'local' as CouncilDocsSource,
              title: 'Local Server Only',
              desc: 'Serve all documents strictly from ./media/docs/drive/ on this server.',
              icon: HardDrive,
            },
            {
              value: 'both' as CouncilDocsSource,
              title: 'Parallel (Local + Drive)',
              desc: 'Show the local file explorer AND Google Drive backup links side by side.',
              icon: Layers,
            },
            {
              value: 'drive' as CouncilDocsSource,
              title: 'Google Drive Only',
              desc: 'Hide the local file explorer and direct members to Google Drive.',
              icon: Cloud,
            },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = docsSource === opt.value;
            return (
              <label
                key={opt.value}
                className={`flex flex-col gap-1.5 rounded-xl border p-4 cursor-pointer transition-colors ${
                  active
                    ? 'border-[#C42026] bg-[#FDF2F2]/60 ring-1 ring-[#C42026]/20'
                    : 'border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#C4B8A9]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-[#181715]">
                    <Icon className={`h-4 w-4 ${active ? 'text-[#C42026]' : 'text-[#6B655D]'}`} />
                    {opt.title}
                  </span>
                  <input
                    type="radio"
                    name="docsSource"
                    value={opt.value}
                    checked={active}
                    onChange={() => setDocsSource(opt.value)}
                    className="h-4 w-4 accent-[#C42026]"
                  />
                </div>
                <span className="text-xs leading-relaxed text-[#5E5952]">{opt.desc}</span>
              </label>
            );
          })}
        </div>

        <div className="grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-8">
            <label className="block text-xs font-medium text-[#4A4640]">
              Google Drive Backup Folder URL
            </label>
            <div className="mt-1 flex gap-2">
              <input
                type="url"
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/..."
                className="min-w-0 flex-1 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
              />
              {driveUrl && (
                <a
                  href={driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs font-medium text-[#3A3733] hover:border-[#C42026] hover:text-[#C42026]"
                  title="Open Google Drive backup folder"
                >
                  Open <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-[#4A4640]">
              Associated Google Account
            </label>
            <input
              type="email"
              value={driveAccount}
              onChange={(e) => setDriveAccount(e.target.value)}
              placeholder="archive@example.org"
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-medium text-emerald-700">{docsMsg}</span>
          <button
            type="submit"
            className="rounded-xl bg-[#181715] px-5 py-2 text-sm font-medium text-white hover:bg-[#C42026] cursor-pointer"
          >
            Save Storage Setting
          </button>
        </div>
      </form>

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
              No council emails added yet. Add a member&apos;s email above so they can unlock <code>/page/internalarchive</code>.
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
