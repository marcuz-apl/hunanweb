import { useCallback, useEffect, useState } from 'react';
import { Mail, Send, Trash2, Users } from 'lucide-react';
import { api, type NewsletterCampaign } from '../lib/api';
import { useAdminDialog } from './AdminDialog';

const AUDIENCES = [
  { id: 'all_members', label: 'All Active Members', desc: 'All registered & pending members (opted-in)' },
  { id: 'tier1', label: 'Tier 1 Members', desc: 'Paid & volunteer active members' },
  { id: 'tier2', label: 'Tier 2 Members', desc: 'Unpaid / pending fee members' },
  { id: 'expiring', label: 'Expiring / Due for Renewal', desc: 'Expired, expiring within 45 days, or no expiry' },
  { id: 'guests', label: 'Non-Member Guests', desc: 'Past event attendees with email on file' },
  { id: 'council', label: 'Council Officers', desc: 'Active Council Access email allowlist' },
] as const;

export function NewslettersAdminPage() {
  const { alertDialog, confirmDialog } = useAdminDialog();
  const [campaigns, setCampaigns] = useState<NewsletterCampaign[]>([]);
  const [audienceCounts, setAudienceCounts] = useState<Record<string, number>>({});
  const [optedOutCount, setOptedOutCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [audience, setAudience] = useState<string>('all_members');
  const [subject, setSubject] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [sending, setSending] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminNewsletters();
      setCampaigns(res.items || []);
      setAudienceCounts(res.audienceCounts || {});
      setOptedOutCount(res.optedOutCount || 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedCount = audienceCounts[audience] ?? 0;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !bodyText.trim()) {
      await alertDialog({ title: 'Missing Content', message: 'Please enter both a subject and message body.' });
      return;
    }
    const ok = await confirmDialog({
      title: 'Send Newsletter Broadcast',
      message: `Send "${subject.trim()}" to ${selectedCount} opted-in recipient${selectedCount === 1 ? '' : 's'}?`,
      detail: 'Each member email automatically includes a 1-click Unsubscribe link. Uses Resend or Gmail SMTP configured in Admin → Messages.',
      confirmLabel: 'Send Broadcast',
    });
    if (!ok) return;

    setSending(true);
    try {
      const res = await api.sendAdminNewsletter({
        subject: subject.trim(),
        body_text: bodyText.trim(),
        audience,
      });
      setSubject('');
      setBodyText('');
      await loadData();
      const c = res.campaign;
      await alertDialog({
        title: 'Broadcast Completed',
        message: `Targeted: ${c.recipient_count} · Sent: ${c.sent_count} · Skipped (no SMTP): ${c.skipped_count}${c.error_count ? ` · Errors: ${c.error_count}` : ''}`,
      });
    } catch (err) {
      await alertDialog({
        title: 'Broadcast Failed',
        message: err instanceof Error ? err.message : 'Unable to send newsletter.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (c: NewsletterCampaign) => {
    const ok = await confirmDialog({
      title: 'Delete Campaign Log',
      message: `Remove "${c.subject}" from broadcast history?`,
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    await api.deleteAdminNewsletter(c.id);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Newsletters &amp; Broadcasts</h1>
          <p className="mt-1 text-sm text-[#6B655D]">
            Send segmented community email updates with automatic 1-click unsubscribe links.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-[#E5E0D8] bg-white px-3.5 py-2 text-xs text-[#5E5952]">
          <Users className="h-3.5 w-3.5 text-[#C42026]" />
          Unsubscribed members: <strong className="text-[#181715]">{optedOutCount}</strong>
        </div>
      </div>

      {/* Composer */}
      <form onSubmit={handleSend} className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-8 space-y-5">
        <div className="border-b border-[#EFEBE4] pb-3">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
            <Mail className="h-5 w-5 text-[#C42026]" />
            Compose Broadcast
          </h2>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {AUDIENCES.map((a) => {
            const active = audience === a.id;
            const count = audienceCounts[a.id] ?? 0;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setAudience(a.id)}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#C42026] bg-[#C42026]/8 ring-1 ring-[#C42026]/25'
                    : 'border-[#E5E0D8] bg-[#FAF8F5]/60 hover:border-[#181715]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#181715]">{a.label}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#C42026] ring-1 ring-black/10">
                    {count}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-[#7B746B]">{a.desc}</div>
              </button>
            );
          })}
        </div>

        <label className="block space-y-1.5 text-xs font-medium text-[#4A453E]">
          Email Subject
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g., Spring Community Newsletter & Upcoming Workshops"
            className="w-full rounded-xl border border-[#DDD7CE] px-3.5 py-2.5 text-sm outline-none focus:border-[#C42026]"
          />
        </label>

        <label className="block space-y-1.5 text-xs font-medium text-[#4A453E]">
          Message Body
          <textarea
            rows={7}
            required
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            placeholder="Write your update here. Personalized greetings and a 1-click Unsubscribe footer are added automatically."
            className="w-full rounded-xl border border-[#DDD7CE] px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-[#C42026]"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-[#6B655D]">
            Ready to send to <strong className="text-[#181715]">{selectedCount}</strong> opted-in recipient{selectedCount === 1 ? '' : 's'}.
          </div>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            {sending ? 'Sending...' : 'Send Broadcast'}
          </button>
        </div>
      </form>

      {/* Campaign History */}
      <div className="rounded-2xl border border-[#E5E0D8] bg-white overflow-hidden">
        <div className="border-b border-[#EFEBE4] px-5 py-3.5 text-sm font-semibold text-[#181715]">
          Past Campaigns ({campaigns.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F5] text-[11px] uppercase tracking-wider text-[#7B746B]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Audience</th>
                <th className="px-4 py-3">Delivery</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBE4]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#7B746B]">
                    Loading campaigns...
                  </td>
                </tr>
              ) : campaigns.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#7B746B]">
                    No broadcasts sent yet.
                  </td>
                </tr>
              ) : (
                campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF8F5]/60">
                    <td className="px-4 py-3 tabular-nums text-[#5E5952]">{(c.sent_at || c.created_at).slice(0, 10)}</td>
                    <td className="px-4 py-3 font-medium text-[#181715]">{c.subject}</td>
                    <td className="px-4 py-3 text-[#5E5952]">{c.audience.replace('_', ' ')}</td>
                    <td className="px-4 py-3 tabular-nums text-[#5E5952]">
                      {c.sent_count} sent · {c.skipped_count} skipped
                      {c.error_count > 0 ? ` · ${c.error_count} errors` : ''} ({c.recipient_count} total)
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="rounded-lg p-1.5 text-[#7B746B] hover:text-red-600 cursor-pointer"
                        title="Delete campaign log"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
