'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Sparkles, Tag, Trash2 } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader } from '@/components/ui/Primitives';
import { PlanCode, SubscriptionPlan } from '@/types';

interface PromoItem {
  _id: string;
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  applicablePlans: PlanCode[];
  maxUses: number;
  usedCount: number;
  expiresAt?: string;
  isActive: boolean;
}

export default function AdminPlansPage() {
  const { toast } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [promoModal, setPromoModal] = useState(false);

  const [promoForm, setPromoForm] = useState({
    code: '',
    description: '',
    discountType: 'PERCENT' as 'PERCENT' | 'FIXED',
    discountValue: 15,
    maxUses: 100,
    expiresAt: '',
  });

  const loadAll = useCallback(async () => {
    const [pRes, prRes] = await Promise.all([
      api.get<SubscriptionPlan[]>('/admin/plans'),
      api.get<PromoItem[]>('/admin/promos'),
    ]);
    setPlans(pRes.data);
    setPromos(prRes.data);
  }, []);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  async function savePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPlan) return;
    try {
      await api.patch(`/admin/plans/${editingPlan._id}`, {
        name: editingPlan.name,
        tagline: editingPlan.tagline,
        monthlyPrice: Number(editingPlan.monthlyPrice),
        yearlyPrice: Number(editingPlan.yearlyPrice),
        trialDays: Number(editingPlan.trialDays),
        limits: {
          maxBranches: Number(editingPlan.limits.maxBranches),
          maxUsers: Number(editingPlan.limits.maxUsers),
          maxMedicines: Number(editingPlan.limits.maxMedicines),
          maxMonthlyInvoices: Number(editingPlan.limits.maxMonthlyInvoices),
        },
        features: editingPlan.features,
        isPopular: editingPlan.isPopular,
        isActive: editingPlan.isActive,
      });
      toast(`Updated ${editingPlan.name} plan`);
      setEditingPlan(null);
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to save plan', 'error');
    }
  }

  async function createPromo(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/admin/promos', {
        ...promoForm,
        discountValue: Number(promoForm.discountValue),
        maxUses: Number(promoForm.maxUses),
        expiresAt: promoForm.expiresAt || undefined,
      });
      toast('Promo code created');
      setPromoModal(false);
      setPromoForm({
        code: '',
        description: '',
        discountType: 'PERCENT',
        discountValue: 15,
        maxUses: 100,
        expiresAt: '',
      });
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to create promo', 'error');
    }
  }

  async function deletePromo(id: string) {
    try {
      await api.delete(`/admin/promos/${id}`);
      toast('Promo code deleted');
      loadAll();
    } catch {
      toast('Could not delete promo', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Plans &"
        accent="Promos"
        subtitle="Configure pricing tiers, branch/user quotas, feature flags, and promotional discount codes."
        actions={
          <Button onClick={() => setPromoModal(true)}>
            <Plus className="w-4 h-4" /> New Promo Code
          </Button>
        }
      />

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {plans.map((plan) => (
          <Card
            key={plan._id}
            className={`p-5 flex flex-col justify-between ${
              plan.isPopular ? 'border-2 border-brand' : ''
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <Badge tone={plan.isPopular ? 'brand' : 'neutral'}>{plan.code}</Badge>
                <Button size="sm" variant="ghost" onClick={() => setEditingPlan({ ...plan })}>
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </Button>
              </div>
              <h3 className="font-display font-extrabold text-lg text-ink mt-3">{plan.name}</h3>
              <p className="text-xs text-ink-3 mt-0.5">{plan.tagline}</p>

              <div className="mt-4 pb-4 border-b border-line space-y-1">
                <div className="text-2xl font-display font-extrabold tabular-nums text-ink">
                  {formatBDT(plan.monthlyPrice)}
                  <span className="text-xs font-normal text-ink-3"> /mo</span>
                </div>
                <div className="text-xs text-ink-3 tabular-nums">
                  Yearly: <strong className="text-ink">{formatBDT(plan.yearlyPrice)}</strong> • Trial:{' '}
                  {plan.trialDays}d
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
                <div className="p-2 rounded-lg bg-bg-2">
                  <div className="text-ink-3 text-[10px] uppercase">Branches</div>
                  <div className="font-bold tabular-nums">{plan.limits.maxBranches}</div>
                </div>
                <div className="p-2 rounded-lg bg-bg-2">
                  <div className="text-ink-3 text-[10px] uppercase">Staff Users</div>
                  <div className="font-bold tabular-nums">{plan.limits.maxUsers}</div>
                </div>
                <div className="p-2 rounded-lg bg-bg-2">
                  <div className="text-ink-3 text-[10px] uppercase">Medicines</div>
                  <div className="font-bold tabular-nums">{plan.limits.maxMedicines.toLocaleString()}</div>
                </div>
                <div className="p-2 rounded-lg bg-bg-2">
                  <div className="text-ink-3 text-[10px] uppercase">Invoices/mo</div>
                  <div className="font-bold tabular-nums">{plan.limits.maxMonthlyInvoices.toLocaleString()}</div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-line flex flex-wrap gap-1">
              {Object.entries(plan.features)
                .filter(([, enabled]) => enabled)
                .map(([key]) => (
                  <span
                    key={key}
                    className="px-2 py-0.5 rounded-md bg-tint text-brand text-[10px] font-bold"
                  >
                    {key}
                  </span>
                ))}
            </div>
          </Card>
        ))}
      </div>

      {/* Promo Codes Table */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <Tag className="w-4 h-4 text-brand" />
          <h3 className="font-display font-bold text-base">Active Promotional Codes</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Code</th>
                <th className="py-2.5 px-3">Discount</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Redemptions</th>
                <th className="py-2.5 px-3">Expires</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {promos.map((pr) => (
                <tr key={pr._id}>
                  <td className="py-3 px-3 font-mono font-bold text-brand">{pr.code}</td>
                  <td className="py-3 px-3 font-bold tabular-nums">
                    {pr.discountType === 'PERCENT' ? `${pr.discountValue}%` : formatBDT(pr.discountValue)}
                  </td>
                  <td className="py-3 px-3 text-xs text-ink-2">{pr.description || '—'}</td>
                  <td className="py-3 px-3 text-xs tabular-nums">
                    {pr.usedCount} / {pr.maxUses}
                  </td>
                  <td className="py-3 px-3 text-xs text-ink-3">{formatDate(pr.expiresAt)}</td>
                  <td className="py-3 px-3 text-right">
                    <button
                      onClick={() => deletePromo(pr._id)}
                      className="p-1.5 rounded-lg text-ink-3 hover:text-[var(--danger)]"
                      aria-label="Delete promo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Edit Plan Modal */}
      <Modal
        open={Boolean(editingPlan)}
        onClose={() => setEditingPlan(null)}
        title={`Edit Plan — ${editingPlan?.name || ''}`}
        maxWidth="max-w-2xl"
      >
        {editingPlan && (
          <form onSubmit={savePlan} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Display Name</label>
                <input
                  className="tc-input"
                  value={editingPlan.name}
                  onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Trial Days</label>
                <input
                  type="number"
                  min={0}
                  className="tc-input"
                  value={editingPlan.trialDays}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, trialDays: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Monthly Price (BDT)</label>
                <input
                  type="number"
                  min={0}
                  className="tc-input"
                  value={editingPlan.monthlyPrice}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, monthlyPrice: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Yearly Price (BDT)</label>
                <input
                  type="number"
                  min={0}
                  className="tc-input"
                  value={editingPlan.yearlyPrice}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, yearlyPrice: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Max Branches</label>
                <input
                  type="number"
                  min={1}
                  className="tc-input"
                  value={editingPlan.limits.maxBranches}
                  onChange={(e) =>
                    setEditingPlan({
                      ...editingPlan,
                      limits: { ...editingPlan.limits, maxBranches: Number(e.target.value) },
                    })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Max Staff Users</label>
                <input
                  type="number"
                  min={1}
                  className="tc-input"
                  value={editingPlan.limits.maxUsers}
                  onChange={(e) =>
                    setEditingPlan({
                      ...editingPlan,
                      limits: { ...editingPlan.limits, maxUsers: Number(e.target.value) },
                    })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Max Medicines</label>
                <input
                  type="number"
                  min={10}
                  className="tc-input"
                  value={editingPlan.limits.maxMedicines}
                  onChange={(e) =>
                    setEditingPlan({
                      ...editingPlan,
                      limits: { ...editingPlan.limits, maxMedicines: Number(e.target.value) },
                    })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Max Monthly Invoices</label>
                <input
                  type="number"
                  min={10}
                  className="tc-input"
                  value={editingPlan.limits.maxMonthlyInvoices}
                  onChange={(e) =>
                    setEditingPlan({
                      ...editingPlan,
                      limits: {
                        ...editingPlan.limits,
                        maxMonthlyInvoices: Number(e.target.value),
                      },
                    })
                  }
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-2 mb-2">Feature Access Matrix</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(editingPlan.features).map(([k, val]) => (
                  <label
                    key={k}
                    className="flex items-center gap-2 p-2 rounded-lg border border-line text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(val)}
                      onChange={(e) =>
                        setEditingPlan({
                          ...editingPlan,
                          features: { ...editingPlan.features, [k]: e.target.checked },
                        })
                      }
                      className="accent-[var(--brand)]"
                    />
                    <span className="font-medium">{k}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-line">
              <Button type="button" variant="ghost" onClick={() => setEditingPlan(null)}>
                Cancel
              </Button>
              <Button type="submit">
                <Sparkles className="w-4 h-4" /> Save Plan Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* New Promo Modal */}
      <Modal open={promoModal} onClose={() => setPromoModal(false)} title="Create Promotional Code">
        <form onSubmit={createPromo} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Promo Code *</label>
              <input
                required
                placeholder="EID2026"
                value={promoForm.code}
                onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                className="tc-input font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Discount Type</label>
              <select
                value={promoForm.discountType}
                onChange={(e) =>
                  setPromoForm({ ...promoForm, discountType: e.target.value as 'PERCENT' | 'FIXED' })
                }
                className="tc-input"
              >
                <option value="PERCENT">Percentage (%)</option>
                <option value="FIXED">Fixed Amount (BDT)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Discount Value *</label>
              <input
                type="number"
                required
                min={1}
                value={promoForm.discountValue}
                onChange={(e) =>
                  setPromoForm({ ...promoForm, discountValue: Number(e.target.value) })
                }
                className="tc-input"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Max Redemptions</label>
              <input
                type="number"
                min={1}
                value={promoForm.maxUses}
                onChange={(e) => setPromoForm({ ...promoForm, maxUses: Number(e.target.value) })}
                className="tc-input"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Description</label>
            <input
              value={promoForm.description}
              onChange={(e) => setPromoForm({ ...promoForm, description: e.target.value })}
              placeholder="Seasonal SaaS discount"
              className="tc-input"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Expiry Date (Optional)</label>
            <input
              type="date"
              value={promoForm.expiresAt}
              onChange={(e) => setPromoForm({ ...promoForm, expiresAt: e.target.value })}
              className="tc-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setPromoModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Promo</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
