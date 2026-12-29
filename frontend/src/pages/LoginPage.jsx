import { useState } from 'react';
import { Download, Eye, EyeOff, Loader2, Lock, LogIn, User, WifiOff } from 'lucide-react';
import { login, setStoredToken } from '../services/api.js';
import { useInstallPrompt, useOnlineStatus } from '../hooks/hooks.js';
import InstallAppModal from '../components/InstallAppModal.jsx';

export default function LoginPage({ onSuccess }) {
  const online = useOnlineStatus();
  const { isInstalled, install } = useInstallPrompt();
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!username.trim() || !password) {
      setError('Please enter your username and password.');
      return;
    }
    if (!online) {
      setError('You are offline. Connect to the internet to sign in.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const data = await login(username.trim(), password);
      setStoredToken(data.token);
      onSuccess(data);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-slate-100 px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-navy-900/5 sm:p-8">
          <div className="text-center">
            <img
              src="/icons/chicken-king%20logo.jpeg"
              alt="Chicken King"
              className="mx-auto h-20 w-20 rounded-2xl bg-white object-cover p-1 shadow-md ring-1 ring-slate-200"
            />
            <h1 className="mt-4 text-xl font-bold text-navy-900 sm:text-2xl">Chicken Shop Receivables</h1>
            <p className="mt-1 text-sm text-slate-500">Sign in as Admin or Super Admin</p>
          </div>

          {!online && (
            <div role="status" className="mt-5 flex items-center gap-2.5 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>You are offline. Internet is required to sign in.</span>
            </div>
          )}

          {error && (
            <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-username" className="mb-1.5 block text-sm font-semibold text-navy-800">
                Email / Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-username"
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoFocus
                  placeholder="Enter email or username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError('');
                  }}
                  className="block w-full rounded-xl border border-slate-300 bg-white py-3.5 pl-11 pr-4 text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-navy-600 focus:ring-4 focus:ring-navy-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold text-navy-800">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  className="block w-full rounded-xl border border-slate-300 bg-white py-3.5 pl-11 pr-12 text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-navy-600 focus:ring-4 focus:ring-navy-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:text-navy-900"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 text-base font-semibold text-white shadow-lg shadow-navy-900/20 transition hover:bg-navy-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />}
              {submitting ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          {!isInstalled && (
            <button
              type="button"
              onClick={async () => {
                const res = await install();
                if (res === 'unavailable') setInstallHelpOpen(true);
              }}
              className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 text-sm font-semibold text-navy-800 transition hover:bg-slate-100"
            >
              <Download className="h-4 w-4" />
              Install App
            </button>
          )}
        </div>
      </div>
      <InstallAppModal open={installHelpOpen} onClose={() => setInstallHelpOpen(false)} />
    </div>
  );
}
