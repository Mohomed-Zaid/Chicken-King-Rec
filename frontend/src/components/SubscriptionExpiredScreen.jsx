import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react';
import { formatDateTime } from '../utils/format.js';

export default function SubscriptionExpiredScreen({ subscription, onRefresh, onLogout, refreshing }) {
  const suspended = subscription?.effective_status === 'suspended';

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-slate-100 px-4 py-8">
      <div className="mx-auto w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-xl shadow-navy-900/5 sm:p-8">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-red-50 text-red-600">
          <AlertTriangle className="h-8 w-8" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-navy-900">
          {suspended ? 'Account Access Paused' : 'Subscription Expired'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {suspended
            ? 'Your shop access is currently suspended. Please contact the Super Admin to reactivate it.'
            : 'Your subscription period has ended. Please contact the Super Admin to allow more days.'}
        </p>

        {subscription?.expires_at && !suspended && (
          <p className="mt-3 rounded-xl bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-500">
            Expired on {formatDateTime(subscription.expires_at)}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-navy-900 font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Check Again
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 font-semibold text-navy-800 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
