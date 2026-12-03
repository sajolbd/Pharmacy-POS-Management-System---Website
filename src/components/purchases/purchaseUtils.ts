import { formatDate } from '@/lib/format';

export interface SupplierSummary {
  _id: string;
  name: string;
  contactPerson?: string;
  phone: string;
  paymentTermsDays?: number;
  outstandingBalance: number;
  medicineCount?: number;
}

export interface SupplierRow extends SupplierSummary {
  contactPerson: string;
  email?: string;
  address?: string;
  tradeLicense?: string;
  paymentTermsDays: number;
  totalPurchased: number;
}

export interface PurchaseInvoiceItemRow {
  medicineId?: string;
  medicineName: string;
  batchId: string;
  batchNumber: string;
  expiryDate?: string;
  unitMode?: 'PACK' | 'PIECE';
  packSize?: number;
  packQuantity?: number;
  packBonus?: number;
  quantity: number;
  bonusQuantity?: number;
  returnedQuantity: number;
  purchasePrice: number;
  discountPercent?: number;
  sellingPrice: number;
  subtotal: number;
}

export interface PurchaseInvoiceRow {
  _id: string;
  invoiceNumber: string;
  supplierInvoiceRef?: string;
  receivedDate: string;
  dueDate?: string;
  purchaseType?: 'CREDIT' | 'CASH';
  subtotal: number;
  discountAmount: number;
  taxAmount?: number;
  roundOff?: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: string;
  paymentMethod?: string;
  notes?: string;
  supplierId?: { _id: string; name: string; phone?: string };
  branchId?: { name: string; code: string };
  receivedBy?: { name: string };
  items: PurchaseInvoiceItemRow[];
}

export interface PoRow {
  _id: string;
  poNumber: string;
  status: string;
  totalAmount: number;
  expectedDeliveryDate?: string;
  supplierId?: { _id: string; name: string };
  items: Array<{
    medicineId: string;
    medicineName: string;
    orderedQuantity: number;
    receivedQuantity: number;
    expectedUnitCost: number;
  }>;
}

export interface PurchaseReturnRow {
  _id: string;
  returnNumber: string;
  totalAmount: number;
  reason: string;
  createdAt: string;
  supplierId?: { name: string };
  purchaseInvoiceId?: { invoiceNumber: string };
  items: Array<{ medicineName: string; batchNumber: string; quantity: number; subtotal: number }>;
}

export interface SupplierPaymentRow {
  _id: string;
  paymentNumber: string;
  amount: number;
  method: string;
  reference?: string;
  notes?: string;
  paidAt: string;
  supplierId?: { _id: string; name: string; phone?: string };
  purchaseInvoiceId?: { invoiceNumber: string };
  recordedBy?: { name: string };
}

export interface LastRateEntry {
  purchasePrice: number;
  sellingPrice: number;
  discountPercent: number;
  batchNumber: string;
  unitMode: 'PACK' | 'PIECE';
  packSize: number;
  receivedDate: string;
  invoiceNumber: string;
}

export interface PrefillPoWorkbench {
  purchaseOrderId: string;
  poNumber: string;
  supplierId: string;
  items: Array<{
    medicineId: string;
    medicineName: string;
    remainingQty: number;
    expectedUnitCost: number;
  }>;
}

export interface PurchaseLineRow {
  key: string;
  medicineId: string;
  medicineName: string;
  genericName?: string;
  strength?: string;
  unitMode: 'PACK' | 'PIECE';
  packSize: number;
  batchNumber: string;
  expiryText: string; // MM/YY display (e.g. "08/28")
  expiryDate: string; // ISO YYYY-MM-DD sent to backend
  qty: number; // Packs if unitMode === 'PACK', else Pieces
  bonus: number; // Free packs or pieces
  tp: number; // Trade Price per entered unit (Pack TP or Piece TP)
  discountPercent: number;
  mrp: number; // MRP per entered unit (Pack MRP or Piece MRP)
  lastUnitTp?: number;
  rackLocation?: string;
}

export interface ParsedExpiry {
  iso: string;
  display: string;
  status: 'OK' | 'NEAR_EXPIRY' | 'EXPIRED' | 'INVALID';
  daysLeft: number;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function defaultExpiryShort(monthsAhead = 18): { display: string; iso: string } {
  const d = new Date();
  d.setMonth(d.getMonth() + monthsAhead);
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const lastDay = new Date(year, month, 0).getDate();
  return {
    display: `${String(month).padStart(2, '0')}/${String(year).slice(-2)}`,
    iso: `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function formatExpiryShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(-2)}`;
}

/**
 * Parses real pharmacy strip expiry formats:
 * - "08/28" or "8/28" or "08-28" or "0828" -> 2028-08-31
 * - "08/2028" -> 2028-08-31
 * - "2028-08-31" -> 2028-08-31
 */
export function parseExpiryInput(raw: string): ParsedExpiry {
  const trimmed = raw.trim();
  let year = 0;
  let month = 0;
  let day = 0;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  const slashMatch = /^(\d{1,2})[/\-.](\d{2}|\d{4})$/.exec(trimmed);
  const compactMatch = /^(\d{2})(\d{2})$/.exec(trimmed);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (slashMatch) {
    month = Number(slashMatch[1]);
    const y = Number(slashMatch[2]);
    year = y < 100 ? 2000 + y : y;
    day = new Date(year, month, 0).getDate();
  } else if (compactMatch) {
    month = Number(compactMatch[1]);
    year = 2000 + Number(compactMatch[2]);
    day = new Date(year, month, 0).getDate();
  }

  if (month < 1 || month > 12 || year < 2000 || year > 2099) {
    return { iso: '', display: trimmed, status: 'INVALID', daysLeft: -9999 };
  }

  const maxDay = new Date(year, month, 0).getDate();
  const safeDay = Math.min(day || maxDay, maxDay);
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
  const display = `${String(month).padStart(2, '0')}/${String(year).slice(-2)}`;

  const exp = new Date(year, month - 1, safeDay);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysLeft = Math.floor((exp.getTime() - today.getTime()) / 86400000);

  const status: ParsedExpiry['status'] =
    daysLeft < 0 ? 'EXPIRED' : daysLeft <= 90 ? 'NEAR_EXPIRY' : 'OK';

  return { iso, display, status, daysLeft };
}

export function generateBatchCode(): string {
  const ym = new Date().toISOString().slice(2, 7).replace('-', '');
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `B${ym}-${rand}`;
}

export function addDaysIso(dateIso: string, days: number): string {
  const base = dateIso ? new Date(dateIso) : new Date();
  if (Number.isNaN(base.getTime())) return new Date().toISOString().slice(0, 10);
  base.setDate(base.getDate() + Math.max(0, days));
  return base.toISOString().slice(0, 10);
}

export function computeLineMetrics(row: PurchaseLineRow) {
  const factor = row.unitMode === 'PACK' ? Math.max(1, row.packSize || 1) : 1;
  const baseQty = Math.max(1, Math.round((Number(row.qty) || 0) * factor));
  const baseBonus = Math.max(0, Math.round((Number(row.bonus) || 0) * factor));
  const totalBaseUnits = baseQty + baseBonus;

  const grossLine = round2((Number(row.qty) || 0) * (Number(row.tp) || 0));
  const discPct = Math.min(100, Math.max(0, Number(row.discountPercent) || 0));
  const itemDiscount = round2((grossLine * discPct) / 100);
  const lineNet = round2(grossLine - itemDiscount);

  const unitTp = round2((Number(row.tp) || 0) / factor);
  const unitMrp = round2((Number(row.mrp) || 0) / factor);
  const effectiveUnitCost = totalBaseUnits > 0 ? round2(lineNet / totalBaseUnits) : unitTp;
  const marginPct =
    unitMrp > 0 ? Math.round(((unitMrp - effectiveUnitCost) / unitMrp) * 1000) / 10 : 0;

  const tpChangePct =
    row.lastUnitTp && row.lastUnitTp > 0
      ? Math.round(((unitTp - row.lastUnitTp) / row.lastUnitTp) * 1000) / 10
      : 0;

  return {
    factor,
    baseQty,
    baseBonus,
    totalBaseUnits,
    grossLine,
    itemDiscount,
    lineNet,
    unitTp,
    unitMrp,
    effectiveUnitCost,
    marginPct,
    tpChangePct,
  };
}

// --- Auto-Draft Storage ---
export interface PurchaseDraft {
  savedAt: string;
  supplierId: string;
  allowCrossCompany: boolean;
  supplierInvoiceRef: string;
  receivedDate: string;
  dueDate: string;
  purchaseType: 'CREDIT' | 'CASH';
  challanExpectedTotal: string;
  notes: string;
  extraDiscMode: 'AMOUNT' | 'PERCENT';
  extraDiscValue: number;
  roundOff: number;
  paidAmount: number;
  paymentMethod: 'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'CARD';
  items: PurchaseLineRow[];
}

export function draftStorageKey(tenantId?: string, branchId?: string): string {
  return `pc_purchase_draft_${tenantId || 'default'}_${branchId || 'main'}`;
}

export function loadPurchaseDraft(key: string): PurchaseDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PurchaseDraft;
    return parsed && Array.isArray(parsed.items) ? parsed : null;
  } catch {
    return null;
  }
}

export function savePurchaseDraft(key: string, draft: PurchaseDraft): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPurchaseDraft(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

// --- Authentic GRN / Purchase Voucher PDF & Print ---
async function buildVoucherPdfDoc(
  invoice: PurchaseInvoiceRow,
  shopName: string,
  shopAddress?: string
): Promise<import('jspdf').jsPDF> {
  const [{ jsPDF: JsPdfCtor }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new JsPdfCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(14, 143, 91);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(shopName || 'Pharmacy POS', 14, 12);
  doc.setFontSize(9);
  doc.text(shopAddress || 'Goods Received Note (GRN) / Purchase Voucher', 14, 19);

  doc.setFontSize(12);
  doc.text('PURCHASE VOUCHER (GRN)', 196, 12, { align: 'right' });
  doc.setFontSize(9);
  doc.text(`Voucher #: ${invoice.invoiceNumber}`, 196, 19, { align: 'right' });

  doc.setTextColor(30, 35, 32);
  doc.setFontSize(9.5);
  doc.text(`Company / Supplier: ${invoice.supplierId?.name || '—'}`, 14, 35);
  doc.text(`Supplier Challan Ref: ${invoice.supplierInvoiceRef || '—'}`, 14, 41);
  doc.text(`Branch: ${invoice.branchId?.name || 'Main Branch'}`, 14, 47);

  doc.text(`Received Date: ${formatDate(invoice.receivedDate)}`, 196, 35, { align: 'right' });
  doc.text(
    `Credit Due Date: ${invoice.dueDate ? formatDate(invoice.dueDate) : '—'}`,
    196,
    41,
    { align: 'right' }
  );
  doc.text(
    `Status: ${invoice.paymentStatus} (${invoice.purchaseType || 'CREDIT'})`,
    196,
    47,
    { align: 'right' }
  );

  autoTable(doc, {
    startY: 53,
    head: [['#', 'Medicine', 'Batch', 'Exp', 'Qty (+Free)', 'TP (BDT)', 'Disc%', 'MRP', 'Net (BDT)']],
    body: invoice.items.map((item, idx) => {
      const packHint =
        item.unitMode === 'PACK' && item.packSize && item.packSize > 1 && item.packQuantity
          ? `\n(${item.packQuantity}p × ${item.packSize})`
          : '';
      return [
        String(idx + 1),
        `${item.medicineName}${packHint}`,
        item.batchNumber,
        formatExpiryShort(item.expiryDate),
        `${item.quantity}${item.bonusQuantity ? ` +${item.bonusQuantity}` : ''}`,
        item.purchasePrice.toFixed(2),
        `${item.discountPercent || 0}%`,
        item.sellingPrice.toFixed(2),
        item.subtotal.toFixed(2),
      ];
    }),
    theme: 'grid',
    headStyles: { fillColor: [14, 143, 91], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right', fontStyle: 'bold' },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 120;
  const sumY = Math.min(finalY + 8, 250);

  doc.setFontSize(9.5);
  doc.text(`Subtotal: BDT ${invoice.subtotal.toFixed(2)}`, 196, sumY, { align: 'right' });
  if (invoice.discountAmount > 0) {
    doc.text(`Extra Discount: -BDT ${invoice.discountAmount.toFixed(2)}`, 196, sumY + 5.5, {
      align: 'right',
    });
  }
  if (invoice.roundOff && invoice.roundOff !== 0) {
    doc.text(
      `Round Off: ${invoice.roundOff > 0 ? '+' : ''}BDT ${invoice.roundOff.toFixed(2)}`,
      196,
      sumY + 11,
      { align: 'right' }
    );
  }
  doc.setFontSize(11);
  doc.setTextColor(14, 143, 91);
  doc.text(`Net Payable: BDT ${invoice.totalAmount.toFixed(2)}`, 196, sumY + 18, {
    align: 'right',
  });
  doc.setFontSize(9.5);
  doc.setTextColor(30, 35, 32);
  doc.text(
    `Paid (${invoice.paymentMethod || 'BANK'}): BDT ${invoice.paidAmount.toFixed(2)}   |   Due: BDT ${invoice.dueAmount.toFixed(2)}`,
    196,
    sumY + 24,
    { align: 'right' }
  );

  if (invoice.notes) {
    doc.setFontSize(8.5);
    doc.setTextColor(90, 90, 90);
    doc.text(`Notes: ${invoice.notes}`, 14, sumY + 6);
  }

  const sigY = Math.min(sumY + 42, 278);
  doc.setDrawColor(160, 160, 160);
  doc.line(14, sigY, 64, sigY);
  doc.line(80, sigY, 130, sigY);
  doc.line(146, sigY, 196, sigY);
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 80);
  doc.text('Prepared By', 39, sigY + 4.5, { align: 'center' });
  doc.text('Checked / Pharmacist', 105, sigY + 4.5, { align: 'center' });
  doc.text('Supplier / MR Signature', 171, sigY + 4.5, { align: 'center' });

  return doc;
}

export async function exportPurchaseVoucherPdf(
  invoice: PurchaseInvoiceRow,
  shopName: string,
  shopAddress?: string
): Promise<void> {
  const doc = await buildVoucherPdfDoc(invoice, shopName, shopAddress);
  doc.save(`${invoice.invoiceNumber}.pdf`);
}

export async function printPurchaseVoucher(
  invoice: PurchaseInvoiceRow,
  shopName: string,
  shopAddress?: string
): Promise<void> {
  const doc = await buildVoucherPdfDoc(invoice, shopName, shopAddress);
  doc.autoPrint();
  const blobUrl = doc.output('bloburl');
  window.open(blobUrl, '_blank', 'noopener,noreferrer');
}
