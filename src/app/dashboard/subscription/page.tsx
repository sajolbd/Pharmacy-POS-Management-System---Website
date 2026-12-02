'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, CreditCard, ShieldCheck, Sparkles, Tag, XCircle } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate, generateIdempotencyKey } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader } from '@/components/ui/Primitives';
import { BillingCycle, PlanCode, SubscriptionPlan } from '@/types';

interface SubPayload {
  currentSubscription: {
    _id: string;
    planCode: PlanCode;
    billingCycle: BillingCycle;
    status: string;
    currentPeriodEnd: string;
    autoRenew: boolean;
    finalAmount: number;
  } | null;
  effectivePlan: {
    planCode: PlanCode;
    planName: string;
    limits: {
      maxBranches: number;
      maxUsers: number;
      maxMedicines: number;
      maxMonthlyInvoices: number;
    };
  };
  usage: {
    branches: number;
    users: number;
    medicines: number;
    monthlyInvoices: number;
  };
  plans: SubscriptionPlan[];
  payments: Array<{
    _id: string;
    invoiceNumber: string;
    planCode: string;
    billingCycle: string;
    gateway: string;
    gatewayTransactionId?: string;
    amount: number;
    discountAmount: number;
    status: string;
    paidAt?: string;
  }>;
}

export default function TenantSubscriptionPage() {
  const { session, refreshSession, toast } = useAuth();
  const [data, setData] = useState<SubPayload | null>(null);
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY');
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [payMode, setPayMode] = useState<'PROOF' | 'INSTANT'>('PROOF');
  const [gateway, setGateway] = useState<'BKASH' | 'NAGAD' | 'SSLCOMMERZ' | 'MANUAL'>('BKASH');
  const [payerAccount, setPayerAccount] = useState('');
  const [trxId, setTrxId] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [preview, setPreview] = useState<{
    basePrice: number;
    discountAmount: number;
    finalAmount: number;
    appliedPromo?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const res = await api.get<SubPayload>('/tenant/subscription');
    setData(res.data);
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function checkPromo(plan: SubscriptionPlan, code: string) {
    try {
      const res = await api.post<{
        basePrice: number;
        discountAmount: number;
        finalAmount: number;
        appliedPromo?: string;
      }>('/tenant/subscription/preview', {
        planCode: plan.code,
        billingCycle: cycle,
        promoCode: code || undefined,
      });
      setPreview(res.data);
      if (code && res.data.appliedPromo) toast(`Promo ${res.data.appliedPromo} applied!`);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Invalid promo code', 'error');
    }
  }

  async function processCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlan) return;
    setSubmitting(true);
    try {
      if (payMode === 'PROOF' && (preview?.finalAmount ?? 0) > 0) {
        if (!payerAccount.trim() || !trxId.trim()) {
          toast('Please enter your sender phone/account and Transaction ID (TrxID).', 'error');
          setSubmitting(false);
          return;
        }
        await api.post('/tenant/subscription/submit-payment', {
          planCode: selectedPlan.code,
          billingCycle: cycle,
          gateway,
          payerAccount: payerAccount.trim(),
          gatewayTransactionId: trxId.trim(),
          promoCode: promoCode || undefined,
        });
        toast('Payment proof submitted! Super Admin will verify and extend your subscription.');
      } else {
        await api.post('/tenant/subscription/checkout', {
          planCode: selectedPlan.code,
          billingCycle: cycle,
          gateway,
          payerAccount,
          gatewayTransactionId: trxId.trim() || undefined,
          promoCode: promoCode || undefined,
          idempotencyKey: generateIdempotencyKey('SUB'),
        });
        toast(`Subscribed to ${selectedPlan.name} via ${gateway}!`);
      }
      setSelectedPlan(null);
      setPromoCode('');
      setTrxId('');
      setPreview(null);
      await Promise.all([load(), refreshSession()]);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Payment failed', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function cancelRenewal() {
    try {
      await api.post('/tenant/subscription/cancel', { reason: 'Owner disabled auto-renewal' });
      toast('Auto-renewal disabled');
      load();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Could not cancel', 'error');
    }
  }

  if (!data) return <div className="text-sm text-ink-3">Loading subscription & billing...</div>;

  const usageMeters = [
    { label: 'Branches', used: data.usage.branches, max: data.effectivePlan.limits.maxBranches },
    { label: 'Staff Users', used: data.usage.users, max: data.effectivePlan.limits.maxUsers },
    { label: 'Medicines', used: data.usage.medicines, max: data.effectivePlan.limits.maxMedicines },
    {
      label: 'Monthly Invoices',
      used: data.usage.monthlyInvoices,
      max: data.effectivePlan.limits.maxMonthlyInvoices,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription &"
        accent="Billing"
        subtitle="Manage your SaaS plan, monitor live usage limits, and pay via bKash, Nagad, or SSLCommerz."
      />

      {/* Current Plan & Live Usage Quotas */}
      <Card className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-line">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone="brand">{data.effectivePlan.planName}</Badge>
              <Badge tone={data.currentSubscription?.status === 'ACTIVE' ? 'success' : 'warning'}>
                {data.currentSubscription?.status || 'ACTIVE'}
              </Badge>
            </div>
            <p className="text-xs text-ink-3 mt-2">
              Billing Cycle: <strong className="text-ink">{data.currentSubscription?.billingCycle || 'MONTHLY'}</strong>{' '}
              • Current period ends:{' '}
              <strong className="text-ink">{formatDate(data.currentSubscription?.currentPeriodEnd)}</strong>{' '}
              • Auto-renew:{' '}
              <strong className="text-ink">{data.currentSubscription?.autoRenew ? 'On' : 'Off'}</strong>
            </p>
          </div>
          {data.currentSubscription?.autoRenew && data.effectivePlan.planCode !== 'FREE' && (
            <Button variant="ghost" size="sm" onClick={cancelRenewal}>
              <XCircle className="w-4 h-4 text-[var(--danger)]" /> Cancel Auto-Renew
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          {usageMeters.map((m) => {
            const pct = Math.min(100, Math.round((m.used / Math.max(1, m.max)) * 100));
            return (
              <div key={m.label} className="p-3.5 rounded-xl bg-bg-2 border border-line">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-ink-2">{m.label}</span>
                  <span className="font-mono font-bold tabular-nums text-ink">
                    {m.used} / {m.max >= 999 ? '∞' : m.max.toLocaleString()}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-line overflow-hidden">
                  <div
                    className={`h-full rounded-full ${pct > 85 ? 'bg-[var(--orange)]' : 'bg-brand'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Upgrade / Downgrade Plan Grid */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-xl font-display font-extrabold">Available Plans</h2>
          <div className="inline-flex p-1 rounded-full bg-surface border border-line-2">
            <button
              onClick={() => setCycle('MONTHLY')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold ${
                cycle === 'MONTHLY' ? 'bg-brand text-brand-on' : 'text-ink-2'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setCycle('YEARLY')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold ${
                cycle === 'YEARLY' ? 'bg-brand text-brand-on' : 'text-ink-2'
              }`}
            >
              Yearly (Save 17%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {data.plans.map((plan) => {
            const isCurrent = plan.code === data.effectivePlan.planCode;
            const price = cycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice;
            return (
              <div
                key={plan._id}
                className={`p-5 rounded-[20px] flex flex-col justify-between ${
                  plan.isEnterpriseStyle
                    ? 'tc-plan-dark'
                    : plan.isPopular
                      ? 'tc-card border-2 border-brand'
                      : 'tc-card'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-display font-extrabold text-lg ${
                        plan.isEnterpriseStyle ? 'text-[#EFF6F1]' : 'text-ink'
                      }`}
                    >
                      {plan.name}
                    </span>
                    {isCurrent && <Badge tone="brand">CURRENT</Badge>}
                  </div>
                  <div
                    className={`text-3xl font-display font-extrabold tabular-nums mt-3 ${
                      plan.isEnterpriseStyle ? 'text-[#FFC21A]' : 'text-ink'
                    }`}
                  >
                    {formatBDT(price)}
                    <span className="text-xs font-normal opacity-70">
                      /{cycle === 'YEARLY' ? 'yr' : 'mo'}
                    </span>
                  </div>
                  <ul
                    className={`mt-4 space-y-1.5 text-xs ${
                      plan.isEnterpriseStyle ? 'text-[#C1CFC6]' : 'text-ink-2'
                    }`}
                  >
                    <li className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-brand" /> {plan.limits.maxBranches >= 999 ? 'Unlimited' : plan.limits.maxBranches} Branches
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-brand" /> {plan.limits.maxUsers >= 999 ? 'Unlimited' : plan.limits.maxUsers} Staff Users
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-brand" /> {plan.limits.maxMedicines.toLocaleString()} Medicines
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-brand" />{' '}
                      {plan.features.customRoles ? 'Custom Roles & PDF/Excel' : 'Core POS & FEFO'}
                    </li>
                  </ul>
                </div>

                <Button
                  variant={plan.isEnterpriseStyle ? 'gold' : plan.isPopular ? 'brand' : 'ghost'}
                  className="w-full mt-5"
                  onClick={() => {
                    setSelectedPlan(plan);
                    setPreview({
                      basePrice: price,
                      discountAmount: 0,
                      finalAmount: price,
                    });
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" />{' '}
                  {isCurrent ? 'Renew Plan' : `Switch to ${plan.name}`}
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Billing & Payment History */}
      <Card className="p-5">
        <h3 className="font-display font-bold text-base mb-4">Billing History & Invoices</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Invoice</th>
                <th className="py-2.5 px-3">Plan</th>
                <th className="py-2.5 px-3">Gateway</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.payments.map((p) => (
                <tr key={p._id}>
                  <td className="py-3 px-3 font-mono text-xs font-bold">{p.invoiceNumber}</td>
                  <td className="py-3 px-3 text-xs">
                    {p.planCode} ({p.billingCycle})
                  </td>
                  <td className="py-3 px-3">
                    <Badge
                      tone={
                        p.gateway === 'BKASH'
                          ? 'bkash'
                          : p.gateway === 'NAGAD'
                            ? 'nagad'
                            : 'info'
                      }
                    >
                      {p.gateway}
                    </Badge>
                  </td>
                  <td className="py-3 px-3 text-right font-bold tabular-nums">
                    {formatBDT(p.amount)}
                  </td>
                  <td className="py-3 px-3 text-xs text-ink-3">{formatDate(p.paidAt)}</td>
                  <td className="py-3 px-3">
                    <Badge tone={p.status === 'COMPLETED' ? 'success' : 'warning'}>{p.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Gateway Checkout Modal */}
      <Modal
        open={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        title={`Renew / Switch to ${selectedPlan?.name || ''} (${cycle})`}
        subtitle="Submit your bKash/Nagad TrxID for Super Admin verification or run instant gateway checkout."
      >
        {selectedPlan && (
          <form onSubmit={processCheckout} className="space-y-4">
            {(preview?.finalAmount ?? 0) > 0 && (
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-bg-2 border border-line">
                <button
                  type="button"
                  onClick={() => setPayMode('PROOF')}
                  className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                    payMode === 'PROOF' ? 'bg-brand text-brand-on' : 'text-ink-3'
                  }`}
                >
                  Manual bKash/Nagad TrxID
                </button>
                <button
                  type="button"
                  onClick={() => setPayMode('INSTANT')}
                  className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                    payMode === 'INSTANT' ? 'bg-brand text-brand-on' : 'text-ink-3'
                  }`}
                >
                  Instant Checkout
                </button>
              </div>
            )}

            {payMode === 'PROOF' && (preview?.finalAmount ?? 0) > 0 && (
              <div className="p-3 rounded-xl bg-bg-2 border border-line text-xs space-y-1">
                <div className="font-bold text-ink">Official Payment Merchant Numbers:</div>
                <div className="text-ink-2">
                  <strong className="text-[#E2136E]">bKash:</strong>{' '}
                  <span className="font-mono font-bold">
                    {session?.paymentInstructions?.bkashNumber || '01700-112233'}
                  </span>{' '}
                  &nbsp;•&nbsp; <strong className="text-[#EC1C24]">Nagad:</strong>{' '}
                  <span className="font-mono font-bold">
                    {session?.paymentInstructions?.nagadNumber || '01800-445566'}
                  </span>
                </div>
              </div>
            )}

            {/* Gateway Selector */}
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-2">Select Payment Gateway</label>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'BKASH', label: 'bKash', color: 'border-[#E2136E] bg-[#E2136E]/10 text-[var(--pay-bkash)]' },
                    { id: 'NAGAD', label: 'Nagad', color: 'border-[#EC1C24] bg-[#EC1C24]/10 text-[var(--pay-nagad)]' },
                    { id: 'SSLCOMMERZ', label: 'SSLCommerz', color: 'border-sky-500 bg-sky-500/10 text-sky-500' },
                    { id: 'MANUAL', label: 'Bank', color: 'border-brand bg-brand/10 text-brand' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGateway(g.id)}
                    className={`p-2.5 rounded-xl border-2 text-xs font-extrabold transition-all ${
                      gateway === g.id ? g.color : 'border-line bg-bg text-ink-2'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 mx-auto mb-1" />
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">
                  {gateway === 'SSLCOMMERZ' ? 'Card / Billing Phone' : `${gateway} Sender Number`}
                </label>
                <input
                  required={payMode === 'PROOF' && (preview?.finalAmount ?? 0) > 0}
                  value={payerAccount}
                  onChange={(e) => setPayerAccount(e.target.value)}
                  placeholder="017XX-XXXXXX"
                  className="tc-input"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">
                  Transaction ID (TrxID){payMode === 'PROOF' ? ' *' : ' (Optional)'}
                </label>
                <input
                  required={payMode === 'PROOF' && (preview?.finalAmount ?? 0) > 0}
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="e.g. BKX92847A"
                  className="tc-input font-mono uppercase"
                />
              </div>
            </div>

            {/* Promo Code */}
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Promotional Code (Try LAUNCH20 or PHARMA500)
              </label>
              <div className="flex gap-2">
                <input
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="LAUNCH20"
                  className="tc-input font-mono uppercase"
                />
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => checkPromo(selectedPlan, promoCode)}
                >
                  <Tag className="w-3.5 h-3.5" /> Apply
                </Button>
              </div>
            </div>

            {/* Price Summary */}
            <div className="p-4 rounded-xl bg-bg-2 border border-line space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-3">Plan Price</span>
                <span className="font-bold tabular-nums">{formatBDT(preview?.basePrice)}</span>
              </div>
              {(preview?.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between text-brand">
                  <span>Promo Discount</span>
                  <span className="font-bold tabular-nums">-{formatBDT(preview?.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold pt-2 border-t border-line">
                <span>Total Payable</span>
                <span className="text-brand tabular-nums">{formatBDT(preview?.finalAmount)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-ink-3 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-brand" />{' '}
                {payMode === 'PROOF' ? 'Verified by Super Admin' : 'Encrypted idempotent checkout'}
              </span>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? 'Processing...'
                  : payMode === 'PROOF' && (preview?.finalAmount ?? 0) > 0
                    ? `Submit ${formatBDT(preview?.finalAmount)} Proof`
                    : `Pay ${formatBDT(preview?.finalAmount)}`}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
