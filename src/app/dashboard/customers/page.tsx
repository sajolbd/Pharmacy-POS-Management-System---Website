'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Award, CreditCard, Plus, Search } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, generateIdempotencyKey } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader } from '@/components/ui/Primitives';

interface CustomerRow {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  allergies?: string;
  dueBalance: number;
  loyaltyPoints: number;
  totalSpent: number;
  visitCount: number;
}

export default function CustomersPage() {
  const { activeBranchId, session, toast } = useAuth();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState('');
  const [onlyDues, setOnlyDues] = useState(false);

  const [addModal, setAddModal] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', allergies: '' });

  const [dueCust, setDueCust] = useState<CustomerRow | null>(null);
  const [dueForm, setDueForm] = useState({
    amount: 0,
    method: 'CASH' as 'CASH' | 'BKASH' | 'NAGAD' | 'CARD' | 'BANK',
    reference: '',
  });

  const load = useCallback(async () => {
    const q = new URLSearchParams({
      limit: '100',
      ...(onlyDues ? { hasDue: 'true' } : {}),
      ...(search ? { search } : {}),
    });
    const res = await api.get<CustomerRow[]>(`/customers?${q.toString()}`);
    setCustomers(res.data);
  }, [search, onlyDues]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function saveCustomer(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/customers', form);
      toast('Customer profile added');
      setAddModal(false);
      setForm({ name: '', phone: '', email: '', address: '', allergies: '' });
      load();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to save customer', 'error');
    }
  }

  async function collectDue(e: React.FormEvent) {
    e.preventDefault();
    if (!dueCust) return;
    try {
      const targetBranch =
        activeBranchId && activeBranchId !== 'ALL' ? activeBranchId : session?.branches[0]?._id;
      await api.post(
        `/customers/${dueCust._id}/payments`,
        {
          branchId: targetBranch,
          idempotencyKey: generateIdempotencyKey('CPAY'),
          amount: Number(dueForm.amount),
          method: dueForm.method,
          reference: dueForm.reference,
        },
        targetBranch
      );
      toast(`Collected ${formatBDT(dueForm.amount)} from ${dueCust.name}`);
      setDueCust(null);
      load();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Collection failed', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers &"
        accent="Loyalty"
        subtitle="Manage patient profiles, allergy notes, due credit balances, and loyalty points."
        actions={
          <Button onClick={() => setAddModal(true)}>
            <Plus className="w-4 h-4" /> Add Customer
          </Button>
        }
      />

      <Card className="p-5">
        <div className="flex flex-col sm:flex-row gap-3 mb-4 items-center">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name, phone, email..."
              className="tc-input pl-10"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={onlyDues}
              onChange={(e) => setOnlyDues(e.target.checked)}
            />
            Show due accounts only
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-3 px-3">Customer</th>
                <th className="py-3 px-3">Visits & Spent</th>
                <th className="py-3 px-3 text-right">Loyalty Points</th>
                <th className="py-3 px-3 text-right">Due Balance</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {customers.map((c) => (
                <tr key={c._id} className="hover:bg-bg-2/40">
                  <td className="py-3 px-3">
                    <div className="font-bold text-ink">{c.name}</div>
                    <div className="text-xs text-ink-3">
                      {c.phone} {c.address ? `• ${c.address}` : ''}
                    </div>
                    {c.allergies && (
                      <div className="text-[11px] text-[var(--danger)] font-semibold">
                        Allergies: {c.allergies}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-xs tabular-nums">
                    <div className="font-bold text-ink">{formatBDT(c.totalSpent)}</div>
                    <div className="text-ink-3">{c.visitCount} purchases</div>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <Badge tone="brand">
                      <Award className="w-3 h-3" /> {c.loyaltyPoints} pts
                    </Badge>
                  </td>
                  <td className="py-3 px-3 text-right font-extrabold tabular-nums">
                    {c.dueBalance > 0 ? (
                      <span className="text-[var(--orange)]">{formatBDT(c.dueBalance)}</span>
                    ) : (
                      <span className="text-ink-3">৳0</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right">
                    {c.dueBalance > 0 && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setDueCust(c);
                          setDueForm({ amount: c.dueBalance, method: 'CASH', reference: '' });
                        }}
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Collect Due
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={addModal} onClose={() => setAddModal(false)} title="Add Customer Profile">
        <form onSubmit={saveCustomer} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Full Name *</label>
            <input
              required
              className="tc-input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Phone *</label>
              <input
                required
                className="tc-input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Email</label>
              <input
                type="email"
                className="tc-input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Address</label>
            <input
              className="tc-input"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Known Allergies / Medical Notes</label>
            <input
              className="tc-input"
              value={form.allergies}
              onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              placeholder="e.g. Penicillin allergy"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setAddModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Customer</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(dueCust)}
        onClose={() => setDueCust(null)}
        title={`Collect Due — ${dueCust?.name || ''}`}
        subtitle={`Outstanding due balance: ${formatBDT(dueCust?.dueBalance)}`}
      >
        <form onSubmit={collectDue} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Amount (BDT) *</label>
              <input
                required
                type="number"
                step="0.01"
                min={1}
                max={dueCust?.dueBalance || 999999}
                className="tc-input"
                value={dueForm.amount}
                onChange={(e) => setDueForm({ ...dueForm, amount: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Payment Method</label>
              <select
                className="tc-input"
                value={dueForm.method}
                onChange={(e) =>
                  setDueForm({
                    ...dueForm,
                    method: e.target.value as 'CASH' | 'BKASH' | 'NAGAD' | 'CARD' | 'BANK',
                  })
                }
              >
                <option value="CASH">Cash</option>
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="CARD">Card</option>
                <option value="BANK">Bank</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Transaction Reference</label>
            <input
              className="tc-input font-mono"
              value={dueForm.reference}
              onChange={(e) => setDueForm({ ...dueForm, reference: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setDueCust(null)}>
              Cancel
            </Button>
            <Button type="submit">Confirm Collection</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
