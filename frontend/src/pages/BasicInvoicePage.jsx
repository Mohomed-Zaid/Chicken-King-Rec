import { useMemo, useState } from 'react';
import { Banknote, CreditCard, Download, Loader2, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react';
import CustomerAutocomplete from '../components/CustomerAutocomplete.jsx';
import { createInvoice, createReceivable } from '../services/api.js';
import { formatLKR } from '../utils/format.js';
import { downloadBasicInvoicePdf, printBasicInvoicePdf } from '../utils/invoice.js';

const ITEM_OPTIONS = ['Chicken', 'Egg Large', 'Egg Medium', 'Red Egg', 'Other'];

const newItem = () => ({
  id: `${Date.now()}-${Math.random()}`,
  itemType: 'Chicken',
  customName: '',
  qty: '1',
  price: '',
});

const resolveDescription = (item) =>
  item.itemType === 'Other' ? item.customName.trim() : item.itemType;

const mapItemsForPdf = (list) =>
  list.map((it) => ({
    ...it,
    description: resolveDescription(it),
    unit: it.itemType === 'Chicken' ? 'kg' : 'qty',
  }));

function makeInvoiceNo() {
  const num = String(Math.floor(100000 + Math.random() * 900000));
  return `INV-${num}`;
}

export default function BasicInvoicePage({ user, online, customers = [], onCreditSaved, onInvoiceSaved }) {
  const [invoiceNo, setInvoiceNo] = useState(makeInvoiceNo);
  const [paymentMode, setPaymentMode] = useState('cash'); // 'cash' | 'credit'
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [items, setItems] = useState([newItem()]);
  const [discount, setDiscount] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const { subTotal, disc, grandTotal, cash, change, creditDue, validCount } = useMemo(() => {
    let sub = 0;
    let valid = 0;
    for (const it of items) {
      const desc = resolveDescription(it);
      const q = Number(it.qty);
      const p = Number(it.price);
      if (desc && Number.isFinite(q) && q > 0 && Number.isFinite(p) && p >= 0) {
        sub += p;
        valid += 1;
      }
    }
    const d = Math.max(0, Math.min(sub, Number(discount) || 0));
    const grand = Math.max(0, sub - d);
    const c = Math.max(0, Number(cashReceived) || 0);
    const credit = paymentMode === 'credit' ? Math.max(0, Math.round((grand - c) * 100) / 100) : 0;
    return {
      subTotal: sub,
      disc: d,
      grandTotal: grand,
      cash: c,
      change: paymentMode === 'cash' ? Math.max(0, c - grand) : 0,
      creditDue: credit,
      validCount: valid,
    };
  }, [items, discount, cashReceived, paymentMode]);

  const updateItem = (id, field, value) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: value } : it)));
    if (error) setError('');
  };

  const removeItem = (id) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const handleReset = () => {
    setInvoiceNo(makeInvoiceNo());
    setPaymentMode('cash');
    setCustomerName('');
    setPhone('');
    setItems([newItem()]);
    setDiscount('');
    setCashReceived('');
    setError('');
  };

  const handleAction = async (mode) => {
    if (saving) return;
    if (validCount === 0) {
      setError('Add at least one item with a valid name, quantity, and price.');
      return;
    }

    const cleanName = customerName.trim();
    const cleanPhone = phone.trim();
    const outputFn = mode === 'print' ? printBasicInvoicePdf : downloadBasicInvoicePdf;
    const mappedItems = mapItemsForPdf(items);

    if (paymentMode === 'credit') {
      if (!cleanName) {
        setError('Customer Name is required when saving a Credit invoice to Receivables.');
        return;
      }
      if (creditDue <= 0) {
        setError('Credit amount is LKR 0.00. Switch to Cash or reduce Cash Paid.');
        return;
      }
    }

    if (!online) {
      setError('You are offline. Invoice was NOT saved.');
      return;
    }

    const matchedCustomer = cleanName
      ? customers.find((c) => c.customer_name.trim().toLowerCase() === cleanName.toLowerCase())
      : null;
    const previousDue = paymentMode === 'credit' ? matchedCustomer?.unpaid_balance || 0 : 0;

    setSaving(true);
    setError('');
    try {
      let creditRecord = null;
      if (paymentMode === 'credit') {
        creditRecord = await createReceivable({
          customer_name: cleanName,
          phone: cleanPhone || null,
          amount: creditDue.toFixed(2),
          merge: true,
        });
      }

      const savedInvoice = await createInvoice({
        bill_no: invoiceNo,
        payment_mode: paymentMode,
        customer_name: cleanName || 'Walk-in Customer',
        phone: cleanPhone || null,
        items: mappedItems
          .filter((it) => it.description.trim() && Number(it.qty) > 0 && Number(it.price) >= 0)
          .map((it) => ({
            description: it.description,
            qty: Number(it.qty),
            price: Number(it.price),
            unit: it.unit,
          })),
        sub_total: subTotal,
        discount: disc,
        grand_total: grandTotal,
        cash_paid: paymentMode === 'cash' ? (cash > 0 ? cash : grandTotal) : cash,
        credit_amount: creditDue,
        previous_due: previousDue,
      });

      outputFn({
        invoiceNo,
        customerName: cleanName,
        phone: cleanPhone,
        items: mappedItems,
        discount: disc,
        cashReceived: cash,
        creditAmount: creditDue,
        previousDue,
        cashier: user?.username,
      });

      if (creditRecord) onCreditSaved?.(creditRecord);
      else onInvoiceSaved?.(savedInvoice);
      handleReset();
    } catch (err) {
      setError(err.message || 'Could not save invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleAction('download');
  };

  const inputCls =
    'block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-navy-600 focus:ring-4 focus:ring-navy-100';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-navy-900 sm:text-xl">Invoice</h2>
          <p className="text-xs text-slate-500 sm:text-sm">Create a bill, or send Credit directly to Receivables.</p>
        </div>
        <span className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-navy-800 ring-1 ring-slate-200">
          {invoiceNo}
        </span>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Payment Mode */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:p-5">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Payment Type</h3>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setPaymentMode('cash');
              if (error) setError('');
            }}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
              paymentMode === 'cash'
                ? 'border-navy-900 bg-navy-900 text-white shadow-sm'
                : 'border-slate-300 bg-white text-navy-800 hover:bg-slate-50'
            }`}
          >
            <Banknote className="h-4 w-4" />
            Cash
          </button>
          <button
            type="button"
            onClick={() => {
              setPaymentMode('credit');
              if (error) setError('');
            }}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
              paymentMode === 'credit'
                ? 'border-orange-500 bg-orange-500 text-white shadow-sm'
                : 'border-slate-300 bg-white text-navy-800 hover:bg-slate-50'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            Credit (Receivables)
          </button>
        </div>
      </div>

      {/* Customer Info */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:p-5">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Customer Details</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="inv-customer" className="mb-1 block text-xs font-semibold text-navy-800">
              Customer Name{' '}
              {paymentMode === 'credit' ? (
                <span className="text-red-600">*</span>
              ) : (
                <span className="font-normal text-slate-400">(optional)</span>
              )}
            </label>
            <CustomerAutocomplete
              id="inv-customer"
              customers={customers}
              placeholder={paymentMode === 'credit' ? 'Required for Credit' : 'Walk-in Customer'}
              value={customerName}
              onChange={(val) => {
                setCustomerName(val);
                if (error) setError('');
              }}
              onSelectCustomer={(c) => {
                setCustomerName(c.customer_name);
                if (c.phone) setPhone(c.phone);
                if (error) setError('');
              }}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="inv-phone" className="mb-1 block text-xs font-semibold text-navy-800">
              Phone Number <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="inv-phone"
              type="tel"
              inputMode="tel"
              placeholder="e.g. 077 123 4567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Items</h3>
          <button
            type="button"
            onClick={() => setItems((prev) => [...prev, newItem()])}
            className="inline-flex items-center gap-1 rounded-lg bg-navy-50 px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-navy-100"
          >
            <Plus className="h-3.5 w-3.5" /> Add Item
          </button>
        </div>

        <div className="space-y-3">
          {items.map((item, idx) => {
            const lineTotal = Number(item.price) || 0;
            return (
              <div key={item.id} className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-12 space-y-2 sm:col-span-5">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                      Item #{idx + 1}
                    </label>
                    <select
                      value={item.itemType}
                      onChange={(e) => updateItem(item.id, 'itemType', e.target.value)}
                      className={inputCls}
                    >
                      {ITEM_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    {item.itemType === 'Other' && (
                      <input
                        type="text"
                        placeholder="Enter item name"
                        value={item.customName}
                        onChange={(e) => updateItem(item.id, 'customName', e.target.value)}
                        className={inputCls}
                      />
                    )}
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                      {item.itemType === 'Chicken' ? 'Weight (kg)' : 'Qty'}
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      inputMode="decimal"
                      placeholder={item.itemType === 'Chicken' ? '1.5' : '1'}
                      value={item.qty}
                      onChange={(e) => updateItem(item.id, 'qty', e.target.value)}
                      className={`${inputCls} tabular`}
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                      Price (LKR)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={item.price}
                      onChange={(e) => updateItem(item.id, 'price', e.target.value)}
                      className={`${inputCls} tabular`}
                    />
                  </div>
                  <div className="col-span-3 flex flex-col items-end justify-between sm:col-span-2">
                    <span className="text-[11px] font-semibold text-slate-500">Total</span>
                    <div className="flex items-center gap-1.5">
                      <span className="tabular text-xs font-bold text-navy-900 sm:text-sm">
                        {formatLKR(lineTotal).replace('LKR ', '')}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Totals & Actions */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-discount" className="mb-1 block text-xs font-semibold text-navy-800">
                Discount (LKR)
              </label>
              <input
                id="inv-discount"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className={`${inputCls} tabular`}
              />
            </div>
            <div>
              <label htmlFor="inv-cash" className="mb-1 block text-xs font-semibold text-navy-800">
                {paymentMode === 'credit' ? 'Cash Advance (LKR)' : 'Cash Paid (LKR)'}
              </label>
              <input
                id="inv-cash"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                className={`${inputCls} tabular`}
              />
            </div>
          </div>

          <dl className="space-y-1.5 rounded-xl bg-slate-50 p-3.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">SubTotal</dt>
              <dd className="tabular font-semibold text-navy-900">{formatLKR(subTotal)}</dd>
            </div>
            {disc > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Discount</dt>
                <dd className="tabular font-semibold text-green-700">-{formatLKR(disc)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-1.5 text-base font-bold">
              <dt className="text-navy-900">Grand Total</dt>
              <dd className="tabular text-navy-900">{formatLKR(grandTotal)}</dd>
            </div>
            {paymentMode === 'credit' ? (
              <div className="flex justify-between text-sm font-bold text-red-600">
                <dt>Credit (To Receivables)</dt>
                <dd className="tabular">{formatLKR(creditDue)}</dd>
              </div>
            ) : (
              cash > 0 && (
                <div className="flex justify-between text-xs font-semibold text-green-700">
                  <dt>Change</dt>
                  <dd className="tabular">{formatLKR(change)}</dd>
                </div>
              )
            )}
          </dl>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 font-semibold text-navy-800 hover:bg-slate-50 disabled:opacity-60 sm:flex-1"
          >
            <RotateCcw className="h-4 w-4" /> Clear
          </button>
          <button
            type="button"
            onClick={() => handleAction('print')}
            disabled={saving}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-navy-900 bg-white px-5 font-semibold text-navy-900 hover:bg-navy-50 disabled:opacity-60 sm:flex-[1.5]"
          >
            <Printer className="h-5 w-5" />
            {paymentMode === 'credit' ? 'Save & Print Bill' : 'Print Bill'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl px-6 font-semibold text-white shadow-md disabled:opacity-70 sm:flex-[1.5] ${
              paymentMode === 'credit'
                ? 'bg-orange-500 shadow-orange-500/25 hover:bg-orange-600'
                : 'bg-navy-900 shadow-navy-900/20 hover:bg-navy-800'
            }`}
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
            {saving
              ? 'Saving Credit…'
              : paymentMode === 'credit'
                ? 'Save & Download PDF'
                : 'Download PDF'}
          </button>
        </div>
      </div>
    </form>
  );
}
