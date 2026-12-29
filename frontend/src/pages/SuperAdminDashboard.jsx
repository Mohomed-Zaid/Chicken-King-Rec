import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Loader2,
  LogOut,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { getSubscription, updateSubscription } from '../services/api.js';
import { formatDateTime } from '../utils/format.js';
import Toast from '../components/Toast.jsx';

const QUICK_DAYS = [7, 30, 90, 365];

const STATUS_META = {
  active: {
    label: 'Active',
    badge: 'bg-green-50 text-green-700 ring-green-600/20',
    icon: CheckCircle2,
    tone: 'text-green-700',
  },
  expired: {
    label: 'Expired',
    badge: 'bg-red-50 text-red-700 ring-red-600/20',
    icon: XCircle,
    tone: 'text-red-600',
  },
  suspended: {
    label: 'Suspended',
    badge: 'bg-orange-50 text-orange-700 ring-orange-600/20',
    icon: PauseCircle,
    tone: 'text-orange-600',
  },
};

export default function SuperAdminDashboard({
  user,
  initialSubscription,
  onSubscriptionChange,
  onOpenShopDashboard,
  onLogout,
}) {
  const [sub, setSub] = useState(initialSubscription);
  const [customDays, setCustomDays] = useState('30');
  const [loading, setLoading] = useState(!initialSubscription);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, message) => setToast({ type, message, id: Date.now() }), []);
  const dismissToast = useCallback(() => setToast(null), []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getSubscription();
      setSub(data);
      onSubscriptionChange?.(data);
    } catch (err) {
      if (err.status === 401) onLogout?.();
      else showToast('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [onLogout, onSubscriptionChange, showToast]);

  useEffect(() => {
    if (!initialSubscription) refresh();
  }, [initialSubscription, refresh]);

  const applyUpdate = async (payload, successMsg) => {
    if (saving) return;
    setSaving(true);
    try {
      const updated = await updateSubscription(payload);
      setSub(updated);
      onSubscriptionChange?.(updated);
      showToast('success', successMsg(updated));
    } catch (err) {
      if (err.status === 401) onLogout?.();
      else showToast('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCustomSubmit = (action) => {
    const n = Number(customDays);
    if (!Number.isInteger(n) || n < 1 || n > 3650) {
      showToast('error', 'Enter a whole number of days between 1 and 3650.');
      return;
    }
    applyUpdate(
      { action, days: n },
      (u) =>
        action === 'allow_days'
          ? `Access allowed for ${n} days (expires ${formatDateTime(u.expires_at)}).`
          : `Extended by ${n} days (${u.days_remaining} days remaining).`,
    );
  };

  const meta = STATUS_META[sub?.effective_status || 'active'];
  const StatusIcon = meta.icon;

  return (
    <div className="min-h-dvh bg-slate-100">
      <header className="pt-safe sticky top-0 z-30 bg-navy-900 text-white shadow-md">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3 sm:px-6 sm:py-3.5">
          <img
            src="/icons/chicken-king%20logo.jpeg"
            alt="Chicken King"
            className="h-10 w-10 rounded-xl bg-white object-cover p-0.5 shadow-sm ring-1 ring-white/20"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-bold leading-tight sm:text-lg">Subscription Manager</h1>
              <span className="hidden items-center gap-1 rounded-full bg-orange-500/20 px-2.5 py-0.5 text-xs font-semibold text-orange-300 sm:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5" /> Super Admin
              </span>
            </div>
            <p className="truncate text-xs text-navy-100/75">Signed in as {user?.username}</p>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="grid h-10 w-10 place-items-center rounded-xl text-white/90 hover:bg-white/10 disabled:opacity-60"
            aria-label="Refresh"
            title="Refresh"
          >
            <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onOpenShopDashboard}
            className="hidden h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-sm font-semibold text-white hover:bg-white/20 sm:inline-flex"
          >
            <ExternalLink className="h-4 w-4" /> Shop App
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-sm font-semibold text-white hover:bg-white/20"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <main className="pb-safe mx-auto max-w-4xl space-y-5 px-4 py-5 sm:space-y-6 sm:px-6 sm:py-6">
        {/* Current Status Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Shop Access Status</p>
              <h2 className="mt-1 text-xl font-bold text-navy-900">Chicken King Receivables</h2>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ring-1 ${meta.badge}`}
            >
              <StatusIcon className="h-4 w-4" /> {meta.label}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Days Remaining</p>
              <p className={`tabular mt-1 text-2xl font-bold ${meta.tone}`}>
                {sub?.effective_status === 'active' ? `${sub.days_remaining} days` : '0 days'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Expires On</p>
              <p className="mt-1 text-sm font-semibold text-navy-900">{formatDateTime(sub?.expires_at)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">Last Updated</p>
              <p className="mt-1 text-sm font-semibold text-navy-900">{formatDateTime(sub?.updated_at)}</p>
              {sub?.updated_by && <p className="text-xs text-slate-500">by {sub.updated_by}</p>}
            </div>
          </div>
        </section>

        {/* Allow / Extend Days */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="h-5 w-5 text-navy-700" />
            <h3 className="text-lg font-bold text-navy-900">Allow Access Duration</h3>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Quickly allow access from today, or add days to the current expiry date.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {QUICK_DAYS.map((d) => (
              <button
                key={d}
                type="button"
                disabled={saving}
                onClick={() =>
                  applyUpdate(
                    { action: 'allow_days', days: d },
                    (u) => `Allowed access for ${d} days (expires ${formatDateTime(u.expires_at)}).`,
                  )
                }
                className={`flex h-12 items-center justify-center rounded-xl font-semibold transition active:scale-[0.98] disabled:opacity-60 ${
                  d === 30
                    ? 'bg-navy-900 text-white shadow-md shadow-navy-900/20 hover:bg-navy-800'
                    : 'border border-slate-300 bg-white text-navy-900 hover:bg-slate-50'
                }`}
              >
                Allow {d} Days
              </button>
            ))}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-5">
            <label htmlFor="custom-days" className="mb-1.5 block text-sm font-semibold text-navy-800">
              Custom Days
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="custom-days"
                type="number"
                min={1}
                max={3650}
                value={customDays}
                onChange={(e) => setCustomDays(e.target.value)}
                className="tabular h-12 w-full rounded-xl border border-slate-300 px-4 font-semibold text-navy-900 outline-none focus:border-navy-600 focus:ring-4 focus:ring-navy-100 sm:w-40"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => handleCustomSubmit('allow_days')}
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 font-semibold text-white hover:bg-green-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Allow for {customDays || 0} Days
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleCustomSubmit('extend_days')}
                className="flex h-12 items-center justify-center rounded-xl border border-slate-300 px-5 font-semibold text-navy-800 hover:bg-slate-50 disabled:opacity-60"
              >
                + Add {customDays || 0} Days
              </button>
            </div>
          </div>
        </section>

        {/* Suspend / Activate */}
        <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
          <div>
            <h3 className="text-base font-bold text-navy-900">Manual Access Control</h3>
            <p className="mt-0.5 text-sm text-slate-500">
              {sub?.status === 'suspended'
                ? 'Shop admin access is currently paused.'
                : 'Pause shop admin access immediately without changing the expiry date.'}
            </p>
          </div>
          <div className="flex w-full gap-3 sm:w-auto">
            <button
              type="button"
              onClick={onOpenShopDashboard}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-navy-800 hover:bg-slate-50 sm:hidden"
            >
              <ExternalLink className="h-4 w-4" /> Shop App
            </button>
            {sub?.status === 'suspended' ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => applyUpdate({ action: 'activate' }, () => 'Shop access reactivated.')}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-green-600 px-5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60 sm:flex-none"
              >
                <PlayCircle className="h-4 w-4" /> Activate Access
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => applyUpdate({ action: 'suspend' }, () => 'Shop access suspended.')}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 sm:flex-none"
              >
                <PauseCircle className="h-4 w-4" /> Suspend Access
              </button>
            )}
          </div>
        </section>
      </main>

      <Toast key={toast?.id} toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
