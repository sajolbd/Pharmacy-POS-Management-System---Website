'use client';

import { formatBDT, formatDateTime } from './format';

// xlsx (~430KB) and jsPDF (~350KB) are loaded on demand only — keeping them out of
// the initial bundle for every page that touches an export button (POS included).
type XlsxModule = typeof import('xlsx');

async function loadXlsx(): Promise<XlsxModule> {
  return import('xlsx');
}

async function loadPdfDeps(): Promise<{
  JsPdfCtor: typeof import('jspdf')['jsPDF'];
  autoTable: typeof import('jspdf-autotable')['default'];
}> {
  const [jspdf, jspdfAutotable] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  return { JsPdfCtor: jspdf.jsPDF, autoTable: jspdfAutotable.default };
}

export async function exportRowsToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number | boolean | null | undefined>[]
) {
  const XLSX = await loadXlsx();
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export async function exportTableToPdf(params: {
  filename: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number)[][];
  summaryLines?: string[];
}) {
  const { JsPdfCtor, autoTable } = await loadPdfDeps();
  const doc = new JsPdfCtor({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  doc.setFontSize(16);
  doc.setTextColor(14, 143, 91);
  doc.text(params.title, 40, 44);

  if (params.subtitle) {
    doc.setFontSize(9.5);
    doc.setTextColor(100, 112, 106);
    doc.text(params.subtitle, 40, 62);
  }

  autoTable(doc, {
    startY: params.subtitle ? 76 : 62,
    head: [params.headers],
    body: params.rows.map((r) => r.map((v) => String(v ?? ''))),
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [15, 26, 20], textColor: [239, 246, 241], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [246, 250, 247] },
  });

  if (params.summaryLines && params.summaryLines.length > 0) {
    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 200;
    doc.setFontSize(9.5);
    doc.setTextColor(16, 21, 18);
    params.summaryLines.forEach((line, idx) => {
      doc.text(line, 40, finalY + 22 + idx * 15);
    });
  }

  doc.save(`${params.filename}.pdf`);
}

export async function exportSaleInvoicePdf(params: {
  pharmacyName: string;
  address?: string;
  phone?: string;
  drugLicense?: string;
  sale: {
    invoiceNumber: string;
    soldAt: string;
    customerName: string;
    customerPhone?: string;
    cashierName: string;
    prescription?: {
      prescriptionNumber?: string;
      doctorName?: string;
      hospitalName?: string;
      items?: Array<{
        medicineName?: string;
        dosageInstruction?: string;
        durationDays?: number;
        quantity: number;
      }>;
    };
    items: Array<{
      medicineName: string;
      quantity: number;
      unitPrice: number;
      discountAmount: number;
      lineTotal: number;
      batchAllocations?: Array<{ batchNumber: string }>;
    }>;
    subtotal: number;
    cartDiscountAmount: number;
    loyaltyDiscountAmount: number;
    vatAmount: number;
    grandTotal: number;
    paidAmount: number;
    dueAmount: number;
    payments: Array<{ method: string; amount: number; reference?: string }>;
  };
}) {
  const { JsPdfCtor, autoTable } = await loadPdfDeps();
  const { sale } = params;
  const doc = new JsPdfCtor({ unit: 'pt', format: 'a4' });
  const rx = sale.prescription;
  const norm = (s?: string) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const matchNames = (a?: string, b?: string) => {
    const x = norm(a);
    const y2 = norm(b);
    return Boolean(x && y2 && (x === y2 || x.includes(y2) || y2.includes(x)));
  };
  const dosageOf = (ri?: { dosageInstruction?: string; durationDays?: number }) =>
    ri
      ? [ri.dosageInstruction, ri.durationDays ? `${ri.durationDays} days` : ''].filter(Boolean).join(' • ')
      : '';

  doc.setFillColor(15, 26, 20);
  doc.rect(0, 0, 595, 86, 'F');
  doc.setTextColor(61, 220, 151);
  doc.setFontSize(18);
  doc.text(params.pharmacyName, 40, 38);
  doc.setTextColor(220, 234, 225);
  doc.setFontSize(9);
  doc.text(`${params.address || ''} | Tel: ${params.phone || ''}`, 40, 56);
  if (params.drugLicense) {
    doc.text(`Drug License: ${params.drugLicense}`, 40, 70);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text(`INVOICE #${sale.invoiceNumber}`, 555, 38, { align: 'right' });
  doc.setFontSize(9);
  doc.text(formatDateTime(sale.soldAt), 555, 56, { align: 'right' });

  doc.setTextColor(16, 21, 18);
  doc.setFontSize(10);
  doc.text(`Customer: ${sale.customerName}${sale.customerPhone ? ` (${sale.customerPhone})` : ''}`, 40, 110);
  doc.text(`Cashier: ${sale.cashierName}`, 555, 110, { align: 'right' });

  let tableStartY = 126;
  if (rx && (rx.prescriptionNumber || rx.doctorName)) {
    doc.setFont('helvetica', 'bold');
    doc.text(
      `Rx: ${rx.prescriptionNumber || '—'}${
        rx.doctorName
          ? ` • Dr. ${rx.doctorName}${rx.hospitalName ? `, ${rx.hospitalName}` : ''}`
          : ''
      }`,
      40,
      124
    );
    doc.setFont('helvetica', 'normal');
    tableStartY = 138;
  }

  autoTable(doc, {
    startY: tableStartY,
    head: [['Medicine', 'Batch (FEFO)', 'Qty', 'Price', 'Disc', 'Total']],
    body: sale.items.map((item) => {
      const ri = (rx?.items || []).find((r) => matchNames(item.medicineName, r.medicineName));
      const dosage = dosageOf(ri);
      return [
        dosage ? `${item.medicineName}\n${dosage}` : item.medicineName,
        (item.batchAllocations || []).map((b) => b.batchNumber).join(', ') || '—',
        String(item.quantity),
        formatBDT(item.unitPrice, 'BDT '),
        formatBDT(item.discountAmount, 'BDT '),
        formatBDT(item.lineTotal, 'BDT '),
      ];
    }),
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [14, 143, 91], textColor: [255, 255, 255] },
  });

  const y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 260) + 20;
  doc.setFontSize(10);
  const summary: [string, string][] = [
    ['Subtotal', formatBDT(sale.subtotal, 'BDT ')],
    ['Discount', `-${formatBDT((sale.cartDiscountAmount || 0) + (sale.loyaltyDiscountAmount || 0), 'BDT ')}`],
    ...(sale.vatAmount > 0 ? [['VAT / Tax', formatBDT(sale.vatAmount, 'BDT ')] as [string, string]] : []),
    ['Grand Total', formatBDT(sale.grandTotal, 'BDT ')],
    ['Paid', formatBDT(sale.paidAmount, 'BDT ')],
    ['Due Balance', formatBDT(sale.dueAmount, 'BDT ')],
  ];

  summary.forEach(([label, val], idx) => {
    doc.setFont('helvetica', label === 'Grand Total' ? 'bold' : 'normal');
    doc.text(label, 380, y + idx * 16);
    doc.text(val, 555, y + idx * 16, { align: 'right' });
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 112, 106);
  const payStr = sale.payments
    .map((p) => `${p.method}: ${formatBDT(p.amount, 'BDT ')}${p.reference ? ` (${p.reference})` : ''}`)
    .join(' | ');
  doc.text(`Payments: ${payStr || 'Due / Credit'}`, 40, y + 10);

  const notDispensed = (rx?.items || []).filter(
    (ri) => ri.medicineName && !sale.items.some((item) => matchNames(item.medicineName, ri.medicineName))
  );
  if (notDispensed.length > 0) {
    const yNd = y + 28;
    doc.setTextColor(16, 21, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Prescribed — not dispensed (contact counter)', 40, yNd);
    doc.setFont('helvetica', 'normal');
    notDispensed.forEach((ri, idx) => {
      const dosage = dosageOf(ri);
      doc.text(
        `${idx + 1}. ${ri.medicineName}${dosage ? ` — ${dosage}` : ''} x${ri.quantity}`,
        40,
        yNd + 14 + idx * 14
      );
    });
  }

  doc.save(`${sale.invoiceNumber}.pdf`);
}
