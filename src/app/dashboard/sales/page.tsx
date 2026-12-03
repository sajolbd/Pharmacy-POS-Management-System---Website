'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Printer, RotateCcw, Search } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDateTime } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader, PaginationBar } from '@/components/ui/Primitives';
import { PrintableSale, ReceiptView } from '@/components/pos/ReceiptView';
import { PaginationMeta } from '@/types';

interface SaleRow extends PrintableSale {
  status: string;
  grossProfit: number;
  branchId?: { name: string; code: string };
  items: Array<{
    medicineId: string;
    medicineName: string;
    quantity: number;
    returnedQuantity: number;
    unitPrice: number;
    discountAmount: number;
    lineTotal: number;
    batchAllocations?: Array<{ batchNumber: string; expiryDate: string; quantity: number }>;
  }>;
}

export default function SalesHistoryPage() {
  const { activeBranchId, session, toast, can } = useAuth();
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [payStatus, setPayStatus] = useState('ALL');

  const [viewSale, setViewSale] = useState<SaleRow | null>(null);
  const [returnSale, setReturnSale] = useState<SaleRow | null>(null);
  const [returnForm, setReturnForm] = useState({
    medicineId: '',
    quantity: 1,
    refundMethod: 'CASH' as 'CASH' | 'BKASH' | 'NAGAD' | 'CARD' | 'BANK',
    restock: true,
    reason: '',
  });

  const load = useCallback(async () => {
    const q = new URLSearchParams({
      page: String(page),
      limit: '20',
      paymentStatus: payStatus,
      ...(search ? { search } : {}),
    });
    const res = await api.get<SaleRow[]>(`/sales?${q.toString()}`, activeBranchId || undefined);
    setSales(res.data);
    setMeta(res.meta);
  }, [page, search, payStatus, activeBranchId]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function processReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!returnSale) return;
    try {
      await api.post(`/sales/${returnSale._id}/return`, {
        reason: returnForm.reason,
        refundMethod: returnForm.refundMethod,
        restock: returnForm.restock,
        items: [{ medicineId: returnForm.medicineId, quantity: Number(returnForm.quantity) }],
      });
      toast('Sales return & refund processed');
      setReturnSale(null);
      load();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Return failed', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales &"
        accent="Returns"
        subtitle="Track invoices, reprint thermal/PDF bills, and process FEFO-aware customer refunds."
      />

      <Card className="p-5">
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search invoice number, customer, phone, cashier..."
              className="tc-input pl-10"
            />
          </div>
          <select
            value={payStatus}
            onChange={(e) => {
              setPayStatus(e.target.value);
              setPage(1);
            }}
            className="tc-input sm:w-44"
          >
            <option value="ALL">All Payments</option>
            <option value="PAID">Paid</option>
            <option value="PARTIAL">Partial</option>
            <option value="DUE">Due / Credit</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-3 px-3">Invoice</th>
                <th className="py-3 px-3">Customer / Branch</th>
                <th className="py-3 px-3">Methods</th>
                <th className="py-3 px-3 text-right">Total / Profit</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sales.map((s) => (
                <tr key={s._id} className="hover:bg-bg-2/40">
                  <td className="py-3 px-3">
                    <div className="font-mono text-xs font-bold text-ink">{s.invoiceNumber}</div>
                    <div className="text-[11px] text-ink-3">{formatDateTime(s.soldAt)}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-ink">{s.customerName}</div>
                    <div className="text-xs text-ink-3">
                      {s.branchId?.name || 'Main'} • Cashier: {s.cashierName}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex flex-wrap gap-1">
                      {s.payments.map((p, i) => (
                        <Badge
                          key={i}
                          tone={
                            p.method === 'BKASH'
                              ? 'bkash'
                              : p.method === 'NAGAD'
                                ? 'nagad'
                                : 'neutral'
                          }
                        >
                          {p.method}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-xs">
                    <div className="font-extrabold text-ink">{formatBDT(s.grandTotal)}</div>
                    <div className="text-brand">Profit: {formatBDT(s.grossProfit)}</div>
                    {s.dueAmount > 0 && (
                      <div className="text-[var(--orange)] font-bold">Due: {formatBDT(s.dueAmount)}</div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex flex-col gap-1 items-start">
                      <Badge tone={s.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                        {s.paymentStatus}
                      </Badge>
                      {s.status !== 'COMPLETED' && <Badge tone="danger">{s.status}</Badge>}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          // Fetch the full sale so prescription Rx details are included for reprint
                          api
                            .get<SaleRow>(`/sales/${s._id}`)
                            .then((res) => setViewSale(res.data))
                            .catch(() => setViewSale(s));
                        }}
                      >
                        <Printer className="w-3.5 h-3.5" /> Receipt
                      </Button>
                      {can('sales.return') && s.status !== 'RETURNED' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            const firstReturnable = s.items.find((i) => i.quantity > i.returnedQuantity);
                            setReturnSale(s);
                            setReturnForm({
                              medicineId: firstReturnable?.medicineId || '',
                              quantity: 1,
                              refundMethod: 'CASH',
                              restock: true,
                              reason: '',
                            });
                          }}
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Return
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar meta={meta} onPageChange={setPage} />
      </Card>

      <Modal
        open={Boolean(viewSale)}
        onClose={() => setViewSale(null)}
        title={`Invoice ${viewSale?.invoiceNumber || ''}`}
        maxWidth="max-w-xl"
      >
        {viewSale && (
          <ReceiptView
            sale={viewSale}
            tenant={session?.tenant || null}
            branchName={viewSale.branchId?.name}
          />
        )}
      </Modal>

      <Modal
        open={Boolean(returnSale)}
        onClose={() => setReturnSale(null)}
        title={`Process Return — ${returnSale?.invoiceNumber || ''}`}
      >
        {returnSale && (
          <form onSubmit={processReturn} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Medicine to Return</label>
              <select
                required
                className="tc-input"
                value={returnForm.medicineId}
                onChange={(e) => setReturnForm({ ...returnForm, medicineId: e.target.value })}
              >
                {returnSale.items
                  .filter((i) => i.quantity > i.returnedQuantity)
                  .map((i) => (
                    <option key={i.medicineId} value={i.medicineId}>
                      {i.medicineName} (Returnable: {i.quantity - i.returnedQuantity})
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Quantity *</label>
                <input
                  type="number"
                  min={1}
                  required
                  className="tc-input"
                  value={returnForm.quantity}
                  onChange={(e) => setReturnForm({ ...returnForm, quantity: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Refund Method</label>
                <select
                  className="tc-input"
                  value={returnForm.refundMethod}
                  onChange={(e) =>
                    setReturnForm({
                      ...returnForm,
                      refundMethod: e.target.value as 'CASH' | 'BKASH' | 'NAGAD' | 'CARD' | 'BANK',
                    })
                  }
                >
                  <option value="CASH">Cash</option>
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="CARD">Card</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Return Reason *</label>
              <input
                required
                className="tc-input"
                value={returnForm.reason}
                onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                placeholder="e.g. Doctor changed prescription"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={returnForm.restock}
                onChange={(e) => setReturnForm({ ...returnForm, restock: e.target.checked })}
              />
              Restock non-expired items back into original FEFO batches
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setReturnSale(null)}>
                Cancel
              </Button>
              <Button type="submit">Confirm Refund</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
