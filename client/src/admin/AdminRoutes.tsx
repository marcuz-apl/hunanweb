import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api, type AuthUser } from '../lib/api';
import { AdminLayout } from './AdminLayout';
import { AdminDialogProvider } from './AdminDialog';
import { LoginPage } from './LoginPage';
import { DashboardPage } from './DashboardPage';
import { PostsListPage } from './PostsListPage';
import { PostEditorPage } from './PostEditorPage';
import { MediaLibraryPage } from './MediaLibraryPage';
import { TaxonomiesPage } from './TaxonomiesPage';
import { SettingsPage } from './SettingsPage';
import { SecurityPage } from './SecurityPage';
import { AdminDocsPage } from './AdminDocsPage';
import { CouncilAdminPage } from './CouncilAdminPage';
import { RegistrationsAdminPage } from './RegistrationsAdminPage';
import { MessagesAdminPage } from './MessagesAdminPage';
import { EventsNoticesWorkspace } from './EventsNoticesWorkspace';
import { CouncilAccessAdminPage } from './CouncilAccessAdminPage';
import { ActivityLogsPage } from './ActivityLogsPage';
import { PaymentsAdminPage } from './PaymentsAdminPage';
import { NewslettersAdminPage } from './NewslettersAdminPage';

export default function AdminRoutes() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F5F2] text-sm text-[#5E5952]">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="login" element={<LoginPage onSuccess={setUser} />} />
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      </Routes>
    );
  }

  const refreshUser = () => {
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null));
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setUser(null);
  };

  const mustEnrollMfa = Boolean(user.mfa_required && !user.mfa_enabled);
  const isAdminRole = user.role === 'admin';
  const isEventMgr = user.role === 'eventmgr';

  return (
    <AdminDialogProvider>
    <Routes>
      <Route path="login" element={<Navigate to={mustEnrollMfa ? '/admin/security' : '/admin'} replace />} />
      <Route element={<AdminLayout user={user} onLogout={handleLogout} />}>
        {mustEnrollMfa ? (
          <>
            <Route path="security" element={<SecurityPage user={user} onUserRefresh={refreshUser} />} />
            <Route path="*" element={<Navigate to="/admin/security" replace />} />
          </>
        ) : (
          <>
            <Route index element={<DashboardPage />} />
            {!isEventMgr && (
              <>
                <Route path="posts" element={<PostsListPage type="post" />} />
                <Route path="posts/new" element={<PostEditorPage type="post" />} />
                <Route path="posts/:id/edit" element={<PostEditorPage type="post" />} />
                <Route path="pages" element={<PostsListPage type="page" />} />
                <Route path="pages/new" element={<PostEditorPage type="page" />} />
                <Route path="pages/:id/edit" element={<PostEditorPage type="page" />} />
                <Route path="taxonomies" element={<TaxonomiesPage />} />
              </>
            )}
            <Route
              path="events-notices"
              element={<EventsNoticesWorkspace isAdmin={isAdminRole} canManageRsvps={isAdminRole || isEventMgr} />}
            />
            <Route path="polls" element={<Navigate to="/admin/events-notices?tab=polls" replace />} />
            <Route path="announcements" element={<Navigate to="/admin/events-notices" replace />} />
            <Route path="media" element={<MediaLibraryPage user={user} />} />
            <Route path="security" element={<SecurityPage user={user} onUserRefresh={refreshUser} />} />
            {isAdminRole && (
              <>
                <Route path="council" element={<CouncilAdminPage />} />
                <Route path="registrations" element={<RegistrationsAdminPage />} />
                <Route path="payments" element={<PaymentsAdminPage />} />
                <Route path="newsletters" element={<NewslettersAdminPage />} />
                <Route path="messages" element={<MessagesAdminPage />} />
                <Route path="activity" element={<ActivityLogsPage />} />
                <Route path="visitors" element={<Navigate to="/admin/activity?tab=visitors" replace />} />
                <Route path="audit-log" element={<Navigate to="/admin/activity?tab=audit" replace />} />
                <Route path="council-access" element={<CouncilAccessAdminPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="docs" element={<AdminDocsPage user={user} />} />
              </>
            )}
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </>
        )}
      </Route>
    </Routes>
    </AdminDialogProvider>
  );
}
