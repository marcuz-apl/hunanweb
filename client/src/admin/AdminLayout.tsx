import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Info,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  Settings,
  ShieldCheck,
  Tags,
  UserPlus,
  X,
} from 'lucide-react';
import { api, type AuthUser, type SiteData } from '../lib/api';
import { AboutPortalModal } from '../components/AboutPortalModal';
import { getSiteEmails } from '../lib/emails';

interface AdminLayoutProps {
  user: AuthUser;
  onLogout: () => void;
}

const navItems: Array<{
  to: string;
  end: boolean;
  label: string;
  icon: typeof LayoutDashboard;
  group: 'content' | 'ops';
  adminOnly?: boolean;
}> = [
  { to: '/admin', end: true, label: 'Dashboard', icon: LayoutDashboard, group: 'content' },
  { to: '/admin/posts', end: false, label: 'Posts', icon: FileText, group: 'content' },
  { to: '/admin/pages', end: false, label: 'Pages', icon: FolderOpen, group: 'content' },
  { to: '/admin/taxonomies', end: false, label: 'Categories & Tags', icon: Tags, group: 'content' },
  { to: '/admin/media', end: false, label: 'Media Library', icon: ImageIcon, group: 'content' },
  { to: '/admin/settings', end: false, label: 'Site Settings', icon: Settings, group: 'ops', adminOnly: true },
  { to: '/admin/security', end: false, label: 'Security', icon: KeyRound, group: 'ops' },
  { to: '/admin/announcements', end: false, label: 'Announcements', icon: Megaphone, group: 'ops' },
  { to: '/admin/registrations', end: false, label: 'Registrations', icon: UserPlus, group: 'ops', adminOnly: true },
  { to: '/admin/messages', end: false, label: 'Messages', icon: Mail, group: 'ops', adminOnly: true },
  { to: '/admin/council-access', end: false, label: 'Council Access', icon: ShieldCheck, group: 'ops', adminOnly: true },
  { to: '/admin/docs', end: false, label: 'Admin Docs', icon: BookOpen, group: 'ops', adminOnly: true },
];

export function AdminLayout({ user, onLogout }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [siteMeta, setSiteMeta] = useState<Pick<SiteData, 'version' | 'stats' | 'settings'> | null>(null);
  const isAdminRole = user.role === 'admin';
  const visibleNavItems = navItems.filter((item) => !item.adminOnly || isAdminRole);
  const firstOpsIndex = visibleNavItems.findIndex((item) => item.group === 'ops');

  useEffect(() => {
    api
      .getSite()
      .then((res) => setSiteMeta({ version: res.version, stats: res.stats, settings: res.settings }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onExpired = () => setSessionExpired(true);
    window.addEventListener('hunanweb:session-expired', onExpired);
    return () => window.removeEventListener('hunanweb:session-expired', onExpired);
  }, []);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#C42026] text-white'
        : 'text-[#3F3B36] hover:bg-[#EFECE6] hover:text-[#181715]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F5F2] text-[#181715]">
      <div className="flex min-h-0 flex-1">
        {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[#E5E0D8] bg-white">
        <div className="flex flex-col gap-1.5 border-b border-[#EFEBE4] px-4 py-3.5">
          <img
            src="/hawc_banner.png"
            alt="Western Canada Hunan Association"
            className="h-11 w-auto self-start rounded-md object-contain ring-1 ring-black/10"
          />
          <div className="text-[11px] font-medium text-[#7B746B] truncate">
            {isAdminRole ? 'HAWC CMS Studio - Admin Panel' : 'HAWC CMS Studio - Editor Panel'}
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {visibleNavItems.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div key={item.to}>
                {idx === firstOpsIndex && <div className="my-2.5 border-t border-[#E5E0D8]" />}
                <NavLink to={item.to} end={item.end} className={linkClass}>
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </NavLink>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-[#EFEBE4] p-3 space-y-1">
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-xs font-medium text-[#5E5952] hover:bg-[#F6F5F2] hover:text-[#181715] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Info className="h-3.5 w-3.5 text-[#C42026]" />
              About Portal
            </span>
            {siteMeta?.version && (
              <span className="rounded-full bg-[#EFECE6] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4A4640]">
                {siteMeta.version}
              </span>
            )}
          </button>
          <Link
            to="/"
            target="_blank"
            className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#4A4640] hover:bg-[#F6F5F2] hover:text-[#181715]"
          >
            <span>View Live Site</span>
            <ExternalLink className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#7B746B] hover:bg-red-50 hover:text-[#C42026] transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative flex w-64 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-[#EFEBE4] px-4">
              <span className="font-semibold text-sm">HunanWeb CMS</span>
              <button type="button" onClick={() => setSidebarOpen(false)} className="p-1.5 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {visibleNavItems.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div key={item.to}>
                    {idx === firstOpsIndex && <div className="my-2.5 border-t border-[#E5E0D8]" />}
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={() => setSidebarOpen(false)}
                      className={linkClass}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </NavLink>
                  </div>
                );
              })}
            </nav>
            <div className="border-t border-[#EFEBE4] p-3">
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-[#C42026] cursor-pointer"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {sessionExpired && (
          <div className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  <strong>Your admin session expired</strong> (for example, after a server reset or sign-out). Sign in
                  again in a new tab so you don&apos;t lose any unsaved text, then retry saving.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href="/admin/login"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#C42026] px-3 py-1.5 font-semibold text-white hover:bg-[#9E181D]"
                >
                  Sign In (New Tab)
                  <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setSessionExpired(false)}
                  className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 font-medium text-amber-900 hover:bg-amber-100 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}
        <header className="flex h-14 items-center justify-between border-b border-[#E5E0D8] bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-[#2E2B28] hover:bg-[#F6F5F2] cursor-pointer"
            aria-label="Open admin menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold">HunanWeb Admin</span>
          <Link to="/" className="text-xs font-medium text-[#C42026]">
            Live Site ↗
          </Link>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-5 sm:p-7 lg:px-10 lg:py-8">
          <Outlet />
        </main>
        </div>
      </div>

      <footer className="w-full border-t border-[#E5E0D8] bg-white px-5 py-3 text-[11px] text-[#7B746B] sm:px-7 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} Western Canada Hunan Association · HAWC CMS Studio</span>
          <div className="flex items-center gap-3">
            {siteMeta?.version && (
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="font-mono hover:text-[#181715] transition-colors cursor-pointer"
              >
                {siteMeta.version}
              </button>
            )}
            <span aria-hidden="true">·</span>
            <Link
              to="/"
              target="_blank"
              className="inline-flex items-center gap-1 hover:text-[#C42026] transition-colors"
            >
              Live Site
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </footer>
      <AboutPortalModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        version={siteMeta?.version}
        contactEmail={getSiteEmails(siteMeta?.settings).contactEmail}
        stats={siteMeta?.stats}
      />
    </div>
  );
}
