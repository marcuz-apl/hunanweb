import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  CheckSquare,
  Copy,
  Database,
  FileText,
  FolderLock,
  KeyRound,
  Mail,
  Server,
  ShieldCheck,
  Terminal,
  UserPlus,
} from 'lucide-react';
import { api, type AuthUser } from '../lib/api';
import { getSiteEmails } from '../lib/emails';

function CopyCommand({ command, label }: { command: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = () => {
    navigator.clipboard?.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-w-0 space-y-1">
      {label && <div className="text-xs font-medium text-[#5E5952]">{label}</div>}
      <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[#E2DCD2] bg-[#FAF8F5] px-3.5 py-2">
        <code className="min-w-0 flex-1 overflow-x-auto font-mono text-xs text-[#181715] whitespace-nowrap">{command}</code>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3A3733] hover:border-[#181715] cursor-pointer"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}

const SECTIONS = [
  { id: 'security', label: 'Security & Recovery' },
  { id: 'handover', label: 'Council Handover' },
  { id: 'content', label: 'Posts, Pages & Media' },
  { id: 'council-portal', label: 'Council Portal & Drive' },
  { id: 'members-messages', label: 'Members & Messages' },
  { id: 'env-config', label: '.env & Email Config' },
  { id: 'society', label: 'Society Identity' },
  { id: 'operations', label: 'Hosting, Docker & Backups' },
];

export function AdminDocsPage({ user }: { user: AuthUser }) {
  const isPrimaryAdmin = user.username.toLowerCase() === 'admin';
  const [siteSettings, setSiteSettings] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    api
      .getSite()
      .then((res) => setSiteSettings(res.settings))
      .catch(() => {});
  }, []);

  const { contactEmail, financeEmail } = getSiteEmails(siteSettings);

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF2F2] px-3 py-1 text-xs font-semibold text-[#C42026] ring-1 ring-[#F4DADA]">
            <BookOpen className="h-3.5 w-3.5" />
            Internal Admin Handbook · Restricted to Admin Role
          </div>
          <h1 className="mt-3 font-editorial text-3xl font-semibold text-[#181715]">
            Admin Documentation &amp; Operations Guide
          </h1>
          <p className="mt-1 text-sm text-[#6B655D]">
            Central reference for security, MFA recovery, officer handovers, content publishing, Council Portal
            archives, and server backups. Also mirrored offline at{' '}
            <code className="rounded bg-[#EFECE6] px-1.5 py-0.5 text-xs font-medium text-[#181715]">
              docs/ADMIN_GUIDE.md
            </code>
            .
          </p>
        </div>
      </div>

      {/* Quick Jump Nav */}
      <nav className="flex flex-wrap gap-2 rounded-2xl border border-[#E5E0D8] bg-white p-3.5">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="rounded-full border border-[#E2DCD2] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#3A3733] hover:border-[#C42026] hover:bg-[#FDF2F2] hover:text-[#C42026] transition-colors"
          >
            {s.label}
          </a>
        ))}
      </nav>

      {/* 1. Security, Accounts & Emergency Recovery */}
      <section id="security" className="scroll-mt-8 rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE4] pb-4">
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-semibold text-[#181715]">
            <KeyRound className="h-5 w-5 text-[#C42026]" />
            1. Security, Accounts &amp; Emergency Recovery
          </h2>
          <Link
            to="/admin/security"
            className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026]"
          >
            Open Security Tab <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-3 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-5">
            <h3 className="text-sm font-semibold text-[#181715]">Admin Role Hierarchy &amp; MFA Policy</h3>
            <ul className="list-disc space-y-2 pl-4 text-xs leading-relaxed text-[#4A4640]">
              <li>
                <strong><code>admin</code> (Primary Administrator):</strong> Full CMS access plus exclusive authority to{' '}
                <strong>create or delete</strong> other portal accounts (<code>admin</code> or <code>editor</code>) and
                manage them (<strong>Force MFA</strong>, <strong>Revoke 2FA</strong>, and{' '}
                <strong>Reset Password</strong>).
              </li>
              <li>
                <strong><code>sitemgr</code> (Site Manager · <code>admin</code> role):</strong> Full CMS &amp;
                operations access (including Registrations, Messages, Site Settings, Council Access &amp; Admin Docs);
                manages its own password, MFA, and sessions. Cannot modify <code>admin</code> or other accounts (
                <code>403 Forbidden</code>).
              </li>
              <li>
                <strong><code>editor</code> (Content Editor · <code>editor</code> role):</strong> Scoped strictly to
                day-to-day content operations (Dashboard, Posts, Pages, Categories &amp; Tags, Media Library, and
                Public Events, Notices &amp; Polls) plus own password/MFA. Blocked (<code>403</code>) from Site Settings, Member
                Registrations, Contact Messages, Council Access, Internal Archive, and Admin Docs.
              </li>
              <li>
                <strong>Authenticator Apps (RFC 6238 TOTP):</strong> Works with Google Authenticator, Microsoft
                Authenticator, Apple Passwords, and 1Password. Activation issues <strong>8 one-time recovery codes</strong>{' '}
                (store offline or in a password manager).
              </li>
              <li>
                <strong>Force MFA &amp; Lost-Phone Recovery:</strong> When <code>admin</code> enables{' '}
                <strong>Force MFA</strong> on <code>sitemgr</code> or <code>editor</code>, that account is locked onto{' '}
                <code>/admin/security</code> (UI + API) until 2FA is enrolled and cannot self-disable 2FA. If they lose
                their phone or forget their password, <code>admin</code> clicks <strong>Revoke 2FA</strong> or{' '}
                <strong>Reset Password</strong> in <strong>Security</strong> (immediately clears all their sessions).
              </li>
            </ul>
          </div>

          <div className="min-w-0 space-y-3 rounded-xl border border-[#E5D7C6] bg-[#FAF6F0] p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#181715]">
                <Terminal className="h-4 w-4 text-[#C42026]" />
                Host Emergency Recovery Scripts (for <code>admin</code>)
              </h3>
              {isPrimaryAdmin && (
                <span className="rounded-full bg-[#181715] px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                  Primary Admin
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed text-[#5E5952]">
              If <strong><code>admin</code></strong> forgets their password or loses both their cellphone and recovery
              codes, run these commands directly on the server host from the project root directory:
            </p>
            <div className="space-y-3 pt-1">
              <CopyCommand
                label="Reset admin password (invalidates all active admin sessions):"
                command="npm run admin:reset-password -- YourNewPassword123!"
              />
              <CopyCommand
                label="Revoke admin 2FA / lost cellphone (invalidates all active admin sessions):"
                command="npm run admin:reset-mfa"
              />
              <CopyCommand
                label="Optional: target sitemgr or editor from server CLI:"
                command="npm run admin:reset-password -- editor TheirNewPassword123!"
              />
            </div>
          </div>
        </div>

        {/* Role Comparison Matrix */}
        <div className="space-y-2.5 pt-1">
          <h3 className="text-sm font-semibold text-[#181715]">
            Role Permissions Comparison (<code>admin</code> vs <code>sitemgr</code> vs <code>editor</code>)
          </h3>
          <div className="overflow-x-auto rounded-xl border border-[#ECE6DD]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-wide text-[#6B655D]">
                <tr>
                  <th className="px-3.5 py-2.5">Capability / Section</th>
                  <th className="px-3.5 py-2.5">
                    <code>admin</code> (Primary Admin)
                  </th>
                  <th className="px-3.5 py-2.5">
                    <code>sitemgr</code> (<code>admin</code> role)
                  </th>
                  <th className="px-3.5 py-2.5">
                    <code>editor</code> (<code>editor</code> role)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE5]">
                {[
                  ['Dashboard (content & media stats)', 'Full', 'Full', 'Full'],
                  ['Posts, Pages & Council Directory', 'Full CRUD + Pin / Reorder', 'Full CRUD + Pin / Reorder', 'Full CRUD + Pin / Reorder'],
                  ['Categories & Tags', 'Full CRUD', 'Full CRUD', 'Full CRUD'],
                  ['Media Library (images & videos)', 'Upload / Sync / Edit / Delete', 'Upload / Sync / Edit / Delete', 'Upload / Sync / Edit / Delete'],
                  ['Events, Notices & Polls (Public)', 'Full CRUD', 'Full CRUD', 'Full CRUD'],
                  ['Events, Notices & Polls (Council Only & Categories)', 'Full CRUD', 'Full CRUD', 'Blocked (403)'],
                  ['Site Settings & Email Allocation', 'Full', 'Full', 'Blocked (403)'],
                  ['Member Registrations (private PII)', 'Full + CSV Export', 'Full + CSV Export', 'Blocked (403)'],
                  ['Contact Messages & Email Backup', 'Full + SMTP / Resend', 'Full + SMTP / Resend', 'Blocked (403)'],
                  ['Activity & Logs (Visitor Log & Audit Log)', 'Full + 0s Cleanup & CSV', 'Full + 0s Cleanup & CSV', 'Blocked (403)'],
                  ['One-Click SQLite DB Backup', 'Full (.db snapshot)', 'Full (.db snapshot)', 'Blocked (403)'],
                  ['Council Access & Internal Archive🔒', 'Full + Auto-Unlock', 'Full + Auto-Unlock', 'Blocked (403 / 401)'],
                  ['Admin Docs Handbook', 'Full', 'Full', 'Hidden'],
                  ['Own Password, 2FA & Sessions', 'Full', 'Full (unless Force MFA)', 'Full (unless Force MFA)'],
                  ['Create / Delete Accounts, Force MFA, Reset Others', 'Yes (Exclusive)', 'No (403)', 'No (403)'],
                  ['Lockout Recovery Method', 'Host CLI scripts', 'By admin in Security tab', 'By admin in Security tab'],
                ].map(([cap, pAdmin, siteMgr, ed]) => (
                  <tr key={cap} className="bg-white">
                    <td className="px-3.5 py-2.5 font-medium text-[#181715]">{cap}</td>
                    <td className="px-3.5 py-2.5 text-[#2E2B28]">{pAdmin}</td>
                    <td className="px-3.5 py-2.5 text-[#4A4640]">{siteMgr}</td>
                    <td
                      className={`px-3.5 py-2.5 ${
                        ed.startsWith('Blocked') || ed.startsWith('No') || ed === 'Hidden'
                          ? 'font-medium text-[#9E181D]'
                          : 'text-[#2E2B28]'
                      }`}
                    >
                      {ed}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 2. Biennial Council Officer Handover Checklist */}
      <section id="handover" className="scroll-mt-8 rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-4">
        <h2 className="flex items-center gap-2 font-editorial text-2xl font-semibold text-[#181715]">
          <CheckSquare className="h-5 w-5 text-[#C42026]" />
          2. Council Term Handover Checklist (Every 2 Years)
        </h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              step: '1. Council Directory',
              body: 'Open Pages → Council Directory to add the newly elected Council term card and mark it as Current.',
              to: '/admin/pages',
            },
            {
              step: '2. Council Portal Emails',
              body: 'Open Council Access to authorize incoming Council member emails and disable departing officers.',
              to: '/admin/council-access',
            },
            {
              step: '3. Rotate Passwords & 2FA',
              body: 'In Security, update admin/sitemgr passwords, revoke departing officers’ 2FA, and keep Force MFA active.',
              to: '/admin/security',
            },
            {
              step: '4. Donor Honor Roll',
              body: 'Open Pages → Support Us to add the latest year’s contributions and corporate Benevity matches.',
              to: '/admin/pages',
            },
            {
              step: '5. Member Renewals',
              body: 'Open Registrations to approve new applications, record Paid/Volunteer fees, or move lapsed members to Observer.',
              to: '/admin/registrations',
            },
            {
              step: '6. Archive AGM & Annual Return',
              body: 'Save signed AGM minutes and Service Alberta REG3185 filings to ./media/docs/drive/ and Google Drive.',
              to: '/page/internalarchive',
            },
          ].map((item) => (
            <div key={item.step} className="flex flex-col justify-between rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4">
              <div>
                <div className="text-sm font-semibold text-[#181715]">{item.step}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5E5952]">{item.body}</p>
              </div>
              <Link
                to={item.to}
                className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#C42026] hover:underline"
              >
                Open <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Posts, Pages & Media Library */}
      <section id="content" className="scroll-mt-8 rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE4] pb-4">
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-semibold text-[#181715]">
            <FileText className="h-5 w-5 text-[#C42026]" />
            3. Posts, Pages &amp; Media Library
          </h2>
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/posts" className="rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium hover:border-[#C42026] hover:text-[#C42026]">
              Posts →
            </Link>
            <Link to="/admin/pages" className="rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium hover:border-[#C42026] hover:text-[#C42026]">
              Pages →
            </Link>
            <Link to="/admin/events-notices" className="rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium hover:border-[#C42026] hover:text-[#C42026]">
              Events, Notices &amp; Polls →
            </Link>
            <Link to="/admin/media" className="rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium hover:border-[#C42026] hover:text-[#C42026]">
              Media →
            </Link>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3 text-xs leading-relaxed text-[#4A4640]">
          <div className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 space-y-1.5">
            <div className="text-sm font-semibold text-[#181715]">Posts (Stories, Events, Training)</div>
            <p>Filter inline by <strong>Categories</strong> and <strong>Status</strong> directly in the table headers or by clicking row chips.</p>
            <p>Write using <strong>Visual (WYSIWYG)</strong>, full <strong>GitHub-Flavored Markdown</strong> (with live split preview &amp; Media Library insert), or <strong>Raw HTML</strong>. Click <strong>★ Pin</strong> to spotlight a story in the Hero.</p>
          </div>
          <div className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 space-y-1.5">
            <div className="text-sm font-semibold text-[#181715]">Pages &amp; Visual Editors</div>
            <p>Drag rows on the <strong>Pages</strong> table to reorder the live Header <strong>Association ▾</strong> menu and sidebar.</p>
            <p>Built-in pages (<em>Who We Are</em>, <em>Join Us</em>, <em>Support Us</em>, <em>Partners</em>, <em>Council Directory</em>) use structured bilingual forms; <strong>+ New Page</strong> supports Visual, Markdown, and HTML editing.</p>
          </div>
          <div className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 space-y-1.5">
            <div className="text-sm font-semibold text-[#181715]">Media Library &amp; Gallery</div>
            <p>Uploads auto-organize under <code>YYYY/MM/snake_case</code> filenames.</p>
            <p>The public <strong>Community Media Theater</strong> (<code>/gallery</code>) showcases all photos &amp; videos with <em>In Stories</em> and <em>Unquoted Archive</em> filters.</p>
          </div>
        </div>
      </section>

      {/* 4. Council Portal & Document Storage */}
      <section id="council-portal" className="scroll-mt-8 rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE4] pb-4">
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-semibold text-[#181715]">
            <FolderLock className="h-5 w-5 text-[#C42026]" />
            4. Council Portal &amp; Document Storage
          </h2>
          <Link
            to="/admin/council-access"
            className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026]"
          >
            Open Council Access <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 text-xs leading-relaxed text-[#4A4640]">
          <div className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 space-y-2">
            <div className="text-sm font-semibold text-[#181715]">Storage Modes &amp; Google Drive Backup</div>
            <p>
              Switch anytime in <strong>Council Access</strong> between <strong>Local Only</strong> (<code>./media/docs/drive/</code>),{' '}
              <strong>Parallel (Local + Drive)</strong>, and <strong>Google Drive Only</strong>.
            </p>
            <p>
              Backup Google Drive owner: <strong className="text-[#181715]">HunanAsso@gmail.com</strong>. All{' '}
              <code>/media/docs/*</code> files are strictly auth-gated and excluded from Git.
            </p>
          </div>
          <div className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 space-y-2">
            <div className="text-sm font-semibold text-[#181715]">Built-In Inline Document Previewer</div>
            <p>
              Clicking files inside <code>/page/internalarchive</code> previews <strong>PDF</strong> (including{' '}
              <strong>Adobe LiveCycle XFA</strong> government forms such as Alberta <code>REG3185</code>),{' '}
              <strong>DOCX</strong>, <strong>XLSX / XLS / CSV</strong> (with sheet tabs), <strong>TXT</strong>,
              images, and <strong>MP4</strong> video privately on the server — zero third-party cloud viewers.
            </p>
            <p>Legacy formats (<code>.pptx</code>, <code>.doc</code>, <code>.psd</code>) show a direct Download card.</p>
          </div>
        </div>
      </section>

      {/* 5. Member Registrations & Contact Messages */}
      <section id="members-messages" className="scroll-mt-8 rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-4">
        <h2 className="flex items-center gap-2 font-editorial text-2xl font-semibold text-[#181715]">
          <Mail className="h-5 w-5 text-[#C42026]" />
          5. Member Registrations &amp; Contact Messages
        </h2>

        <div className="grid gap-4 md:grid-cols-2 text-xs leading-relaxed text-[#4A4640]">
          <div className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-[#181715]">
                <UserPlus className="h-4 w-4 text-[#C42026]" />
                Association Member Registrations
              </span>
              <Link to="/admin/registrations" className="text-xs font-medium text-[#C42026] hover:underline">
                Open →
              </Link>
            </div>
            <p>
              Online submissions from <code>/page/members</code> enter as <strong>Pending</strong>. Verify e-transfer
              (<code>{financeEmail}</code>) or 2+ hrs volunteer service, set <strong>Fee</strong> (<code>Paid</code> /{' '}
              <code>Volunteer</code>), and click <strong>Approve</strong> → <strong>Registered</strong>.
            </p>
            <p>
              Use <strong>Observe</strong> for lapsed/non-voting contacts, <strong>Reinstate</strong> to restore them,{' '}
              <strong>+ Add Member</strong> for walk-ins, and <strong>Export CSV</strong> for reports.
            </p>
          </div>

          <div className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-[#181715]">
                <Database className="h-4 w-4 text-[#C42026]" />
                Contact Messages &amp; Email Backup
              </span>
              <Link to="/admin/messages" className="text-xs font-medium text-[#C42026] hover:underline">
                Open →
              </Link>
            </div>
            <p>
              Every Landing Page <strong>Contact Us</strong> message is saved in local SQLite by default.
            </p>
            <p>
              Expand <strong>Message Delivery &amp; Email Forwarding Backup</strong> in <strong>Messages</strong> to
              optionally enable <strong>Resend</strong> or <strong>Google App Mail</strong> forwarding to{' '}
              <code>{contactEmail}</code> (auto-syncs both SQLite and root <code>.env</code>) and verify with{' '}
              <strong>Send Test Email</strong>.
            </p>
          </div>
        </div>
      </section>

      {/* 6. Environment Configuration (.env.example & .env) */}
      <section id="env-config" className="scroll-mt-8 rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE4] pb-4">
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 font-editorial text-2xl font-semibold text-[#181715]">
              <Terminal className="h-5 w-5 shrink-0 text-[#C42026]" />
              <span>
                6. Environment Configuration (<code>.env.example</code> &amp; <code>.env</code>)
              </span>
            </h2>
            <p className="mt-1 text-xs text-[#6B655D]">
              <code>.env.example</code> is tracked in Git as a template; <code>.env</code> lives in the project root,
              is gitignored, auto-loads on server start, and stays automatically synced when you save Email Forwarding
              Backup settings in <strong>Admin → Messages</strong>.
            </p>
          </div>
          <Link
            to="/admin/messages"
            className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026]"
          >
            Configure Mail in Messages <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <CopyCommand
          label="New server setup — copy template to local gitignored .env:"
          command="Copy-Item .env.example .env"
        />

        <div className="overflow-x-auto rounded-xl border border-[#ECE6DD]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-wide text-[#6B655D]">
              <tr>
                <th className="px-3.5 py-2.5">Variable</th>
                <th className="px-3.5 py-2.5">Default / Values</th>
                <th className="px-3.5 py-2.5">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE5]">
              {[
                ['HOST / PORT', '127.0.0.1 / 6010', 'Server bind address and HTTP listening port'],
                ['DB_PATH', './data/hunanweb.db', 'Optional custom SQLite database file path'],
                ['ADMIN_PASSWORD / SITEMGR_PASSWORD / EDITOR_PASSWORD', '(fresh seed only)', 'Bootstrap passwords when initializing a brand-new database'],
                ['MAIL_PROVIDER', 'none | resend | gmail', 'Contact Us backup forwarding mode (none = SQLite inbox only)'],
                ['MAIL_TO', contactEmail, 'Destination email for forwarded Contact Us backup copies (synced from Site Settings / Messages)'],
                ['MAIL_FROM', 'Western Canada Hunan Association <noreply@hunan.ca>', 'Sender header shown on forwarded backup emails'],
                ['RESEND_API_KEY', '(secret, auto-synced)', 'Resend API key when MAIL_PROVIDER=resend'],
                ['GMAIL_USER / GMAIL_APP_PASSWORD', '(16-char App Password)', 'Google account & App Password when MAIL_PROVIDER=gmail'],
              ].map(([key, def, desc]) => (
                <tr key={key} className="bg-white">
                  <td className="whitespace-nowrap px-3.5 py-2.5 font-mono font-semibold text-[#181715]">{key}</td>
                  <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[#6B655D]">{def}</td>
                  <td className="px-3.5 py-2.5 text-[#4A4640]">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. Official Society Identity */}
      <section id="society" className="scroll-mt-8 rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE4] pb-4">
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-semibold text-[#181715]">
            <Building2 className="h-5 w-5 text-[#C42026]" />
            7. Official Society Identity
          </h2>
          <Link
            to="/admin/settings"
            className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026]"
          >
            Official Email Allocation <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <dl className="divide-y divide-[#F0ECE5] text-xs">
          {[
            ['Legal Society Name', 'HUNAN ASSOCIATION OF WESTERN CANADA'],
            ['Alberta Corporate Access #', '5021045017'],
            ['Incorporation Date', 'November 24, 2017 (Alberta Societies Act)'],
            ['Annual Return Due', 'After Nov 30 yearly (Service Alberta Form REG3185)'],
            ['General & Contact Email', contactEmail],
            ['Finance & E-Transfer Email', financeEmail],
            ['Google Drive Backup Owner', 'HunanAsso@gmail.com'],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <dt className="text-[#6B655D]">{k}</dt>
              <dd className="font-semibold text-[#181715] font-mono">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* 8. Hosting, Docker & Backups */}
      <section id="operations" className="scroll-mt-8 rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-5">
        <div className="border-b border-[#EFEBE4] pb-4">
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-semibold text-[#181715]">
            <Server className="h-5 w-5 text-[#C42026]" />
            8. Hosting, Docker &amp; Backups
          </h2>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-950">
          <div className="flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="h-4 w-4 text-amber-700" />
            Private Repository &amp; Host Backups
          </div>
          <p className="mt-1.5">
            <code>legacy_wp/</code> is archived in the <strong>private</strong> GitHub repo, while live runtime data is
            gitignored. Always back up host-only paths regularly (or use{' '}
            <strong>Site Settings → Database Backup</strong>): <code>data/hunanweb.db</code>, <code>.env</code>,{' '}
            <code>media/images/</code>, <code>media/docs/</code>, and <code>media/video/</code>.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="min-w-0 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#6B655D]">Local Node.js Commands</div>
            <CopyCommand label="Build server & client for production:" command="npm run build" />
            <CopyCommand label="Run full automated test suite:" command="npm test" />
            <CopyCommand label="Start production server (default port 6010):" command="npm start" />
          </div>

          <div className="min-w-0 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#6B655D]">
              Docker Deployment (<code>node:24-alpine</code> · Port 6010)
            </div>
            <p className="text-xs leading-relaxed text-[#5E5952]">
              <code>docker-compose.yml</code> mounts <code>./data:/app/data</code> and <code>./media:/app/media</code>,
              loads host <code>.env</code> via <code>env_file</code>, and runs a 30s healthcheck on{' '}
              <code>/api/public/site</code>.
            </p>
            <CopyCommand label="Build image & start container in background:" command="docker compose up -d --build" />
            <CopyCommand label="Tail live container logs:" command="docker compose logs -f hunanweb" />
            <CopyCommand
              label="Emergency admin password reset inside Docker:"
              command="docker compose exec hunanweb node server/dist/resetPassword.js YourNewPassword123!"
            />
            <CopyCommand
              label="Emergency admin 2FA revoke inside Docker:"
              command="docker compose exec hunanweb node server/dist/resetMfa.js"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 sm:p-5 space-y-3">
          <div className="text-sm font-semibold text-[#181715]">
            Database Backup &amp; Emergency Restore (When Portal / Admin Panel Is Unreachable)
          </div>
          <p className="text-xs leading-relaxed text-[#5E5952]">
            Automatic rolling snapshots (<code>hunanweb-auto-*.db</code>, last 7 kept) are saved in{' '}
            <code>./data/backups/</code> according to your <strong>Auto-Backup Frequency</strong> in{' '}
            <strong>Site Settings</strong> (<code>off</code>, <code>6h</code>, <code>12h</code>, <code>daily</code>,{' '}
            <code>weekly</code>), and manual snapshots can be downloaded anytime as <code>hunanweb-backup-*.db</code>.
            If <code>data/hunanweb.db</code> ever becomes corrupted, restore offline while the server is stopped:
          </p>
          <div className="grid gap-4 lg:grid-cols-2 text-xs text-[#4A4640]">
            <div className="space-y-1.5">
              <div className="font-semibold text-[#181715]">Docker / Synology NAS Restore</div>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  Stop the container: <code>docker compose down</code> (or stop in Container Manager).
                </li>
                <li>
                  Rename/back up the broken file, copy your chosen <code>.db</code> snapshot from{' '}
                  <code>./data/backups/</code> (or your downloaded backup) to <code>./data/hunanweb.db</code>, and
                  delete any stale <code>./data/hunanweb.db-wal</code> and <code>./data/hunanweb.db-shm</code> files.
                </li>
                <li>
                  Start the container: <code>docker compose up -d</code>.
                </li>
              </ol>
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-[#181715]">Local Node.js Restore</div>
              <ol className="list-decimal pl-4 space-y-1">
                <li>Stop the running Node.js server (<code>npm start</code> / <code>npm run dev</code>).</li>
                <li>
                  Replace <code>data/hunanweb.db</code> with your chosen <code>.db</code> backup and delete any{' '}
                  <code>data/hunanweb.db-wal</code> / <code>data/hunanweb.db-shm</code> files.
                </li>
                <li>Start the server again (<code>npm start</code>).</li>
              </ol>
            </div>
          </div>
          <p className="text-[11px] text-[#6B655D]">
            Offline copy of these instructions: <code>docs/ADMIN_GUIDE.md</code> (readable even if the web server is down).
          </p>
        </div>
      </section>
    </div>
  );
}
