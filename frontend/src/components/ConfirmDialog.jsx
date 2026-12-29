import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Loader2 } from 'lucide-react';
import Modal from './Modal.jsx';
import { formatAmountInput, formatDate, formatLKR, stripCommas } from '../utils/format.js';

const AMOUNT_RE = /^\d{1,10}(\.\d{1,2})?$/;

export default function ConfirmDialog({ record, busy, onConfirm, onCancel }) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');

  const total = Number(record?.amount || 0);
  const alreadyPaid = Number(record?.paid_amount || 0);
  const remaining = Math.max(0, Math.round((total - alreadyPaid) * 100) / 100);

  useEffect(() => {
    if (record) {
      const rem = Math.max(0, Math.round((Number(record.amount) - Number(record.paid_amount || 0)) * 100) / 100);
      setAmount(formatAmountInput(rem.toFixed(2)));
      setError('');
    }
  }, [record]);

  const rawAmount = stripCommas(amount);
  const parsed = AMOUNT_RE.test(rawAmount) ? Number(rawAmount) : NaN;
  const isValid = Number.isFinite(parsed) && parsed > 0 && parsed <= remaining;
  const afterPayment = isValid ? Math.max(0, Math.round((remaining - parsed) * 100) / 100) : remaining;
  const isFullPayment = isValid && afterPayment === 0;

  const handleChange = (e) => {
    setAmount(formatAmountInput(e.target.value));
    if (error) setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy || !record) return;
    const raw = stripCommas(amount);
    if (!raw || !AMOUNT_RE.test(raw)) {
      setError('Enter a valid amount (e.g. 500 or 1500.50).');
      return;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    if (n > remaining) {
      setError(`Cannot exceed remaining balance (${formatLKR(remaining)}).`);
      return;
    }
    onConfirm(raw);
  };

  return (
    <Modal open={!!record} onClose={busy ? undefined : onCancel} dismissible={!busy} labelledBy="confirm-title">
      {record && (
        <form onSubmit={handleSubmit} noValidate className="p-6">
          <div className="text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-green-50 text-green-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 id="confirm-title" className="mt-3 text-lg font-semibold text-navy-900">
              Record Payment
            </h2>
            <p className="mt-1 text-sm text-slate-500">Enter how much {record.customer_name} is paying now.</p>
          </div>

          <dl className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Customer</dt>
              <dd className="truncate font-semibold text-navy-900">{record.customer_name}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-500">Date added</dt>
              <dd className="font-medium text-navy-900">{formatDate(record.created_at)}</dd>
            </div>
            {alreadyPaid > 0 && (
              <>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Total debt</dt>
                  <dd className="tabular font-medium text-slate-700">{formatLKR(total)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Already paid</dt>
                  <dd className="tabular font-medium text-green-700">{formatLKR(alreadyPaid)}</dd>
                </div>
              </>
            )}
            <div className="flex justify-between gap-3 border-t border-slate-200 pt-2">
              <dt className="font-medium text-slate-600">{alreadyPaid > 0 ? 'Remaining balance' : 'Debt amount'}</dt>
              <dd className="tabular text-base font-bold text-red-600">{formatLKR(remaining)}</dd>
            </div>
          </dl>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="pay-amount" className="text-sm font-semibold text-navy-800">
                How much to pay? (LKR)
              </label>
              {rawAmount !== remaining.toFixed(2) && (
                <button
                  type="button"
                  onClick={() => {
                    setAmount(formatAmountInput(remaining.toFixed(2)));
                    setError('');
                  }}
                  className="text-xs font-semibold text-navy-600 hover:text-navy-900"
                >
                  Full amount
                </button>
              )}
            </div>
            <div className="relative">
              <Banknote className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="pay-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                autoFocus
                value={amount}
                onChange={handleChange}
                placeholder="0.00"
                aria-invalid={!!error}
                aria-describedby={error ? 'pay-amount-error' : undefined}
                className={`tabular block w-full rounded-xl border bg-white py-3.5 pl-11 pr-4 text-lg font-semibold text-navy-900 outline-none transition focus:ring-4 ${
                  error
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                    : 'border-slate-300 focus:border-green-600 focus:ring-green-100'
                }`}
              />
            </div>
            {error ? (
              <p id="pay-amount-error" className="mt-1.5 text-sm text-red-600">
                {error}
              </p>
            ) : isValid ? (
              <p className={`mt-1.5 text-xs font-medium ${isFullPayment ? 'text-green-700' : 'text-slate-500'}`}>
                {isFullPayment
                  ? 'Full payment — this debt will be marked as Paid.'
                  : `Remaining after this payment: ${formatLKR(afterPayment)}`}
              </p>
            ) : null}
          </div>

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
              type="submit"
              disabled={busy}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-green-600 font-semibold text-white shadow-sm hover:bg-green-700 disabled:opacity-70 sm:flex-1"
            >
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
              {busy ? 'Saving…' : isFullPayment ? 'Pay Full Amount' : 'Confirm Payment'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
