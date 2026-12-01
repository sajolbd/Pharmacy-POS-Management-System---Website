'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileText, PackagePlus, Pill, Printer } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate, generateIdempotencyKey } from '@/lib/format';
import { Badge, Button, Modal } from '@/components/ui/Primitives';
import { Medicine } from '@/types';
import {
  exportPurchaseVoucherPdf,
  formatExpiryShort,
  printPurchaseVoucher,
  PurchaseInvoiceRow,
  PurchaseReturnRow,
  round2,
  SupplierPaymentRow,
  SupplierRow,
} from './purchaseUtils';

/* ---------------- 1. Purchase Voucher Detail + Print / PDF Modal ---------------- */
export function PurchaseVoucherModal({
  invoice,
  onClose,
}: {
  invoice: PurchaseInvoiceRow | null;
  onClose: () => void;
}) {
  const { session } = useAuth();
  const shopName = session?.tenant?.name || 'PharmaCookies Pharmacy';
  const shopAddress = session?.tenant?.profile?.address;

  return (
    <Modal
      open={Boolean(invoice)}
      onClose={onClose}
      title={`Purchase Voucher (GRN) — ${invoice?.invoiceNumber || ''}`}
      subtitle={`${invoice?.supplierId?.name || ''} • Received ${formatDate(invoice?.receivedDate)}`}
      maxWidth="max-w-4xl"
    >
      {invoice && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3 rounded-xl bg-bg-2">
            <div>
              <div className="text-ink-3">Company</div>
              <div className="font-bold text-ink mt-0.5">{invoice.supplierId?.name}</div>
            </div>
            <div>
              <div className="text-ink-3">Challan / Ref</div>
              <div className="font-mono font-bold mt-0.5">{invoice.supplierInvoiceRef || '—'}</div>
            </div>
            <div>
              <div className="text-ink-3">Branch</div>
              <div className="font-bold mt-0.5">{invoice.branchId?.name || 'Main'}</div>
            </div>
            <div>
              <div className="text-ink-3">Credit Due Date</div>
              <div className="font-bold mt-0.5">
                {invoice.dueDate ? formatDate(invoice.dueDate) : '—'}
              </div>
            </div>
            <div>
              <div className="text-ink-3">Status</div>
              <div className="mt-0.5 flex items-center gap-1">
                <Badge tone={invoice.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                  {invoice.paymentStatus}
                </Badge>
                {invoice.purchaseType && <Badge tone="neutral">{invoice.purchaseType}</Badge>}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-line rounded-xl">
            <table className="w-full text-left">
              <thead className="bg-bg-2 border-b border-line uppercase text-[10px] text-ink-3">
                <tr>
                  <th className="py-2 px-3">Medicine</th>
                  <th className="py-2 px-2">Batch / Exp</th>
                  <th className="py-2 px-2 text-right">Qty (+Free)</th>
                  <th className="py-2 px-2 text-right">Unit TP</th>
                  <th className="py-2 px-2 text-right">Disc %</th>
                  <th className="py-2 px-2 text-right">MRP</th>
                  <th className="py-2 px-3 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoice.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3">
                      <div className="font-bold text-ink">{item.medicineName}</div>
                      {item.unitMode === 'PACK' && item.packSize && item.packSize > 1 && item.packQuantity && (
                        <div className="text-[10px] text-ink-3">
                          {item.packQuantity} pack(s) × {item.packSize} pcs
                          {item.packBonus ? ` + ${item.packBonus} free pack(s)` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-2 font-mono text-ink-3">
                      {item.batchNumber} ({formatExpiryShort(item.expiryDate)})
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">
                      {item.quantity}
                      {item.bonusQuantity ? (
                        <span className="text-brand font-bold"> +{item.bonusQuantity}</span>
                      ) : null}
                      {item.returnedQuantity > 0 && (
                        <span className="text-[var(--danger)] ml-1">(-{item.returnedQuantity} ret)</span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">
                      {formatBDT(item.purchasePrice)}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">{item.discountPercent || 0}%</td>
                    <td className="py-2 px-2 text-right tabular-nums">
                      {formatBDT(item.sellingPrice)}
                    </td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">
                      {formatBDT(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap justify-between items-center gap-3 pt-2 border-t border-line">
            <div className="flex flex-wrap gap-4 tabular-nums">
              <span>
                Subtotal: <strong>{formatBDT(invoice.subtotal)}</strong>
              </span>
              {invoice.discountAmount > 0 && (
                <span>
                  Bill Disc: <strong>-{formatBDT(invoice.discountAmount)}</strong>
                </span>
              )}
              {invoice.roundOff ? (
                <span>
                  Round Off:{' '}
                  <strong>
                    {invoice.roundOff > 0 ? '+' : ''}
                    {formatBDT(invoice.roundOff)}
                  </strong>
                </span>
              ) : null}
              <span>
                Total: <strong className="text-sm text-ink">{formatBDT(invoice.totalAmount)}</strong>
              </span>
              <span className="text-brand">
                Paid: <strong>{formatBDT(invoice.paidAmount)}</strong>
              </span>
              <span className="text-[var(--orange)]">
                Due: <strong>{formatBDT(invoice.dueAmount)}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => exportPurchaseVoucherPdf(invoice, shopName, shopAddress)}
              >
                <Download className="w-3.5 h-3.5" /> PDF
              </Button>
              <Button
                size="sm"
                onClick={() => printPurchaseVoucher(invoice, shopName, shopAddress)}
              >
                <Printer className="w-3.5 h-3.5" /> Print GRN
              </Button>
              <Button variant="ghost" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ---------------- 2. Company Medicines & Account Ledger Modal ---------------- */
export function CompanyLedgerModal({
  company,
  onClose,
  onStartPurchase,
}: {
  company: SupplierRow | null;
  onClose: () => void;
  onStartPurchase: (supplierId: string) => void;
}) {
  const { activeBranchId } = useAuth();
  const [innerTab, setInnerTab] = useState<'medicines' | 'ledger'>('medicines');
  const [meds, setMeds] = useState<Medicine[]>([]);
  const [ledgerInvoices, setLedgerInvoices] = useState<PurchaseInvoiceRow[]>([]);
  const [ledgerPayments, setLedgerPayments] = useState<SupplierPaymentRow[]>([]);
  const [ledgerReturns, setLedgerReturns] = useState<PurchaseReturnRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!company) return;
    setLoading(true);
    Promise.all([
      api.get<Medicine[]>(`/medicines?supplierId=${company._id}&limit=250`, activeBranchId || undefined),
      api.get<{
        invoices: PurchaseInvoiceRow[];
        payments: SupplierPaymentRow[];
        returns?: PurchaseReturnRow[];
      }>(`/purchases/suppliers/${company._id}`),
    ])
      .then(([mRes, lRes]) => {
        setMeds(mRes.data);
        setLedgerInvoices(lRes.data.invoices || []);
        setLedgerPayments(lRes.data.payments || []);
        setLedgerReturns(lRes.data.returns || []);
      })
      .catch(() => {
        setMeds([]);
      })
      .finally(() => setLoading(false));
  }, [company, activeBranchId]);

  const statementEntries = useMemo(() => {
    type Entry = {
      id: string;
      date: string;
      type: 'INVOICE' | 'PAYMENT' | 'RETURN';
      ref: string;
      note: string;
      credit: number; // increases payable
      debit: number; // reduces payable
    };
    const list: Entry[] = [
      ...ledgerInvoices.map((inv) => ({
        id: `inv-${inv._id}`,
        date: inv.receivedDate,
        type: 'INVOICE' as const,
        ref: inv.invoiceNumber,
        note: inv.supplierInvoiceRef ? `Challan ${inv.supplierInvoiceRef}` : `${inv.items.length} item(s)`,
        credit: inv.totalAmount,
        debit: 0,
      })),
      ...ledgerPayments.map((p) => ({
        id: `pay-${p._id}`,
        date: p.paidAt,
        type: 'PAYMENT' as const,
        ref: p.paymentNumber,
        note: `${p.method}${p.reference ? ` • ${p.reference}` : ''}`,
        credit: 0,
        debit: p.amount,
      })),
      ...ledgerReturns.map((r) => ({
        id: `ret-${r._id}`,
        date: r.createdAt,
        type: 'RETURN' as const,
        ref: r.returnNumber,
        note: r.reason,
        credit: 0,
        debit: r.totalAmount,
      })),
    ];
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [ledgerInvoices, ledgerPayments, ledgerReturns]);

  return (
    <Modal
      open={Boolean(company)}
      onClose={onClose}
      title={company?.name || ''}
      subtitle={`${company?.contactPerson || 'Sales Desk'} • ${company?.phone || ''} • Terms: ${company?.paymentTermsDays ?? 30} days`}
      maxWidth="max-w-3xl"
    >
      {company && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-bg-2">
              <div className="text-[10px] uppercase text-ink-3">Registered Meds</div>
              <div className="font-extrabold text-sm mt-0.5">{meds.length}</div>
            </div>
            <div className="p-3 rounded-xl bg-bg-2">
              <div className="text-[10px] uppercase text-ink-3">Total Purchased</div>
              <div className="font-extrabold text-sm tabular-nums mt-0.5">
                {formatBDT(company.totalPurchased)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-bg-2">
              <div className="text-[10px] uppercase text-ink-3">Current Payable Due</div>
              <div
                className={`font-extrabold text-sm tabular-nums mt-0.5 ${
                  company.outstandingBalance > 0 ? 'text-[var(--orange)]' : 'text-brand'
                }`}
              >
                {formatBDT(company.outstandingBalance)}
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setInnerTab('medicines')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border ${
                innerTab === 'medicines'
                  ? 'bg-brand text-brand-on border-brand'
                  : 'bg-surface text-ink-2 border-line-2'
              }`}
            >
              <Pill className="w-3.5 h-3.5" /> Company Medicines ({meds.length})
            </button>
            <button
              type="button"
              onClick={() => setInnerTab('ledger')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border ${
                innerTab === 'ledger'
                  ? 'bg-brand text-brand-on border-brand'
                  : 'bg-surface text-ink-2 border-line-2'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Account Statement ({statementEntries.length})
            </button>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-ink-3">Loading company data...</div>
          ) : innerTab === 'medicines' ? (
            meds.length === 0 ? (
              <div className="py-8 text-center text-xs text-ink-3">
                No medicines linked to {company.name} yet. Click &quot;New Purchase&quot; below to
                register medicines directly under this company.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-80 overflow-y-auto border border-line rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-bg-2 sticky top-0 border-b border-line uppercase text-[10px] text-ink-3">
                    <tr>
                      <th className="py-2 px-3">Medicine</th>
                      <th className="py-2 px-2">Generic</th>
                      <th className="py-2 px-2 text-right">Pack</th>
                      <th className="py-2 px-2 text-right">TP / MRP</th>
                      <th className="py-2 px-3 text-right">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {meds.map((m) => (
                      <tr key={m._id}>
                        <td className="py-2 px-3 font-bold text-ink">
                          {m.name} <span className="font-normal text-ink-3">{m.strength}</span>
                        </td>
                        <td className="py-2 px-2 text-ink-3">{m.genericName}</td>
                        <td className="py-2 px-2 text-right text-ink-3">×{m.packSize || 1}</td>
                        <td className="py-2 px-2 text-right tabular-nums">
                          {formatBDT(m.purchasePrice)} / <strong>{formatBDT(m.sellingPrice)}</strong>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <Badge
                            tone={
                              m.stockStatus === 'OUT_OF_STOCK'
                                ? 'danger'
                                : m.stockStatus === 'LOW_STOCK'
                                  ? 'warning'
                                  : 'success'
                            }
                          >
                            {m.availableStock ?? 0} pcs
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : statementEntries.length === 0 ? (
            <div className="py-8 text-center text-xs text-ink-3">
              No purchase invoices, payments, or returns recorded for {company.name} yet.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-80 overflow-y-auto border border-line rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-bg-2 sticky top-0 border-b border-line uppercase text-[10px] text-ink-3">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-2">Type / Ref</th>
                    <th className="py-2 px-2">Details</th>
                    <th className="py-2 px-2 text-right">Bill (+)</th>
                    <th className="py-2 px-3 text-right">Paid / Ret (−)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {statementEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2 px-3 text-ink-3">{formatDate(entry.date)}</td>
                      <td className="py-2 px-2 font-mono font-bold">
                        <Badge
                          tone={
                            entry.type === 'INVOICE'
                              ? 'neutral'
                              : entry.type === 'PAYMENT'
                                ? 'success'
                                : 'warning'
                          }
                        >
                          {entry.ref}
                        </Badge>
                      </td>
                      <td className="py-2 px-2 text-ink-2">{entry.note}</td>
                      <td className="py-2 px-2 text-right tabular-nums font-bold">
                        {entry.credit > 0 ? formatBDT(entry.credit) : '—'}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-bold text-brand">
                        {entry.debit > 0 ? formatBDT(entry.debit) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
            <Button
              onClick={() => {
                const id = company._id;
                onClose();
                onStartPurchase(id);
              }}
            >
              <PackagePlus className="w-4 h-4" /> New Purchase from {company.name}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ---------------- 3. Multi-Item Purchase Return (Debit Note) Modal ---------------- */
export function MultiItemReturnModal({
  invoice,
  onClose,
  onSuccess,
}: {
  invoice: PurchaseInvoiceRow | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { toast } = useAuth();
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [reason, setReason] = useState('Damaged / short-expiry return');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!invoice) return;
    const init: Record<string, number> = {};
    invoice.items.forEach((item) => {
      init[item.batchId] = 0;
    });
    setQtys(init);
    setReason('Damaged / short-expiry return');
  }, [invoice]);

  const totalDebit = useMemo(() => {
    if (!invoice) return 0;
    return round2(
      invoice.items.reduce((acc, item) => {
        const q = qtys[item.batchId] || 0;
        const netRate = item.quantity > 0 ? item.subtotal / item.quantity : item.purchasePrice;
        return acc + q * netRate;
      }, 0)
    );
  }, [invoice, qtys]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!invoice) return;
    const selected = invoice.items
      .map((item) => ({ batchId: item.batchId, quantity: Number(qtys[item.batchId] || 0) }))
      .filter((x) => x.quantity > 0);
    if (selected.length === 0) {
      toast('Enter return quantity for at least one medicine batch', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/purchases/returns', {
        purchaseInvoiceId: invoice._id,
        reason,
        items: selected,
      });
      toast(`Debit Note issued for ${formatBDT(totalDebit)} & batch stock deducted`);
      onClose();
      onSuccess();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Return failed', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={Boolean(invoice)}
      onClose={onClose}
      title={`Purchase Return (Debit Note) — ${invoice?.invoiceNumber || ''}`}
      subtitle="Enter return quantities across one or more batches from this invoice."
      maxWidth="max-w-2xl"
    >
      {invoice && (
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="overflow-x-auto border border-line rounded-xl max-h-72 overflow-y-auto">
            <table className="w-full text-left">
              <thead className="bg-bg-2 sticky top-0 border-b border-line uppercase text-[10px] text-ink-3">
                <tr>
                  <th className="py-2 px-3">Medicine & Batch</th>
                  <th className="py-2 px-2 text-right">Returnable</th>
                  <th className="py-2 px-2 text-right">Net Rate</th>
                  <th className="py-2 px-3 text-right w-28">Return Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoice.items.map((item) => {
                  const maxRet = Math.max(0, item.quantity - item.returnedQuantity);
                  const netRate =
                    item.quantity > 0 ? round2(item.subtotal / item.quantity) : item.purchasePrice;
                  return (
                    <tr key={item.batchId}>
                      <td className="py-2 px-3">
                        <div className="font-bold text-ink">{item.medicineName}</div>
                        <div className="font-mono text-[10px] text-ink-3">
                          Batch {item.batchNumber}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums font-bold">{maxRet} pcs</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatBDT(netRate)}</td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={maxRet}
                          disabled={maxRet === 0}
                          value={qtys[item.batchId] || 0}
                          onChange={(e) =>
                            setQtys((prev) => ({
                              ...prev,
                              [item.batchId]: Math.min(maxRet, Math.max(0, Number(e.target.value) || 0)),
                            }))
                          }
                          className="tc-input py-1 px-2 text-xs text-right font-bold tabular-nums w-24"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div>
            <label className="block font-bold text-ink-2 mb-1">Return Reason *</label>
            <input
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="tc-input"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-line">
            <div>
              Debit Note Credit:{' '}
              <strong className="text-sm text-brand tabular-nums">{formatBDT(totalDebit)}</strong>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || totalDebit <= 0}>
                {submitting ? 'Processing...' : 'Confirm Return'}
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}

/* ---------------- 4. Register Company / Supplier Modal ---------------- */
export function NewCompanyModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { toast } = useAuth();
  const [form, setForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    tradeLicense: '',
    paymentTermsDays: 30,
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api.post<SupplierRow>('/purchases/suppliers', form);
      toast(`Company "${res.data.name}" registered`);
      setForm({
        name: '',
        contactPerson: '',
        phone: '',
        email: '',
        address: '',
        tradeLicense: '',
        paymentTermsDays: 30,
      });
      onClose();
      onSuccess();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to save supplier', 'error');
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Register Pharmaceutical Company / Supplier">
      <form onSubmit={save} className="space-y-3">
        <div>
          <label className="block text-xs font-bold text-ink-2 mb-1">Company Name *</label>
          <input
            required
            placeholder="e.g. Navana Pharmaceuticals Ltd."
            className="tc-input"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">MR / Contact Person</label>
            <input
              className="tc-input"
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Phone *</label>
            <input
              required
              className="tc-input"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Credit Terms (Days)</label>
            <input
              type="number"
              min={0}
              className="tc-input"
              value={form.paymentTermsDays}
              onChange={(e) => setForm({ ...form, paymentTermsDays: Number(e.target.value) || 0 })}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Drug / Trade License</label>
            <input
              className="tc-input font-mono"
              value={form.tradeLicense}
              onChange={(e) => setForm({ ...form, tradeLicense: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-ink-2 mb-1">Depot Address</label>
          <input
            className="tc-input"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save Company</Button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- 5. Supplier / Invoice Payment Modal ---------------- */
export interface PaymentTarget {
  supplierId: string;
  supplierName: string;
  purchaseInvoiceId?: string;
  invoiceNumber?: string;
  maxDue: number;
}

export function SupplierPaymentModal({
  target,
  onClose,
  onSuccess,
}: {
  target: PaymentTarget | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { activeBranchId, session, toast } = useAuth();
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'CARD'>('BANK');
  const [reference, setReference] = useState('');

  useEffect(() => {
    if (target) {
      setAmount(target.maxDue);
      setMethod('BANK');
      setReference('');
    }
  }, [target]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    try {
      const targetBranch =
        activeBranchId && activeBranchId !== 'ALL' ? activeBranchId : session?.branches[0]?._id;
      await api.post(
        '/purchases/payments',
        {
          branchId: targetBranch,
          supplierId: target.supplierId,
          purchaseInvoiceId: target.purchaseInvoiceId,
          idempotencyKey: generateIdempotencyKey('SPAY'),
          amount: Number(amount),
          method,
          reference,
        },
        targetBranch
      );
      toast(`Paid ${formatBDT(amount)} to ${target.supplierName}`);
      onClose();
      onSuccess();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Payment failed', 'error');
    }
  }

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={`Pay ${target?.supplierName || ''}`}
      subtitle={
        target?.invoiceNumber
          ? `Settling ${target.invoiceNumber} — Outstanding: ${formatBDT(target.maxDue)}`
          : `Company Payable Balance: ${formatBDT(target?.maxDue)}`
      }
    >
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-ink-2">Amount (BDT) *</label>
              {target && target.maxDue > 0 && (
                <div className="flex gap-1.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setAmount(target.maxDue)}
                    className="text-brand hover:underline"
                  >
                    Full
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmount(round2(target.maxDue / 2))}
                    className="text-ink-3 hover:underline"
                  >
                    50%
                  </button>
                </div>
              )}
            </div>
            <input
              required
              type="number"
              step="0.01"
              min={1}
              className="tc-input font-bold tabular-nums"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Method</label>
            <select
              className="tc-input"
              value={method}
              onChange={(e) =>
                setMethod(e.target.value as 'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'CARD')
              }
            >
              <option value="BANK">Bank Transfer / Cheque</option>
              <option value="CASH">Cash</option>
              <option value="BKASH">bKash</option>
              <option value="NAGAD">Nagad</option>
              <option value="CARD">Card</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-ink-2 mb-1">Reference / Cheque / TrxID</label>
          <input
            className="tc-input font-mono"
            placeholder="e.g. CHQ-44102 / BKX991"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Confirm Payment</Button>
        </div>
      </form>
    </Modal>
  );
}
