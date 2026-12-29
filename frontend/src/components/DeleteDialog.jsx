import { Loader2, Trash2 } from 'lucide-react';
import Modal from './Modal.jsx';
import { formatDate, formatLKR } from '../utils/format.js';

export default function DeleteDialog({ record, busy, onConfirm, onCancel }) {
  return (
    <Modal open={!!record} onClose={busy ? undefined : onCancel} dismissible={!busy} labelledBy="delete-title">
      {record && (
        <div className="p-6 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-600">
            <Trash2 className="h-7 w-7" />
          </div>
          <h2 id="delete-title" className="mt-4 text-lg font-semibold text-navy-900">
            Delete this debt record?
          </h2>
          <p className="mt-1 text-sm text-slate-500">This action cannot be undone.</p>

          <dl className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-4 text-left text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Customer</dt>
              <dd className="truncate font-semibold text-navy-900">{record.customer_name}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Date added</dt>
              <dd className="font-medium text-navy-900">{formatDate(record.created_at)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-slate-200 pt-2">
              <dt className="text-slate-500">Amount</dt>
              <dd className="tabular font-bold text-red-600">{formatLKR(record.amount)}</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="h-12 rounded-xl border border-slate-300 font-semibold text-navy-800 hover:bg-slate-50 disabled:opacity-50 sm:flex-1"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-red-600 font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-70 sm:flex-1"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trash2 className="h-5 w-5" />}
              {busy ? 'Deleting…' : 'Yes, Delete'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
