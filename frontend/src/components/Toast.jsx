import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const STYLES = {
  success: { icon: CheckCircle2, cls: 'bg-green-600 text-white' },
  error: { icon: AlertTriangle, cls: 'bg-red-600 text-white' },
  info: { icon: Info, cls: 'bg-navy-900 text-white' },
};

export default function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(onDismiss, toast.type === 'error' ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  if (!toast) return null;
  const { icon: Icon, cls } = STYLES[toast.type] || STYLES.info;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-safe">
      <div
        role={toast.type === 'error' ? 'alert' : 'status'}
        className={`pointer-events-auto mt-3 flex w-full max-w-md items-start gap-3 rounded-2xl px-4 py-3.5 shadow-xl ${cls}`}
      >
        <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <p className="flex-1 text-sm font-medium leading-snug">{toast.message}</p>
        <button type="button" onClick={onDismiss} className="-m-1 rounded-lg p-1 opacity-80 hover:opacity-100" aria-label="Dismiss">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
