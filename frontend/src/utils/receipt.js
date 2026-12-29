import { jsPDF } from 'jspdf';
import { formatDate, formatLKR } from './format.js';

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

/**
 * Generates a thermal-receipt-style PDF matching the requested format
 * and triggers an immediate PDF download.
 */
export function downloadReceiptPdf({ record, paidNow, paidAt, cashier }) {
  const totalDebt = Number(record.amount || 0);
  const totalPaid = Number(record.paid_amount || 0);
  const remaining = Math.max(0, Math.round((totalDebt - totalPaid) * 100) / 100);
  const isPaidFull = remaining === 0;

  // 80mm thermal receipt width (80mm x 155mm)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 155] });
  const left = 5;
  const right = 75;
  const center = 40;
  let y = 10;

  const dashedLine = () => {
    doc.setLineWidth(0.25);
    doc.setDrawColor(40, 40, 40);
    doc.setLineDashPattern([1, 1], 0);
    doc.line(left, y, right, y);
    doc.setLineDashPattern([], 0);
    y += 4.5;
  };

  const kvLeft = (label, value, { boldValue = false, boldLabel = false, size = 8.5 } = {}) => {
    doc.setFontSize(size);
    doc.setFont('helvetica', boldLabel ? 'bold' : 'normal');
    doc.text(label, left, y);
    doc.setFont('helvetica', boldValue ? 'bold' : 'normal');
    doc.text(String(value), 26, y);
    y += 4.2;
  };

  const kvRight = (label, value, { bold = false, size = 8.5 } = {}) => {
    doc.setFontSize(size);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.text(label, left, y);
    doc.text(String(value), right, y, { align: 'right' });
    y += 4.5;
  };

  // Header
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('CHICKEN KING', center, y, { align: 'center' });
  y += 4.2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('No:15, Station Road,', center, y, { align: 'center' });
  y += 3.8;
  doc.text('Gelioya.', center, y, { align: 'center' });
  y += 3.8;
  doc.text('0775040808 | 0755552222', center, y, { align: 'center' });
  y += 4.5;

  dashedLine();

  // Receipt Meta
  const refNo = `REC-${String(record.id || '').slice(0, 6).toUpperCase()}`;
  const cashierLabel = String(cashier || 'ADMIN').split('@')[0].toUpperCase();
  kvLeft('RECEIPT NO :', refNo, { boldLabel: true, boldValue: true });
  kvLeft('DateTime :', formatReceiptDateTime(paidAt));
  kvLeft('Cashier :', cashierLabel);

  y += 1.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('CUSTOMER INFORMATION', left, y);
  y += 4.2;

  kvLeft('Name :', String(record.customer_name || '').toUpperCase().slice(0, 28), { boldValue: true });
  if (record.phone) {
    kvLeft('Phone :', record.phone);
  }

  y += 0.5;
  dashedLine();

  // Table header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('DESCRIPTION', left, y);
  doc.text('TOTAL', right, y, { align: 'right' });
  y += 2.5;
  dashedLine();

  // Line item
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Debt Payment', left, y);
  y += 4;
  doc.setFontSize(8);
  doc.text(`Debt Date: ${formatDate(record.created_at)}`, left, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(fmtNum(paidNow), right, y, { align: 'right' });
  y += 3.5;

  dashedLine();

  // Totals
  kvRight('Original Debt :', fmtNum(totalDebt));
  kvRight('Total Paid So Far :', fmtNum(totalPaid));
  kvRight('Paid Now :', fmtNum(paidNow), { bold: true, size: 10 });

  dashedLine();

  // Credit details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('CUSTOMER CREDIT DETAILS :', left, y);
  y += 4.5;

  kvRight('Remaining Balance :', isPaidFull ? '0.00 (PAID)' : fmtNum(remaining), { bold: true });

  y += 3;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Thank you. Please Visit Again.', center, y, { align: 'center' });

  const safeName =
    String(record.customer_name || 'customer')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 30) || 'customer';
  const dateStamp = new Date(paidAt).toISOString().slice(0, 10);

  doc.save(`receipt-${safeName}-${dateStamp}.pdf`);
}
