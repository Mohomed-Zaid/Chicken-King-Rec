import { RefreshCw, WifiOff } from 'lucide-react';

export default function OfflineBanner({ online, onRetry }) {
  if (online) return null;
  return (
    <div role="status" className="border-b border-orange-200 bg-orange-50 text-orange-800">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 text-sm sm:px-6">
        <WifiOff className="h-5 w-5 shrink-0" aria-hidden="true" />
        <p className="flex-1">
          <span className="font-semibold">You are offline.</span> New debts and payments cannot be saved until the internet
          connection returns. Figures shown may be out of date.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="hidden shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 font-semibold hover:bg-orange-100 sm:inline-flex"
        >
          <RefreshCw className="h-4 w-4" /> Retry
        </button>
      </div>
    </div>
  );
}
