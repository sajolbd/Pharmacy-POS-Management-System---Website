'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  ClipboardList,
  CreditCard,
  Eye,
  FileSpreadsheet,
  PackageCheck,
  PackagePlus,
  Pill,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  Truck,
  Wallet,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate } from '@/lib/format';
import { Badge, Button, Card, PageHeader, StatCard } from '@/components/ui/Primitives';
import { CreatePoModal } from '@/components/purchases/CreatePoModal';
import {
  CompanyLedgerModal,
  MultiItemReturnModal,
  NewCompanyModal,
  PaymentTarget,
  PurchaseVoucherModal,
  SupplierPaymentModal,
} from '@/components/purchases/PurchaseModals';
import { PurchaseWorkbench } from '@/components/purchases/PurchaseWorkbench';
import {
  PoRow,
  PrefillPoWorkbench,
  printPurchaseVoucher,
  PurchaseInvoiceRow,
  PurchaseReturnRow,
  SupplierPaymentRow,
  SupplierRow,
} from '@/components/purchases/purchaseUtils';

type TabId = 'new' | 'invoices' | 'orders' | 'returns' | 'payments' | 'suppliers';

export default function PurchasesPage() {
  const { activeBranchId, session } = useAuth();
  const [tab, setTab] = useState<TabId>('new');

  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [invoices, setInvoices] = useState<PurchaseInvoiceRow[]>([]);
  const [invSummary, setInvSummary] = useState({ totalPurchased: 0, totalPaid: 0, totalDue: 0 });
  const [orders, setOrders] = useState<PoRow[]>([]);
  const [returns, setReturns] = useState<PurchaseReturnRow[]>([]);
  const [payments, setPayments] = useState<SupplierPaymentRow[]>([]);

  // Register filters
  const [invSearch, setInvSearch] = useState('');
  const [invSupplierFilter, setInvSupplierFilter] = useState('ALL');
  const [invStatusFilter, setInvStatusFilter] = useState('ALL');

  // Workbench prefill state
  const [workbenchSupplierId, setWorkbenchSupplierId] = useState<string | undefined>(undefined);
  const [prefillPo, setPrefillPo] = useState<PrefillPoWorkbench | null>(null);

  // Modals
  const [supModal, setSupModal] = useState(false);
  const [poModal, setPoModal] = useState(false);
  const [viewInvoice, setViewInvoice] = useState<PurchaseInvoiceRow | null>(null);
  const [viewCompany, setViewCompany] = useState<SupplierRow | null>(null);
  const [payTarget, setPayTarget] = useState<PaymentTarget | null>(null);
  const [retInv, setRetInv] = useState<PurchaseInvoiceRow | null>(null);

  const loadAll = useCallback(async () => {
    const invQ = new URLSearchParams({
      limit: '50',
      paymentStatus: invStatusFilter,
      ...(invSupplierFilter !== 'ALL' ? { supplierId: invSupplierFilter } : {}),
      ...(invSearch.trim() ? { search: invSearch.trim() } : {}),
    });

    const [sRes, iRes, oRes, rRes, pRes] = await Promise.all([
      api.get<SupplierRow[]>('/purchases/suppliers?limit=100'),
      api.get<PurchaseInvoiceRow[]>(`/purchases/invoices?${invQ.toString()}`, activeBranchId || undefined),
      api.get<PoRow[]>('/purchases/orders?limit=50', activeBranchId || undefined),
      api.get<PurchaseReturnRow[]>('/purchases/returns?limit=50'),
      api.get<SupplierPaymentRow[]>('/purchases/payments?limit=50'),
    ]);

    setSuppliers(sRes.data);
    setInvoices(iRes.data);
    const metaSummary = (
      iRes.meta as { summary?: { totalPurchased: number; totalPaid: number; totalDue: number } }
    )?.summary;
    if (metaSummary) setInvSummary(metaSummary);
    setOrders(oRes.data);
    setReturns(rRes.data);
    setPayments(pRes.data);
  }, [activeBranchId, invSearch, invSupplierFilter, invStatusFilter]);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  function receivePoInWorkbench(po: PoRow) {
    const remainingItems = po.items
      .map((i) => ({
        medicineId: i.medicineId,
        medicineName: i.medicineName,
        remainingQty: Math.max(0, i.orderedQuantity - i.receivedQuantity),
        expectedUnitCost: i.expectedUnitCost,
      }))
      .filter((i) => i.remainingQty > 0);

    setPrefillPo({
      purchaseOrderId: po._id,
      poNumber: po.poNumber,
      supplierId: po.supplierId?._id || '',
      items: remainingItems,
    });
    setWorkbenchSupplierId(po.supplierId?._id);
    setTab('new');
  }

  const totalPayables = suppliers.reduce((s, sup) => s + Math.max(0, sup.outstandingBalance || 0), 0);
  const openPoCount = orders.filter(
    (o) => o.status === 'ORDERED' || o.status === 'PARTIALLY_RECEIVED'
  ).length;
  const shopName = session?.tenant?.name || 'PharmaCookies Pharmacy';
  const shopAddress = session?.tenant?.profile?.address;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Purchases &"
        accent="Companies"
        subtitle="Real-life pharmacy POS purchase entry — company-bound catalog, Pack/Piece conversion, MM/YY expiry, bonus qty, challan matching & supplier ledgers."
        actions={
          <>
            <Button variant="ghost" onClick={() => setSupModal(true)}>
              <Plus className="w-4 h-4" /> New Company
            </Button>
            <Button variant="ghost" onClick={() => setPoModal(true)}>
              <ClipboardList className="w-4 h-4" /> New PO
            </Button>
            <Button
              onClick={() => {
                setPrefillPo(null);
                setTab('new');
              }}
            >
              <PackagePlus className="w-4 h-4" /> POS Purchase Entry
            </Button>
          </>
        }
      />

      {/* Top Procurement KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Purchases"
          value={formatBDT(invSummary.totalPurchased)}
          hint={`${invoices.length} GRN vouchers`}
          icon={<FileSpreadsheet className="w-5 h-5" />}
          tone="brand"
        />
        <StatCard
          label="Total Paid"
          value={formatBDT(invSummary.totalPaid)}
          hint={`${payments.length} supplier payments`}
          icon={<Wallet className="w-5 h-5" />}
          tone="info"
        />
        <StatCard
          label="Company Payables (Due)"
          value={formatBDT(totalPayables)}
          hint={`${suppliers.filter((s) => s.outstandingBalance > 0).length} companies with due`}
          icon={<Truck className="w-5 h-5" />}
          tone={totalPayables > 0 ? 'warning' : 'brand'}
        />
        <StatCard
          label="Open POs & Debit Notes"
          value={`${openPoCount} POs`}
          hint={`${returns.length} purchase returns`}
          icon={<ClipboardList className="w-5 h-5" />}
          tone="gold"
        />
      </div>

      {/* Real POS Procurement Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'new', label: 'POS Purchase Entry (GRN)', icon: <PackagePlus className="w-3.5 h-3.5" /> },
            { id: 'invoices', label: `Purchase Register (${invoices.length})`, icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
            { id: 'orders', label: `Purchase Orders (${orders.length})`, icon: <ClipboardList className="w-3.5 h-3.5" /> },
            { id: 'returns', label: `Debit Notes (${returns.length})`, icon: <RotateCcw className="w-3.5 h-3.5" /> },
            { id: 'payments', label: `Payments (${payments.length})`, icon: <Receipt className="w-3.5 h-3.5" /> },
            { id: 'suppliers', label: `Companies (${suppliers.length})`, icon: <Building2 className="w-3.5 h-3.5" /> },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
              tab === t.id
                ? 'bg-brand text-brand-on border-brand'
                : 'bg-surface text-ink-2 border-line-2 hover:border-brand'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: REAL-LIFE KEYBOARD-FIRST FULL-WIDTH POS PURCHASE ENTRY */}
      {tab === 'new' && (
        <PurchaseWorkbench
          suppliers={suppliers}
          initialSupplierId={workbenchSupplierId}
          prefillPo={prefillPo}
          onClearPrefill={() => setPrefillPo(null)}
          onOpenNewCompany={() => setSupModal(true)}
          onCompleted={() => {
            loadAll();
          }}
        />
      )}

      {/* TAB 2: PURCHASE REGISTER (GRN INVOICES) */}
      {tab === 'invoices' && (
        <Card className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                placeholder="Search voucher # or challan ref..."
                className="tc-input pl-10 text-xs"
              />
            </div>
            <select
              value={invSupplierFilter}
              onChange={(e) => setInvSupplierFilter(e.target.value)}
              className="tc-input text-xs font-semibold"
            >
              <option value="ALL">All Pharmaceutical Companies</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={invStatusFilter}
              onChange={(e) => setInvStatusFilter(e.target.value)}
              className="tc-input text-xs font-semibold"
            >
              <option value="ALL">All Payment Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PARTIAL">Partial</option>
              <option value="UNPAID">Unpaid / Credit Due</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase text-ink-3">
                <tr>
                  <th className="py-2.5 px-3">Voucher / Challan</th>
                  <th className="py-2.5 px-3">Company</th>
                  <th className="py-2.5 px-3">Medicines & Batches</th>
                  <th className="py-2.5 px-3 text-right">Net / Due</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-bg-2/40">
                    <td className="py-3 px-3 font-mono text-xs font-bold">
                      <div>{inv.invoiceNumber}</div>
                      <div className="text-[11px] text-ink-3 font-sans">
                        {formatDate(inv.receivedDate)}
                        {inv.supplierInvoiceRef ? ` • Ref: ${inv.supplierInvoiceRef}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-ink">{inv.supplierId?.name}</div>
                      {inv.dueDate && inv.dueAmount > 0 && (
                        <div className="text-[11px] text-ink-3">Due by {formatDate(inv.dueDate)}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-ink-2">
                      <div className="font-bold text-ink mb-0.5">{inv.items.length} line(s)</div>
                      <div className="text-ink-3 max-w-md truncate">
                        {inv.items
                          .map(
                            (i) =>
                              `${i.medicineName} (${i.batchNumber} × ${i.quantity}${i.bonusQuantity ? `+${i.bonusQuantity}` : ''})`
                          )
                          .join(', ')}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-xs">
                      <div className="font-bold text-ink">{formatBDT(inv.totalAmount)}</div>
                      {inv.dueAmount > 0 && (
                        <div className="text-[var(--orange)] font-bold">
                          Due {formatBDT(inv.dueAmount)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <Badge tone={inv.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                        {inv.paymentStatus}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          title="View Voucher"
                          onClick={() => setViewInvoice(inv)}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Print GRN Voucher"
                          onClick={() => printPurchaseVoucher(inv, shopName, shopAddress)}
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </Button>
                        {inv.dueAmount > 0 && inv.supplierId && (
                          <Button
                            size="sm"
                            onClick={() =>
                              setPayTarget({
                                supplierId: inv.supplierId!._id,
                                supplierName: inv.supplierId!.name,
                                purchaseInvoiceId: inv._id,
                                invoiceNumber: inv.invoiceNumber,
                                maxDue: inv.dueAmount,
                              })
                            }
                          >
                            Pay
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Purchase Return / Debit Note"
                          onClick={() => setRetInv(inv)}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 3: PURCHASE ORDERS */}
      {tab === 'orders' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">PO Number</th>
                <th className="py-2.5 px-3">Company</th>
                <th className="py-2.5 px-3">Ordered Medicines</th>
                <th className="py-2.5 px-3 text-right">Expected Total</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((po) => (
                <tr key={po._id} className="hover:bg-bg-2/40">
                  <td className="py-3 px-3 font-mono text-xs font-bold">
                    <div>{po.poNumber}</div>
                    {po.expectedDeliveryDate && (
                      <div className="text-[11px] text-ink-3 font-sans">
                        ETA: {formatDate(po.expectedDeliveryDate)}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 font-semibold">{po.supplierId?.name}</td>
                  <td className="py-3 px-3 text-xs text-ink-2">
                    {po.items
                      .map((i) => `${i.medicineName} (${i.receivedQuantity}/${i.orderedQuantity})`)
                      .join(', ')}
                  </td>
                  <td className="py-3 px-3 text-right font-bold tabular-nums">
                    {formatBDT(po.totalAmount)}
                  </td>
                  <td className="py-3 px-3">
                    <Badge tone={po.status === 'RECEIVED' ? 'success' : 'info'}>{po.status}</Badge>
                  </td>
                  <td className="py-3 px-3 text-right">
                    {po.status !== 'RECEIVED' && po.status !== 'CANCELLED' && (
                      <Button size="sm" onClick={() => receivePoInWorkbench(po)}>
                        <PackageCheck className="w-3.5 h-3.5" /> Receive into GRN
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* TAB 4: DEBIT NOTES (PURCHASE RETURNS) */}
      {tab === 'returns' && (
        <Card className="p-5 overflow-x-auto">
          {returns.length === 0 ? (
            <div className="py-10 text-center text-xs text-ink-3">
              No purchase returns processed yet. Click the Return icon on any Purchase Invoice in the
              Purchase Register to issue a Debit Note.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase text-ink-3">
                <tr>
                  <th className="py-2.5 px-3">Debit Note #</th>
                  <th className="py-2.5 px-3">Company / Invoice</th>
                  <th className="py-2.5 px-3">Returned Batches</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3 text-right">Debit Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {returns.map((r) => (
                  <tr key={r._id}>
                    <td className="py-3 px-3 font-mono text-xs font-bold">
                      <div>{r.returnNumber}</div>
                      <div className="text-[11px] text-ink-3 font-sans">{formatDate(r.createdAt)}</div>
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <div className="font-bold text-ink">{r.supplierId?.name}</div>
                      <div className="font-mono text-ink-3">{r.purchaseInvoiceId?.invoiceNumber}</div>
                    </td>
                    <td className="py-3 px-3 text-xs text-ink-2">
                      {r.items
                        .map((i) => `${i.medicineName} (${i.batchNumber} × ${i.quantity})`)
                        .join(', ')}
                    </td>
                    <td className="py-3 px-3 text-xs text-ink-3">{r.reason}</td>
                    <td className="py-3 px-3 text-right font-extrabold tabular-nums text-brand">
                      {formatBDT(r.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {/* TAB 5: SUPPLIER PAYMENT LEDGER */}
      {tab === 'payments' && (
        <Card className="p-5 overflow-x-auto">
          {payments.length === 0 ? (
            <div className="py-10 text-center text-xs text-ink-3">
              No supplier payments recorded yet.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase text-ink-3">
                <tr>
                  <th className="py-2.5 px-3">Voucher #</th>
                  <th className="py-2.5 px-3">Company</th>
                  <th className="py-2.5 px-3">Invoice / Ref</th>
                  <th className="py-2.5 px-3">Method</th>
                  <th className="py-2.5 px-3 text-right">Amount Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payments.map((p) => (
                  <tr key={p._id} className="hover:bg-bg-2/40">
                    <td className="py-3 px-3 font-mono text-xs font-bold">
                      <div>{p.paymentNumber}</div>
                      <div className="text-[11px] text-ink-3 font-sans">{formatDate(p.paidAt)}</div>
                    </td>
                    <td className="py-3 px-3 font-semibold text-ink">{p.supplierId?.name}</td>
                    <td className="py-3 px-3 text-xs text-ink-3 font-mono">
                      {p.purchaseInvoiceId?.invoiceNumber || 'On Account'}
                      {p.reference ? ` • ${p.reference}` : ''}
                    </td>
                    <td className="py-3 px-3">
                      <Badge tone="info">{p.method}</Badge>
                    </td>
                    <td className="py-3 px-3 text-right font-extrabold tabular-nums text-brand">
                      {formatBDT(p.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {/* TAB 6: PHARMACEUTICAL COMPANIES & LEDGERS */}
      {tab === 'suppliers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map((s) => (
            <Card key={s._id} hover className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-base text-ink">{s.name}</h3>
                    <p className="text-xs text-ink-3">
                      {s.contactPerson || 'Sales Desk'} • {s.phone}
                    </p>
                    <p className="text-[11px] text-ink-3 mt-0.5">
                      Credit Terms: <strong>{s.paymentTermsDays ?? 30} days</strong>
                    </p>
                  </div>
                  <Badge tone="brand">
                    <Pill className="w-3 h-3" /> {s.medicineCount ?? 0} Meds
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
                  <div className="p-2.5 rounded-xl bg-bg-2">
                    <div className="text-[10px] uppercase text-ink-3">Total Purchased</div>
                    <div className="font-extrabold tabular-nums mt-0.5">
                      {formatBDT(s.totalPurchased)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-bg-2">
                    <div className="text-[10px] uppercase text-ink-3">Payable Due</div>
                    <div
                      className={`font-extrabold tabular-nums mt-0.5 ${
                        s.outstandingBalance > 0 ? 'text-[var(--orange)]' : 'text-brand'
                      }`}
                    >
                      {formatBDT(s.outstandingBalance)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-3 border-t border-line">
                <Button size="sm" variant="ghost" onClick={() => setViewCompany(s)}>
                  <Pill className="w-3.5 h-3.5" /> Ledger
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setWorkbenchSupplierId(s._id);
                    setPrefillPo(null);
                    setTab('new');
                  }}
                >
                  <PackagePlus className="w-3.5 h-3.5" /> Buy
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setPayTarget({
                      supplierId: s._id,
                      supplierName: s.name,
                      maxDue: Math.max(0, s.outstandingBalance),
                    })
                  }
                >
                  <CreditCard className="w-3.5 h-3.5" /> Pay
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modals */}
      <PurchaseVoucherModal invoice={viewInvoice} onClose={() => setViewInvoice(null)} />
      <CompanyLedgerModal
        company={viewCompany}
        onClose={() => setViewCompany(null)}
        onStartPurchase={(id) => {
          setWorkbenchSupplierId(id);
          setPrefillPo(null);
          setTab('new');
        }}
      />
      <CreatePoModal open={poModal} onClose={() => setPoModal(false)} suppliers={suppliers} onSuccess={loadAll} />
      <NewCompanyModal open={supModal} onClose={() => setSupModal(false)} onSuccess={loadAll} />
      <SupplierPaymentModal target={payTarget} onClose={() => setPayTarget(null)} onSuccess={loadAll} />
      <MultiItemReturnModal invoice={retInv} onClose={() => setRetInv(null)} onSuccess={loadAll} />
    </div>
  );
}
