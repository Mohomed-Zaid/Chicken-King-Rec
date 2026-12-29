import { CalendarDays, Download, Phone, Trash2 } from 'lucide-react';
import { formatDate, formatDateTime, formatLKR } from '../utils/format.js';
import { PayAction, StatusBadge } from './StatusParts.jsx';

/** Mobile card representation of a single debt record. */
export default function CustomerDebtCard({ record, paying, disabled, onMarkPaid, onDelete, onDownloadPdf }) {
  const paid = record.status === 'paid';
  const paidAmt = Number(record.paid_amount || 0);
  const remaining = Math.max(0, Number(record.amount) - paidAmt);
  return (
    <li className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-navy-900">{record.customer_name}</p>
          {record.phone ? (
            <a
              href={`tel:${record.phone.replace(/[^\d+]/g, '')}`}
              className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-slate-500"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" /> {record.phone}
            </a>
          ) : (
            <p className="mt-0.5 text-sm text-slate-400">No phone</p>
          )}
        </div>
        <StatusBadge status={record.status} />
      </div>

      <div className="mt-3">
        <div className="min-w-0">
          <p className={`tabular text-xl font-bold ${paid ? 'text-slate-500' : 'text-red-600'}`}>
            {paid ? formatLKR(0) : formatLKR(remaining)}
            <span className="ml-1.5 text-xs font-medium text-slate-500">Balance</span>
          </p>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Amount Paid:{' '}
            <span className={paidAmt > 0 ? 'font-semibold text-green-700' : 'text-slate-400'}>
              {formatLKR(paidAmt)}
            </span>
            <span> · Total: {formatLKR(record.amount)}</span>
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            Added {formatDate(record.created_at)}
          </p>
          {paid && <p className="mt-0.5 text-xs text-green-700">Paid {formatDateTime(record.paid_at)}</p>}
        </div>
        <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => onDownloadPdf(record)}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-slate-200 text-navy-700 transition hover:border-navy-300 hover:bg-navy-50"
            aria-label={`Download PDF for ${record.customer_name}`}
            title="Download PDF"
          >
            <Download className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(record)}
            disabled={disabled}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            aria-label={`Delete debt for ${record.customer_name}`}
            title="Delete"
          >
            <Trash2 className="h-5 w-5" />
          </button>
          {!paid && (
            <PayAction
              record={record}
              paying={paying}
              disabled={disabled}
              onMarkPaid={onMarkPaid}
              className="h-11 flex-1 px-5 text-base"
            />
          )}
        </div>
      </div>
    </li>
  );
}
