import { CheckCircle2, Loader2 } from 'lucide-react';

export function StatusBadge({ status }) {
  return status === 'paid' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700 ring-1 ring-green-600/20">
      <span className="h-1.5 w-1.5 rounded-full bg-green-600" /> Paid
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-600/20">
      <span className="h-1.5 w-1.5 rounded-full bg-red-600" /> Unpaid
    </span>
  );
}

export function PayAction({ record, paying, disabled, onMarkPaid, className = '' }) {
  if (record.status === 'paid') {
    return (
      <span className={`inline-flex items-center justify-center gap-1.5 font-semibold text-green-700 ${className}`}>
        <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> Paid
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onMarkPaid(record)}
      disabled={paying || disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-4 font-semibold text-white shadow-sm shadow-green-700/20 transition hover:bg-green-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
      {paying ? 'Saving…' : 'Pay'}
    </button>
  );
}
