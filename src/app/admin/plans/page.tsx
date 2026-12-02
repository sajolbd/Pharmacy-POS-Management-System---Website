'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Percent,
  Plus,
  Save,
  Sparkles,
  Tag,
  Trash2,
  Zap,
} from 'lucide-react';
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

const FEATURE_LABELS: Record<string, string> = {
  pos: 'POS Counter & Thermal Print',
  multiBranch: 'Multi-Branch Transfers',
  prescriptions: 'Multi-Medicine Prescriptions',
  loyalty: 'Customer Loyalty Points',
  purchases: 'Purchases & Supplier Ledger',
  accounting: 'Finance & P&L Accounting',
  cashRegister: 'Daily Cash Register Shifts',
  advancedReports: 'Advanced Analytics Reports',
  customRoles: 'Custom Staff RBAC Roles',
  exportPdfExcel: 'PDF & Excel Bulk Export',
  smsNotifications: 'SMS Alerts',
  apiAccess: 'External API Access',
};

export default function AdminPlansPage() {
  const { toast } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [quickPriceId, setQuickPriceId] = useState<string | null>(null);
  const [quickPrices, setQuickPrices] = useState({ monthlyPrice: 0, yearlyPrice: 0 });
  const [savingId, setSavingId] = useState<string | null>(null);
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

  async function saveQuickPrice(plan: SubscriptionPlan) {
    setSavingId(plan._id);
    try {
      await api.patch(`/admin/plans/${plan._id}`, {
        monthlyPrice: Math.max(0, Number(quickPrices.monthlyPrice) || 0),
        yearlyPrice: Math.max(0, Number(quickPrices.yearlyPrice) || 0),
      });
      toast(`Updated ${plan.name} pricing live across the website!`);
      setQuickPriceId(null);
      await loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to update pricing', 'error');
    } finally {
      setSavingId(null);
    }
  }

  async function togglePlanVisibility(plan: SubscriptionPlan) {
    setSavingId(plan._id);
    try {
      await api.patch(`/admin/plans/${plan._id}`, { isActive: !plan.isActive });
      toast(`${plan.name} is now ${!plan.isActive ? 'VISIBLE' : 'HIDDEN'} on website`);
      await loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to update visibility', 'error');
    } finally {
      setSavingId(null);
    }
  }

  async function savePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPlan) return;
    setSavingId(editingPlan._id);
    try {
      await api.patch(`/admin/plans/${editingPlan._id}`, {
        name: editingPlan.name.trim(),
        tagline: editingPlan.tagline.trim(),
        description: editingPlan.description.trim(),
        monthlyPrice: Math.max(0, Number(editingPlan.monthlyPrice) || 0),
        yearlyPrice: Math.max(0, Number(editingPlan.yearlyPrice) || 0),
        trialDays: Math.max(0, Number(editingPlan.trialDays) || 0),
        limits: {
          maxBranches: Number(editingPlan.limits.maxBranches),
          maxUsers: Number(editingPlan.limits.maxUsers),
          maxMedicines: Number(editingPlan.limits.maxMedicines),
          maxMonthlyInvoices: Number(editingPlan.limits.maxMonthlyInvoices),
        },
        features: editingPlan.features,
        isPopular: editingPlan.isPopular,
        isEnterpriseStyle: editingPlan.isEnterpriseStyle,
        isActive: editingPlan.isActive,
      });
      toast(`Updated ${editingPlan.name} plan live across Landing, Signup & Billing!`);
      setEditingPlan(null);
      await loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to save plan', 'error');
    } finally {
      setSavingId(null);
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

  async function togglePromoActive(pr: PromoItem) {
    try {
      await api.patch(`/admin/promos/${pr._id}`, { isActive: !pr.isActive });
      toast(`Promo ${pr.code} ${!pr.isActive ? 'activated' : 'paused'}`);
      loadAll();
    } catch {
      toast('Could not update promo', 'error');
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

  function calcYearlySavingsPct(monthly: number, yearly: number): number {
    if (monthly <= 0 || yearly <= 0) return 0;
    const full = monthly * 12;
    if (yearly >= full) return 0;
    return Math.round(((full - yearly) / full) * 100);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pricing System &"
        accent="Subscription Plans"
        subtitle="Modify monthly/yearly BDT prices, usage limits, feature flags, visibility, and discount promo codes in real time."
        actions={
          <Button onClick={() => setPromoModal(true)}>
            <Plus className="w-4 h-4" /> New Promo Code
          </Button>
        }
      />

      {/* Live Sync Banner */}
      <Card className="p-4 border border-brand/30 bg-brand/5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-ink-2">
          <Zap className="w-4 h-4 text-brand shrink-0" />
          <span>
            <strong className="text-ink">Live Pricing Engine:</strong> Any price, limit, or feature
            modified below instantly updates the public <strong>Landing Page</strong>,{' '}
            <strong>Pharmacy Registration</strong>, <strong>Locked Payment Gate</strong>, and{' '}
            <strong>7-Day Renewal Emails</strong>.
          </span>
        </div>
        <Badge tone="brand">{plans.filter((p) => p.isActive).length} Active Plans</Badge>
      </Card>

      {/* Plan Cards with Inline Quick Price Editor */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {plans.map((plan) => {
          const isQuick = quickPriceId === plan._id;
          const savingsPct = calcYearlySavingsPct(plan.monthlyPrice, plan.yearlyPrice);

          return (
            <Card
              key={plan._id}
              className={`p-5 flex flex-col justify-between ${
                !plan.isActive
                  ? 'opacity-65 border-dashed border-line-2'
                  : plan.isPopular
                    ? 'border-2 border-brand'
                    : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge tone={plan.isPopular ? 'brand' : 'neutral'}>{plan.code}</Badge>
                    {!plan.isActive && <Badge tone="danger">HIDDEN</Badge>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={savingId === plan._id}
                      onClick={() => togglePlanVisibility(plan)}
                      title={plan.isActive ? 'Hide plan on website' : 'Show plan on website'}
                      className="p-1.5 rounded-lg text-ink-3 hover:text-ink hover:bg-bg-2"
                    >
                      {plan.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingPlan({ ...plan, limits: { ...plan.limits }, features: { ...plan.features } })}
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Full Edit
                    </Button>
                  </div>
                </div>

                <h3 className="font-display font-extrabold text-lg text-ink mt-3">{plan.name}</h3>
                <p className="text-xs text-ink-3 mt-0.5">{plan.tagline}</p>

                {/* Price Block or Inline Quick Price Editor */}
                <div className="mt-4 pb-4 border-b border-line">
                  {isQuick ? (
                    <div className="space-y-2.5 bg-bg-2 p-3 rounded-xl border border-brand/40">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">
                          Monthly Price (৳)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={quickPrices.monthlyPrice}
                          onChange={(e) =>
                            setQuickPrices((prev) => ({
                              ...prev,
                              monthlyPrice: Number(e.target.value),
                            }))
                          }
                          className="tc-input py-1.5 text-sm font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10px] font-bold uppercase text-ink-3">
                            Yearly Price (৳)
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setQuickPrices((prev) => ({
                                ...prev,
                                yearlyPrice: Math.round(prev.monthlyPrice * 10),
                              }))
                            }
                            className="text-[10px] font-bold text-brand hover:underline"
                          >
                            Set 10mo (17% off)
                          </button>
                        </div>
                        <input
                          type="number"
                          min={0}
                          value={quickPrices.yearlyPrice}
                          onChange={(e) =>
                            setQuickPrices((prev) => ({
                              ...prev,
                              yearlyPrice: Number(e.target.value),
                            }))
                          }
                          className="tc-input py-1.5 text-sm font-bold tabular-nums"
                        />
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                        <Button
                          size="sm"
                          className="flex-1"
                          disabled={savingId === plan._id}
                          onClick={() => saveQuickPrice(plan)}
                        >
                          <Save className="w-3.5 h-3.5" /> Save
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setQuickPriceId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="text-2xl font-display font-extrabold tabular-nums text-ink">
                          {formatBDT(plan.monthlyPrice)}
                          <span className="text-xs font-normal text-ink-3"> /mo</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickPriceId(plan._id);
                            setQuickPrices({
                              monthlyPrice: plan.monthlyPrice,
                              yearlyPrice: plan.yearlyPrice,
                            });
                          }}
                          className="text-[11px] font-bold text-brand hover:underline"
                        >
                          Change Price
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-3 tabular-nums">
                        <span>
                          Yearly: <strong className="text-ink">{formatBDT(plan.yearlyPrice)}</strong>
                        </span>
                        {savingsPct > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-brand/15 text-brand text-[10px] font-bold">
                            -{savingsPct}%
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
                  <div className="p-2 rounded-lg bg-bg-2">
                    <div className="text-ink-3 text-[10px] uppercase">Branches</div>
                    <div className="font-bold tabular-nums">
                      {plan.limits.maxBranches >= 999 ? 'Unlimited' : plan.limits.maxBranches}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-bg-2">
                    <div className="text-ink-3 text-[10px] uppercase">Staff Users</div>
                    <div className="font-bold tabular-nums">
                      {plan.limits.maxUsers >= 999 ? 'Unlimited' : plan.limits.maxUsers}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-bg-2">
                    <div className="text-ink-3 text-[10px] uppercase">Medicines</div>
                    <div className="font-bold tabular-nums">
                      {plan.limits.maxMedicines.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-bg-2">
                    <div className="text-ink-3 text-[10px] uppercase">Invoices/mo</div>
                    <div className="font-bold tabular-nums">
                      {plan.limits.maxMonthlyInvoices.toLocaleString()}
                    </div>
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
          );
        })}
      </div>

      {/* Promo Codes Table */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-brand" />
            <h3 className="font-display font-bold text-base">Promotional Discount Codes</h3>
          </div>
          <span className="text-xs text-ink-3">Applied automatically during Registration &amp; Renewal</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Code</th>
                <th className="py-2.5 px-3">Discount</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Redemptions</th>
                <th className="py-2.5 px-3">Status</th>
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
                  <td className="py-3 px-3">
                    <Badge tone={pr.isActive ? 'success' : 'neutral'}>
                      {pr.isActive ? 'ACTIVE' : 'PAUSED'}
                    </Badge>
                  </td>
                  <td className="py-3 px-3 text-xs text-ink-3">{formatDate(pr.expiresAt)}</td>
                  <td className="py-3 px-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => togglePromoActive(pr)}>
                        {pr.isActive ? 'Pause' : 'Activate'}
                      </Button>
                      <button
                        onClick={() => deletePromo(pr._id)}
                        className="p-1.5 rounded-lg text-ink-3 hover:text-[var(--danger)]"
                        aria-label="Delete promo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Full Edit Plan Modal */}
      <Modal
        open={Boolean(editingPlan)}
        onClose={() => setEditingPlan(null)}
        title={`Modify Plan Pricing & Features — ${editingPlan?.name || ''}`}
        subtitle="Changes apply immediately across landing page pricing cards, new signups, and renewal calculations."
        maxWidth="max-w-2xl"
      >
        {editingPlan && (
          <form onSubmit={savePlan} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Display Name</label>
                <input
                  required
                  className="tc-input"
                  value={editingPlan.name}
                  onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Short Tagline</label>
                <input
                  className="tc-input"
                  value={editingPlan.tagline}
                  onChange={(e) => setEditingPlan({ ...editingPlan, tagline: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink-2 mb-1">Plan Description</label>
                <input
                  className="tc-input"
                  value={editingPlan.description}
                  onChange={(e) => setEditingPlan({ ...editingPlan, description: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">
                  Monthly Price (BDT ৳)
                </label>
                <input
                  type="number"
                  min={0}
                  className="tc-input font-bold"
                  value={editingPlan.monthlyPrice}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, monthlyPrice: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-ink-2">Yearly Price (BDT ৳)</label>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingPlan({
                        ...editingPlan,
                        yearlyPrice: Math.round(editingPlan.monthlyPrice * 10),
                      })
                    }
                    className="text-[11px] font-bold text-brand hover:underline inline-flex items-center gap-0.5"
                  >
                    <Percent className="w-3 h-3" /> Auto 17% Off (10 mo)
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  className="tc-input font-bold"
                  value={editingPlan.yearlyPrice}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, yearlyPrice: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Trial Days</label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  className="tc-input"
                  value={editingPlan.trialDays}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, trialDays: Number(e.target.value) })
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
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink-2 mb-1">
                  Max Monthly Invoices
                </label>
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

            {/* Display & Visibility Flags */}
            <div className="flex flex-wrap gap-4 p-3 rounded-xl bg-bg-2 border border-line text-xs">
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPlan.isActive}
                  onChange={(e) => setEditingPlan({ ...editingPlan, isActive: e.target.checked })}
                  className="accent-[var(--brand)]"
                />
                Visible on Website
              </label>
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPlan.isPopular}
                  onChange={(e) => setEditingPlan({ ...editingPlan, isPopular: e.target.checked })}
                  className="accent-[var(--brand)]"
                />
                Highlight as Most Popular
              </label>
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPlan.isEnterpriseStyle}
                  onChange={(e) =>
                    setEditingPlan({ ...editingPlan, isEnterpriseStyle: e.target.checked })
                  }
                  className="accent-[var(--brand)]"
                />
                Enterprise Gold Card Style
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink-2 mb-2">Feature Access Matrix</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.entries(editingPlan.features).map(([k, val]) => (
                  <label
                    key={k}
                    className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                      val ? 'border-brand/40 bg-brand/5 text-ink' : 'border-line text-ink-3'
                    }`}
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
                    <span className="font-semibold">{FEATURE_LABELS[k] || k}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-line">
              <Button type="button" variant="ghost" onClick={() => setEditingPlan(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingId === editingPlan._id}>
                <Check className="w-4 h-4" />
                {savingId === editingPlan._id ? 'Saving...' : 'Save Plan Changes'}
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
            <Button type="submit">
              <Sparkles className="w-4 h-4" /> Create Promo
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
