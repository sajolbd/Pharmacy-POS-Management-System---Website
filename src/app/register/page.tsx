'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  MailCheck,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Badge, BrandLogo, Button, Card } from '@/components/ui/Primitives';
import { SiteCreditFooter } from '@/components/layout/SiteCreditFooter';
import { api, ApiClientError } from '@/lib/api';
import { formatBDT } from '@/lib/format';
import { BillingCycle, PlanCode, SubscriptionPlan } from '@/types';

interface PaymentConfig {
  requireAdminApproval: boolean;
  bkashEnabled: boolean;
  bkashNumber: string;
  nagadEnabled: boolean;
  nagadNumber: string;
  sslcommerzEnabled: boolean;
  supportPhone?: string;
  supportEmail?: string;
}

const FALLBACK_PRICES: Record<PlanCode, { name: string; monthly: number; yearly: number }> = {
  FREE: { name: 'Free Starter', monthly: 0, yearly: 0 },
  BASIC: { name: 'Basic Pharmacy', monthly: 1490, yearly: 14900 },
  PROFESSIONAL: { name: 'Professional', monthly: 3490, yearly: 34900 },
  ENTERPRISE: { name: 'Enterprise Chain', monthly: 7990, yearly: 79900 },
};

function RegisterFormInner() {
  const params = useSearchParams();
  const { register, toast } = useAuth();
  const router = useRouter();

  const initialPlan = (params.get('plan') as PlanCode) || 'BASIC';
  const initialCycle = (params.get('cycle') as BillingCycle) || 'MONTHLY';

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [payConfig, setPayConfig] = useState<PaymentConfig>({
    requireAdminApproval: true,
    bkashEnabled: true,
    bkashNumber: '01700-112233',
    nagadEnabled: true,
    nagadNumber: '01800-445566',
    sslcommerzEnabled: true,
  });

  const [form, setForm] = useState({
    pharmacyName: '',
    ownerName: '',
    email: '',
    phone: '',
    password: '',
    address: '',
    customSubdomain: '',
    planCode: initialPlan,
    billingCycle: initialCycle,
  });

  const [payNow, setPayNow] = useState(true);
  const [payment, setPayment] = useState({
    gateway: 'BKASH' as 'BKASH' | 'NAGAD' | 'SSLCOMMERZ' | 'MANUAL',
    payerAccount: '',
    transactionId: '',
    promoCode: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get<SubscriptionPlan[]>('/auth/plans').catch(() => null),
      api.get<PaymentConfig>('/auth/payment-config').catch(() => null),
    ]).then(([plansRes, cfgRes]) => {
      if (plansRes?.data?.length) setPlans(plansRes.data);
      if (cfgRes?.data) setPayConfig(cfgRes.data);
    });
  }, []);

  const selectedPlanInfo = useMemo(() => {
    const matched = plans.find((p) => p.code === form.planCode);
    if (matched) {
      return {
        name: matched.name,
        amount: form.billingCycle === 'YEARLY' ? matched.yearlyPrice : matched.monthlyPrice,
        monthly: matched.monthlyPrice,
        yearly: matched.yearlyPrice,
      };
    }
    const fb = FALLBACK_PRICES[form.planCode] || FALLBACK_PRICES.BASIC;
    return {
      name: fb.name,
      amount: form.billingCycle === 'YEARLY' ? fb.yearly : fb.monthly,
      monthly: fb.monthly,
      yearly: fb.yearly,
    };
  }, [plans, form.planCode, form.billingCycle]);

  const isPaidPlan = selectedPlanInfo.amount > 0;

  async function copyNumber(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast(`${label} number copied: ${value}`);
    } catch {
      toast(`${label}: ${value}`, 'info');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (isPaidPlan && payNow && (!payment.payerAccount.trim() || !payment.transactionId.trim())) {
      setError('Please enter your sender phone/account and Transaction ID (TrxID), or select "Pay After Registration".');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        ...form,
        ...(payNow && isPaidPlan
          ? {
              payment: {
                gateway: payment.gateway,
                payerAccount: payment.payerAccount.trim(),
                transactionId: payment.transactionId.trim(),
                promoCode: payment.promoCode.trim() || undefined,
              },
            }
          : {
              payment: {
                gateway: payment.gateway,
                promoCode: payment.promoCode.trim() || undefined,
              },
            }),
      };

      const session = await register(payload);
      if (session.tenant?.status === 'PENDING_APPROVAL') {
        toast('Registration submitted! Waiting for Super Admin payment verification.');
        router.push('/dashboard');
      } else {
        toast('Pharmacy workspace created! Complete your 4-step setup.');
        router.push('/onboarding');
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl space-y-4">
        <div className="flex items-center justify-between">
          <Link href="/">
            <BrandLogo subtitle="Pharmacy SaaS Onboarding" />
          </Link>
          <Link href="/login" className="text-xs font-bold text-brand hover:underline">
            Already registered? Sign In
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Pharmacy & Owner Details */}
          <Card className="lg:col-span-7 p-6 sm:p-7">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">
              Register your pharmacy on{' '}
              <span className="tc-serif-accent text-3xl sm:text-4xl">PharmaCookies</span>
            </h1>
            <p className="text-xs sm:text-sm text-ink-3 mt-1">
              Submit your pharmacy info and subscription payment proof. Once Super Admin verifies your
              payment, your full POS &amp; Bangladesh medicine catalog unlocks automatically.
            </p>

            {error && (
              <div className="mt-4 p-3 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/40 text-xs font-semibold text-[var(--danger)]">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink-2 mb-1">
                  Pharmacy / Store Name *
                </label>
                <input
                  required
                  value={form.pharmacyName}
                  onChange={(e) => setForm({ ...form, pharmacyName: e.target.value })}
                  placeholder="e.g. Aroggo Care Pharmacy Ltd."
                  className="tc-input"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Owner Full Name *</label>
                <input
                  required
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  placeholder="e.g. Dr. Kamrul Hasan"
                  className="tc-input"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Phone Number *</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => {
                    const v = e.target.value;
                    setForm({ ...form, phone: v });
                    if (!payment.payerAccount) {
                      setPayment((prev) => ({ ...prev, payerAccount: v }));
                    }
                  }}
                  placeholder="017XX-XXXXXX"
                  className="tc-input"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Work Email *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="owner@mypharmacy.com"
                  className="tc-input"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min 6 characters"
                  className="tc-input"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink-2 mb-1">Pharmacy Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="House, Road, Area, City"
                  className="tc-input"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink-2 mb-1">
                  Custom Subdomain (Optional)
                </label>
                <div className="flex items-center">
                  <input
                    value={form.customSubdomain}
                    onChange={(e) => setForm({ ...form, customSubdomain: e.target.value })}
                    placeholder="aroggo"
                    className="tc-input rounded-r-none"
                  />
                  <span className="px-3 py-2.5 text-xs font-mono bg-bg-2 border border-l-0 border-line-2 rounded-r-xl text-ink-3">
                    .pharmacookies.com
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-line grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] text-ink-3">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-brand shrink-0" />
                22 BD Pharma Companies Preloaded
              </div>
              <div className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-brand shrink-0" />
                Isolated Multi-Branch Database
              </div>
              <div className="flex items-center gap-1.5">
                <MailCheck className="w-3.5 h-3.5 text-brand shrink-0" />
                Auto 7-Day Renewal Email Alerts
              </div>
            </div>
          </Card>

          {/* Right: Plan & Payment Proof Panel */}
          <Card className="lg:col-span-5 p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-brand inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Plan &amp; Payment
                </span>
                <Badge tone={payConfig.requireAdminApproval ? 'warning' : 'success'}>
                  {payConfig.requireAdminApproval ? 'Admin Approval Required' : 'Instant Start'}
                </Badge>
              </div>

              {/* Billing Cycle Toggle */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-bg-2 border border-line">
                {(['MONTHLY', 'YEARLY'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({ ...form, billingCycle: c })}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                      form.billingCycle === c
                        ? 'bg-brand text-brand-on shadow-sm'
                        : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {c === 'MONTHLY' ? 'Monthly Billing' : 'Yearly (Save 17%)'}
                  </button>
                ))}
              </div>

              {/* Plan Selector */}
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1">Choose Plan *</label>
                <select
                  value={form.planCode}
                  onChange={(e) => setForm({ ...form, planCode: e.target.value as PlanCode })}
                  className="tc-input font-semibold"
                >
                  {(plans.length
                    ? plans
                    : (['FREE', 'BASIC', 'PROFESSIONAL', 'ENTERPRISE'] as PlanCode[]).map((code) => ({
                        code,
                        name: FALLBACK_PRICES[code].name,
                        monthlyPrice: FALLBACK_PRICES[code].monthly,
                        yearlyPrice: FALLBACK_PRICES[code].yearly,
                      }))
                  ).map((p) => {
                    const price = form.billingCycle === 'YEARLY' ? p.yearlyPrice : p.monthlyPrice;
                    return (
                      <option key={p.code} value={p.code}>
                        {p.name} — {formatBDT(price)}/{form.billingCycle === 'YEARLY' ? 'yr' : 'mo'}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Payable Amount Box */}
              <div className="p-4 rounded-xl bg-bg-2 border border-line-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink-3">Payable Subscription Fee</span>
                  <span className="text-xs font-mono text-ink-3">{form.billingCycle}</span>
                </div>
                <div className="text-2xl font-display font-extrabold text-brand tabular-nums mt-1">
                  {formatBDT(selectedPlanInfo.amount)}
                </div>

                {isPaidPlan && (
                  <div className="mt-3 pt-3 border-t border-line space-y-1.5 text-xs">
                    <div className="text-[11px] font-bold text-ink-2">
                      Send Money / Payment to Official Merchant:
                    </div>
                    <div className="flex items-center justify-between bg-surface px-2.5 py-1.5 rounded-lg border border-line">
                      <span>
                        <strong className="text-[#E2136E]">bKash:</strong>{' '}
                        <span className="font-mono font-bold text-ink">{payConfig.bkashNumber}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => copyNumber('bKash', payConfig.bkashNumber)}
                        className="text-ink-3 hover:text-brand"
                        title="Copy bKash number"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between bg-surface px-2.5 py-1.5 rounded-lg border border-line">
                      <span>
                        <strong className="text-[#EC1C24]">Nagad:</strong>{' '}
                        <span className="font-mono font-bold text-ink">{payConfig.nagadNumber}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => copyNumber('Nagad', payConfig.nagadNumber)}
                        className="text-ink-3 hover:text-brand"
                        title="Copy Nagad number"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Payment Proof Submission */}
              {isPaidPlan && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPayNow(true)}
                      className={`p-2 rounded-xl border text-xs font-bold transition-colors ${
                        payNow
                          ? 'border-brand bg-brand/10 text-brand'
                          : 'border-line bg-bg text-ink-3'
                      }`}
                    >
                      Submit TrxID Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayNow(false)}
                      className={`p-2 rounded-xl border text-xs font-bold transition-colors ${
                        !payNow
                          ? 'border-brand bg-brand/10 text-brand'
                          : 'border-line bg-bg text-ink-3'
                      }`}
                    >
                      Pay After Signup
                    </button>
                  </div>

                  {payNow ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-ink-2 mb-1">
                          Payment Method
                        </label>
                        <div className="grid grid-cols-4 gap-1.5">
                          {(['BKASH', 'NAGAD', 'SSLCOMMERZ', 'MANUAL'] as const).map((gw) => (
                            <button
                              key={gw}
                              type="button"
                              onClick={() => setPayment({ ...payment, gateway: gw })}
                              className={`py-2 px-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                                payment.gateway === gw
                                  ? 'border-brand bg-brand/15 text-brand'
                                  : 'border-line bg-bg text-ink-3'
                              }`}
                            >
                              {gw === 'MANUAL' ? 'Bank' : gw === 'SSLCOMMERZ' ? 'Card' : gw}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-bold text-ink-2 mb-1">
                            Sender Number *
                          </label>
                          <input
                            required={payNow}
                            value={payment.payerAccount}
                            onChange={(e) =>
                              setPayment({ ...payment, payerAccount: e.target.value })
                            }
                            placeholder="017XX-XXXXXX"
                            className="tc-input text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-ink-2 mb-1">
                            Transaction ID (TrxID) *
                          </label>
                          <input
                            required={payNow}
                            value={payment.transactionId}
                            onChange={(e) =>
                              setPayment({ ...payment, transactionId: e.target.value })
                            }
                            placeholder="e.g. BKX92847A"
                            className="tc-input font-mono text-xs uppercase"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-ink-2 mb-1">
                          Promo Code (Optional)
                        </label>
                        <input
                          value={payment.promoCode}
                          onChange={(e) =>
                            setPayment({ ...payment, promoCode: e.target.value.toUpperCase() })
                          }
                          placeholder="e.g. LAUNCH20"
                          className="tc-input font-mono text-xs uppercase"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
                      You can register now and submit your bKash/Nagad TrxID from the approval screen.
                      Pharmacy services stay locked until payment is verified by Super Admin.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pt-5 space-y-2.5">
              <Button type="submit" disabled={submitting} size="lg" className="w-full">
                <CreditCard className="w-4 h-4" />
                {submitting
                  ? 'Submitting Registration...'
                  : isPaidPlan && payNow
                    ? `Register & Submit ${formatBDT(selectedPlanInfo.amount)} Proof`
                    : 'Submit Pharmacy Registration'}
                <ArrowRight className="w-4 h-4" />
              </Button>
              <div className="text-[11px] text-center text-ink-3 inline-flex items-center justify-center gap-1 w-full">
                <ShieldCheck className="w-3.5 h-3.5 text-brand" />
                Verified by Super Admin • Automatic email confirmation on approval
              </div>
            </div>
          </Card>
        </form>
        <SiteCreditFooter compact className="border-t-0" />
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg" />}>
      <RegisterFormInner />
    </Suspense>
  );
}
