'use client';

import React, { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';
import { exportSaleInvoicePdf } from '@/lib/export';
import { formatBDT, formatDate, formatDateTime } from '@/lib/format';
import { TenantInfo } from '@/types';

export interface PrescriptionSlipInfo {
  prescriptionNumber?: string;
  doctorName?: string;
  hospitalName?: string;
  items?: Array<{
    medicineName?: string;
    strength?: string;
    dosageInstruction?: string;
    durationDays?: number;
    quantity: number;
  }>;
}

export interface PrintableSale {
  _id: string;
  invoiceNumber: string;
  soldAt: string;
  customerName: string;
  customerPhone?: string;
  cashierName: string;
  prescription?: PrescriptionSlipInfo;
  items: Array<{
    medicineName: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    lineTotal: number;
    batchAllocations?: Array<{ batchNumber: string; expiryDate: string; quantity: number }>;
  }>;
  subtotal: number;
  itemDiscountTotal: number;
  cartDiscountAmount: number;
  loyaltyDiscountAmount: number;
  vatRate: number;
  vatAmount: number;
  grandTotal: number;
  paidAmount: number;
  changeAmount: number;
  dueAmount: number;
  paymentStatus: string;
  payments: Array<{ method: string; amount: number; reference?: string }>;
}

export function ReceiptView({
  sale,
  tenant,
  branchName,
}: {
  sale: PrintableSale;
  tenant: TenantInfo | null;
  branchName?: string;
}) {
  const [paperMode, setPaperMode] = useState<'80mm' | '58mm' | 'A4'>(
    tenant?.settings?.thermalPaperWidth || '80mm'
  );

  const printWidthClass =
    paperMode === '58mm'
      ? 'print-thermal-58 max-w-[260px]'
      : paperMode === '80mm'
        ? 'print-thermal-80 max-w-[340px]'
        : 'max-w-[680px]';

  const rx = sale.prescription;
  const rxItems = rx?.items || [];
  const normalizeName = (s?: string) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const matchesRxItem = (saleName: string, rxName?: string) => {
    const a = normalizeName(saleName);
    const b = normalizeName(rxName);
    return Boolean(a && b && (a === b || a.includes(b) || b.includes(a)));
  };
  const findRxItem = (saleName: string) => rxItems.find((ri) => matchesRxItem(saleName, ri.medicineName));
  const rxDosage = (ri?: { dosageInstruction?: string; durationDays?: number }) => {
    if (!ri) return '';
    return [ri.dosageInstruction, ri.durationDays ? `${ri.durationDays} days` : '']
      .filter(Boolean)
      .join(' • ');
  };
  const notDispensed = rxItems.filter(
    (ri) => ri.medicineName && !sale.items.some((item) => matchesRxItem(item.medicineName, ri.medicineName))
  );
  const dosageFor = (saleName: string) => {
    const ri = findRxItem(saleName);
    return ri ? rxDosage(ri) : '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="inline-flex rounded-full border border-line-2 p-0.5 bg-bg-2">
          {(['80mm', '58mm', 'A4'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPaperMode(m)}
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                paperMode === m ? 'bg-brand text-brand-on' : 'text-ink-2'
              }`}
            >
              {m === 'A4' ? 'A4 Invoice' : `Thermal ${m}`}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              exportSaleInvoicePdf({
                pharmacyName: tenant?.name || 'Pharmacy',
                address: tenant?.profile.address,
                phone: tenant?.profile.phone,
                drugLicense: tenant?.profile.drugLicense,
                sale,
              })
            }
          >
            <Download className="w-3.5 h-3.5" /> PDF Invoice
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" /> Print Receipt
          </Button>
        </div>
      </div>

      {/* Printable Surface */}
      <div
        className={`print-area mx-auto bg-white text-[#101512] border border-[#D0D8CF] rounded-xl p-4 font-mono text-xs ${printWidthClass}`}
      >
        <div className="text-center border-b border-dashed border-[#64706A] pb-2.5">
          <div className="font-sans font-extrabold text-base">{tenant?.name || 'Pharmacy'}</div>
          {branchName && <div className="text-[11px] font-bold">{branchName}</div>}
          <div className="text-[11px] text-[#3C4640]">{tenant?.profile.address}</div>
          <div className="text-[11px] text-[#3C4640]">
            Tel: {tenant?.profile.phone}
            {tenant?.profile.drugLicense ? ` • DL: ${tenant.profile.drugLicense}` : ''}
          </div>
          {tenant?.settings.receiptHeader && (
            <div className="text-[10px] mt-1 italic">{tenant.settings.receiptHeader}</div>
          )}
        </div>

        <div className="py-2 border-b border-dashed border-[#64706A] space-y-0.5 text-[11px]">
          <div className="flex justify-between">
            <span>Invoice:</span>
            <strong>{sale.invoiceNumber}</strong>
          </div>
          <div className="flex justify-between">
            <span>Date:</span>
            <span>{formatDateTime(sale.soldAt)}</span>
          </div>
          <div className="flex justify-between">
            <span>Customer:</span>
            <span>{sale.customerName}</span>
          </div>
          <div className="flex justify-between">
            <span>Cashier:</span>
            <span>{sale.cashierName}</span>
          </div>
        </div>

        {rx && (rx.prescriptionNumber || rx.doctorName) && (
          <div className="py-1.5 border-b border-dashed border-[#64706A] text-[11px]">
            <div className="flex justify-between">
              <span>Prescription:</span>
              <strong>{rx.prescriptionNumber || '—'}</strong>
            </div>
            {(rx.doctorName || rx.hospitalName) && (
              <div className="text-[10px] text-[#3C4640]">
                {rx.doctorName ? `Dr. ${rx.doctorName}` : ''}
                {rx.doctorName && rx.hospitalName ? ', ' : ''}
                {rx.hospitalName}
              </div>
            )}
          </div>
        )}

        <table className="w-full my-2 text-[11px]">
          <thead>
            <tr className="border-b border-[#64706A] text-left">
              <th className="py-1">Item</th>
              <th className="py-1 text-right">Qty</th>
              <th className="py-1 text-right">Amt</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((item, idx) => (
              <tr key={idx} className="border-b border-dotted border-[#D0D8CF]">
                <td className="py-1 pr-1">
                  <div className="font-bold">{item.medicineName}</div>
                  {dosageFor(item.medicineName) && (
                    <div className="text-[9.5px] text-[#3C4640] font-bold">
                      {dosageFor(item.medicineName)}
                    </div>
                  )}
                  {tenant?.settings.showBatchOnReceipt !== false && item.batchAllocations?.length ? (
                    <div className="text-[9.5px] text-[#64706A]">
                      FEFO:{' '}
                      {item.batchAllocations
                        .map((b) => `${b.batchNumber}(${formatDate(b.expiryDate)})`)
                        .join(', ')}
                    </div>
                  ) : null}
                </td>
                <td className="py-1 text-right tabular-nums">
                  {item.quantity}×{item.unitPrice}
                </td>
                <td className="py-1 text-right font-bold tabular-nums">{formatBDT(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {notDispensed.length > 0 && (
          <div className="my-2 pt-1 border-t border-dotted border-[#64706A]">
            <div className="text-[9.5px] font-bold uppercase tracking-wide text-[#3C4640]">
              Prescribed — not dispensed (contact counter)
            </div>
            {notDispensed.map((ri, i) => (
              <div key={i} className="flex justify-between text-[10px]">
                <span>
                  {ri.medicineName}
                  {ri.strength ? ` ${ri.strength}` : ''}
                  {rxDosage(ri) ? ` — ${rxDosage(ri)}` : ''}
                </span>
                <span className="tabular-nums">×{ri.quantity}</span>
              </div>
            ))}
          </div>
        )}

        <div className="border-t border-dashed border-[#64706A] pt-2 space-y-1 text-[11px]">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatBDT(sale.subtotal)}</span>
          </div>
          {sale.itemDiscountTotal + sale.cartDiscountAmount + sale.loyaltyDiscountAmount > 0 && (
            <div className="flex justify-between">
              <span>Discounts</span>
              <span className="tabular-nums">
                -{formatBDT(sale.itemDiscountTotal + sale.cartDiscountAmount + sale.loyaltyDiscountAmount)}
              </span>
            </div>
          )}
          {sale.vatAmount > 0 && (
            <div className="flex justify-between">
              <span>VAT ({sale.vatRate}%)</span>
              <span className="tabular-nums">{formatBDT(sale.vatAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-extrabold border-t border-[#101512] pt-1">
            <span>GRAND TOTAL</span>
            <span className="tabular-nums">{formatBDT(sale.grandTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Paid</span>
            <span className="tabular-nums">{formatBDT(sale.paidAmount)}</span>
          </div>
          {sale.changeAmount > 0 && (
            <div className="flex justify-between">
              <span>Change</span>
              <span className="tabular-nums">{formatBDT(sale.changeAmount)}</span>
            </div>
          )}
          {sale.dueAmount > 0 && (
            <div className="flex justify-between font-bold">
              <span>Due Balance</span>
              <span className="tabular-nums">{formatBDT(sale.dueAmount)}</span>
            </div>
          )}
        </div>

        {sale.payments.length > 0 && (
          <div className="mt-2 pt-1.5 border-t border-dotted border-[#64706A] text-[10px]">
            {sale.payments.map((p, i) => (
              <div key={i} className="flex justify-between">
                <span>
                  {p.method}
                  {p.reference ? ` (${p.reference})` : ''}
                </span>
                <span className="tabular-nums">{formatBDT(p.amount)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="text-center mt-3 pt-2 border-t border-dashed border-[#64706A] text-[10px] text-[#3C4640]">
          {tenant?.settings.receiptFooter || 'Get well soon! Thank you for visiting.'}
        </div>
      </div>
    </div>
  );
}
