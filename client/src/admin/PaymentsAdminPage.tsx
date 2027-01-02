import { useCallback, useEffect, useState } from 'react';
import {
  CreditCard,
  Download,
  ExternalLink,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings2,
  X,
} from 'lucide-react';
import {
  api,
  type ExpiringMember,
  type PaymentSettings,
  type PaymentTransaction,
} from '../lib/api';
import { useAdminDialog } from './AdminDialog';

function fmtMoney(cents: number, currency = 'CAD'): string {
  return `$${(Number(cents || 0) / 100).toFixed(2)} ${currency}`;
}

export function PaymentsAdminPage() {
  const { alertDialog, confirmDialog } = useAdminDialog();
  const [tab, setTab] = useState<'transactions' | 'renewals' | 'settings'>('transactions');

  // Transactions state
  const [items, setItems] = useState<PaymentTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [currency, setCurrency] = useState('CAD');
  const [stats, setStats] = useState({
    totalCollectedCents: 0,
    membershipCents: 0,
    eventCents: 0,
    pendingCount: 0,
  });
  const [q, setQ] = useState('');
  const [kindFilter, setKindFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loadingTx, setLoadingTx] = useState(true);

  // Record Payment modal
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [recKind, setRecKind] = useState<'membership' | 'event' | 'donation'>('membership');
  const [recProvider, setRecProvider] = useState('etransfer');
  const [recAmount, setRecAmount] = useState('20.00');
  const [recName, setRecName] = useState('');
  const [recEmail, setRecEmail] = useState('');
  const [recNotes, setRecNotes] = useState('');
  const [recording, setRecording] = useState(false);

  // Renewals state
  const [expiring, setExpiring] = useState<ExpiringMember[]>([]);
  const [loadingRenewals, setLoadingRenewals] = useState(false);
  const [reminding, setReminding] = useState(false);

  // Settings state
  const [paySettings, setPaySettings] = useState<PaymentSettings>({
    currency: 'CAD',
    stripeEnabled: false,
    stripePublishableKey: '',
    hasStripeSecretKey: false,
    defaultMembershipFeeCents: 2000,
  });
  const [feeDollars, setFeeDollars] = useState('20.00');
  const [stripeSecretInput, setStripeSecretInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  const loadTransactions = useCallback(async () => {
    setLoadingTx(true);
    try {
      const res = await api.getAdminPayments({
        q: q.trim() || undefined,
        kind: kindFilter || undefined,
        status: statusFilter || undefined,
        page,
        limit: 10,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setCurrency(res.currency || 'CAD');
      setStats(res.stats);
    } finally {
      setLoadingTx(false);
    }
  }, [q, kindFilter, statusFilter, page]);

  const loadRenewals = useCallback(async () => {
    setLoadingRenewals(true);
    try {
      const res = await api.getExpiringRegistrations();
      setExpiring(res.items || []);
    } finally {
      setLoadingRenewals(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const res = await api.getAdminPaymentSettings();
      setPaySettings(res.settings);
      setFeeDollars(((res.settings.defaultMembershipFeeCents || 2000) / 100).toFixed(2));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  useEffect(() => {
    loadRenewals();
    loadSettings();
  }, [loadRenewals, loadSettings]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = Math.round(parseFloat(recAmount || '0') * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      await alertDialog({ title: 'Invalid Amount', message: 'Please enter a valid payment amount greater than $0.00.' });
      return;
    }
    if (!recName.trim()) {
      await alertDialog({ title: 'Missing Payer Name', message: 'Please enter the payer name.' });
      return;
    }
    setRecording(true);
    try {
      await api.recordAdminPayment({
        kind: recKind,
        provider: recProvider,
        amount_cents: amountCents,
        currency,
        payer_name: recName.trim(),
        payer_email: recEmail.trim(),
        notes: recNotes.trim(),
      });
      setShowRecordModal(false);
      setRecName('');
      setRecEmail('');
      setRecNotes('');
      await loadTransactions();
    } catch (err) {
      await alertDialog({
        title: 'Failed to Record Payment',
        message: err instanceof Error ? err.message : 'Unable to save payment.',
      });
    } finally {
      setRecording(false);
    }
  };

  const handleQuickRenew = async (m: ExpiringMember) => {
    const ok = await confirmDialog({
      title: 'Renew Membership (+1 Year)',
      message: `Renew ${m.name}${m.membership_id ? ` (#${m.membership_id})` : ''} for 1 year and issue a ${fmtMoney(paySettings.defaultMembershipFeeCents, paySettings.currency)} receipt?`,
      confirmLabel: 'Renew & Issue Receipt',
    });
    if (!ok) return;
    try {
      const res = await api.renewRegistration(m.id, {
        amount_cents: paySettings.defaultMembershipFeeCents,
        provider: 'etransfer',
        record_payment: true,
      });
      await Promise.all([loadRenewals(), loadTransactions()]);
      if (res.transaction) {
        await alertDialog({
          title: 'Membership Renewed',
          message: `Receipt ${res.transaction.receipt_number} issued for ${m.name}.`,
        });
      }
    } catch (err) {
      await alertDialog({
        title: 'Renewal Failed',
        message: err instanceof Error ? err.message : 'Unable to renew membership.',
      });
    }
  };

  const handleBatchRenewalReminders = async () => {
    const withEmail = expiring.filter((m) => m.email.trim());
    if (withEmail.length === 0) {
      await alertDialog({
        title: 'No Email Addresses',
        message: 'None of the expiring members currently have an email address on file.',
      });
      return;
    }
    const ok = await confirmDialog({
      title: 'Send Renewal Reminders',
      message: `Send membership renewal reminder emails to ${withEmail.length} member${withEmail.length === 1 ? '' : 's'}?`,
      detail: 'Requires Resend or Gmail SMTP configured in Admin → Messages. If email forwarding is disabled, reminder dates are still logged.',
      confirmLabel: 'Send Reminders',
    });
    if (!ok) return;
    setReminding(true);
    try {
      const res = await api.sendRenewalReminders({ member_ids: withEmail.map((m) => m.id) });
      await loadRenewals();
      await alertDialog({
        title: 'Renewal Reminders Processed',
        message: `Targeted: ${res.targeted} · Sent: ${res.sent} · Logged (no SMTP): ${res.skipped}${res.errors.length ? ` · Errors: ${res.errors.length}` : ''}`,
      });
    } finally {
      setReminding(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSavedMsg('');
    try {
      const cents = Math.max(0, Math.round(parseFloat(feeDollars || '0') * 100));
      const res = await api.updateAdminPaymentSettings({
        currency: paySettings.currency,
        stripeEnabled: paySettings.stripeEnabled,
        stripePublishableKey: paySettings.stripePublishableKey,
        stripeSecretKey: stripeSecretInput.trim() || undefined,
        defaultMembershipFeeCents: cents,
      });
      setPaySettings(res.settings);
      setStripeSecretInput('');
      setSettingsSavedMsg('Payment settings saved.');
      setCurrency(res.settings.currency);
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Payments &amp; Dues</h1>
          <p className="mt-1 text-sm text-[#6B655D]">
            Track membership dues, paid event tickets, printable receipts, renewals, and Stripe Checkout settings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/admin/payments/export.csv"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-2 text-xs font-medium text-[#181715] hover:border-[#181715]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => setShowRecordModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E181D] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Record Payment
          </button>
        </div>
      </div>

      {/* Compact 4-KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5E0D8] bg-white px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#7B746B]">Total Collected</div>
          <div className="mt-1 text-xl font-bold text-[#181715] tabular-nums">
            {fmtMoney(stats.totalCollectedCents, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5E0D8] bg-white px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#7B746B]">Membership Dues</div>
          <div className="mt-1 text-xl font-bold text-[#C42026] tabular-nums">
            {fmtMoney(stats.membershipCents, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5E0D8] bg-white px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#7B746B]">Event Tickets</div>
          <div className="mt-1 text-xl font-bold text-[#181715] tabular-nums">
            {fmtMoney(stats.eventCents, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5E0D8] bg-white px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#7B746B]">Due for Renewal</div>
          <div className="mt-1 text-xl font-bold text-amber-700 tabular-nums">{expiring.length}</div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E0D8] pb-3">
        {(
          [
            { id: 'transactions', label: `Transactions & Receipts (${total})`, icon: CreditCard },
            { id: 'renewals', label: `Renewals (${expiring.length})`, icon: RefreshCw },
            { id: 'settings', label: 'Payment Settings', icon: Settings2 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#C42026] text-white'
                  : 'bg-white text-[#4A453E] border border-[#E5E0D8] hover:border-[#181715]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Transactions & Receipts */}
      {tab === 'transactions' && (
        <div className="rounded-2xl border border-[#E5E0D8] bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE4] p-4">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C857B]" />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search receipt #, payer, notes..."
                className="w-full rounded-xl border border-[#DDD7CE] pl-9 pr-3 py-2 text-xs outline-none focus:border-[#C42026]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={kindFilter}
                onChange={(e) => {
                  setKindFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs outline-none focus:border-[#C42026]"
              >
                <option value="">All Types</option>
                <option value="membership">Membership</option>
                <option value="event">Event Ticket</option>
                <option value="donation">Donation</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs outline-none focus:border-[#C42026]"
              >
                <option value="">All Statuses</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[11px] uppercase tracking-wider text-[#7B746B]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Receipt #</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Payer</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Method</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBE4]">
                {loadingTx ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-[#7B746B]">
                      Loading transactions...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-[#7B746B]">
                      No payment transactions recorded yet. Click <strong>Record Payment</strong> to log e-Transfer, cash, or manual dues.
                    </td>
                  </tr>
                ) : (
                  items.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#FAF8F5]/60">
                      <td className="px-4 py-3 font-mono font-semibold text-[#181715]">{tx.receipt_number}</td>
                      <td className="px-4 py-3 tabular-nums text-[#5E5952]">{(tx.paid_at || tx.created_at).slice(0, 10)}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#181715]">{tx.payer_name}</div>
                        {tx.payer_email && <div className="text-[11px] text-[#7B746B]">{tx.payer_email}</div>}
                      </td>
                      <td className="px-4 py-3 capitalize text-[#4A453E]">{tx.kind}</td>
                      <td className="px-4 py-3 capitalize text-[#4A453E]">{tx.provider}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums text-[#181715]">
                        {fmtMoney(tx.amount_cents, tx.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            tx.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700'
                              : tx.status === 'refunded'
                              ? 'bg-stone-100 text-stone-600'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <a
                          href={`/api/public/receipts/${encodeURIComponent(tx.receipt_number)}/print`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 text-[11px] font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026]"
                        >
                          Receipt
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#EFEBE4] px-4 py-3 text-xs text-[#6B655D]">
              <span>
                Page {page} of {totalPages} ({total} total)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#DDD7CE] bg-white px-3 py-1 disabled:opacity-40 cursor-pointer"
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-[#DDD7CE] bg-white px-3 py-1 disabled:opacity-40 cursor-pointer"
                >
                  Next →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Renewals */}
      {tab === 'renewals' && (
        <div className="rounded-2xl border border-[#E5E0D8] bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE4] p-4">
            <div className="text-xs text-[#5E5952]">
              Showing active members whose membership is expired, expiring within 45 days, or has no expiry date set.
            </div>
            <button
              type="button"
              disabled={reminding || expiring.length === 0}
              onClick={handleBatchRenewalReminders}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E181D] disabled:opacity-40 cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5" />
              {reminding ? 'Sending...' : 'Send Renewal Reminders'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[11px] uppercase tracking-wider text-[#7B746B]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Member ID</th>
                  <th className="px-4 py-3 font-semibold">Name &amp; Email</th>
                  <th className="px-4 py-3 font-semibold">Expires</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Last Reminded</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBE4]">
                {loadingRenewals ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[#7B746B]">
                      Loading renewal list...
                    </td>
                  </tr>
                ) : expiring.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[#7B746B]">
                      All active members are up to date!
                    </td>
                  </tr>
                ) : (
                  expiring.map((m) => (
                    <tr key={m.id} className="hover:bg-[#FAF8F5]/60">
                      <td className="px-4 py-3 font-mono text-[#5E5952]">{m.membership_id || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#181715]">{m.name}</div>
                        {m.email && <div className="text-[11px] text-[#7B746B]">{m.email}</div>}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[#5E5952]">{m.membership_expires_at || 'Not set'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            m.renewal_state === 'expired'
                              ? 'bg-red-50 text-red-700'
                              : m.renewal_state === 'expiring_soon'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {m.renewal_state === 'expired'
                            ? 'Expired'
                            : m.renewal_state === 'expiring_soon'
                            ? 'Expiring Soon'
                            : 'No Expiry'}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[#7B746B]">
                        {m.renewal_reminded_at ? m.renewal_reminded_at.slice(0, 10) : 'Never'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleQuickRenew(m)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#C42026] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#9E181D] cursor-pointer"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Renew +1 Yr
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Payment Settings */}
      {tab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-8 space-y-5 max-w-2xl">
          <div className="border-b border-[#EFEBE4] pb-4">
            <h2 className="font-editorial text-xl font-semibold text-[#181715]">Currency &amp; Stripe Checkout</h2>
            <p className="mt-1 text-xs text-[#6B655D]">
              Enable optional Stripe Checkout for online membership dues and paid event tickets, or leave disabled to use e-Transfer and manual receipt recording.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs font-medium text-[#4A453E]">
              Default Currency
              <select
                value={paySettings.currency}
                onChange={(e) => setPaySettings((p) => ({ ...p, currency: e.target.value }))}
                className="w-full rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-sm outline-none focus:border-[#C42026]"
              >
                <option value="CAD">CAD — Canadian Dollar</option>
                <option value="USD">USD — US Dollar</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GBP">GBP — British Pound</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-medium text-[#4A453E]">
              Default Annual Membership Fee ($)
              <input
                type="number"
                step="0.01"
                min="0"
                value={feeDollars}
                onChange={(e) => setFeeDollars(e.target.value)}
                className="w-full rounded-xl border border-[#DDD7CE] px-3 py-2 text-sm outline-none focus:border-[#C42026]"
              />
            </label>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5]/70 px-4 py-3 text-sm font-medium text-[#181715] cursor-pointer">
            <input
              type="checkbox"
              checked={paySettings.stripeEnabled}
              onChange={(e) => setPaySettings((p) => ({ ...p, stripeEnabled: e.target.checked }))}
              className="h-4 w-4 accent-[#C42026]"
            />
            Enable Online Stripe Checkout (Credit / Debit Cards)
          </label>

          <div className="space-y-3">
            <label className="block space-y-1.5 text-xs font-medium text-[#4A453E]">
              Stripe Publishable Key (pk_live_... or pk_test_...)
              <input
                type="text"
                value={paySettings.stripePublishableKey}
                onChange={(e) => setPaySettings((p) => ({ ...p, stripePublishableKey: e.target.value }))}
                placeholder="pk_test_..."
                className="w-full rounded-xl border border-[#DDD7CE] px-3 py-2 font-mono text-xs outline-none focus:border-[#C42026]"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-medium text-[#4A453E]">
              Stripe Secret Key ({paySettings.hasStripeSecretKey ? 'Configured — enter new key to replace' : 'Not set'})
              <input
                type="password"
                value={stripeSecretInput}
                onChange={(e) => setStripeSecretInput(e.target.value)}
                placeholder={paySettings.hasStripeSecretKey ? '••••••••••••••••' : 'sk_test_...'}
                className="w-full rounded-xl border border-[#DDD7CE] px-3 py-2 font-mono text-xs outline-none focus:border-[#C42026]"
              />
            </label>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? 'Saving...' : 'Save Payment Settings'}
            </button>
            {settingsSavedMsg && (
              <span className="text-xs font-medium text-emerald-700">{settingsSavedMsg}</span>
            )}
          </div>
        </form>
      )}

      {/* Record Payment Modal */}
      {showRecordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFEBE4] pb-3">
              <h3 className="font-editorial text-lg font-semibold text-[#181715]">Record Payment &amp; Issue Receipt</h3>
              <button
                type="button"
                onClick={() => setShowRecordModal(false)}
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#F5F2EC] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-medium text-[#4A453E]">
                  Type
                  <select
                    value={recKind}
                    onChange={(e) => setRecKind(e.target.value as 'membership' | 'event' | 'donation')}
                    className="w-full rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs"
                  >
                    <option value="membership">Membership Dues</option>
                    <option value="event">Event Ticket</option>
                    <option value="donation">Donation</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs font-medium text-[#4A453E]">
                  Method
                  <select
                    value={recProvider}
                    onChange={(e) => setRecProvider(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs"
                  >
                    <option value="etransfer">E-Transfer</option>
                    <option value="cash">Cash</option>
                    <option value="cheque">Cheque</option>
                    <option value="stripe">Stripe</option>
                    <option value="manual">Manual</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1 text-xs font-medium text-[#4A453E]">
                Amount ({currency})
                <input
                  type="number"
                  step="0.01"
                  min="0.50"
                  required
                  value={recAmount}
                  onChange={(e) => setRecAmount(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD7CE] px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[#4A453E]">
                Payer Name
                <input
                  type="text"
                  required
                  value={recName}
                  onChange={(e) => setRecName(e.target.value)}
                  placeholder="Full name"
                  className="w-full rounded-xl border border-[#DDD7CE] px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[#4A453E]">
                Payer Email (optional)
                <input
                  type="email"
                  value={recEmail}
                  onChange={(e) => setRecEmail(e.target.value)}
                  placeholder="member@example.org"
                  className="w-full rounded-xl border border-[#DDD7CE] px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-[#4A453E]">
                Notes (optional)
                <input
                  type="text"
                  value={recNotes}
                  onChange={(e) => setRecNotes(e.target.value)}
                  placeholder="e.g., 2027 Family Membership"
                  className="w-full rounded-xl border border-[#DDD7CE] px-3 py-2 text-sm"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRecordModal(false)}
                  className="rounded-xl border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#5E5952] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recording}
                  className="rounded-xl bg-[#C42026] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
                >
                  {recording ? 'Saving...' : 'Save & Issue Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
