'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, CreditCard, RotateCcw } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDateTime } from '@/lib/format';
import { Badge, Button, Card, PageHeader, PaginationBar } from '@/components/ui/Primitives';
import { PaginationMeta } from '@/types';

interface PaymentRow {
  _id: string;
  invoiceNumber: string;
  planCode: string;
  billingCycle: string;
  gateway: string;
  gatewayTransactionId?: string;
  payerAccount?: string;
  amount: number;
  discountAmount: number;
  promoCode?: string;
  status: string;
  paidAt?: string;
  createdAt: string;
  tenantId?: { name: string; tenantCode: string };
}

export default function AdminPaymentsPage() {
  const { toast } = useAuth();
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [page, setPage] = useState(1);
  const [gateway, setGateway] = useState('ALL');
  const [status, setStatus] = useState('ALL');

  const load = useCallback(async () => {
    const q = new URLSearchParams({ page: String(page), limit: '20', gateway, status });
    const res = await api.get<PaymentRow[]>(`/admin/payments?${q.toString()}`);
    setRows(res.data);
    setMeta(res.meta);
  }, [page, gateway, status]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function updatePayment(id: string, nextStatus: string) {
    try {
      await api.patch(`/admin/payments/${id}`, { status: nextStatus });
      toast(`Payment marked as ${nextStatus}`);
      load();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Update failed', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments &"
        accent="Transactions"
        subtitle="Audit bKash, Nagad, SSLCommerz, and manual subscription invoices across all tenants."
      />

      <Card className="p-5">
        <div className="flex flex-wrap gap-3 mb-4">
          <select
            value={gateway}
            onChange={(e) => {
              setGateway(e.target.value);
              setPage(1);
            }}
            className="tc-input w-44"
          >
            <option value="ALL">All Gateways</option>
            <option value="BKASH">bKash</option>
            <option value="NAGAD">Nagad</option>
            <option value="SSLCOMMERZ">SSLCommerz</option>
            <option value="MANUAL">Manual / Trial</option>
          </select>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="tc-input w-44"
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="PENDING">Pending</option>
            <option value="REFUNDED">Refunded</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-3 px-3">Invoice</th>
                <th className="py-3 px-3">Pharmacy</th>
                <th className="py-3 px-3">Plan / Cycle</th>
                <th className="py-3 px-3">Gateway & TrxID</th>
                <th className="py-3 px-3 text-right">Amount</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((p) => (
                <tr key={p._id} className="hover:bg-bg-2/40">
                  <td className="py-3 px-3 font-mono text-xs font-bold">
                    <div>{p.invoiceNumber}</div>
                    <div className="text-[11px] text-ink-3 font-sans">{formatDateTime(p.paidAt || p.createdAt)}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-ink">{p.tenantId?.name || 'Unknown'}</div>
                    <div className="text-xs text-ink-3 font-mono">{p.tenantId?.tenantCode}</div>
                  </td>
                  <td className="py-3 px-3 text-xs">
                    <Badge tone="brand">{p.planCode}</Badge>
                    <span className="ml-1.5 text-ink-3">{p.billingCycle}</span>
                  </td>
                  <td className="py-3 px-3 text-xs">
                    <Badge
                      tone={
                        p.gateway === 'BKASH'
                          ? 'bkash'
                          : p.gateway === 'NAGAD'
                            ? 'nagad'
                            : 'info'
                      }
                    >
                      <CreditCard className="w-3 h-3" /> {p.gateway}
                    </Badge>
                    <div className="font-mono text-[11px] text-ink-3 mt-1">
                      {p.gatewayTransactionId || '—'}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-bold tabular-nums">
                    <div>{formatBDT(p.amount)}</div>
                    {p.discountAmount > 0 && (
                      <div className="text-[11px] text-brand">
                        -{formatBDT(p.discountAmount)} ({p.promoCode})
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <Badge
                      tone={
                        p.status === 'COMPLETED'
                          ? 'success'
                          : p.status === 'PENDING'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {p.status}
                    </Badge>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="inline-flex gap-1.5">
                      {p.status === 'PENDING' && (
                        <Button size="sm" onClick={() => updatePayment(p._id, 'COMPLETED')}>
                          <Check className="w-3.5 h-3.5" /> Verify
                        </Button>
                      )}
                      {p.status === 'COMPLETED' && p.amount > 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updatePayment(p._id, 'REFUNDED')}
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Refund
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
    </div>
  );
}
