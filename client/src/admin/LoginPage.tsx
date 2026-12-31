import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { api, type AuthUser } from '../lib/api';
import { getClientBrand } from '../lib/brand';

interface LoginPageProps {
  onSuccess: (user: AuthUser) => void;
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [logoSrc, setLogoSrc] = useState('');
  const [siteName, setSiteName] = useState('Community Association Portal');

  useEffect(() => {
    api
      .getSite()
      .then((res) => {
        const brand = getClientBrand(res.settings);
        setLogoSrc(brand.logoPath);
        setSiteName(brand.siteName);
      })
      .catch(() => {});
  }, []);

  // Step 2: MFA Challenge state
  const [mfaChallenge, setMfaChallenge] = useState<{
    challengeToken: string;
    username: string;
    display_name: string;
  } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);

  const onSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.login(username.trim(), password);
      if ('mfaRequired' in res && res.mfaRequired) {
        setMfaChallenge({
          challengeToken: res.challengeToken,
          username: res.username,
          display_name: res.display_name,
        });
        setMfaCode('');
        setUseRecovery(false);
      } else {
        onSuccess(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmitMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallenge) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await api.verifyMfaLogin(mfaChallenge.challengeToken, mfaCode.trim());
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-4 py-12">
      <div className="w-full max-w-sm rounded-2xl border border-[#E6E1D9] bg-white p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          {logoSrc && (
            <img
              src={logoSrc}
              alt={siteName}
              className="h-14 w-auto rounded-lg object-contain ring-1 ring-black/10"
            />
          )}
          <h1 className="mt-4 font-editorial text-2xl font-semibold text-[#181715]">
            {mfaChallenge ? 'Two-Factor Verification' : 'Admin Sign In'}
          </h1>
          {mfaChallenge && (
            <p className="mt-1.5 text-xs text-[#6B655D]">
              Signing in as <strong className="text-[#181715]">{mfaChallenge.username}</strong> (
              {mfaChallenge.display_name})
            </p>
          )}
        </div>

        {!mfaChallenge ? (
          <form onSubmit={onSubmitCredentials} className="mt-7 space-y-4">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="admin-user" className="block text-xs font-medium text-[#4A4640]">
                Username
              </label>
              <input
                id="admin-user"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin, sitemgr, or editor"
                className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#181715] focus:border-[#C42026] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className="block text-xs font-medium text-[#4A4640]">
                Password
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#181715] focus:border-[#C42026] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C42026] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={onSubmitMfa} className="mt-7 space-y-4">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="mfa-code" className="block text-xs font-medium text-[#4A4640]">
                {useRecovery ? 'One-Time Recovery Code' : '6-Digit Authenticator Code'}
              </label>
              <input
                id="mfa-code"
                type="text"
                inputMode={useRecovery ? 'text' : 'numeric'}
                autoComplete="one-time-code"
                autoFocus
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder={useRecovery ? 'ABCD-EFGH' : '123456'}
                className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-center font-mono text-lg font-semibold tracking-[0.25em] text-[#181715] focus:border-[#C42026] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C42026] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting ? 'Verifying...' : 'Verify & Sign In'}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setUseRecovery((v) => !v);
                  setMfaCode('');
                  setError('');
                }}
                className="text-[#C42026] hover:underline cursor-pointer"
              >
                {useRecovery ? 'Use authenticator app code' : 'Use a recovery code'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMfaChallenge(null);
                  setMfaCode('');
                  setPassword('');
                  setError('');
                }}
                className="text-[#6B655D] hover:text-[#181715] cursor-pointer"
              >
                Back to sign in
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-[#6B655D] hover:text-[#181715]">
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Public Website
          </Link>
        </div>
      </div>
    </div>
  );
}
