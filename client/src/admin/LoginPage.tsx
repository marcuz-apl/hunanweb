import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { api, type AuthUser } from '../lib/api';

interface LoginPageProps {
  onSuccess: (user: AuthUser) => void;
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.login(username.trim(), password);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-4 py-12">
      <div className="w-full max-w-sm rounded-2xl border border-[#E6E1D9] bg-white p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <h1 className="font-editorial text-2xl font-semibold text-[#181715]">Admin Sign In</h1>
          <img
            src="/media/images/2017/08/sun_red_white.png"
            alt="Western Canada Hunan Association"
            className="mt-3 h-12 w-auto rounded-md object-contain ring-1 ring-black/10"
          />
          <p className="mt-2 text-xs text-[#6B655D]">Western Canada Hunan Association CMS</p>
        </div>

        <form onSubmit={onSubmit} className="mt-7 space-y-4">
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
