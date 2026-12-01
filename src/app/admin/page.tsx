'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Building2,
  CreditCard,
  TrendingDown,
  TrendingUp,
  Users,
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
import { formatBDT, formatDate } from '@/lib/format';
import { Badge, Card, PageHeader, StatCard } from '@/components/ui/Primitives';

interface AdminOverview {
  kpis: {
    totalTenants: number;
    activeTenants: number;
    trialTenants: number;
    pendingTenants: number;
    suspendedTenants: number;
    inactiveTenants: number;
    totalUsers: number;
    totalBranches: number;
    activeSubscriptions: number;
    totalRevenue: number;
    mrr: number;
    arr: number;
    churnRate: number;
  };
  revenueTrend: Array<{ month: string; revenue: number; signups: number }>;
  planDistribution: Array<{ plan: string; count: number }>;
  recentTenants: Array<{
    _id: string;
    tenantCode: string;
    name: string;
    status: string;
    activePlanCode: string;
    createdAt: string;
  }>;
  recentPayments: Array<{
    _id: string;
    invoiceNumber: string;
    gateway: string;
    amount: number;
    status: string;
    planCode: string;
    paidAt?: string;
    tenantId?: { name: string; tenantCode: string };
  }>;
}

export default function SuperAdminOverviewPage() {
  const [data, setData] = useState<AdminOverview | null>(null);

  useEffect(() => {
    api.get<AdminOverview>('/admin/overview').then((r) => setData(r.data)).catch(() => {});
  }, []);

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform"
        accent="Overview"
        subtitle="Real-time multi-tenant SaaS health, MRR/ARR revenue, pharmacy adoption & churn."
        actions={
          <Link href="/admin/tenants" className="tc-btn-brand px-4 py-2 text-xs font-bold">
            Manage Pharmacies
          </Link>
        }
      />

      {/* Top SaaS KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Monthly Recurring (MRR)"
          value={formatBDT(k?.mrr)}
          hint={`ARR: ${formatBDT(k?.arr)}`}
          icon={<TrendingUp className="w-5 h-5" />}
          tone="brand"
        />
        <StatCard
          label="Total Platform Revenue"
          value={formatBDT(k?.totalRevenue)}
          hint={`${k?.activeSubscriptions ?? 0} active paid/free subs`}
          icon={<Wallet className="w-5 h-5" />}
          tone="gold"
        />
        <StatCard
          label="Pharmacy Tenants"
          value={k?.totalTenants ?? 0}
          hint={`${k?.activeTenants ?? 0} active • ${k?.trialTenants ?? 0} trial • ${k?.pendingTenants ?? 0} pending`}
          icon={<Building2 className="w-5 h-5" />}
          tone="info"
        />
        <StatCard
          label="Users & Churn Rate"
          value={`${k?.totalUsers ?? 0} users`}
          hint={`30d Churn: ${k?.churnRate ?? 0}% • ${k?.totalBranches ?? 0} branches`}
          icon={k && k.churnRate > 5 ? <TrendingDown className="w-5 h-5" /> : <Users className="w-5 h-5" />}
          tone={k && k.churnRate > 5 ? 'danger' : 'brand'}
        />
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-base text-ink">Subscription Revenue Trend</h3>
              <p className="text-xs text-ink-3">Last 6 months collected platform billing (BDT)</p>
            </div>
            <Badge tone="brand">
              <Activity className="w-3 h-3" /> Live SaaS Metrics
            </Badge>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.revenueTrend || []}>
                <defs>
                  <linearGradient id="saasRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2BC983" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2BC983" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="month" stroke="var(--ink-3)" fontSize={12} />
                <YAxis stroke="var(--ink-3)" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--line-2)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#2BC983"
                  strokeWidth={2.5}
                  fill="url(#saasRev)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4 p-5">
          <h3 className="font-display font-bold text-base text-ink mb-1">Tenants by Plan</h3>
          <p className="text-xs text-ink-3 mb-4">Distribution across Free, Basic, Pro & Enterprise</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.planDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="plan" stroke="var(--ink-3)" fontSize={11} />
                <YAxis allowDecimals={false} stroke="var(--ink-3)" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--line-2)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#2BC983" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent Pharmacies & Recent Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-base">Recent Pharmacy Signups</h3>
            <Link href="/admin/tenants" className="text-xs font-bold text-brand hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-line">
            {(data?.recentTenants || []).map((t) => (
              <div key={t._id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-ink truncate">{t.name}</div>
                  <div className="text-xs text-ink-3 font-mono">
                    {t.tenantCode} • Joined {formatDate(t.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone="info">{t.activePlanCode}</Badge>
                  <Badge
                    tone={
                      t.status === 'ACTIVE'
                        ? 'success'
                        : t.status === 'PENDING_APPROVAL'
                          ? 'warning'
                          : t.status === 'SUSPENDED'
                            ? 'danger'
                            : 'neutral'
                    }
                  >
                    {t.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-base">Recent Subscription Payments</h3>
            <Link href="/admin/payments" className="text-xs font-bold text-brand hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-line">
            {(data?.recentPayments || []).map((p) => (
              <div key={p._id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-ink truncate">
                    {p.tenantId?.name || 'Pharmacy'}
                  </div>
                  <div className="text-xs text-ink-3 font-mono">
                    {p.invoiceNumber} • {p.planCode}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold tabular-nums text-ink">
                    {formatBDT(p.amount)}
                  </div>
                  <div className="flex items-center justify-end gap-1.5 mt-0.5">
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
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
