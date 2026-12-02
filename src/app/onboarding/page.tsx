'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Building2, Check, Receipt, Sparkles, Store } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { TenantAccessGate } from '@/components/layout/TenantAccessGate';
import { BrandLogo, Button, Card } from '@/components/ui/Primitives';
import { api, ApiClientError } from '@/lib/api';
import { PlanCode } from '@/types';

const STEPS = [
  { id: 1, title: 'Shop Profile', icon: <Store className="w-4 h-4" /> },
  { id: 2, title: 'Main Branch', icon: <Building2 className="w-4 h-4" /> },
  { id: 3, title: 'Plan & Trial', icon: <Sparkles className="w-4 h-4" /> },
  { id: 4, title: 'POS & VAT', icon: <Receipt className="w-4 h-4" /> },
];

export default function OnboardingPage() {
  const { session, loading, refreshSession, toast } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    pharmacyName: '',
    customSubdomain: '',
    phone: '',
    address: '',
    city: 'Dhaka',
    tradeLicense: '',
    drugLicense: '',
    branchName: 'Main Branch',
    branchCode: 'BR-01',
    branchAddress: '',
    branchPhone: '',
    planCode: 'PROFESSIONAL' as PlanCode,
    billingCycle: 'MONTHLY' as 'MONTHLY' | 'YEARLY',
    vatRate: 0,
    invoicePrefix: 'INV',
    thermalPaperWidth: '80mm' as '58mm' | '80mm',
  });

  useEffect(() => {
    if (!loading && !session) router.replace('/login');
    if (session?.tenant) {
      setForm((prev) => ({
        ...prev,
        pharmacyName: session.tenant!.name || prev.pharmacyName,
        customSubdomain: session.tenant!.customSubdomain || '',
        phone: session.tenant!.profile.phone || '',
        address: session.tenant!.profile.address || '',
        city: session.tenant!.profile.city || 'Dhaka',
        tradeLicense: session.tenant!.profile.tradeLicense || '',
        drugLicense: session.tenant!.profile.drugLicense || '',
        branchName: session.branches[0]?.name || 'Main Branch',
        branchCode: session.branches[0]?.code || 'BR-01',
        branchAddress: session.branches[0]?.address || session.tenant!.profile.address || '',
        branchPhone: session.branches[0]?.phone || session.tenant!.profile.phone || '',
        planCode: session.tenant!.activePlanCode || 'PROFESSIONAL',
        vatRate: session.tenant!.settings.vatRate ?? 0,
        invoicePrefix: session.tenant!.settings.invoicePrefix || 'INV',
      }));
    }
  }, [loading, session, router]);

  async function completeOnboarding() {
    setSaving(true);
    try {
      await api.post('/tenant/onboarding', form);
      await refreshSession();
      toast('Onboarding complete! Welcome to your pharmacy dashboard.');
      router.push('/dashboard');
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to save onboarding', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (
    session?.tenant &&
    ['PENDING_APPROVAL', 'PAST_DUE', 'SUSPENDED', 'CANCELLED'].includes(session.tenant.status)
  ) {
    return <TenantAccessGate />;
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-between mb-6">
          <BrandLogo subtitle="Pharmacy Setup Wizard" />
          <span className="tc-pill">{session?.tenant?.tenantCode || 'NEW TENANT'}</span>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {STEPS.map((s) => {
            const done = step > s.id;
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  active
                    ? 'bg-tint border-brand text-brand'
                    : done
                      ? 'bg-surface border-brand/40 text-ink'
                      : 'bg-surface border-line text-ink-3'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold">STEP {s.id}</span>
                  {done ? <Check className="w-3.5 h-3.5 text-brand" /> : s.icon}
                </div>
                <div className="text-xs font-bold mt-1 truncate">{s.title}</div>
              </button>
            );
          })}
        </div>

        <Card className="p-6 sm:p-8">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-xl font-extrabold">Pharmacy Profile & Licensing</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-ink-2 mb-1">Pharmacy Name *</label>
                  <input
                    className="tc-input"
                    value={form.pharmacyName}
                    onChange={(e) => setForm({ ...form, pharmacyName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">Contact Phone *</label>
                  <input
                    className="tc-input"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">City</label>
                  <input
                    className="tc-input"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-ink-2 mb-1">Street Address *</label>
                  <input
                    className="tc-input"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">DGDA Drug License No.</label>
                  <input
                    className="tc-input"
                    placeholder="DGDA-DHK-2026-XXXX"
                    value={form.drugLicense}
                    onChange={(e) => setForm({ ...form, drugLicense: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">Trade License No.</label>
                  <input
                    className="tc-input"
                    placeholder="TRAD/DSCC/XXXXXX"
                    value={form.tradeLicense}
                    onChange={(e) => setForm({ ...form, tradeLicense: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-xl font-extrabold">Configure Your Primary Branch</h2>
              <p className="text-xs text-ink-3">
                All inventory batches, POS sales, and cash registers are tracked per branch. You can
                add more branches anytime based on your plan.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">Branch Name *</label>
                  <input
                    className="tc-input"
                    value={form.branchName}
                    onChange={(e) => setForm({ ...form, branchName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">Branch Code *</label>
                  <input
                    className="tc-input uppercase font-mono"
                    value={form.branchCode}
                    onChange={(e) => setForm({ ...form, branchCode: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-ink-2 mb-1">Branch Address</label>
                  <input
                    className="tc-input"
                    value={form.branchAddress}
                    onChange={(e) => setForm({ ...form, branchAddress: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-xl font-extrabold">Confirm Subscription Tier</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    { code: 'FREE', name: 'Free Starter', price: '৳0/mo', desc: '1 Branch • 3 Staff' },
                    { code: 'BASIC', name: 'Basic Pharmacy', price: '৳1,490/mo', desc: '2 Branches • 10 Staff • 14d Trial' },
                    { code: 'PROFESSIONAL', name: 'Professional', price: '৳3,490/mo', desc: '10 Branches • Custom Roles • 14d Trial' },
                    { code: 'ENTERPRISE', name: 'Enterprise Chain', price: '৳7,990/mo', desc: 'Unlimited Branches & API • 14d Trial' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => setForm({ ...form, planCode: p.code })}
                    className={`p-4 rounded-2xl border text-left transition-colors ${
                      form.planCode === p.code
                        ? 'bg-tint border-2 border-brand'
                        : 'bg-bg border-line hover:border-line-2'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-sm text-ink">{p.name}</span>
                      <span className="text-xs font-extrabold text-brand">{p.price}</span>
                    </div>
                    <p className="text-xs text-ink-3 mt-1">{p.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-xl font-extrabold">Invoice, VAT (BDT) & Thermal Printer</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">Invoice Prefix</label>
                  <input
                    className="tc-input uppercase font-mono"
                    value={form.invoicePrefix}
                    onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">Default VAT (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={50}
                    className="tc-input"
                    value={form.vatRate}
                    onChange={(e) => setForm({ ...form, vatRate: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-2 mb-1">Thermal Roll Width</label>
                  <select
                    className="tc-input"
                    value={form.thermalPaperWidth}
                    onChange={(e) =>
                      setForm({ ...form, thermalPaperWidth: e.target.value as '58mm' | '80mm' })
                    }
                  >
                    <option value="80mm">80mm Standard POS</option>
                    <option value="58mm">58mm Compact POS</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-6 mt-6 border-t border-line">
            <Button
              type="button"
              variant="ghost"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>

            {step < 4 ? (
              <Button type="button" onClick={() => setStep((s) => s + 1)}>
                Continue <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button type="button" disabled={saving} onClick={completeOnboarding}>
                {saving ? 'Launching...' : 'Finish & Launch Dashboard'}{' '}
                <Check className="w-4 h-4" />
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
