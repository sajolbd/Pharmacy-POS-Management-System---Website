'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  Pill,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { BrandLogo, Button, Card } from '@/components/ui/Primitives';
import { SiteCreditFooter } from '@/components/layout/SiteCreditFooter';
import { ApiClientError } from '@/lib/api';

const PLATFORM_HIGHLIGHTS = [
  {
    icon: <ShieldCheck className="w-4 h-4 text-brand" />,
    title: 'Strict Multi-Tenant Data Isolation',
    desc: 'Every pharmacy branch, ledger, and stock batch is locked to your isolated workspace.',
  },
  {
    icon: <Pill className="w-4 h-4 text-brand" />,
    title: '22-Company BD Medicine Catalog',
    desc: 'Square, Beximco, Incepta, Healthcare, Navana & more — preloaded with FEFO expiry alerts.',
  },
  {
    icon: <Building2 className="w-4 h-4 text-brand" />,
    title: 'Role-Based Branch Access Control',
    desc: 'Separate permissions for Owners, Branch Managers, Pharmacists & POS Cashiers.',
  },
  {
    icon: <Sparkles className="w-4 h-4 text-brand" />,
    title: 'Verified SaaS Billing & Alerts',
    desc: 'Transparent bKash/Nagad billing with 7-day automatic renewal reminders.',
  },
];

export default function LoginPage() {
  const { login, toast } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(email.trim(), password);
      toast(`Welcome back, ${data.user.name}!`);
      if (data.user.isSuperAdmin) {
        router.push('/admin');
      } else if (
        data.tenant &&
        ['PENDING_APPROVAL', 'PAST_DUE', 'SUSPENDED', 'CANCELLED'].includes(data.tenant.status)
      ) {
        router.push('/dashboard');
      } else if (
        data.tenant &&
        !data.tenant.onboardingCompleted &&
        data.user.roleKey === 'PHARMACY_OWNER'
      ) {
        router.push('/onboarding');
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error && err.message
            ? err.message
            : 'Unable to sign in';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Auth Card */}
        <Card className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <Link href="/">
              <BrandLogo subtitle="Multi-Tenant Pharmacy SaaS" />
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink mt-6">
              Sign in to your <span className="tc-serif-accent text-3xl sm:text-4xl">workspace</span>
            </h1>
            <p className="text-sm text-ink-3 mt-1">
              Access your pharmacy POS, FEFO inventory, branches, or SaaS administration console.
            </p>

            {error && (
              <div className="mt-4 p-3 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/40 text-xs font-semibold text-[var(--danger)]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 mt-6">
              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@pharmacy.com"
                    className="tc-input pl-10"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-ink-2">Password</label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-bold text-brand hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="tc-input pl-10"
                  />
                </div>
              </div>

              <Button type="submit" disabled={submitting} size="lg" className="w-full mt-2">
                {submitting ? 'Signing in...' : 'Sign In'} <ArrowRight className="w-4 h-4" />
              </Button>
            </form>
          </div>

          <p className="text-xs text-ink-3 mt-6 pt-4 border-t border-line text-center">
            New pharmacy joining the platform?{' '}
            <Link href="/register" className="text-brand font-bold hover:underline">
              Register your pharmacy
            </Link>
          </p>
        </Card>

        {/* Right Enterprise Trust Card */}
        <Card className="lg:col-span-5 p-6 bg-bg-2 flex flex-col justify-between">
          <div>
            <div className="tc-pill mb-3">
              <ShieldCheck className="w-3.5 h-3.5" /> Enterprise Cloud Security
            </div>
            <h2 className="font-display font-bold text-lg text-ink">
              Built for modern Bangladesh pharmacies
            </h2>
            <p className="text-xs text-ink-3 mt-1 mb-5">
              Encrypted sessions, rotating refresh tokens, and isolated cloud backups keep every
              invoice and prescription protected.
            </p>

            <div className="space-y-3">
              {PLATFORM_HIGHLIGHTS.map((item) => (
                <div
                  key={item.title}
                  className="p-3 rounded-xl bg-surface border border-line flex items-start gap-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-brand/10 flex items-center justify-center shrink-0 mt-0.5">
                    {item.icon}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-ink">{item.title}</div>
                    <div className="text-[11px] text-ink-3 mt-0.5 leading-relaxed">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-line flex items-center gap-2 text-[11px] text-ink-3">
            <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
            Protected by JWT rotation, server-enforced tenantId scoping &amp; audit logs
          </div>
        </Card>
      </div>
      <SiteCreditFooter compact className="mt-6 border-t-0" />
    </div>
  );
}
