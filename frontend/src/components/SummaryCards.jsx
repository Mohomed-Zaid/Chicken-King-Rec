import { AlertCircle, CheckCircle2, Wallet, Banknote } from 'lucide-react';
import { formatLKR } from '../utils/format.js';

const CARDS = [
  {
    key: 'total_outstanding',
    label: 'Total Outstanding',
    icon: AlertCircle,
    money: true,
    tone: 'text-red-600',
    iconBg: 'bg-red-50 text-red-600 ring-1 ring-red-100',
    accent: 'before:bg-red-500',
  },
  {
    key: 'unpaid_count',
    label: 'Unpaid Records',
    icon: Wallet,
    tone: 'text-orange-600',
    iconBg: 'bg-orange-50 text-orange-600 ring-1 ring-orange-100',
    accent: 'before:bg-orange-400',
  },
  {
    key: 'paid_count',
    label: 'Paid Records',
    icon: CheckCircle2,
    tone: 'text-green-700',
    iconBg: 'bg-green-50 text-green-700 ring-1 ring-green-100',
    accent: 'before:bg-green-500',
  },
  {
    key: 'total_collected',
    label: 'Total Collected',
    icon: Banknote,
    money: true,
    tone: 'text-green-700',
    iconBg: 'bg-green-50 text-green-700 ring-1 ring-green-100',
    accent: 'before:bg-green-600',
  },
];

export default function SummaryCards({ stats, loading }) {
  return (
    <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {CARDS.map(({ key, label, icon: Icon, money, tone, iconBg, accent }) => {
        const value = stats?.[key];
        const formatted = money ? formatLKR(value).replace('LKR ', '') : (value ?? 0).toLocaleString('en-LK');
        return (
          <div
            key={key}
            className={`relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition-shadow hover:shadow-md before:absolute before:inset-y-0 before:left-0 before:w-1 sm:p-5 ${accent}`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {label}
              </p>
              <span className={`hidden h-9 w-9 shrink-0 place-items-center rounded-xl sm:grid ${iconBg}`}>
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
            </div>
            {loading && value === undefined ? (
              <div className="mt-3 h-7 w-3/4 animate-pulse rounded-lg bg-slate-100" />
            ) : (
              <p className={`tabular mt-2 break-words text-base font-bold leading-tight sm:mt-2.5 sm:text-2xl ${tone}`}>
                {money && <span className="mr-1 text-[11px] font-semibold opacity-75 sm:text-sm">LKR</span>}
                {formatted}
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}
