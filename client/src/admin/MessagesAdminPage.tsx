import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Database,
  Mail,
  MailOpen,
  Save,
  Search,
  Send,
  Settings2,
  Trash2,
} from 'lucide-react';
import {
  api,
  formatDate,
  type ContactMessage,
  type MailBackupSettings,
  type MailProvider,
} from '../lib/api';
import { useAdminDialog } from './AdminDialog';

const STATUS_BADGE: Record<ContactMessage['status'], string> = {
  unread: 'bg-red-50 text-[#C42026] ring-1 ring-red-200/70',
  read: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/70',
  resolved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70',
};

const PROVIDER_BADGE: Record<MailProvider, { label: string; cls: string }> = {
  none: {
    label: 'SQLite Only (Default)',
    cls: 'bg-[#F5F1EA] text-[#3A3733] ring-1 ring-[#E2DCD2]',
  },
  resend: {
    label: 'SQLite + Resend Backup',
    cls: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80',
  },
  gmail: {
    label: 'SQLite + Google App Mail Backup',
    cls: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200/80',
  },
};

export function MessagesAdminPage() {
  const { confirmDialog } = useAdminDialog();
  const [items, setItems] = useState<ContactMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  // Backup Email Forwarding Config
  const [mailCfg, setMailCfg] = useState<MailBackupSettings | null>(null);
  const [mailOpen, setMailOpen] = useState(true);
  const [provider, setProvider] = useState<MailProvider>('none');
  const [mailTo, setMailTo] = useState('info@example.org');
  const [mailFrom, setMailFrom] = useState('');
  const [resendKeyInput, setResendKeyInput] = useState('');
  const [gmailUser, setGmailUser] = useState('');
  const [gmailPwInput, setGmailPwInput] = useState('');
  const [mailSaving, setMailSaving] = useState(false);
  const [mailTesting, setMailTesting] = useState(false);
  const [mailMsg, setMailMsg] = useState('');
  const [mailErr, setMailErr] = useState('');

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

  const loadMailSettings = useCallback(async () => {
    try {
      const res = await api.getAdminMailSettings();
      setMailCfg(res.settings);
      setProvider(res.settings.provider);
      setMailTo(res.settings.mailTo);
      setMailFrom(res.settings.mailFrom);
      setGmailUser(res.settings.gmailUser);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  useEffect(() => {
    loadMailSettings();
  }, [loadMailSettings]);

  const saveMailBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setMailSaving(true);
    setMailMsg('');
    setMailErr('');
    try {
      const res = await api.updateAdminMailSettings({
        provider,
        mailTo: mailTo.trim(),
        mailFrom: mailFrom.trim(),
        ...(resendKeyInput.trim() ? { resendApiKey: resendKeyInput.trim() } : {}),
        gmailUser: gmailUser.trim(),
        ...(gmailPwInput.trim() ? { gmailAppPassword: gmailPwInput.trim() } : {}),
      });
      setMailCfg(res.settings);
      setResendKeyInput('');
      setGmailPwInput('');
      setMailMsg('Email backup settings saved.');
    } catch (err) {
      setMailErr(err instanceof Error ? err.message : 'Failed to save email settings');
    } finally {
      setMailSaving(false);
    }
  };

  const sendTestMail = async () => {
    setMailTesting(true);
    setMailMsg('');
    setMailErr('');
    try {
      const res = await api.sendAdminTestMail();
      setMailMsg(`Test email sent via ${res.provider === 'resend' ? 'Resend' : 'Google App Mail'} to ${res.to}.`);
    } catch (err) {
      setMailErr(err instanceof Error ? err.message : 'Test email failed');
    } finally {
      setMailTesting(false);
    }
  };

  const setStatus = async (item: ContactMessage, status: ContactMessage['status']) => {
    await api.updateAdminMessageStatus(item.id, status);
    load();
  };

  const remove = async (item: ContactMessage) => {
    const ok = await confirmDialog({
      title: 'Delete Contact Message',
      message: `Delete message from "${item.name}" (${item.email})?`,
      detail: 'This permanently deletes this message from the Contact Us inbox.',
      confirmLabel: 'Delete Message',
    });
    if (!ok) return;
    await api.deleteAdminMessage(item.id);
    load();
  };

  const activeBadge = PROVIDER_BADGE[mailCfg?.provider || 'none'];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Contact Messages</h1>
          <p className="mt-1 text-sm text-[#6B655D]">
            Messages submitted via the Landing Page Contact Us form are always saved locally in SQLite.{' '}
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

      {/* Collapsible Email Forwarding Backup Configuration Card */}
      <section className="rounded-2xl border border-[#E5E0D8] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setMailOpen((v) => !v)}
          className="flex w-full flex-wrap items-center justify-between gap-3 px-6 py-4 text-left hover:bg-[#FAF8F5] transition-colors cursor-pointer"
        >
          <div className="flex flex-wrap items-center gap-3">
            <Settings2 className="h-4.5 w-4.5 text-[#C42026]" />
            <span className="text-sm font-semibold text-[#181715]">
              Message Delivery &amp; Email Forwarding Backup
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${activeBadge.cls}`}>
              <Database className="h-3 w-3" />
              {activeBadge.label}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#6B655D]">
            <span>{mailOpen ? 'Hide settings' : 'Configure Resend / Google App Mail'}</span>
            <ChevronDown className={`h-4 w-4 transition-transform ${mailOpen ? 'rotate-180' : ''}`} />
          </div>
        </button>

        {mailOpen && (
          <form onSubmit={saveMailBackup} className="border-t border-[#EFEBE4] p-6 space-y-5 bg-[#FDFCFB]">
            <p className="text-xs leading-relaxed text-[#5E5952]">
              Every Contact Us submission is stored in local SQLite as the primary inbox below. You can optionally
              enable <strong>Resend</strong> or <strong>Google App Mail</strong> as a backup copy forwarded to{' '}
              <strong>{mailTo || 'info@example.org'}</strong> — saving here automatically syncs both SQLite and your gitignored project
              root <code className="rounded bg-[#EFECE6] px-1.5 py-0.5">.env</code> file.
            </p>

            {/* 3-Mode Selector */}
            <div className="grid gap-3 md:grid-cols-3">
              {[
                {
                  val: 'none' as MailProvider,
                  title: 'SQLite Only (Default)',
                  desc: 'Manage all messages right here in Admin Panel → Messages. No external email service needed.',
                },
                {
                  val: 'resend' as MailProvider,
                  title: 'SQLite + Resend Backup',
                  desc: 'Save to SQLite and forward each message via Resend API (free 3,000 emails/month).',
                },
                {
                  val: 'gmail' as MailProvider,
                  title: 'SQLite + Google App Mail',
                  desc: 'Save to SQLite and forward via Gmail / Google Workspace 16-char App Password.',
                },
              ].map((opt) => {
                const active = provider === opt.val;
                return (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setProvider(opt.val)}
                    className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#C42026] bg-[#FDF4F4] ring-1 ring-[#C42026]/20'
                        : 'border-[#E2DCD2] bg-white hover:border-[#181715]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#181715]">{opt.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#6B655D]">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            {provider !== 'none' && (
              <div className="grid gap-4 md:grid-cols-2 rounded-xl border border-[#ECE6DD] bg-white p-5">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Forward To Email</label>
                  <input
                    type="email"
                    required
                    value={mailTo}
                    onChange={(e) => setMailTo(e.target.value)}
                    placeholder="info@example.org"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">From Header</label>
                  <input
                    type="text"
                    value={mailFrom}
                    onChange={(e) => setMailFrom(e.target.value)}
                    placeholder="Community Portal <noreply@example.org>"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>

                {provider === 'resend' && (
                  <div className="md:col-span-2">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-[#4A4640]">Resend API Key</label>
                      {mailCfg?.hasResendKey && (
                        <span className="text-[11px] font-medium text-emerald-700">
                          Configured ({mailCfg.resendKeySource === 'env' ? 'from .env' : 'saved in Admin'})
                        </span>
                      )}
                    </div>
                    <input
                      type="password"
                      value={resendKeyInput}
                      onChange={(e) => setResendKeyInput(e.target.value)}
                      placeholder={
                        mailCfg?.hasResendKey
                          ? '•••••••• (leave blank to keep existing key)'
                          : 're_xxxxxxxxxxxxxxxxxxxxxxxx'
                      }
                      className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 font-mono text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                    />
                  </div>
                )}

                {provider === 'gmail' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-[#4A4640]">Google / Gmail Address</label>
                      <input
                        type="email"
                        value={gmailUser}
                        onChange={(e) => setGmailUser(e.target.value)}
                        placeholder="portal@gmail.com"
                        className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-medium text-[#4A4640]">Google App Password (16-char)</label>
                        {mailCfg?.hasGmailPassword && (
                          <span className="text-[11px] font-medium text-emerald-700">
                            Configured ({mailCfg.gmailPasswordSource === 'env' ? 'from .env' : 'saved in Admin'})
                          </span>
                        )}
                      </div>
                      <input
                        type="password"
                        value={gmailPwInput}
                        onChange={(e) => setGmailPwInput(e.target.value)}
                        placeholder={
                          mailCfg?.hasGmailPassword
                            ? '•••••••• (leave blank to keep existing)'
                            : 'xxxx xxxx xxxx xxxx'
                        }
                        className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 font-mono text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {mailErr && <div className="rounded-xl bg-red-50 px-4 py-2.5 text-xs text-red-700">{mailErr}</div>}
            {mailMsg && <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">{mailMsg}</div>}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={mailTesting || provider === 'none'}
                onClick={sendTestMail}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-4 py-2 text-xs font-medium text-[#181715] hover:border-[#181715] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
              >
                <Send className="h-3.5 w-3.5" />
                {mailTesting ? 'Sending test...' : 'Send Test Email'}
              </button>

              <button
                type="submit"
                disabled={mailSaving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-5 py-2 text-xs font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                {mailSaving ? 'Saving...' : 'Save Delivery Settings'}
              </button>
            </div>
          </form>
        )}
      </section>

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
                    href={`mailto:${item.email}?subject=${encodeURIComponent(`Re: ${item.subject || 'Portal Inquiry'}`)}`}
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
