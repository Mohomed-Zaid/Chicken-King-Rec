import { jsPDF } from 'jspdf';
import { formatLKR } from './format.js';

const fmtNum = (val) => formatLKR(val).replace('LKR ', '');

function formatInvoiceDateTime(date = new Date()) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ampm = date.getHours() >= 12 ? 'PM' : 'AM';
  return `${yyyy}/${mm}/${dd} ${hh}:${min} ${ampm}`;
}

function buildInvoiceDoc({
  invoiceNo,
  customerName,
  phone,
  items,
  discount = 0,
  cashReceived = 0,
  creditAmount = 0,
  previousDue = 0,
  cashier,
}) {
  const validItems = items.filter((it) => it.description.trim() && Number(it.qty) > 0 && Number(it.price) >= 0);
  const subTotal = validItems.reduce((sum, it) => sum + Number(it.price), 0);
  const disc = Math.max(0, Math.min(subTotal, Number(discount) || 0));
  const grandTotal = Math.max(0, subTotal - disc);
  const lineCount = validItems.length;
  const cash = Number(cashReceived) || 0;
  const credit = Number(creditAmount) || 0;
  const change = credit > 0 ? 0 : Math.max(0, cash - grandTotal);

  const height = Math.max(
    158,
    125 + validItems.length * 10 + (disc > 0 ? 5 : 0) + (cash > 0 ? 10 : 0) + (credit > 0 ? 22 : 0),
  );
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, height] });
  const left = 5;
  const right = 75;
  const center = 40;
  let y = 9;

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

  // Shop Header (matching Chicken King Gelioya receipt)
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

  const cleanBillNo = String(invoiceNo || '').replace(/^INV-/, '');
  const cashierLabel = String(cashier || 'POS').split('@')[0].toUpperCase();
  kvLeft('BILL NO :', cleanBillNo, { boldLabel: false, boldValue: true, size: 9.5 });
  kvLeft('DateTime :', formatInvoiceDateTime());
  kvLeft('Cashier :', cashierLabel);

  y += 1.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('CUSTOMER INFORMATION', left, y);
  y += 4.2;

  kvLeft('Name :', (customerName?.trim() || 'WALK-IN CUSTOMER').toUpperCase().slice(0, 28), { boldValue: true });
  if (phone?.trim()) {
    kvLeft('Phone :', phone.trim());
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

  // Line items
  for (const item of validItems) {
    const qty = Number(item.qty);
    const lineTotal = Number(item.price);
    const qtyText = item.unit === 'kg' ? `${qty.toFixed(3)} kg` : `${Number.isInteger(qty) ? qty : qty.toFixed(2)} qty`;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(item.description.trim().slice(0, 34), left, y);
    y += 4;

    doc.setFontSize(8);
    doc.text(qtyText, left, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(fmtNum(lineTotal), right, y, { align: 'right' });
    y += 4.5;
  }

  dashedLine();

  kvRight('SubTotal :', fmtNum(subTotal));
  if (disc > 0) {
    kvRight('Discount :', `-${fmtNum(disc)}`);
  }
  kvRight('Grand Total :', fmtNum(grandTotal), { bold: true, size: 10 });
  kvRight('Items Qty :', lineCount.toFixed(2), { bold: true });

  if (credit > 0) {
    if (cash > 0) {
      kvRight('CASH :', fmtNum(cash));
    }
    kvRight('CREDIT :', fmtNum(credit));
  } else {
    kvRight('CASH :', fmtNum(cash > 0 ? cash : grandTotal));
    if (change > 0) {
      kvRight('Change :', fmtNum(change));
    }
  }

  dashedLine();

  if (credit > 0) {
    const prev = Number(previousDue) || 0;
    const totalDue = prev + credit;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('CUSTOMER CREDIT DETAILS :', left, y);
    y += 4.5;
    kvRight('Outstanding Due :', fmtNum(totalDue), { bold: true });
    if (prev > 0) {
      y += 1.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text('Previous Due', center, y, { align: 'center' });
      y += 3.8;
      doc.setFont('helvetica', 'bold');
      doc.text(fmtNum(prev), center, y, { align: 'center' });
      y += 3;
    }
    y += 1.5;
  }

  y += 2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Thank you. Please Visit Again.', center, y, { align: 'center' });

  const dateStamp = new Date().toISOString().slice(0, 10);
  return { doc, filename: `bill-${cleanBillNo}-${dateStamp}.pdf` };
}

export function downloadBasicInvoicePdf(params) {
  const { doc, filename } = buildInvoiceDoc(params);
  doc.save(filename);
}

export function printBasicInvoicePdf(params) {
  const { doc } = buildInvoiceDoc(params);
  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.src = blobUrl;

  iframe.onload = () => {
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        /* ignore print errors */
      }
      setTimeout(() => {
        iframe.remove();
        URL.revokeObjectURL(blobUrl);
      }, 60_000);
    }, 250);
  };

  document.body.appendChild(iframe);
}
