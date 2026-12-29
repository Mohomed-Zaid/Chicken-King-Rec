import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, FileText, Loader2, Printer, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { deleteInvoice, getInvoices } from '../services/api.js';
import { useDebouncedValue } from '../hooks/hooks.js';
import { formatDateTime, formatLKR } from '../utils/format.js';
import { downloadBasicInvoicePdf, printBasicInvoicePdf } from '../utils/invoice.js';
import Modal from '../components/Modal.jsx';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'cash', label: 'Cash' },
  { value: 'credit', label: 'Credit' },
];

const toPdfParams = (inv) => ({
  invoiceNo: inv.bill_no,
  customerName: inv.customer_name,
  phone: inv.phone || '',
  items: Array.isArray(inv.items) ? inv.items : [],
  discount: Number(inv.discount || 0),
  cashReceived: Number(inv.cash_paid || 0),
  creditAmount: Number(inv.credit_amount || 0),
  previousDue: Number(inv.previous_due || 0),
  cashier: inv.cashier,
});

const summarizeItems = (items) => {
  if (!Array.isArray(items) || !items.length) return '—';
  return items
    .map((it) => `${it.description} (${it.unit === 'kg' ? `${Number(it.qty).toFixed(2)} kg` : `${it.qty}`})`)
    .join(', ');
};

export default function InvoiceHistoryPage({ online, onUnauthorized, onShowToast }) {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('all');
  const debouncedSearch = useDebouncedValue(search, 300);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getInvoices({ search: debouncedSearch, mode });
      setInvoices(list);
      setError('');
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized?.();
        return;
      }
      setError(err.message || 'Could not load invoice history.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, mode, onUnauthorized]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    if (!online) {
      onShowToast?.('error', 'You are offline. Invoice was NOT deleted.');
      return;
    }
    setDeleting(true);
    try {
      await deleteInvoice(deleteTarget.id);
      onShowToast?.('success', `Deleted invoice ${deleteTarget.bill_no}.`);
      setDeleteTarget(null);
      loadInvoices();
    } catch (err) {
      onShowToast?.('error', err.message || 'Could not delete invoice.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-navy-900 sm:text-xl">Invoice History</h2>
          <p className="text-xs text-slate-500 sm:text-sm">
            Saved in Neon · {invoices.length} {invoices.length === 1 ? 'invoice' : 'invoices'}
          </p>
        </div>
        <button
          type="button"
          onClick={loadInvoices}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-navy-800 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Search & Mode Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative md:max-w-sm md:flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            inputMode="search"
            placeholder="Search bill no, name or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="block h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-11 text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-navy-600 focus:ring-4 focus:ring-navy-100 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:text-navy-900"
              aria-label="Clear search"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div role="radiogroup" aria-label="Payment mode" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 ring-1 ring-slate-200 md:ml-auto md:w-72">
          {FILTERS.map((f) => {
            const active = mode === f.value;
            return (
              <button
                key={f.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setMode(f.value)}
                className={`h-10 rounded-lg text-sm font-semibold transition ${
                  active ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="flex-1">{error}</div>
        </div>
      )}

      {loading && !invoices.length && !error ? (
        <ul className="space-y-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-24 animate-pulse rounded-2xl bg-white shadow-sm" />
          ))}
        </ul>
      ) : !invoices.length && !error ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 font-semibold text-navy-900">No invoices found</p>
          <p className="mt-1 text-sm text-slate-500">Bills you download or print in Invoice will appear here.</p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <ul className="space-y-3 md:hidden">
            {invoices.map((inv) => (
              <li key={inv.id} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-500">{inv.bill_no}</p>
                    <p className="truncate text-base font-semibold text-navy-900">{inv.customer_name}</p>
                    {inv.phone && <p className="text-xs text-slate-500">{inv.phone}</p>}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${
                      inv.payment_mode === 'credit'
                        ? 'bg-orange-50 text-orange-700 ring-orange-600/20'
                        : 'bg-green-50 text-green-700 ring-green-600/20'
                    }`}
                  >
                    {inv.payment_mode === 'credit' ? 'Credit' : 'Cash'}
                  </span>
                </div>

                <p className="mt-2 truncate text-xs text-slate-500">{summarizeItems(inv.items)}</p>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <p className="tabular text-lg font-bold text-navy-900">{formatLKR(inv.grand_total)}</p>
                  <p className="text-[11px] text-slate-400">{formatDateTime(inv.created_at)}</p>
                </div>

                <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => downloadBasicInvoicePdf(toPdfParams(inv))}
                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-navy-800 hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => printBasicInvoicePdf(toPdfParams(inv))}
                    className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-navy-800 hover:bg-slate-50"
                  >
                    <Printer className="h-4 w-4" /> Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(inv)}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    aria-label={`Delete ${inv.bill_no}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="w-[12%] px-4 py-3.5">Bill No</th>
                    <th scope="col" className="w-[17%] px-3 py-3.5">Customer</th>
                    <th scope="col" className="w-[24%] px-3 py-3.5">Items</th>
                    <th scope="col" className="w-[13%] px-3 py-3.5 text-right">Total (LKR)</th>
                    <th scope="col" className="w-[10%] px-3 py-3.5">Mode</th>
                    <th scope="col" className="w-[12%] px-3 py-3.5">Date</th>
                    <th scope="col" className="w-[12%] px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-semibold text-navy-900">{inv.bill_no}</td>
                      <td className="truncate px-3 py-3.5">
                        <span className="font-semibold text-navy-900">{inv.customer_name}</span>
                        {inv.phone && <span className="block text-xs text-slate-500">{inv.phone}</span>}
                      </td>
                      <td className="truncate px-3 py-3.5 text-xs text-slate-600" title={summarizeItems(inv.items)}>
                        {summarizeItems(inv.items)}
                      </td>
                      <td className="tabular px-3 py-3.5 text-right font-bold text-navy-900">
                        {formatLKR(inv.grand_total).replace('LKR ', '')}
                      </td>
                      <td className="px-3 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                            inv.payment_mode === 'credit'
                              ? 'bg-orange-50 text-orange-700 ring-orange-600/20'
                              : 'bg-green-50 text-green-700 ring-green-600/20'
                          }`}
                        >
                          {inv.payment_mode === 'credit' ? 'Credit' : 'Cash'}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-xs text-slate-500">{formatDateTime(inv.created_at)}</td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => downloadBasicInvoicePdf(toPdfParams(inv))}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-navy-700 hover:bg-navy-50"
                            title="Download PDF"
                            aria-label={`Download PDF ${inv.bill_no}`}
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => printBasicInvoicePdf(toPdfParams(inv))}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-navy-700 hover:bg-navy-50"
                            title="Print Bill"
                            aria-label={`Print ${inv.bill_no}`}
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(inv)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            title="Delete"
                            aria-label={`Delete ${inv.bill_no}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <Modal open={!!deleteTarget} onClose={deleting ? undefined : () => setDeleteTarget(null)} dismissible={!deleting} labelledBy="del-inv-title">
        {deleteTarget && (
          <div className="p-6 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-600">
              <Trash2 className="h-7 w-7" />
            </div>
            <h2 id="del-inv-title" className="mt-4 text-lg font-semibold text-navy-900">
              Delete invoice {deleteTarget.bill_no}?
            </h2>
            <p className="mt-1 text-sm text-slate-500">This removes the bill from Invoice History.</p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="h-12 rounded-xl border border-slate-300 font-semibold text-navy-800 hover:bg-slate-50 sm:flex-1"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-red-600 font-semibold text-white hover:bg-red-700 disabled:opacity-70 sm:flex-1"
              >
                {deleting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trash2 className="h-5 w-5" />}
                {deleting ? 'Deleting…' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
