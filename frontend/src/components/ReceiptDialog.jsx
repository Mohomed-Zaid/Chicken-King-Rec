import { Download } from 'lucide-react';
import Modal from './Modal.jsx';
import { formatDate, formatLKR } from '../utils/format.js';
import { downloadReceiptPdf } from '../utils/receipt.js';

const fmtNum = (val) => formatLKR(val).replace('LKR ', '');

function formatReceiptDateTime(iso) {
  const d = iso ? new Date(iso) : new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const ampm = d.getHours() >= 12 ? 'PM' : 'AM';
  return `${yyyy}/${mm}/${dd} ${hh}:${min} ${ampm}`;
}

export default function ReceiptDialog({ receipt, onClose }) {
  const record = receipt?.record;
  const totalDebt = Number(record?.amount || 0);
  const totalPaid = Number(record?.paid_amount || 0);
  const remaining = Math.max(0, Math.round((totalDebt - totalPaid) * 100) / 100);
  const isPaidFull = remaining === 0;
  const refNo = `REC-${String(record?.id || '').slice(0, 6).toUpperCase()}`;
  const cashierLabel = String(receipt?.cashier || 'ADMIN').split('@')[0].toUpperCase();

  return (
    <Modal open={!!receipt} onClose={onClose} labelledBy="receipt-title">
      {receipt && record && (
        <div className="p-5 sm:p-6">
          {/* Thermal receipt preview matching the PDF */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 text-[13px] leading-relaxed text-slate-900 shadow-xs">
            <div className="text-center">
              <h2 id="receipt-title" className="text-base font-extrabold tracking-wide text-slate-950">
                CHICKEN KING
              </h2>
              <p className="text-[11px] text-slate-600">No:15, Station Road, Gelioya.</p>
              <p className="text-[11px] text-slate-600">0775040808 | 0755552222</p>
            </div>

            <div className="my-3 border-t border-dashed border-slate-400" />

            <div className="space-y-1 text-xs">
              <div className="flex gap-2">
                <span className="w-24 shrink-0 font-bold">RECEIPT NO :</span>
                <span className="font-bold">{refNo}</span>
              </div>
              <div className="flex gap-2">
                <span className="w-24 shrink-0">DateTime :</span>
                <span>{formatReceiptDateTime(receipt.paidAt)}</span>
              </div>
              <div className="flex gap-2">
                <span className="w-24 shrink-0">Cashier :</span>
                <span>{cashierLabel}</span>
              </div>
            </div>

            <div className="mt-3 text-xs">
              <p className="font-bold uppercase">CUSTOMER INFORMATION</p>
              <div className="mt-1 space-y-1">
                <div className="flex gap-2">
                  <span className="w-24 shrink-0">Name :</span>
                  <span className="font-bold uppercase">{record.customer_name}</span>
                </div>
                {record.phone && (
                  <div className="flex gap-2">
                    <span className="w-24 shrink-0">Phone :</span>
                    <span>{record.phone}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="my-3 border-t border-dashed border-slate-400" />

            <div className="flex justify-between text-xs font-bold uppercase">
              <span>DESCRIPTION</span>
              <span>TOTAL</span>
            </div>

            <div className="my-2 border-t border-dashed border-slate-400" />

            <div className="text-xs">
              <p>Debt Payment</p>
              <div className="mt-0.5 flex justify-between">
                <span className="text-slate-600">Debt Date: {formatDate(record.created_at)}</span>
                <span className="tabular font-bold">{fmtNum(receipt.paidNow)}</span>
              </div>
            </div>

            <div className="my-3 border-t border-dashed border-slate-400" />

            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span>Original Debt :</span>
                <span className="tabular">{fmtNum(totalDebt)}</span>
              </div>
              <div className="flex justify-between">
                <span>Total Paid So Far :</span>
                <span className="tabular">{fmtNum(totalPaid)}</span>
              </div>
              <div className="flex justify-between pt-0.5 text-sm font-bold">
                <span>Paid Now :</span>
                <span className="tabular">{fmtNum(receipt.paidNow)}</span>
              </div>
            </div>

            <div className="my-3 border-t border-dashed border-slate-400" />

            <div className="text-xs">
              <p className="font-bold uppercase">CUSTOMER CREDIT DETAILS :</p>
              <div className="mt-1 flex justify-between font-semibold">
                <span>Remaining Balance :</span>
                <span className="tabular">{isPaidFull ? '0.00 (PAID)' : fmtNum(remaining)}</span>
              </div>
            </div>

            <p className="mt-4 text-center text-xs text-slate-600">Thank you. Please Visit Again.</p>
          </div>

          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-xl border border-slate-300 font-semibold text-navy-800 hover:bg-slate-50 sm:flex-1"
            >
              Done
            </button>
            <button
              type="button"
              onClick={() => downloadReceiptPdf(receipt)}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-navy-900 font-semibold text-white shadow-sm hover:bg-navy-800 sm:flex-1"
            >
              <Download className="h-5 w-5" />
              Download PDF
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
