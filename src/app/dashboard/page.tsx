'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Boxes,
  Clock,
  DollarSign,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate, formatDateTime } from '@/lib/format';
import { Badge, Card, PageHeader, StatCard } from '@/components/ui/Primitives';

interface DashboardData {
  kpis: {
    todaySalesCount: number;
    todayRevenue: number;
    periodSalesCount: number;
    periodRevenue: number;
    periodGrossProfit: number;
    periodExpenses: number;
    periodNetProfit: number;
    totalMedicines: number;
    totalStockUnits: number;
    stockCostValue: number;
    stockRetailValue: number;
    lowStockCount: number;
    outOfStockCount: number;
    expiredCount: number;
    expiringSoonCount: number;
  };
  chartSeries: Array<{ date: string; revenue: number; profit: number; expense: number }>;
  paymentBreakdown: Array<{ method: string; amount: number }>;
  topMedicines: Array<{ medicineId: string; name: string; quantity: number; revenue: number; profit: number }>;
  lowStockAlerts: Array<{
    _id: string;
    name: string;
    strength: string;
    availableStock: number;
    reorderLevel: number;
    severity: string;
  }>;
  expiredBatches: Array<{
    _id: string;
    batchNumber: string;
    expiryDate: string;
    quantityRemaining: number;
    medicineId?: { name: string; strength: string };
  }>;
  recentSales: Array<{
    _id: string;
    invoiceNumber: string;
    customerName: string;
    grandTotal: number;
    paymentStatus: string;
    soldAt: string;
    branchId?: { name: string };
  }>;
}

export default function PharmacyDashboardPage() {
  const { activeBranchId, session } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    api
      .get<DashboardData>(`/reports/dashboard?days=${days}`, activeBranchId || undefined)
      .then((res) => setData(res.data))
      .catch(() => {});
  }, [days, activeBranchId]);

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <PageHeader
        title={session?.tenant?.name || 'Pharmacy'}
        accent="Dashboard"
        subtitle="Real-time sales, profit, FEFO stock health, expiry alerts, and branch transactions."
        actions={
          <>
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="tc-input w-36 py-1.5 text-xs font-bold"
            >
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
            </select>
            <Link
              href="/dashboard/pos"
              className="tc-btn-brand px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ShoppingCart className="w-4 h-4" /> New POS Sale
            </Link>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={`Revenue (${days}d)`}
          value={formatBDT(k?.periodRevenue)}
          hint={`Today: ${formatBDT(k?.todayRevenue)} (${k?.todaySalesCount ?? 0} bills)`}
          icon={<TrendingUp className="w-5 h-5" />}
          tone="brand"
        />
        <StatCard
          label={`Net Profit (${days}d)`}
          value={formatBDT(k?.periodNetProfit)}
          hint={`Gross: ${formatBDT(k?.periodGrossProfit)} • Exp: ${formatBDT(k?.periodExpenses)}`}
          icon={<DollarSign className="w-5 h-5" />}
          tone="gold"
        />
        <StatCard
          label="Inventory Value (MRP)"
          value={formatBDT(k?.stockRetailValue)}
          hint={`Cost: ${formatBDT(k?.stockCostValue)} • ${(k?.totalStockUnits ?? 0).toLocaleString()} units`}
          icon={<Boxes className="w-5 h-5" />}
          tone="info"
        />
        <StatCard
          label="Stock & Expiry Alerts"
          value={`${(k?.lowStockCount ?? 0) + (k?.expiredCount ?? 0)}`}
          hint={`${k?.lowStockCount ?? 0} low/out • ${k?.expiredCount ?? 0} expired • ${k?.expiringSoonCount ?? 0} soon`}
          icon={<AlertTriangle className="w-5 h-5" />}
          tone={(k?.expiredCount ?? 0) > 0 || (k?.lowStockCount ?? 0) > 0 ? 'danger' : 'brand'}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-base">14-Day Revenue & Profit Analytics</h3>
              <p className="text-xs text-ink-3">Daily revenue vs net profit after expenses (BDT)</p>
            </div>
            <Badge tone="brand">Live FEFO COGS</Badge>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.chartSeries || []}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2BC983" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2BC983" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FFC21A" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#FFC21A" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="date" stroke="var(--ink-3)" fontSize={11} />
                <YAxis stroke="var(--ink-3)" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--line-2)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#2BC983" strokeWidth={2.5} fill="url(#revGrad)" />
                <Area type="monotone" dataKey="profit" name="Net Profit" stroke="#FFC21A" strokeWidth={2} fill="url(#profGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4 p-5">
          <div className="flex items-center gap-2 mb-1">
            <Wallet className="w-4 h-4 text-brand" />
            <h3 className="font-display font-bold text-base">Payment Channels</h3>
          </div>
          <p className="text-xs text-ink-3 mb-4">Cash, bKash, Nagad, Card & Bank mix</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.paymentBreakdown || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis type="number" stroke="var(--ink-3)" fontSize={11} />
                <YAxis dataKey="method" type="category" stroke="var(--ink-3)" fontSize={11} width={60} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--line-2)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="amount" fill="#2BC983" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Operational Alerts & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Low Stock */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[var(--orange)]" /> Low & Out of Stock
            </h3>
            <Link href="/dashboard/inventory" className="text-xs font-bold text-brand hover:underline">
              Manage
            </Link>
          </div>
          <div className="divide-y divide-line">
            {(data?.lowStockAlerts || []).length === 0 ? (
              <p className="text-xs text-ink-3 py-6 text-center">All medicines above reorder level.</p>
            ) : (
              (data?.lowStockAlerts || []).map((m) => (
                <div key={m._id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-ink truncate">
                      {m.name} <span className="text-ink-3 font-normal">{m.strength}</span>
                    </div>
                    <div className="text-[11px] text-ink-3">Reorder at {m.reorderLevel}</div>
                  </div>
                  <Badge tone={m.availableStock <= 0 ? 'danger' : 'warning'}>
                    {m.availableStock} left
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Expired Batches */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--danger)]" /> Expired Batches
            </h3>
            <Link href="/dashboard/inventory" className="text-xs font-bold text-brand hover:underline">
              Write Off
            </Link>
          </div>
          <div className="divide-y divide-line">
            {(data?.expiredBatches || []).length === 0 ? (
              <p className="text-xs text-ink-3 py-6 text-center">No expired stock on shelves.</p>
            ) : (
              (data?.expiredBatches || []).map((b) => (
                <div key={b._id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-ink truncate">
                      {b.medicineId?.name || 'Medicine'}
                    </div>
                    <div className="text-[11px] text-ink-3 font-mono">
                      Batch {b.batchNumber} • Exp {formatDate(b.expiryDate)}
                    </div>
                  </div>
                  <Badge tone="danger">{b.quantityRemaining} qty</Badge>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Recent Sales */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <Receipt className="w-4 h-4 text-brand" /> Recent Invoices
            </h3>
            <Link href="/dashboard/sales" className="text-xs font-bold text-brand hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-line">
            {(data?.recentSales || []).map((s) => (
              <div key={s._id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold font-mono text-ink">{s.invoiceNumber}</div>
                  <div className="text-[11px] text-ink-3 truncate">
                    {s.customerName} • {formatDateTime(s.soldAt)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-extrabold tabular-nums text-ink">
                    {formatBDT(s.grandTotal)}
                  </div>
                  <Badge tone={s.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                    {s.paymentStatus}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
