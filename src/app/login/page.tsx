'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { BrandLogo, Button, Card } from '@/components/ui/Primitives';
import { ApiClientError } from '@/lib/api';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', role: 'SaaS Platform', email: 'superadmin@pharmacookies.com', pass: 'Admin@123' },
  { label: 'Pharmacy Owner', role: 'GreenLife (Pro)', email: 'owner@greenlife.com', pass: 'Password@123' },
  { label: 'Branch Manager', role: 'GreenLife Uttara', email: 'manager@greenlife.com', pass: 'Password@123' },
  { label: 'Pharmacist', role: 'Rx & POS', email: 'pharmacist@greenlife.com', pass: 'Password@123' },
  { label: 'Cashier', role: 'POS Counter', email: 'cashier@greenlife.com', pass: 'Password@123' },
  { label: '2nd Tenant Owner', role: 'Lazz Care (Isolated)', email: 'owner@lazzcare.com', pass: 'Password@123' },
];

export default function LoginPage() {
  const { login, toast } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('owner@greenlife.com');
  const [password, setPassword] = useState('Password@123');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(email, password);
      toast(`Welcome back, ${data.user.name}!`);
      if (data.user.isSuperAdmin) {
        router.push('/admin');
      } else if (data.tenant && !data.tenant.onboardingCompleted && data.user.roleKey === 'PHARMACY_OWNER') {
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
              Access your pharmacy POS, inventory, branches, or SaaS Super Admin console.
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
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@pharmacy.com"
                    className="tc-input pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink-2 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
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
              Register your pharmacy free
            </Link>
          </p>
        </Card>

        {/* Right Demo Quick-Fill Panel (ToolCookies Dark Forest Ink Card) */}
        <div className="lg:col-span-5 tc-plan-dark p-6 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3DDC97]/15 text-[#6EE7B7] text-[11px] font-bold mb-4">
              <KeyRound className="w-3.5 h-3.5" /> Quick Demo Access
            </div>
            <h2 className="text-xl font-display font-extrabold text-[#EFF6F1]">
              Test every role & tenant isolation
            </h2>
            <p className="text-xs text-[#A5B8AC] mt-1.5 leading-relaxed">
              Click any seeded account below to fill credentials immediately and verify RBAC &
              strict multi-tenant separation.
            </p>

            <div className="space-y-2 mt-5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    setError('');
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl bg-[#16241C] hover:bg-[#1F3127] border border-[#2B4134] transition-colors flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold text-[#EFF6F1]">{acc.label}</div>
                    <div className="text-[11px] text-[#A5B8AC] font-mono">{acc.email}</div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#3DDC97]/15 text-[#6EE7B7]">
                    {acc.role}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#2B4134] flex items-center gap-2 text-[11px] text-[#A5B8AC]">
            <ShieldCheck className="w-4 h-4 text-[#3DDC97] shrink-0" />
            JWT + rotating refresh tokens & server-enforced tenantId isolation
          </div>
        </div>
      </div>
    </div>
  );
}
