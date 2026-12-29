import { Download, Trash2 } from 'lucide-react';
import { formatDate, formatDateTime, formatLKR } from '../utils/format.js';
import { PayAction, StatusBadge } from './StatusParts.jsx';

/** Desktop/tablet table of debt records. */
export default function ReceivablesTable({ records, payingId, disabled, onMarkPaid, onDelete, onDownloadPdf }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full table-fixed text-left text-sm">
        <thead className="border-y border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th scope="col" className="w-[16%] px-5 py-3.5">Customer Name</th>
            <th scope="col" className="w-[12%] px-3 py-3.5">Phone Number</th>
            <th scope="col" className="w-[11%] px-3 py-3.5 text-right">Amount (LKR)</th>
            <th scope="col" className="w-[11%] px-3 py-3.5 text-right">Amount Paid</th>
            <th scope="col" className="w-[11%] py-3.5 pl-3 pr-5 text-right">Balance</th>
            <th scope="col" className="w-[10%] py-3.5 pl-3 pr-3">Date Added</th>
            <th scope="col" className="w-[10%] px-3 py-3.5">Status</th>
            <th scope="col" className="w-[19%] px-5 py-3.5 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {records.map((r) => {
            const paid = r.status === 'paid';
            const paidAmt = Number(r.paid_amount || 0);
            const remaining = Math.max(0, Number(r.amount) - paidAmt);
            return (
              <tr key={r.id} className="transition-colors hover:bg-slate-50/80">
                <td className="truncate px-5 py-4 font-semibold text-navy-900" title={r.customer_name}>
                  {r.customer_name}
                </td>
                <td className="truncate px-3 py-4 text-slate-500">{r.phone || <span className="text-slate-300">—</span>}</td>
                <td className="tabular px-3 py-4 text-right font-semibold text-navy-900">
                  {formatLKR(r.amount).replace('LKR ', '')}
                </td>
                <td className={`tabular px-3 py-4 text-right font-semibold ${paidAmt > 0 ? 'text-green-700' : 'text-slate-400'}`}>
                  {formatLKR(paidAmt).replace('LKR ', '')}
                </td>
                <td className={`tabular py-4 pl-3 pr-6 text-right font-bold ${paid ? 'text-slate-400' : 'text-red-600'}`}>
                  {formatLKR(remaining).replace('LKR ', '')}
                </td>
                <td className="py-4 pl-4 pr-3 text-slate-600">{formatDate(r.created_at)}</td>
                <td className="px-3 py-4">
                  <StatusBadge status={r.status} />
                  {paid && (
                    <p className="mt-1 text-[11px] leading-tight text-slate-500" title="Payment date and time">
                      {formatDateTime(r.paid_at)}
                    </p>
                  )}
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDownloadPdf(r)}
                      className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-navy-700 transition hover:border-navy-300 hover:bg-navy-50"
                      aria-label={`Download PDF for ${r.customer_name}`}
                      title="Download PDF"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(r)}
                      disabled={disabled}
                      className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                      aria-label={`Delete debt for ${r.customer_name}`}
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <PayAction
                      record={r}
                      paying={payingId === r.id}
                      disabled={disabled}
                      onMarkPaid={onMarkPaid}
                      className="h-9 px-3.5 text-xs sm:text-sm"
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
