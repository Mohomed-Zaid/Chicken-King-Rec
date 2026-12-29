import { useMemo, useRef, useState } from 'react';
import { CalendarDays, Loader2, Phone, Save, User, Banknote, WifiOff } from 'lucide-react';
import { createReceivable } from '../services/api.js';
import { formatAmountInput, formatDate, stripCommas } from '../utils/format.js';

const EMPTY = { customer_name: '', phone: '', amount: '' };
const PHONE_RE = /^\+?[0-9\s\-()]{7,20}$/;
const AMOUNT_RE = /^\d{1,10}(\.\d{1,2})?$/;

function validate(form) {
  const errors = {};
  const name = form.customer_name.trim();
  if (!name) errors.customer_name = 'Please enter the customer name.';
  else if (name.length > 150) errors.customer_name = 'Name is too long (max 150 characters).';

  const phone = form.phone.trim();
  if (phone && !PHONE_RE.test(phone)) errors.phone = 'Enter a valid phone number.';

  const amount = stripCommas(form.amount);
  if (!amount) errors.amount = 'Please enter the debt amount.';
  else if (!AMOUNT_RE.test(amount)) errors.amount = 'Enter a valid amount (e.g. 1500 or 1500.50).';
  else if (Number(amount) <= 0) errors.amount = 'Amount must be more than zero.';
  return errors;
}

export default function AddDebtForm({ online, customerNames = [], onSaved, onCancel }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const nameRef = useRef(null);
  const today = useMemo(() => formatDate(new Date().toISOString()), []);

  const update = (field) => (e) => {
    let { value } = e.target;
    if (field === 'amount') value = formatAmountInput(value);
    setForm((f) => ({ ...f, [field]: value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
    if (formError) setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;

    if (!online) {
      setFormError('You are offline. The debt was NOT saved. Please connect to the internet and try again.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const record = await createReceivable({
        customer_name: form.customer_name.trim(),
        phone: form.phone.trim() || null,
        amount: stripCommas(form.amount),
      });
      setForm(EMPTY);
      setErrors({});
      onSaved?.(record);
    } catch (err) {
      if (err.fields) setErrors(err.fields);
      setFormError(
        err.offline
          ? 'Cannot reach the server. The debt was NOT saved. Please check your connection and try again.'
          : err.message,
      );
    } finally {
      setSaving(false);
    }
  };

  const inputBase =
    'block w-full rounded-xl border bg-white py-3.5 pl-11 pr-4 text-navy-900 placeholder:text-slate-400 outline-none transition focus:ring-4';
  const ok = 'border-slate-300 focus:border-navy-600 focus:ring-navy-100';
  const bad = 'border-red-400 focus:border-red-500 focus:ring-red-100';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5 p-5">
      {formError && (
        <div role="alert" className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <div>
        <label htmlFor="customer_name" className="mb-1.5 block text-sm font-semibold text-navy-800">
          Customer Name <span className="text-red-600">*</span>
        </label>
        <div className="relative">
          <User className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            ref={nameRef}
            id="customer_name"
            name="customer_name"
            type="text"
            autoComplete="off"
            autoCapitalize="words"
            autoFocus
            list="customer-names"
            maxLength={150}
            placeholder="e.g. Mohamed"
            value={form.customer_name}
            onChange={update('customer_name')}
            aria-invalid={!!errors.customer_name}
            aria-describedby={errors.customer_name ? 'customer_name-error' : undefined}
            className={`${inputBase} ${errors.customer_name ? bad : ok}`}
          />
          <datalist id="customer-names">
            {customerNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>
        {errors.customer_name && (
          <p id="customer_name-error" className="mt-1.5 text-sm text-red-600">
            {errors.customer_name}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="phone" className="mb-1.5 block text-sm font-semibold text-navy-800">
          Phone Number <span className="font-normal text-slate-500">(optional)</span>
        </label>
        <div className="relative">
          <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            maxLength={20}
            placeholder="e.g. 077 123 4567"
            value={form.phone}
            onChange={update('phone')}
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? 'phone-error' : undefined}
            className={`${inputBase} ${errors.phone ? bad : ok}`}
          />
        </div>
        {errors.phone && (
          <p id="phone-error" className="mt-1.5 text-sm text-red-600">
            {errors.phone}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="amount" className="mb-1.5 block text-sm font-semibold text-navy-800">
          Debt Amount (LKR) <span className="text-red-600">*</span>
        </label>
        <div className="relative">
          <Banknote className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            id="amount"
            name="amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={form.amount}
            onChange={update('amount')}
            aria-invalid={!!errors.amount}
            aria-describedby={errors.amount ? 'amount-error' : undefined}
            className={`${inputBase} tabular text-lg font-semibold ${errors.amount ? bad : ok}`}
          />
        </div>
        {errors.amount && (
          <p id="amount-error" className="mt-1.5 text-sm text-red-600">
            {errors.amount}
          </p>
        )}
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-semibold text-navy-800">Date</span>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3.5 text-slate-600">
          <CalendarDays className="h-5 w-5 text-slate-400" aria-hidden="true" />
          <span>{today}</span>
          <span className="ml-auto text-xs text-slate-400">Set automatically</span>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="h-13 rounded-xl border border-slate-300 px-5 font-semibold text-navy-800 hover:bg-slate-50 sm:flex-1"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="flex h-13 items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 text-base font-semibold text-white shadow-lg shadow-navy-900/20 transition hover:bg-navy-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 sm:flex-[2]"
        >
          {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
          {saving ? 'Saving…' : 'Save Debt'}
        </button>
      </div>
    </form>
  );
}
