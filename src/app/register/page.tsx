'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Building2, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { BrandLogo, Button, Card } from '@/components/ui/Primitives';
import { ApiClientError } from '@/lib/api';
import { BillingCycle, PlanCode } from '@/types';

function RegisterFormInner() {
  const params = useSearchParams();
  const { register, toast } = useAuth();
  const router = useRouter();

  const initialPlan = (params.get('plan') as PlanCode) || 'PROFESSIONAL';
  const initialCycle = (params.get('cycle') as BillingCycle) || 'MONTHLY';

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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(form);
      toast('Pharmacy tenant created! Complete your 4-step setup.');
      router.push('/onboarding');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4 sm:p-6">
      <Card className="w-full max-w-2xl p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <Link href="/">
            <BrandLogo subtitle="Tenant Registration" />
          </Link>
          <Link href="/login" className="text-xs font-bold text-brand hover:underline">
            Already registered? Sign In
          </Link>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">
          Launch your pharmacy on{' '}
          <span className="tc-serif-accent text-3xl sm:text-4xl">PharmaCookies</span>
        </h1>
        <p className="text-sm text-ink-3 mt-1">
          Get your isolated pharmacy workspace, unique tenant ID, and 14-day free trial immediately.
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/40 text-xs font-semibold text-[var(--danger)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-ink-2 mb-1">Pharmacy / Store Name *</label>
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
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+880 17XX-XXXXXX"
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

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Subscription Plan</label>
            <select
              value={form.planCode}
              onChange={(e) => setForm({ ...form, planCode: e.target.value as PlanCode })}
              className="tc-input"
            >
              <option value="FREE">Free Starter (৳0/mo)</option>
              <option value="BASIC">Basic Pharmacy (৳1,490/mo — 14d Trial)</option>
              <option value="PROFESSIONAL">Professional (৳3,490/mo — 14d Trial)</option>
              <option value="ENTERPRISE">Enterprise Chain (৳7,990/mo — 14d Trial)</option>
            </select>
          </div>

          <div>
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

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-ink-2 mb-1">Pharmacy Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Road, Area, City"
              className="tc-input"
            />
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center gap-4 text-xs text-ink-3 pt-1">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-brand" /> Isolated tenant database scope
            </span>
            <span className="inline-flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-brand" /> Auto-provisioned main branch & RBAC roles
            </span>
          </div>

          <div className="sm:col-span-2 pt-2">
            <Button type="submit" disabled={submitting} size="lg" className="w-full">
              {submitting ? 'Creating Pharmacy Workspace...' : 'Create Pharmacy Account'}{' '}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </form>
      </Card>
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
