'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Send,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Badge, BrandLogo, Button, Card } from '@/components/ui/Primitives';
import { SiteCreditFooter } from '@/components/layout/SiteCreditFooter';
import { api, ApiClientError } from '@/lib/api';
import { formatBDT, formatDate, formatDateTime } from '@/lib/format';
import { BillingCycle, PlanCode, SubscriptionPlan } from '@/types';

export function TenantAccessGate() {
  const { session, refreshSession, logout, theme, toggleTheme, toast } = useAuth();
  const router = useRouter();

  const tenant = session?.tenant;
  const sub = session?.subscription;
  const latestPayment = session?.latestPayment;
  const instructions = session?.paymentInstructions;

  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [form, setForm] = useState({
    planCode: (tenant?.activePlanCode || 'BASIC') as PlanCode,
    billingCycle: (sub?.billingCycle || 'MONTHLY') as BillingCycle,
    gateway: (latestPayment?.gateway || 'BKASH') as 'BKASH' | 'NAGAD' | 'SSLCOMMERZ' | 'MANUAL',
    payerAccount: latestPayment?.payerAccount || tenant?.profile.phone || '',
    gatewayTransactionId: '',
    promoCode: '',
    notes: '',
  });

  useEffect(() => {
    api
      .get<SubscriptionPlan[]>('/auth/plans')
      .then((res) => {
        if (Array.isArray(res.data)) setPlans(res.data);
      })
      .catch(() => {});
  }, []);

  if (!tenant) return null;

  const isSuspended = tenant.status === 'SUSPENDED';
  const isPastDue = tenant.status === 'PAST_DUE';
  const isPending = tenant.status === 'PENDING_APPROVAL';
  const paymentRejected = latestPayment?.status === 'FAILED';
  const paymentSubmitted =
    latestPayment?.status === 'PENDING' && Boolean(latestPayment?.gatewayTransactionId);

  const bkashNumber = instructions?.bkashNumber || '01700-112233';
  const nagadNumber = instructions?.nagadNumber || '01800-445566';

  async function handleRefreshStatus() {
    setChecking(true);
    try {
      const updated = await refreshSession();
      if (updated?.tenant?.status === 'ACTIVE' || updated?.tenant?.status === 'TRIAL') {
        toast('Account approved and activated! Welcome to PharmaCookies.');
      } else {
        toast('Still waiting for Super Admin verification.', 'info');
      }
    } finally {
      setChecking(false);
    }
  }

  async function handleSubmitProof(e: React.FormEvent) {
    e.preventDefault();
    if (!form.payerAccount.trim() || !form.gatewayTransactionId.trim()) {
      toast('Please enter both your sender number and Transaction ID (TrxID).', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/tenant/subscription/submit-payment', {
        planCode: form.planCode,
        billingCycle: form.billingCycle,
        gateway: form.gateway,
        payerAccount: form.payerAccount.trim(),
        gatewayTransactionId: form.gatewayTransactionId.trim(),
        promoCode: form.promoCode.trim() || undefined,
        notes: form.notes.trim() || undefined,
      });
      toast('Payment proof submitted! Super Admin has been notified.');
      setForm((prev) => ({ ...prev, gatewayTransactionId: '', notes: '' }));
      await refreshSession();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to submit payment proof', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function copyNum(label: string, num: string) {
    try {
      await navigator.clipboard.writeText(num);
      toast(`${label} number copied`);
    } catch {
      toast(`${label}: ${num}`, 'info');
    }
  }

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col">
      {/* Top Bar */}
      <header className="h-16 border-b border-line bg-surface/80 backdrop-blur px-4 sm:px-8 flex items-center justify-between">
        <BrandLogo subtitle={tenant.tenantCode} />
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={handleRefreshStatus} disabled={checking}>
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking...' : 'Refresh Status'}
          </Button>
          <button
            onClick={toggleTheme}
            className="w-9 h-9 rounded-full border border-line-2 bg-bg flex items-center justify-center text-ink-2 hover:text-brand"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              await logout();
              router.replace('/login');
            }}
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </Button>
        </div>
      </header>

      {/* Main Locked Gate Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-6">
        {/* Hero Status Banner */}
        <Card className="p-6 sm:p-7 border-2 border-amber-500/40 bg-surface">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  isSuspended
                    ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                    : isPastDue
                      ? 'bg-orange-500/15 text-orange-400'
                      : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                {isSuspended ? (
                  <ShieldAlert className="w-6 h-6" />
                ) : isPastDue ? (
                  <AlertTriangle className="w-6 h-6" />
                ) : (
                  <Lock className="w-6 h-6" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={isSuspended ? 'danger' : 'warning'}>{tenant.status}</Badge>
                  <Badge tone="brand">
                    {tenant.activePlanCode} ({sub?.billingCycle || 'MONTHLY'})
                  </Badge>
                </div>
                <h1 className="text-xl sm:text-2xl font-display font-extrabold text-ink mt-2">
                  {isSuspended
                    ? 'Pharmacy Workspace Suspended'
                    : isPastDue
                      ? 'Subscription Payment Overdue — Workspace Locked'
                      : 'Pending Super Admin Verification & Payment Approval'}
                </h1>
                <p className="text-sm text-ink-3 mt-1 max-w-2xl">
                  {isSuspended
                    ? 'Your pharmacy access has been paused by the platform Super Admin. Please contact support to resolve this.'
                    : isPastDue
                      ? `Your ${tenant.activePlanCode} billing period ended on ${formatDate(sub?.currentPeriodEnd)}. Submit your renewal payment below to immediately reactivate POS & Inventory.`
                      : `Your registration for "${tenant.name}" is received. POS Billing, Medicines, Purchases & Reports remain locked until Super Admin verifies your subscription payment and approves your pharmacy.`}
                </p>
              </div>
            </div>
          </div>

          {/* Current Invoice / TrxID Status Strip */}
          {latestPayment && (
            <div className="mt-5 pt-5 border-t border-line grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-bg-2 border border-line">
                <div className="text-ink-3">Invoice Number</div>
                <div className="font-mono font-bold text-ink mt-0.5">
                  {latestPayment.invoiceNumber}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-bg-2 border border-line">
                <div className="text-ink-3">Payable Amount</div>
                <div className="font-display font-extrabold text-base text-brand tabular-nums mt-0.5">
                  {formatBDT(latestPayment.amount)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-bg-2 border border-line">
                <div className="text-ink-3">Submitted TrxID</div>
                <div className="font-mono font-bold text-ink mt-0.5 truncate">
                  {latestPayment.gatewayTransactionId || 'Not submitted yet'}
                </div>
                <div className="text-[11px] text-ink-3">{latestPayment.gateway}</div>
              </div>
              <div className="p-3 rounded-xl bg-bg-2 border border-line">
                <div className="text-ink-3">Verification Status</div>
                <div className="mt-1">
                  <Badge
                    tone={
                      latestPayment.status === 'COMPLETED'
                        ? 'success'
                        : latestPayment.status === 'FAILED'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {latestPayment.status}
                  </Badge>
                </div>
              </div>
            </div>
          )}

          {/* Rejection Alert */}
          {paymentRejected && (
            <div className="mt-4 p-3.5 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/40 text-xs text-[var(--danger)] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Previous Payment Proof Could Not Be Verified</div>
                <div className="mt-0.5">{latestPayment?.notes || 'Please resubmit a valid Transaction ID below.'}</div>
              </div>
            </div>
          )}

          {/* Waiting Confirmation Banner */}
          {paymentSubmitted && isPending && (
            <div className="mt-4 p-3.5 rounded-xl bg-brand/10 border border-brand/30 text-xs text-ink flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-brand shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-brand">
                  Payment proof received — awaiting Super Admin approval
                </div>
                <div className="text-ink-3 mt-0.5">
                  Submitted on {formatDateTime(latestPayment?.createdAt)} ({latestPayment?.gateway} •{' '}
                  <span className="font-mono">{latestPayment?.gatewayTransactionId}</span>). You will
                  receive an email as soon as your workspace is unlocked, or click{' '}
                  <strong>Refresh Status</strong> above.
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Payment Instructions + Submit/Resubmit Form */}
        {!isSuspended && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Merchant Payment Numbers */}
            <Card className="lg:col-span-5 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-brand" />
                <h2 className="font-display font-bold text-base">Official Payment Accounts</h2>
              </div>
              <p className="text-xs text-ink-3">
                Send your subscription amount via bKash or Nagad, then enter the sender number and
                Transaction ID (TrxID) on the right for Super Admin verification.
              </p>

              <div className="space-y-2.5">
                <div className="p-3.5 rounded-xl bg-bg-2 border border-line flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-extrabold text-[#E2136E] uppercase">
                      bKash Merchant / Send Money
                    </div>
                    <div className="font-mono text-base font-bold text-ink mt-0.5">
                      {bkashNumber}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => copyNum('bKash', bkashNumber)}
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </Button>
                </div>

                <div className="p-3.5 rounded-xl bg-bg-2 border border-line flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-extrabold text-[#EC1C24] uppercase">
                      Nagad Merchant / Send Money
                    </div>
                    <div className="font-mono text-base font-bold text-ink mt-0.5">
                      {nagadNumber}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => copyNum('Nagad', nagadNumber)}
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </Button>
                </div>
              </div>

              <div className="pt-3 border-t border-line space-y-1.5 text-xs text-ink-3">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand shrink-0" />
                  Support: {instructions?.supportPhone || '+880 1700-000000'}
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand shrink-0" />
                  Billing Email: {instructions?.supportEmail || 'support@pharmacookies.com'}
                </div>
              </div>
            </Card>

            {/* Submit / Update Payment Proof Form */}
            <Card className="lg:col-span-7 p-5">
              <h2 className="font-display font-bold text-base">
                {paymentSubmitted ? 'Update Payment Proof' : 'Submit Payment Proof (TrxID)'}
              </h2>
              <p className="text-xs text-ink-3 mt-0.5">
                Super Admin reviews your TrxID and unlocks all pharmacy services immediately.
              </p>

              <form onSubmit={handleSubmitProof} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-4">
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">Plan</label>
                  <select
                    value={form.planCode}
                    onChange={(e) => setForm({ ...form, planCode: e.target.value as PlanCode })}
                    className="tc-input text-xs"
                  >
                    {plans.length > 0 ? (
                      plans.map((p) => {
                        const amt = form.billingCycle === 'YEARLY' ? p.yearlyPrice : p.monthlyPrice;
                        return (
                          <option key={p.code} value={p.code}>
                            {p.name} ({formatBDT(amt)}/{form.billingCycle === 'YEARLY' ? 'yr' : 'mo'})
                          </option>
                        );
                      })
                    ) : (
                      <>
                        <option value="FREE">Free Starter (৳0)</option>
                        <option value="BASIC">Basic Pharmacy</option>
                        <option value="PROFESSIONAL">Professional</option>
                        <option value="ENTERPRISE">Enterprise Chain</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">Billing Cycle</label>
                  <select
                    value={form.billingCycle}
                    onChange={(e) =>
                      setForm({ ...form, billingCycle: e.target.value as BillingCycle })
                    }
                    className="tc-input text-xs"
                  >
                    <option value="MONTHLY">Monthly (30 Days)</option>
                    <option value="YEARLY">Yearly (365 Days — Save 17%)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">Payment Method</label>
                  <select
                    value={form.gateway}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        gateway: e.target.value as 'BKASH' | 'NAGAD' | 'SSLCOMMERZ' | 'MANUAL',
                      })
                    }
                    className="tc-input text-xs"
                  >
                    <option value="BKASH">bKash</option>
                    <option value="NAGAD">Nagad</option>
                    <option value="SSLCOMMERZ">SSLCommerz / Card</option>
                    <option value="MANUAL">Bank Transfer / Manual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">
                    Sender Number / Account *
                  </label>
                  <input
                    required
                    value={form.payerAccount}
                    onChange={(e) => setForm({ ...form, payerAccount: e.target.value })}
                    placeholder="017XX-XXXXXX"
                    className="tc-input text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">
                    Transaction ID (TrxID) *
                  </label>
                  <input
                    required
                    value={form.gatewayTransactionId}
                    onChange={(e) => setForm({ ...form, gatewayTransactionId: e.target.value })}
                    placeholder="e.g. BKX99281A"
                    className="tc-input font-mono text-xs uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">
                    Promo Code (Optional)
                  </label>
                  <input
                    value={form.promoCode}
                    onChange={(e) => setForm({ ...form, promoCode: e.target.value.toUpperCase() })}
                    placeholder="LAUNCH20"
                    className="tc-input font-mono text-xs uppercase"
                  />
                </div>

                <div className="sm:col-span-2 pt-1">
                  <Button type="submit" disabled={submitting} className="w-full">
                    <Send className="w-4 h-4" />
                    {submitting ? 'Submitting to Super Admin...' : 'Submit Payment Proof for Approval'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </main>
      <SiteCreditFooter compact />
    </div>
  );
}
