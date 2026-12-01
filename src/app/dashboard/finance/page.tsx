'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  Lock,
  Plus,
  Trash2,
  Unlock,
  Wallet,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate, formatDateTime } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader, StatCard } from '@/components/ui/Primitives';

interface RegisterSession {
  _id: string;
  openedByName: string;
  closedByName?: string;
  openedAt: string;
  closedAt?: string;
  openingBalance: number;
  cashSales: number;
  cashRefunds: number;
  cashExpenses: number;
  cashDueCollections: number;
  cashInTotal: number;
  cashOutTotal: number;
  expectedClosingBalance: number;
  actualClosingBalance?: number;
  variance?: number;
  status: 'OPEN' | 'CLOSED';
}

interface ExpenseRow {
  _id: string;
  categoryName: string;
  title: string;
  amount: number;
  paymentMethod: string;
  expenseDate: string;
  branchId?: { name: string };
}

interface FinanceSummary {
  revenue: number;
  expenses: number;
  netProfit: number;
  cashInflow: number;
  cashOutflow: number;
  netCashflow: number;
  accountsReceivable: { total: number; customerCount: number };
  accountsPayable: { total: number; supplierCount: number };
}

export default function FinancePage() {
  const { activeBranchId, session, toast } = useAuth();
  const branchId =
    activeBranchId && activeBranchId !== 'ALL' ? activeBranchId : session?.branches[0]?._id || '';

  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [register, setRegister] = useState<RegisterSession | null>(null);
  const [history, setHistory] = useState<RegisterSession[]>([]);
  const [categories, setCategories] = useState<Array<{ _id: string; name: string }>>([]);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);

  const [openModal, setOpenModal] = useState(false);
  const [openingBalance, setOpeningBalance] = useState(5000);

  const [closeModal, setCloseModal] = useState(false);
  const [actualClosing, setActualClosing] = useState(0);
  const [closingNotes, setClosingNotes] = useState('');

  const [moveModal, setMoveModal] = useState(false);
  const [moveForm, setMoveForm] = useState({ type: 'CASH_OUT' as 'CASH_IN' | 'CASH_OUT', amount: 0, reason: '' });

  const [expModal, setExpModal] = useState(false);
  const [expForm, setExpForm] = useState({
    categoryId: '',
    title: '',
    amount: 0,
    paymentMethod: 'CASH' as 'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'CARD',
    notes: '',
  });

  const loadAll = useCallback(async () => {
    if (!branchId) return;
    const [sumRes, regRes, histRes, catRes, expRes] = await Promise.all([
      api.get<FinanceSummary>('/finance/summary?days=30', activeBranchId || undefined),
      api.get<RegisterSession | null>('/finance/register/current', branchId),
      api.get<RegisterSession[]>('/finance/register/history?limit=10', activeBranchId || undefined),
      api.get<Array<{ _id: string; name: string }>>('/finance/categories'),
      api.get<ExpenseRow[]>('/finance/expenses?limit=40', activeBranchId || undefined),
    ]);
    setSummary(sumRes.data);
    setRegister(regRes.data);
    setHistory(histRes.data);
    setCategories(catRes.data);
    setExpenses(expRes.data);
    if (catRes.data[0] && !expForm.categoryId) {
      setExpForm((p) => ({ ...p, categoryId: catRes.data[0]._id }));
    }
  }, [branchId, activeBranchId, expForm.categoryId]);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  async function openRegister(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/finance/register/open', { branchId, openingBalance: Number(openingBalance) }, branchId);
      toast('Cash register shift opened');
      setOpenModal(false);
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to open register', 'error');
    }
  }

  async function closeRegister(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post(
        '/finance/register/close',
        { branchId, actualClosingBalance: Number(actualClosing), closingNotes },
        branchId
      );
      toast('Cash register closed & variance logged');
      setCloseModal(false);
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to close register', 'error');
    }
  }

  async function submitMovement(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/finance/register/movement', { branchId, ...moveForm }, branchId);
      toast('Cash movement recorded');
      setMoveModal(false);
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed', 'error');
    }
  }

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/finance/expenses', { branchId, ...expForm }, branchId);
      toast('Expense recorded');
      setExpModal(false);
      setExpForm({ ...expForm, title: '', amount: 0, notes: '' });
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Could not save expense', 'error');
    }
  }

  async function deleteExpense(id: string) {
    await api.delete(`/finance/expenses/${id}`);
    toast('Expense deleted');
    loadAll();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial &"
        accent="Cash Register"
        subtitle="Manage shift opening/closing balances, daily expenses, receivables, and supplier payables."
        actions={
          <Button onClick={() => setExpModal(true)}>
            <Plus className="w-4 h-4" /> Record Expense
          </Button>
        }
      />

      {/* Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="30d Net Cashflow"
          value={formatBDT(summary?.netCashflow)}
          hint={`In: ${formatBDT(summary?.cashInflow)} • Out: ${formatBDT(summary?.cashOutflow)}`}
          icon={<Wallet className="w-5 h-5" />}
          tone="brand"
        />
        <StatCard
          label="30d Operating Expenses"
          value={formatBDT(summary?.expenses)}
          hint={`Net Profit: ${formatBDT(summary?.netProfit)}`}
          icon={<Banknote className="w-5 h-5" />}
          tone="warning"
        />
        <StatCard
          label="Accounts Receivable (AR)"
          value={formatBDT(summary?.accountsReceivable.total)}
          hint={`${summary?.accountsReceivable.customerCount ?? 0} customers with dues`}
          icon={<ArrowDownCircle className="w-5 h-5" />}
          tone="info"
        />
        <StatCard
          label="Accounts Payable (AP)"
          value={formatBDT(summary?.accountsPayable.total)}
          hint={`${summary?.accountsPayable.supplierCount ?? 0} suppliers due`}
          icon={<ArrowUpCircle className="w-5 h-5" />}
          tone="danger"
        />
      </div>

      {/* Live Cash Register Panel */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-line">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-bold text-lg">Branch Cash Register</h3>
              <Badge tone={register ? 'success' : 'neutral'}>
                {register ? 'SHIFT OPEN' : 'CLOSED'}
              </Badge>
            </div>
            <p className="text-xs text-ink-3 mt-0.5">
              {register
                ? `Opened by ${register.openedByName} on ${formatDateTime(register.openedAt)}`
                : 'Open a cash register shift to track real-time cash sales, refunds, and drawer variance.'}
            </p>
          </div>
          <div className="flex gap-2">
            {register ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => setMoveModal(true)}>
                  Cash In / Out
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setActualClosing(register.expectedClosingBalance);
                    setCloseModal(true);
                  }}
                >
                  <Lock className="w-3.5 h-3.5" /> Close Shift
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={() => setOpenModal(true)}>
                <Unlock className="w-3.5 h-3.5" /> Open Cash Register
              </Button>
            )}
          </div>
        </div>

        {register && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-4 text-xs">
            <div className="p-3 rounded-xl bg-bg-2">
              <div className="text-ink-3">Opening Cash</div>
              <div className="font-extrabold text-sm tabular-nums mt-0.5">
                {formatBDT(register.openingBalance)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-bg-2">
              <div className="text-ink-3">Cash Sales (+)</div>
              <div className="font-extrabold text-sm text-brand tabular-nums mt-0.5">
                {formatBDT(register.cashSales)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-bg-2">
              <div className="text-ink-3">Due Collected (+)</div>
              <div className="font-extrabold text-sm text-brand tabular-nums mt-0.5">
                {formatBDT(register.cashDueCollections)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-bg-2">
              <div className="text-ink-3">Cash Expenses (-)</div>
              <div className="font-extrabold text-sm text-[var(--orange)] tabular-nums mt-0.5">
                {formatBDT(register.cashExpenses)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-bg-2">
              <div className="text-ink-3">Cash Refunds (-)</div>
              <div className="font-extrabold text-sm text-[var(--danger)] tabular-nums mt-0.5">
                {formatBDT(register.cashRefunds)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-tint border border-brand/30">
              <div className="text-brand font-bold">Expected in Drawer</div>
              <div className="font-extrabold text-base text-brand tabular-nums mt-0.5">
                {formatBDT(register.expectedClosingBalance)}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Expenses & Shift History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-5">
          <h3 className="font-display font-bold text-base mb-4">Daily Expenses Ledger</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line uppercase text-ink-3">
                <tr>
                  <th className="py-2.5 px-2">Date</th>
                  <th className="py-2.5 px-2">Expense & Category</th>
                  <th className="py-2.5 px-2">Method</th>
                  <th className="py-2.5 px-2 text-right">Amount</th>
                  <th className="py-2.5 px-2 text-right">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {expenses.map((ex) => (
                  <tr key={ex._id}>
                    <td className="py-2.5 px-2 text-ink-3">{formatDate(ex.expenseDate)}</td>
                    <td className="py-2.5 px-2">
                      <div className="font-bold text-ink">{ex.title}</div>
                      <div className="text-ink-3">{ex.categoryName}</div>
                    </td>
                    <td className="py-2.5 px-2">
                      <Badge tone="neutral">{ex.paymentMethod}</Badge>
                    </td>
                    <td className="py-2.5 px-2 text-right font-extrabold tabular-nums">
                      {formatBDT(ex.amount)}
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => deleteExpense(ex._id)}
                        className="text-ink-3 hover:text-[var(--danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-5">
          <h3 className="font-display font-bold text-base mb-4">Recent Cash Register Shifts</h3>
          <div className="divide-y divide-line text-xs">
            {history.map((h) => (
              <div key={h._id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-ink">
                    {h.openedByName} • <Badge tone={h.status === 'OPEN' ? 'success' : 'neutral'}>{h.status}</Badge>
                  </div>
                  <div className="text-ink-3 mt-0.5">{formatDateTime(h.openedAt)}</div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-bold">Exp: {formatBDT(h.expectedClosingBalance)}</div>
                  {h.status === 'CLOSED' && (
                    <div
                      className={`font-bold ${
                        (h.variance || 0) === 0
                          ? 'text-brand'
                          : (h.variance || 0) < 0
                            ? 'text-[var(--danger)]'
                            : 'text-[var(--orange)]'
                      }`}
                    >
                      Var: {formatBDT(h.variance)}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Modals */}
      <Modal open={openModal} onClose={() => setOpenModal(false)} title="Open Cash Register Shift">
        <form onSubmit={openRegister} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Opening Cash Float (BDT)</label>
            <input
              type="number"
              min={0}
              required
              className="tc-input"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(Number(e.target.value))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpenModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Open Register</Button>
          </div>
        </form>
      </Modal>

      <Modal open={closeModal} onClose={() => setCloseModal(false)} title="Close Cash Register Shift">
        <form onSubmit={closeRegister} className="space-y-4">
          <div className="p-3 rounded-xl bg-bg-2 text-xs flex justify-between">
            <span>Expected Cash in Drawer:</span>
            <strong className="text-brand tabular-nums">
              {formatBDT(register?.expectedClosingBalance)}
            </strong>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Actual Counted Cash (BDT) *
            </label>
            <input
              type="number"
              step="0.01"
              min={0}
              required
              className="tc-input"
              value={actualClosing}
              onChange={(e) => setActualClosing(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Closing Notes</label>
            <input
              className="tc-input"
              value={closingNotes}
              onChange={(e) => setClosingNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCloseModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Close & Reconcile</Button>
          </div>
        </form>
      </Modal>

      <Modal open={moveModal} onClose={() => setMoveModal(false)} title="Cash Drawer Movement">
        <form onSubmit={submitMovement} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <select
              className="tc-input"
              value={moveForm.type}
              onChange={(e) =>
                setMoveForm({ ...moveForm, type: e.target.value as 'CASH_IN' | 'CASH_OUT' })
              }
            >
              <option value="CASH_OUT">Cash Out (Safe Drop)</option>
              <option value="CASH_IN">Cash In (Float Top-up)</option>
            </select>
            <input
              type="number"
              min={1}
              required
              placeholder="Amount"
              className="tc-input"
              value={moveForm.amount}
              onChange={(e) => setMoveForm({ ...moveForm, amount: Number(e.target.value) })}
            />
          </div>
          <input
            required
            placeholder="Reason *"
            className="tc-input"
            value={moveForm.reason}
            onChange={(e) => setMoveForm({ ...moveForm, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setMoveModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Record Movement</Button>
          </div>
        </form>
      </Modal>

      <Modal open={expModal} onClose={() => setExpModal(false)} title="Record Daily Expense">
        <form onSubmit={addExpense} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Category *</label>
            <select
              required
              className="tc-input"
              value={expForm.categoryId}
              onChange={(e) => setExpForm({ ...expForm, categoryId: e.target.value })}
            >
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Title *</label>
            <input
              required
              className="tc-input"
              value={expForm.title}
              onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
              placeholder="e.g. Generator fuel or shop supplies"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Amount (BDT) *</label>
              <input
                required
                type="number"
                min={1}
                step="0.01"
                className="tc-input"
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Payment Method</label>
              <select
                className="tc-input"
                value={expForm.paymentMethod}
                onChange={(e) =>
                  setExpForm({
                    ...expForm,
                    paymentMethod: e.target.value as 'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'CARD',
                  })
                }
              >
                <option value="CASH">Cash</option>
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="BANK">Bank</option>
                <option value="CARD">Card</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setExpModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Expense</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
