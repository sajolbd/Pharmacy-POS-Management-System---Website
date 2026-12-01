'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import {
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
import { exportRowsToExcel, exportTableToPdf } from '@/lib/export';
import { formatBDT, formatDate } from '@/lib/format';
import { Badge, Button, Card, PageHeader } from '@/components/ui/Primitives';

type ReportTab = 'sales' | 'pnl' | 'valuation' | 'best-sellers' | 'expiry' | 'purchases' | 'branches';

export default function ReportsPage() {
  const { activeBranchId, session } = useAuth();
  const [tab, setTab] = useState<ReportTab>('sales');
  const [groupBy, setGroupBy] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [from, setFrom] = useState(() =>
    new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
  );
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));

  const [salesData, setSalesData] = useState<{
    summary: { invoices: number; revenue: number; cogs: number; grossProfit: number; vat: number; due: number };
    series: Array<{ period: string; invoices: number; revenue: number; cogs: number; grossProfit: number; vat: number; due: number }>;
  } | null>(null);

  const [pnl, setPnl] = useState<{
    grossSales: number;
    discounts: number;
    returns: number;
    vatCollected: number;
    revenueExclVat: number;
    cogs: number;
    grossProfit: number;
    grossMarginPct: number;
    operatingExpenses: number;
    expenseBreakdown: Array<{ category: string; amount: number }>;
    netProfit: number;
    netMarginPct: number;
  } | null>(null);

  const [valuation, setValuation] = useState<{
    totals: { units: number; costValue: number; retailValue: number; potentialProfit: number };
    categories: Array<{ category: string; skuCount: number; units: number; costValue: number; retailValue: number; potentialProfit: number }>;
  } | null>(null);

  const [bestSellers, setBestSellers] = useState<
    Array<{ medicineName: string; genericName: string; quantitySold: number; revenue: number; cost: number; profit: number }>
  >([]);

  const [expiry, setExpiry] = useState<{
    expiredValue: number;
    expiring90Value: number;
    batches: Array<{
      _id: string;
      batchNumber: string;
      expiryDate: string;
      quantityRemaining: number;
      bucket: string;
      daysLeft: number;
      costLoss: number;
      medicineId?: { name: string };
      branchId?: { name: string };
    }>;
  } | null>(null);

  const [purchases, setPurchases] = useState<{
    summary: { invoices: number; totalAmount: number; paidAmount: number; dueAmount: number };
    bySupplier: Array<{ supplierName: string; invoices: number; totalAmount: number; paidAmount: number; dueAmount: number }>;
  } | null>(null);

  const [branches, setBranches] = useState<
    Array<{
      branchId: string;
      name: string;
      code: string;
      invoices: number;
      revenue: number;
      grossProfit: number;
      expenses: number;
      netProfit: number;
      stockUnits: number;
      stockValue: number;
    }>
  >([]);

  const loadReport = useCallback(async () => {
    const rangeQ = `from=${from}&to=${to}`;
    const b = activeBranchId || undefined;
    if (tab === 'sales') {
      const r = await api.get<typeof salesData>(`/reports/sales?${rangeQ}&groupBy=${groupBy}`, b);
      setSalesData(r.data);
    } else if (tab === 'pnl') {
      const r = await api.get<typeof pnl>(`/reports/profit-loss?${rangeQ}`, b);
      setPnl(r.data);
    } else if (tab === 'valuation') {
      const r = await api.get<typeof valuation>('/reports/inventory-valuation', b);
      setValuation(r.data);
    } else if (tab === 'best-sellers') {
      const r = await api.get<typeof bestSellers>(`/reports/best-sellers?${rangeQ}`, b);
      setBestSellers(r.data);
    } else if (tab === 'expiry') {
      const r = await api.get<typeof expiry>('/reports/expiry', b);
      setExpiry(r.data);
    } else if (tab === 'purchases') {
      const r = await api.get<typeof purchases>(`/reports/purchases?${rangeQ}`, b);
      setPurchases(r.data);
    } else if (tab === 'branches') {
      const r = await api.get<typeof branches>(`/reports/branches?${rangeQ}`);
      setBranches(r.data);
    }
  }, [tab, from, to, groupBy, activeBranchId]);

  useEffect(() => {
    loadReport().catch(() => {});
  }, [loadReport]);

  function handleExport(kind: 'pdf' | 'excel') {
    const shop = session?.tenant?.name || 'Pharmacy';
    const rangeLabel = `${from} to ${to}`;

    if (tab === 'sales' && salesData) {
      if (kind === 'excel') {
        exportRowsToExcel(`sales-report-${from}`, 'Sales', salesData.series);
      } else {
        exportTableToPdf({
          filename: `sales-report-${from}`,
          title: `${shop} — Sales Report`,
          subtitle: `Period: ${rangeLabel} (${groupBy})`,
          headers: ['Period', 'Invoices', 'Revenue', 'COGS', 'Gross Profit', 'VAT', 'Due'],
          rows: salesData.series.map((s) => [s.period, s.invoices, s.revenue, s.cogs, s.grossProfit, s.vat, s.due]),
          summaryLines: [`Total Revenue: BDT ${salesData.summary.revenue} | Gross Profit: BDT ${salesData.summary.grossProfit}`],
        });
      }
    } else if (tab === 'pnl' && pnl) {
      const rows = [
        { Item: 'Gross Sales', Amount: pnl.grossSales },
        { Item: 'Discounts', Amount: -pnl.discounts },
        { Item: 'Sales Returns', Amount: -pnl.returns },
        { Item: 'Net Revenue (Excl. VAT)', Amount: pnl.revenueExclVat },
        { Item: 'Cost of Goods Sold (FEFO)', Amount: -pnl.cogs },
        { Item: 'Gross Profit', Amount: pnl.grossProfit },
        { Item: 'Operating Expenses', Amount: -pnl.operatingExpenses },
        { Item: 'Net Profit', Amount: pnl.netProfit },
      ];
      if (kind === 'excel') {
        exportRowsToExcel(`pnl-statement-${from}`, 'ProfitLoss', rows);
      } else {
        exportTableToPdf({
          filename: `pnl-statement-${from}`,
          title: `${shop} — Profit & Loss Statement`,
          subtitle: `Period: ${rangeLabel}`,
          headers: ['Line Item', 'Amount (BDT)'],
          rows: rows.map((r) => [r.Item, r.Amount]),
          summaryLines: [`Gross Margin: ${pnl.grossMarginPct}% | Net Margin: ${pnl.netMarginPct}%`],
        });
      }
    } else if (tab === 'valuation' && valuation) {
      if (kind === 'excel') {
        exportRowsToExcel('inventory-valuation', 'Valuation', valuation.categories);
      } else {
        exportTableToPdf({
          filename: 'inventory-valuation',
          title: `${shop} — Inventory Valuation`,
          headers: ['Category', 'SKUs', 'Units', 'Cost Value', 'Retail Value', 'Potential Profit'],
          rows: valuation.categories.map((c) => [c.category, c.skuCount, c.units, c.costValue, c.retailValue, c.potentialProfit]),
        });
      }
    } else if (tab === 'best-sellers') {
      if (kind === 'excel') {
        exportRowsToExcel(`best-sellers-${from}`, 'BestSellers', bestSellers);
      } else {
        exportTableToPdf({
          filename: `best-sellers-${from}`,
          title: `${shop} — Best-Selling Medicines`,
          subtitle: `Period: ${rangeLabel}`,
          headers: ['Medicine', 'Generic', 'Qty Sold', 'Revenue', 'Profit'],
          rows: bestSellers.map((b) => [b.medicineName, b.genericName, b.quantitySold, b.revenue, b.profit]),
        });
      }
    } else if (tab === 'expiry' && expiry) {
      const flat = expiry.batches.map((b) => ({
        Medicine: b.medicineId?.name || '',
        Branch: b.branchId?.name || '',
        Batch: b.batchNumber,
        Expiry: formatDate(b.expiryDate),
        Status: b.bucket,
        Qty: b.quantityRemaining,
        CostValue: b.costLoss,
      }));
      if (kind === 'excel') exportRowsToExcel('expiry-report', 'Expiry', flat);
      else
        exportTableToPdf({
          filename: 'expiry-report',
          title: `${shop} — Expiry & Near-Expiry Report`,
          headers: ['Medicine', 'Branch', 'Batch', 'Expiry', 'Status', 'Qty', 'Cost'],
          rows: flat.map((f) => [f.Medicine, f.Branch, f.Batch, f.Expiry, f.Status, f.Qty, f.CostValue]),
        });
    } else if (tab === 'purchases' && purchases) {
      if (kind === 'excel') exportRowsToExcel(`purchases-${from}`, 'Purchases', purchases.bySupplier);
      else
        exportTableToPdf({
          filename: `purchases-${from}`,
          title: `${shop} — Supplier Purchase Report`,
          subtitle: `Period: ${rangeLabel}`,
          headers: ['Supplier', 'Invoices', 'Total', 'Paid', 'Due'],
          rows: purchases.bySupplier.map((s) => [s.supplierName, s.invoices, s.totalAmount, s.paidAmount, s.dueAmount]),
        });
    } else if (tab === 'branches') {
      if (kind === 'excel') exportRowsToExcel(`branch-performance-${from}`, 'Branches', branches);
      else
        exportTableToPdf({
          filename: `branch-performance-${from}`,
          title: `${shop} — Branch Performance Report`,
          subtitle: `Period: ${rangeLabel}`,
          headers: ['Branch', 'Code', 'Bills', 'Revenue', 'Expenses', 'Net Profit', 'Stock Value'],
          rows: branches.map((b) => [b.name, b.code, b.invoices, b.revenue, b.expenses, b.netProfit, b.stockValue]),
        });
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports &"
        accent="Analytics"
        subtitle="Audit sales, FEFO Profit & Loss, stock valuation, expiry loss, and branch performance — export to PDF or Excel."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={() => handleExport('excel')}>
              <FileSpreadsheet className="w-4 h-4 text-brand" /> Export Excel
            </Button>
            <Button size="sm" onClick={() => handleExport('pdf')}>
              <Download className="w-4 h-4" /> Export PDF
            </Button>
          </>
        }
      />

      {/* Tabs & Date Controls */}
      <Card className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'sales', label: 'Sales' },
              { id: 'pnl', label: 'Profit & Loss' },
              { id: 'valuation', label: 'Stock Valuation' },
              { id: 'best-sellers', label: 'Best Sellers' },
              { id: 'expiry', label: 'Expiry Report' },
              { id: 'purchases', label: 'Purchases' },
              { id: 'branches', label: 'Branch Performance' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                tab === t.id
                  ? 'bg-brand text-brand-on border-brand'
                  : 'bg-bg text-ink-2 border-line-2'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="tc-input w-36 py-1.5 text-xs"
          />
          <span className="text-ink-3">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="tc-input w-36 py-1.5 text-xs"
          />
          {tab === 'sales' && (
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as 'daily' | 'weekly' | 'monthly')}
              className="tc-input w-28 py-1.5 text-xs font-bold"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          )}
        </div>
      </Card>

      {/* Sales Report */}
      {tab === 'sales' && salesData && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="text-xs text-ink-3">Revenue</div>
              <div className="text-xl font-extrabold tabular-nums mt-1">{formatBDT(salesData.summary.revenue)}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-ink-3">Gross Profit</div>
              <div className="text-xl font-extrabold text-brand tabular-nums mt-1">
                {formatBDT(salesData.summary.grossProfit)}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-ink-3">Invoices</div>
              <div className="text-xl font-extrabold tabular-nums mt-1">{salesData.summary.invoices}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-ink-3">Total VAT</div>
              <div className="text-xl font-extrabold tabular-nums mt-1">{formatBDT(salesData.summary.vat)}</div>
            </Card>
          </div>
          <Card className="p-5">
            <h3 className="font-display font-bold text-base mb-4 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-brand" /> Sales Revenue vs Profit
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesData.series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                  <XAxis dataKey="period" stroke="var(--ink-3)" fontSize={11} />
                  <YAxis stroke="var(--ink-3)" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--line-2)',
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="revenue" name="Revenue" fill="#2BC983" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="grossProfit" name="Gross Profit" fill="#FFC21A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* P&L Statement */}
      {tab === 'pnl' && pnl && (
        <Card className="p-6 max-w-3xl">
          <h3 className="font-display font-extrabold text-lg mb-4">Profit & Loss Statement (BDT)</h3>
          <div className="space-y-2.5 text-sm">
            {[
              ['Gross Sales', formatBDT(pnl.grossSales), ''],
              ['Less: Discounts', `-${formatBDT(pnl.discounts)}`, 'text-ink-3'],
              ['Less: Sales Returns', `-${formatBDT(pnl.returns)}`, 'text-[var(--danger)]'],
              ['Less: VAT Liability Collected', `-${formatBDT(pnl.vatCollected)}`, 'text-ink-3'],
              ['Net Revenue (Excl. VAT)', formatBDT(pnl.revenueExclVat), 'font-bold border-t border-line pt-2'],
              ['Less: Cost of Goods Sold (Exact FEFO Cost)', `-${formatBDT(pnl.cogs)}`, 'text-ink-2'],
              [`Gross Profit (${pnl.grossMarginPct}% margin)`, formatBDT(pnl.grossProfit), 'font-extrabold text-brand border-t border-line pt-2'],
              ['Less: Operating Expenses', `-${formatBDT(pnl.operatingExpenses)}`, 'text-[var(--orange)]'],
              [`Net Profit (${pnl.netMarginPct}% margin)`, formatBDT(pnl.netProfit), 'text-lg font-extrabold text-brand border-t-2 border-brand pt-3'],
            ].map(([label, val, cls]) => (
              <div key={label} className={`flex justify-between ${cls}`}>
                <span>{label}</span>
                <span className="tabular-nums">{val}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Inventory Valuation */}
      {tab === 'valuation' && valuation && (
        <Card className="p-5 overflow-x-auto">
          <div className="flex flex-wrap gap-6 pb-4 mb-4 border-b border-line text-sm">
            <div>Total Units: <strong className="tabular-nums">{valuation.totals.units.toLocaleString()}</strong></div>
            <div>Cost Value: <strong className="tabular-nums">{formatBDT(valuation.totals.costValue)}</strong></div>
            <div>Retail MRP Value: <strong className="tabular-nums">{formatBDT(valuation.totals.retailValue)}</strong></div>
            <div className="text-brand">Potential Margin: <strong className="tabular-nums">{formatBDT(valuation.totals.potentialProfit)}</strong></div>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-right">SKUs</th>
                <th className="py-2.5 px-3 text-right">Units</th>
                <th className="py-2.5 px-3 text-right">Cost Value</th>
                <th className="py-2.5 px-3 text-right">Retail Value</th>
                <th className="py-2.5 px-3 text-right">Potential Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {valuation.categories.map((c) => (
                <tr key={c.category}>
                  <td className="py-3 px-3 font-bold">{c.category}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{c.skuCount}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{c.units}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatBDT(c.costValue)}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatBDT(c.retailValue)}</td>
                  <td className="py-3 px-3 text-right font-bold text-brand tabular-nums">
                    {formatBDT(c.potentialProfit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Best Sellers */}
      {tab === 'best-sellers' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Medicine</th>
                <th className="py-2.5 px-3 text-right">Qty Sold</th>
                <th className="py-2.5 px-3 text-right">Revenue</th>
                <th className="py-2.5 px-3 text-right">Cost</th>
                <th className="py-2.5 px-3 text-right">Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {bestSellers.map((b, i) => (
                <tr key={i}>
                  <td className="py-3 px-3">
                    <div className="font-bold">{b.medicineName}</div>
                    <div className="text-xs text-ink-3">{b.genericName}</div>
                  </td>
                  <td className="py-3 px-3 text-right font-bold tabular-nums">{b.quantitySold}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatBDT(b.revenue)}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-ink-3">{formatBDT(b.cost)}</td>
                  <td className="py-3 px-3 text-right font-bold text-brand tabular-nums">{formatBDT(b.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Expiry Report */}
      {tab === 'expiry' && expiry && (
        <Card className="p-5 overflow-x-auto">
          <div className="flex flex-wrap gap-6 pb-4 mb-4 border-b border-line text-sm">
            <div className="text-[var(--danger)]">
              Expired Cost Loss: <strong className="tabular-nums">{formatBDT(expiry.expiredValue)}</strong>
            </div>
            <div className="text-[var(--orange)]">
              Expiring within 90d Value: <strong className="tabular-nums">{formatBDT(expiry.expiring90Value)}</strong>
            </div>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Medicine</th>
                <th className="py-2.5 px-3">Branch</th>
                <th className="py-2.5 px-3">Batch</th>
                <th className="py-2.5 px-3">Expiry</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Cost Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {expiry.batches.map((b) => (
                <tr key={b._id}>
                  <td className="py-3 px-3 font-bold">{b.medicineId?.name}</td>
                  <td className="py-3 px-3 text-xs">{b.branchId?.name}</td>
                  <td className="py-3 px-3 font-mono text-xs">{b.batchNumber}</td>
                  <td className="py-3 px-3">
                    <Badge tone={b.bucket === 'EXPIRED' ? 'danger' : 'warning'}>
                      {formatDate(b.expiryDate)} ({b.bucket})
                    </Badge>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">{b.quantityRemaining}</td>
                  <td className="py-3 px-3 text-right font-bold tabular-nums">{formatBDT(b.costLoss)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Purchases Report */}
      {tab === 'purchases' && purchases && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Supplier</th>
                <th className="py-2.5 px-3 text-right">Invoices</th>
                <th className="py-2.5 px-3 text-right">Total Purchased</th>
                <th className="py-2.5 px-3 text-right">Paid</th>
                <th className="py-2.5 px-3 text-right">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {purchases.bySupplier.map((s, i) => (
                <tr key={i}>
                  <td className="py-3 px-3 font-bold">{s.supplierName}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{s.invoices}</td>
                  <td className="py-3 px-3 text-right tabular-nums">{formatBDT(s.totalAmount)}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-brand">{formatBDT(s.paidAmount)}</td>
                  <td className="py-3 px-3 text-right font-bold tabular-nums text-[var(--orange)]">
                    {formatBDT(s.dueAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Branch Performance */}
      {tab === 'branches' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Branch</th>
                <th className="py-2.5 px-3 text-right">Sales Bills</th>
                <th className="py-2.5 px-3 text-right">Revenue</th>
                <th className="py-2.5 px-3 text-right">Expenses</th>
                <th className="py-2.5 px-3 text-right">Net Profit</th>
                <th className="py-2.5 px-3 text-right">Stock Valuation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {branches.map((b) => (
                <tr key={b.branchId}>
                  <td className="py-3 px-3">
                    <span className="font-bold">{b.name}</span>{' '}
                    <span className="font-mono text-xs text-ink-3">({b.code})</span>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">{b.invoices}</td>
                  <td className="py-3 px-3 text-right font-bold tabular-nums">{formatBDT(b.revenue)}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-[var(--orange)]">
                    {formatBDT(b.expenses)}
                  </td>
                  <td className="py-3 px-3 text-right font-extrabold tabular-nums text-brand">
                    {formatBDT(b.netProfit)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {formatBDT(b.stockValue)} ({b.stockUnits} u)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
