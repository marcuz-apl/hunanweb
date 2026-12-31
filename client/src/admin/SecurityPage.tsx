import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  LogOut,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  Trash2,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { api, formatDate, type AdminAccountSecurity, type AuthUser } from '../lib/api';

interface SecurityPageProps {
  user: AuthUser;
  onUserRefresh: () => void;
}

export function SecurityPage({ user, onUserRefresh }: SecurityPageProps) {
  const [accounts, setAccounts] = useState<AdminAccountSecurity[]>([]);
  const [canManageOtherAdmins, setCanManageOtherAdmins] = useState(
    user.username.toLowerCase() === 'admin'
  );
  const [loading, setLoading] = useState(true);

  // Change own password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Own MFA setup / enable / disable / recovery
  const [setupData, setSetupData] = useState<{ secret: string; otpauthUri: string; qrSvg: string } | null>(null);
  const [setupCode, setSetupCode] = useState('');
  const [mfaErr, setMfaErr] = useState('');
  const [mfaMsg, setMfaMsg] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);

  const [disableMode, setDisableMode] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');

  const [regenMode, setRegenMode] = useState(false);
  const [regenPassword, setRegenPassword] = useState('');

  // Revoke other sessions
  const [sessionMsg, setSessionMsg] = useState('');

  // Peer-admin action modal (Reset Password, Revoke 2FA, or Delete Account)
  const [peerModal, setPeerModal] = useState<{
    action: 'password' | 'mfa' | 'delete';
    account: AdminAccountSecurity;
  } | null>(null);
  const [peerActorPassword, setPeerActorPassword] = useState('');
  const [peerNewPassword, setPeerNewPassword] = useState('');
  const [peerErr, setPeerErr] = useState('');
  const [peerBusy, setPeerBusy] = useState(false);
  const [accountsMsg, setAccountsMsg] = useState('');

  // Create new Portal Account modal (primary admin only)
  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<'admin' | 'editor' | 'eventmgr'>('eventmgr');
  const [newAccPassword, setNewAccPassword] = useState('');
  const [newAccMfaRequired, setNewAccMfaRequired] = useState(true);
  const [createActorPassword, setCreateActorPassword] = useState('');
  const [createErr, setCreateErr] = useState('');
  const [createBusy, setCreateBusy] = useState(false);

  const loadSecurity = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSecurityOverview();
      setAccounts(res.accounts);
      setCanManageOtherAdmins(res.canManageOtherAdmins);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  const myAccount = accounts.find((a) => a.id === user.id);
  const isMfaEnabled = myAccount ? myAccount.mfa_enabled : Boolean(user.mfa_enabled);
  const isMfaRequired = myAccount ? myAccount.mfa_required : Boolean(user.mfa_required);
  const mustEnrollNow = isMfaRequired && !isMfaEnabled;

  const toggleMfaPolicy = async (acc: AdminAccountSecurity) => {
    setAccountsMsg('');
    try {
      const nextRequired = !acc.mfa_required;
      await api.setAdminUserMfaPolicy(acc.id, nextRequired);
      setAccountsMsg(
        nextRequired
          ? `MFA is now REQUIRED for "${acc.username}". They must enroll an authenticator app before accessing other Admin pages.`
          : `Forced MFA requirement removed for "${acc.username}".`
      );
      await loadSecurity();
    } catch (err) {
      setAccountsMsg(err instanceof Error ? err.message : 'Failed to update MFA policy');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    if (newPassword !== confirmPassword) {
      setPwErr('New password and confirmation do not match.');
      return;
    }
    setPwSaving(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg(`Password updated for "${user.username}".`);
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setPwSaving(false);
    }
  };

  const handleStartMfaSetup = async () => {
    setMfaErr('');
    setMfaMsg('');
    setRecoveryCodes(null);
    setMfaBusy(true);
    try {
      const res = await api.setupMfa();
      setSetupData(res);
      setSetupCode('');
    } catch (err) {
      setMfaErr(err instanceof Error ? err.message : 'Failed to initialize MFA setup');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaErr('');
    setMfaMsg('');
    setMfaBusy(true);
    try {
      const res = await api.enableMfa(setupCode.trim());
      setSetupData(null);
      setSetupCode('');
      setRecoveryCodes(res.recoveryCodes);
      setMfaMsg('Two-factor authentication is now enabled for your account.');
      await loadSecurity();
      onUserRefresh();
    } catch (err) {
      setMfaErr(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaErr('');
    setMfaMsg('');
    setMfaBusy(true);
    try {
      await api.disableMfa(disablePassword);
      setDisableMode(false);
      setDisablePassword('');
      setRecoveryCodes(null);
      setMfaMsg('Two-factor authentication has been revoked for your account and other sessions were signed out.');
      await loadSecurity();
      onUserRefresh();
    } catch (err) {
      setMfaErr(err instanceof Error ? err.message : 'Could not revoke 2FA');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleRegenRecoveryCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaErr('');
    setMfaMsg('');
    setMfaBusy(true);
    try {
      const res = await api.regenerateRecoveryCodes(regenPassword);
      setRegenMode(false);
      setRegenPassword('');
      setRecoveryCodes(res.recoveryCodes);
      setMfaMsg('Generated 8 new one-time recovery codes. Previous unused codes are now invalid.');
      await loadSecurity();
    } catch (err) {
      setMfaErr(err instanceof Error ? err.message : 'Could not regenerate recovery codes');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setSessionMsg('');
    try {
      const res = await api.revokeOtherSessions();
      setSessionMsg(
        res.revoked > 0
          ? `Signed out ${res.revoked} other active session${res.revoked === 1 ? '' : 's'}.`
          : 'No other active sessions were found.'
      );
      await loadSecurity();
    } catch (err) {
      setSessionMsg(err instanceof Error ? err.message : 'Failed to revoke sessions');
    }
  };

  const handlePeerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!peerModal) return;
    setPeerErr('');
    setAccountsMsg('');
    setPeerBusy(true);
    try {
      if (peerModal.action === 'password') {
        await api.resetAdminUserPassword(peerModal.account.id, peerActorPassword, peerNewPassword);
        setAccountsMsg(
          `Password updated for "${peerModal.account.username}" and its active sessions were signed out.`
        );
      } else if (peerModal.action === 'delete') {
        await api.deleteAdminUser(peerModal.account.id, peerActorPassword);
        setAccountsMsg(`Admin account "${peerModal.account.username}" has been permanently deleted.`);
      } else {
        await api.resetAdminUserMfa(peerModal.account.id, peerActorPassword);
        const isSelfTarget = peerModal.account.id === user.id;
        setAccountsMsg(
          isSelfTarget
            ? `2FA has been revoked for your account ("${peerModal.account.username}") and other sessions were signed out.`
            : `2FA has been revoked for "${peerModal.account.username}" so they can sign in and re-enroll on a new device.`
        );
        if (isSelfTarget) {
          setRecoveryCodes(null);
          onUserRefresh();
        }
      }
      setPeerModal(null);
      setPeerActorPassword('');
      setPeerNewPassword('');
      await loadSecurity();
    } catch (err) {
      setPeerErr(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setPeerBusy(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr('');
    setAccountsMsg('');
    setCreateBusy(true);
    try {
      const res = await api.createAdminUser({
        username: newUsername.trim().toLowerCase(),
        display_name: newDisplayName.trim() || newUsername.trim(),
        password: newAccPassword,
        role: newRole,
        mfa_required: newAccMfaRequired,
        currentPassword: createActorPassword,
      });
      setCreateOpen(false);
      setNewUsername('');
      setNewDisplayName('');
      setNewRole('editor');
      setNewAccPassword('');
      setNewAccMfaRequired(true);
      setCreateActorPassword('');
      setAccountsMsg(
        `Created ${res.account.role} account "${res.account.username}"${res.account.mfa_required ? ' (MFA required on sign-in)' : ''}.`
      );
      await loadSecurity();
    } catch (err) {
      setCreateErr(err instanceof Error ? err.message : 'Could not create account');
    } finally {
      setCreateBusy(false);
    }
  };

  const copySecret = () => {
    if (!setupData) return;
    navigator.clipboard?.writeText(setupData.secret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const copyRecoveryCodes = () => {
    if (!recoveryCodes) return;
    navigator.clipboard?.writeText(recoveryCodes.join('\n'));
    setCopiedCodes(true);
    setTimeout(() => setCopiedCodes(false), 2000);
  };

  const downloadRecoveryCodes = () => {
    if (!recoveryCodes) return;
    const text = [
      `Western Canada Hunan Association (HAWC) — Admin MFA Recovery Codes`,
      `Account: ${user.username}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      'Each code can be used ONCE if you lose access to your authenticator app:',
      '',
      ...recoveryCodes,
      '',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hawc-${user.username}-mfa-recovery-codes.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Security &amp; MFA</h1>
        <p className="mt-1 text-sm text-[#6B655D]">
          Manage passwords, TOTP Authenticator MFA, recovery codes, and active sessions for{' '}
          <code className="rounded bg-[#EFECE6] px-1.5 py-0.5 text-xs font-semibold text-[#181715]">admin</code>,{' '}
          <code className="rounded bg-[#EFECE6] px-1.5 py-0.5 text-xs font-semibold text-[#181715]">sitemgr</code>, and{' '}
          <code className="rounded bg-[#EFECE6] px-1.5 py-0.5 text-xs font-semibold text-[#181715]">editor</code>{' '}
          accounts.
        </p>
      </div>

      {mustEnrollNow && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-5 text-sm text-red-900">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 shrink-0 text-[#C42026] mt-0.5" />
            <div>
              <div className="font-semibold text-[#9E181D]">
                Two-Factor Authentication Required for &ldquo;{user.username}&rdquo;
              </div>
              <p className="mt-1 text-xs leading-relaxed text-red-800">
                The primary administrator (<code>admin</code>) has enforced MFA on your account. Please click{' '}
                <strong>Set Up Authenticator App</strong> below, scan the QR code, and enter your 6-digit code to
                unlock the rest of the Admin Panel.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Admin Role Accounts Overview */}
      <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
              <UserCog className="h-5 w-5 text-[#C42026]" />
              {user.role === 'admin' ? 'Portal Role Accounts' : 'My Account Security'}
            </h2>
            <p className="mt-1 text-xs text-[#6B655D]">
              {user.role === 'admin'
                ? 'Admin accounts hold full CMS access; Editor accounts are scoped strictly to day-to-day Posts, Pages, Media, and Public Announcements.'
                : 'Your Content Editor account is scoped to day-to-day content operations. Manage your password, 2FA, and sessions below.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {accountsMsg && (
              <div className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200/70">
                {accountsMsg}
              </div>
            )}
            {canManageOtherAdmins && (
              <button
                type="button"
                onClick={() => {
                  setCreateErr('');
                  setCreateActorPassword('');
                  setCreateOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E181D] transition-colors cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add Portal Account
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 overflow-x-auto rounded-xl border border-[#ECE6DD]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF8F5] text-xs font-semibold uppercase tracking-wide text-[#6B655D]">
              <tr>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">MFA Status</th>
                <th className="px-4 py-3">Recovery Codes</th>
                <th className="px-4 py-3">Sessions</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE5]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-sm text-[#7B746B]">
                    Loading admin accounts...
                  </td>
                </tr>
              ) : (
                accounts.map((acc) => {
                  const isSelf = acc.id === user.id;
                  return (
                    <tr key={acc.id} className={isSelf ? 'bg-[#FDFBF8]' : 'bg-white'}>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-[#181715]">{acc.username}</span>
                          {isSelf && (
                            <span className="rounded-full bg-[#181715] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#6B655D]">{acc.display_name}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                            acc.role === 'editor'
                              ? 'bg-sky-50 text-sky-800 ring-1 ring-sky-200/80'
                              : 'bg-[#F5F1EA] text-[#3A3733]'
                          }`}
                        >
                          <Shield
                            className={`h-3 w-3 ${acc.role === 'editor' ? 'text-sky-600' : 'text-[#C42026]'}`}
                          />
                          {acc.username === 'admin' ? 'primary admin' : acc.role}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {acc.mfa_enabled ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Enabled
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200/70">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Not Enrolled
                            </span>
                          )}
                          {acc.mfa_required && (
                            <span className="rounded-full bg-[#FDF2F2] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#C42026] ring-1 ring-[#F4DADA]">
                              Required
                            </span>
                          )}
                        </div>
                        {acc.mfa_enabled && acc.mfa_enabled_at && (
                          <div className="mt-1 text-[11px] text-[#7B746B]">
                            Since {formatDate(acc.mfa_enabled_at)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#4A4640] tabular-nums">
                        {acc.mfa_enabled ? `${acc.recovery_codes_remaining} remaining` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#4A4640] tabular-nums">
                        {acc.active_sessions} active
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          {!isSelf && canManageOtherAdmins && (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleMfaPolicy(acc)}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                  acc.mfa_required
                                    ? 'border-[#C42026]/40 bg-[#FDF2F2] text-[#C42026] hover:bg-red-100'
                                    : 'border-[#DDD7CE] bg-white text-[#181715] hover:border-[#C42026] hover:text-[#C42026]'
                                }`}
                              >
                                {acc.mfa_required ? 'Unforce MFA' : 'Force MFA'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPeerErr('');
                                  setPeerActorPassword('');
                                  setPeerNewPassword('');
                                  setPeerModal({ action: 'password', account: acc });
                                }}
                                className="rounded-lg border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors cursor-pointer"
                              >
                                Reset Password
                              </button>
                            </>
                          )}
                          {!isSelf && canManageOtherAdmins ? (
                            <button
                              type="button"
                              disabled={!acc.mfa_enabled}
                              title={
                                acc.mfa_enabled
                                  ? `Revoke 2FA for ${acc.username}`
                                  : `2FA is not enrolled yet for ${acc.username}`
                              }
                              onClick={() => {
                                if (!acc.mfa_enabled) return;
                                setPeerErr('');
                                setPeerActorPassword('');
                                setPeerNewPassword('');
                                setPeerModal({ action: 'mfa', account: acc });
                              }}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                acc.mfa_enabled
                                  ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 cursor-pointer'
                                  : 'border-[#E8E3DC] bg-[#FAF8F5] text-[#A8A198] cursor-not-allowed'
                              }`}
                            >
                              Revoke 2FA
                            </button>
                          ) : isSelf && acc.mfa_enabled && (!acc.mfa_required || canManageOtherAdmins) ? (
                            <button
                              type="button"
                              onClick={() => {
                                setPeerErr('');
                                setPeerActorPassword('');
                                setPeerNewPassword('');
                                setPeerModal({ action: 'mfa', account: acc });
                              }}
                              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer"
                            >
                              Revoke 2FA
                            </button>
                          ) : isSelf && acc.mfa_enabled && acc.mfa_required && !canManageOtherAdmins ? (
                            <span className="text-xs text-[#7B746B]">Enforced by admin</span>
                          ) : !isSelf && !canManageOtherAdmins ? (
                            <span className="text-xs text-[#7B746B]">Primary Admin</span>
                          ) : (
                            isSelf && <span className="text-xs text-[#7B746B]">Set up below</span>
                          )}
                          {!isSelf && canManageOtherAdmins && acc.username.toLowerCase() !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setPeerErr('');
                                setPeerActorPassword('');
                                setPeerNewPassword('');
                                setPeerModal({ action: 'delete', account: acc });
                              }}
                              title={`Delete ${acc.username}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Main 2-Column Security Workspace */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Two-Factor Authentication (TOTP MFA) */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
                <Smartphone className="h-5 w-5 text-[#C42026]" />
                Two-Factor Authentication ({user.username})
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655D]">
                Protect your sign-in with a 6-digit TOTP code from Google Authenticator, Microsoft Authenticator,
                Apple Passwords, or 1Password.
              </p>
            </div>
            {isMfaEnabled ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Active
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200/70">
                <ShieldAlert className="h-3.5 w-3.5" />
                Off
              </span>
            )}
          </div>

          {mfaErr && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {mfaErr}
            </div>
          )}
          {mfaMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              {mfaMsg}
            </div>
          )}

          {/* One-Time Recovery Codes Display (shown right after enable or regenerate) */}
          {recoveryCodes && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-amber-950">
                  Save Your One-Time Recovery Codes (shown once)
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={copyRecoveryCodes}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-950 hover:bg-amber-100 cursor-pointer"
                  >
                    {copiedCodes ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedCodes ? 'Copied' : 'Copy All'}
                  </button>
                  <button
                    type="button"
                    onClick={downloadRecoveryCodes}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-950 hover:bg-amber-100 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download .txt
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {recoveryCodes.map((code) => (
                  <div
                    key={code}
                    className="rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-center font-mono text-xs font-semibold tracking-wider text-[#181715]"
                  >
                    {code}
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-amber-900">
                Store these codes in a password manager or offline safe. Each code can unlock your account once if you
                lose your authenticator device.
              </p>
            </div>
          )}

          {/* Not Enabled -> Setup Flow */}
          {!isMfaEnabled && !setupData && (
            <div className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-5">
              <p className="text-sm text-[#4A4640]">
                MFA is currently disabled for <strong className="text-[#181715]">{user.username}</strong>. Enable an
                authenticator app to require a 6-digit verification code on every admin sign-in.
              </p>
              <button
                type="button"
                disabled={mfaBusy}
                onClick={handleStartMfaSetup}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                {mfaBusy ? 'Generating QR...' : 'Set Up Authenticator App'}
              </button>
            </div>
          )}

          {/* Active QR Enrollment Step */}
          {!isMfaEnabled && setupData && (
            <form onSubmit={handleEnableMfa} className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-5 space-y-4">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <div
                  className="shrink-0 self-center rounded-xl border border-[#E5E0D8] bg-white p-2.5 shadow-xs [&>svg]:h-44 [&>svg]:w-44"
                  dangerouslySetInnerHTML={{ __html: setupData.qrSvg }}
                />
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="text-sm font-semibold text-[#181715]">1. Scan QR Code</div>
                  <p className="text-xs leading-relaxed text-[#5E5952]">
                    Open Google Authenticator, Microsoft Authenticator, Apple Passwords, or 1Password and scan this QR
                    code — or enter the setup key manually:
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 truncate rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 font-mono text-xs font-semibold tracking-wider text-[#181715]">
                      {setupData.secret}
                    </code>
                    <button
                      type="button"
                      onClick={copySecret}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3A3733] hover:border-[#181715] cursor-pointer"
                    >
                      {copiedSecret ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedSecret ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#E6E1D9] pt-4">
                <label className="block text-xs font-semibold text-[#3A3733]">
                  2. Enter the 6-digit code from your app to activate MFA
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={8}
                    value={setupCode}
                    onChange={(e) => setSetupCode(e.target.value)}
                    placeholder="123456"
                    className="w-40 rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-2 text-center font-mono text-base font-semibold tracking-[0.25em] focus:border-[#C42026] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={mfaBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {mfaBusy ? 'Verifying...' : 'Verify & Enable MFA'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSetupData(null);
                      setSetupCode('');
                      setMfaErr('');
                    }}
                    className="rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-2.5 text-xs font-medium text-[#5E5952] hover:border-[#181715] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Enabled -> Management Actions */}
          {isMfaEnabled && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/40 px-4 py-3.5 text-xs text-[#3A3733]">
                <div>
                  <div className="font-semibold text-emerald-900">Authenticator App Connected</div>
                  <div className="mt-0.5 text-[#5E5952]">
                    {myAccount?.recovery_codes_remaining ?? 0} unused one-time recovery codes remaining.
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDisableMode(false);
                      setRegenMode((v) => !v);
                      setMfaErr('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs font-medium text-[#181715] hover:border-[#181715] cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Regenerate Codes
                  </button>
                  {(!isMfaRequired || canManageOtherAdmins) && (
                    <button
                      type="button"
                      onClick={() => {
                        setRegenMode(false);
                        setDisableMode((v) => !v);
                        setMfaErr('');
                      }}
                      className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      Revoke 2FA
                    </button>
                  )}
                </div>
              </div>

              {regenMode && (
                <form
                  onSubmit={handleRegenRecoveryCodes}
                  className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-[#181715]">
                    Confirm your password to generate 8 fresh recovery codes
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="password"
                      required
                      value={regenPassword}
                      onChange={(e) => setRegenPassword(e.target.value)}
                      placeholder="Current password"
                      className="flex-1 min-w-[200px] rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={mfaBusy}
                      className="rounded-xl bg-[#181715] px-4 py-2 text-xs font-medium text-white hover:bg-[#C42026] cursor-pointer"
                    >
                      Generate New Codes
                    </button>
                  </div>
                </form>
              )}

              {disableMode && (
                <form
                  onSubmit={handleDisableMfa}
                  className="rounded-xl border border-red-200 bg-red-50/40 p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-red-900">
                    Revoke 2FA for {user.username} (No Phone Required)
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#5E5952]">
                    Lost your cellphone or switching devices? Confirm your password to revoke your 2FA immediately and
                    sign out other devices so you can re-enroll on a new authenticator app.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="password"
                      required
                      value={disablePassword}
                      onChange={(e) => setDisablePassword(e.target.value)}
                      placeholder="Your current password"
                      className="flex-1 min-w-[220px] rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={mfaBusy}
                      className="rounded-xl bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 cursor-pointer"
                    >
                      Confirm Revoke 2FA
                    </button>
                    <button
                      type="button"
                      onClick={() => setDisableMode(false)}
                      className="rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-2 text-xs font-medium text-[#5E5952] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>

        {/* Right: Change Password + Active Sessions */}
        <div className="space-y-6">
          <form onSubmit={handlePasswordChange} className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-4">
            <div>
              <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
                <KeyRound className="h-5 w-5 text-[#C42026]" />
                Change Password ({user.username})
              </h2>
              <p className="mt-1 text-xs text-[#6B655D]">
                Update the login password for your currently signed-in account.
              </p>
            </div>

            {pwErr && <div className="rounded-xl bg-red-50 px-3.5 py-2 text-sm text-red-700">{pwErr}</div>}
            {pwMsg && <div className="rounded-xl bg-emerald-50 px-3.5 py-2 text-sm text-emerald-700">{pwMsg}</div>}

            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Current Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">New Password (min 6 chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={pwSaving}
                className="rounded-xl bg-[#181715] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#C42026] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {pwSaving ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>

          {/* Active Sessions */}
          <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
                  <LogOut className="h-5 w-5 text-[#C42026]" />
                  Active Sessions
                </h2>
                <p className="mt-1 text-xs text-[#6B655D]">
                  Account <strong className="text-[#181715]">{user.username}</strong> currently has{' '}
                  <strong className="text-[#181715] tabular-nums">{myAccount?.active_sessions ?? 1}</strong> active
                  browser session{(myAccount?.active_sessions ?? 1) === 1 ? '' : 's'}.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRevokeOtherSessions}
                className="rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2 text-xs font-semibold text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors cursor-pointer"
              >
                Sign Out Other Devices
              </button>
            </div>
            {sessionMsg && <p className="mt-3 text-xs font-medium text-emerald-700">{sessionMsg}</p>}
          </section>
        </div>
      </div>

      {/* Host CLI Emergency Recovery Reference (Primary Admin Only — Full Width) */}
      {canManageOtherAdmins && (
        <section className="rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-6 sm:p-7 space-y-4">
          <div>
            <h2 className="flex items-center gap-2 font-editorial text-lg font-semibold text-[#181715]">
              <Terminal className="h-4.5 w-4.5 text-[#C42026]" />
              Emergency Host Recovery Scripts (admin)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5E5952]">
              Visible to the primary <strong>admin</strong> account only. If <strong>admin</strong> ever forgets their
              password or loses their cellphone &amp; recovery codes, run these commands directly on the server host
              from the project root:
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 text-xs">
            <div>
              <div className="text-[11px] font-medium text-[#6B655D]">Reset admin password (clears sessions):</div>
              <code className="mt-1 block overflow-x-auto rounded-lg border border-[#E2DCD2] bg-white px-3.5 py-2.5 font-mono text-[#181715]">
                npm run admin:reset-password -- YourNewPassword123!
              </code>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#6B655D]">Revoke admin 2FA (lost phone):</div>
              <code className="mt-1 block overflow-x-auto rounded-lg border border-[#E2DCD2] bg-white px-3.5 py-2.5 font-mono text-[#181715]">
                npm run admin:reset-mfa
              </code>
            </div>
          </div>
        </section>
      )}

      {/* Peer-Admin Action Modal */}
      {peerModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPeerModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-editorial text-xl font-semibold text-[#181715]">
                {peerModal.action === 'password'
                  ? `Reset Password for ${peerModal.account.username}`
                  : peerModal.action === 'delete'
                    ? `Delete Admin Account "${peerModal.account.username}"`
                    : `Revoke 2FA for ${peerModal.account.username}`}
              </h3>
              <button
                type="button"
                onClick={() => setPeerModal(null)}
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#F5F1EA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#5E5952]">
              {peerModal.action === 'password'
                ? `Set a new password for "${peerModal.account.username}" (${peerModal.account.display_name}). All active sessions for that account will be signed out immediately.`
                : peerModal.action === 'delete'
                  ? `Permanently delete the "${peerModal.account.username}" (${peerModal.account.display_name}) admin account and revoke all its active sessions. This cannot be undone.`
                  : peerModal.account.id === user.id
                    ? `Lost your cellphone? Revoke 2FA on your own account ("${peerModal.account.username}") using your password. Other devices will be signed out while this session stays open so you can re-enroll immediately.`
                    : `Revoke 2FA on "${peerModal.account.username}" so they can sign in with their password and re-enroll on a new authenticator device.`}
            </p>

            <form onSubmit={handlePeerSubmit} className="mt-5 space-y-4">
              {peerErr && (
                <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs text-red-700">{peerErr}</div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#4A4640]">
                  Your Password ({user.username}) to Confirm
                </label>
                <input
                  type="password"
                  required
                  value={peerActorPassword}
                  onChange={(e) => setPeerActorPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>

              {peerModal.action === 'password' && (
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    New Password for {peerModal.account.username} (min 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={peerNewPassword}
                    onChange={(e) => setPeerNewPassword(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPeerModal(null)}
                  className="rounded-xl border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#5E5952] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={peerBusy}
                  className="rounded-xl bg-[#C42026] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
                >
                  {peerBusy
                    ? 'Saving...'
                    : peerModal.action === 'password'
                      ? 'Confirm Password Reset'
                      : peerModal.action === 'delete'
                        ? 'Confirm Delete Account'
                        : 'Confirm Revoke 2FA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create New Portal Account Modal (Primary Admin Only) */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-editorial text-xl font-semibold text-[#181715]">Add Portal Account</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#F5F1EA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[#5E5952]">
              Create a delegated <strong>Content Editor</strong> (day-to-day content only) or{' '}
              <strong>Site Manager</strong> (full CMS) account. Only <code>admin</code> can create, reset, or delete
              other accounts.
            </p>

            <form onSubmit={handleCreateAccount} className="mt-5 space-y-3.5">
              {createErr && (
                <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs text-red-700">{createErr}</div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Username *</label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="e.g., media-ed"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 font-mono text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Display Name *</label>
                  <input
                    type="text"
                    required
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    placeholder="e.g., Content Editor"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Access Role *</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as 'admin' | 'editor' | 'eventmgr')}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                >
                  <option value="eventmgr">Event Manager (eventmgr) — Events, RSVPs, Door Check-In &amp; Own Media only</option>
                  <option value="editor">Content Editor (editor) — Posts, Pages, Media &amp; Public Notices only</option>
                  <option value="admin">Site Manager (admin) — Full CMS incl. Registrations, Messages &amp; Settings</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Initial Password (min 6 chars) *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={newAccPassword}
                  onChange={(e) => setNewAccPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#3A3733] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAccMfaRequired}
                  onChange={(e) => setNewAccMfaRequired(e.target.checked)}
                  className="h-4 w-4 accent-[#C42026]"
                />
                Force MFA enrollment on first sign-in (Recommended)
              </label>

              <div className="border-t border-[#EFEBE4] pt-3">
                <label className="block text-xs font-medium text-[#4A4640]">
                  Your Password ({user.username}) to Confirm *
                </label>
                <input
                  type="password"
                  required
                  value={createActorPassword}
                  onChange={(e) => setCreateActorPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#5E5952] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createBusy}
                  className="rounded-xl bg-[#C42026] px-4 py-2 text-xs font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
                >
                  {createBusy ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
