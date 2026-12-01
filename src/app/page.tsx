'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Moon,
  ShieldCheck,
  ShoppingCart,
  Sun,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { BrandLogo, Card } from '@/components/ui/Primitives';
import { api } from '@/lib/api';
import { formatBDT } from '@/lib/format';
import { BillingCycle, SubscriptionPlan } from '@/types';

const FALLBACK_PLANS: SubscriptionPlan[] = [
  {
    _id: 'free',
    code: 'FREE',
    name: 'Free Starter',
    tagline: 'Solo counter pharmacy essentials',
    description: 'Start digital POS & FEFO stock tracking at zero cost.',
    monthlyPrice: 0,
    yearlyPrice: 0,
    currency: 'BDT',
    trialDays: 0,
    limits: { maxBranches: 1, maxUsers: 3, maxMedicines: 250, maxMonthlyInvoices: 300 },
    features: {
      pos: true, multiBranch: false, prescriptions: true, loyalty: false, purchases: true,
      accounting: false, cashRegister: true, advancedReports: false, customRoles: false,
      exportPdfExcel: false, smsNotifications: false, apiAccess: false,
    },
    isPopular: false,
    isEnterpriseStyle: false,
    isActive: true,
    sortOrder: 1,
  },
  {
    _id: 'basic',
    code: 'BASIC',
    name: 'Basic Pharmacy',
    tagline: 'Growing independent pharmacies',
    description: 'Multi-branch ready POS, purchases, dues & P&L reports.',
    monthlyPrice: 1490,
    yearlyPrice: 14900,
    currency: 'BDT',
    trialDays: 14,
    limits: { maxBranches: 2, maxUsers: 10, maxMedicines: 2500, maxMonthlyInvoices: 5000 },
    features: {
      pos: true, multiBranch: true, prescriptions: true, loyalty: true, purchases: true,
      accounting: true, cashRegister: true, advancedReports: true, customRoles: false,
      exportPdfExcel: true, smsNotifications: false, apiAccess: false,
    },
    isPopular: false,
    isEnterpriseStyle: false,
    isActive: true,
    sortOrder: 2,
  },
  {
    _id: 'pro',
    code: 'PROFESSIONAL',
    name: 'Professional',
    tagline: 'Most popular for multi-branch chains',
    description: 'Branch transfers, custom RBAC roles, loyalty & PDF/Excel exports.',
    monthlyPrice: 3490,
    yearlyPrice: 34900,
    currency: 'BDT',
    trialDays: 14,
    limits: { maxBranches: 10, maxUsers: 50, maxMedicines: 25000, maxMonthlyInvoices: 50000 },
    features: {
      pos: true, multiBranch: true, prescriptions: true, loyalty: true, purchases: true,
      accounting: true, cashRegister: true, advancedReports: true, customRoles: true,
      exportPdfExcel: true, smsNotifications: true, apiAccess: false,
    },
    isPopular: true,
    isEnterpriseStyle: false,
    isActive: true,
    sortOrder: 3,
  },
  {
    _id: 'ent',
    code: 'ENTERPRISE',
    name: 'Enterprise Chain',
    tagline: 'Unlimited branches & hospital pharmacies',
    description: 'Unlimited branches, API access, custom SLAs & dedicated support.',
    monthlyPrice: 7990,
    yearlyPrice: 79900,
    currency: 'BDT',
    trialDays: 14,
    limits: { maxBranches: 999, maxUsers: 999, maxMedicines: 500000, maxMonthlyInvoices: 1000000 },
    features: {
      pos: true, multiBranch: true, prescriptions: true, loyalty: true, purchases: true,
      accounting: true, cashRegister: true, advancedReports: true, customRoles: true,
      exportPdfExcel: true, smsNotifications: true, apiAccess: true,
    },
    isPopular: false,
    isEnterpriseStyle: true,
    isActive: true,
    sortOrder: 4,
  },
];

export default function LandingPage() {
  const { session, theme, toggleTheme } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlan[]>(FALLBACK_PLANS);
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY');

  useEffect(() => {
    api
      .get<SubscriptionPlan[]>('/auth/plans')
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) setPlans(res.data);
      })
      .catch(() => {});
  }, []);

  const dashboardHref = session?.user.isSuperAdmin ? '/admin' : '/dashboard';

  return (
    <div className="min-h-screen bg-bg text-ink">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo subtitle="Pharmacy SaaS Platform" />

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-ink-2">
            <a href="#features" className="hover:text-brand transition-colors">
              Features
            </a>
            <a href="#pricing" className="hover:text-brand transition-colors">
              Pricing
            </a>
            <a href="#payments" className="hover:text-brand transition-colors">
              Payments
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="w-9 h-9 rounded-full border border-line-2 bg-surface flex items-center justify-center text-ink-2 hover:text-brand"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {session ? (
              <Link href={dashboardHref} className="tc-btn-brand px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5">
                Open Workspace <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link href="/login" className="tc-btn-ghost px-4 py-2 text-xs sm:text-sm">
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="tc-btn-brand px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5"
                >
                  Start Free <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-14 pb-16 sm:pt-20 sm:pb-24 px-4 sm:px-6 overflow-hidden">
        <div className="max-w-5xl mx-auto text-center">
          <div className="tc-pill mb-5 mx-auto">
            <Zap className="w-3.5 h-3.5" /> Multi-Tenant Pharmacy POS & Cloud ERP
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.06] text-ink">
            Run every pharmacy branch with{' '}
            <span className="tc-serif-accent text-5xl sm:text-7xl">effortless</span> precision
          </h1>
          <p className="text-base sm:text-lg text-ink-2 max-w-2xl mx-auto mt-5 leading-relaxed">
            Built for independent pharmacies and multi-branch healthcare chains. Lightning-fast
            barcode POS, automated FEFO expiry protection, prescriptions, cash registers, and
            real-time P&L analytics — isolated securely per pharmacy tenant.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 mt-8">
            <Link
              href="/register"
              className="tc-btn-brand px-7 py-3.5 text-sm sm:text-base inline-flex items-center gap-2"
            >
              Register Your Pharmacy <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login"
              className="tc-btn-ghost px-7 py-3.5 text-sm sm:text-base inline-flex items-center gap-2"
            >
              Explore Live Demo (Super Admin & POS)
            </Link>
          </div>

          {/* Payment Badges Strip */}
          <div id="payments" className="flex flex-wrap items-center justify-center gap-3 mt-10 text-xs font-bold text-ink-3">
            <span>Accepted in POS & SaaS Billing:</span>
            <span className="px-3 py-1 rounded-full border border-[#E2136E]/40 bg-[#E2136E]/10 text-[var(--pay-bkash)]">
              bKash
            </span>
            <span className="px-3 py-1 rounded-full border border-[#EC1C24]/40 bg-[#EC1C24]/10 text-[var(--pay-nagad)]">
              Nagad
            </span>
            <span className="px-3 py-1 rounded-full border border-sky-500/40 bg-sky-500/10 text-sky-500">
              SSLCommerz
            </span>
            <span className="px-3 py-1 rounded-full border border-line-2 bg-surface text-ink-2">
              Cash • Card • Bank
            </span>
          </div>
        </div>

        {/* Highlights Grid */}
        <div id="features" className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-16">
          {[
            {
              icon: <ShoppingCart className="w-5 h-5" />,
              title: 'Sub-Second FEFO POS',
              desc: 'Barcode scanner ready checkout with automatic First-Expired-First-Out batch picking, split payments, and 80mm thermal receipts.',
            },
            {
              icon: <ShieldCheck className="w-5 h-5" />,
              title: 'Strict Tenant Isolation',
              desc: 'Every query and financial ledger is locked by server-verified tenantId with custom RBAC roles and full audit trails.',
            },
            {
              icon: <Building2 className="w-5 h-5" />,
              title: 'Multi-Branch Control',
              desc: 'Track real-time stock, atomic inter-branch transfers, branch cash registers, and branch-wise P&L from one account.',
            },
            {
              icon: <CreditCard className="w-5 h-5" />,
              title: 'SaaS Super Admin & Billing',
              desc: 'Track MRR, ARR, churn, pharmacy approvals, feature quotas, promo codes, and instant bKash/Nagad/SSLCommerz subscriptions.',
            },
          ].map((feat) => (
            <Card key={feat.title} hover className="p-6">
              <div className="w-11 h-11 rounded-2xl bg-tint text-brand flex items-center justify-center mb-4">
                {feat.icon}
              </div>
              <h3 className="font-display font-bold text-lg text-ink">{feat.title}</h3>
              <p className="text-sm text-ink-3 mt-2 leading-relaxed">{feat.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* ToolCookies Signature Pricing Section */}
      <section id="pricing" className="py-16 px-4 sm:px-6 border-t border-line bg-bg-2/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="tc-pill mb-3">Transparent SaaS Pricing in BDT</div>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-ink">
              Choose the plan that fits your{' '}
              <span className="tc-serif-accent text-4xl sm:text-6xl">pharmacy</span>
            </h2>

            {/* Billing Cycle Switch */}
            <div className="inline-flex items-center p-1 rounded-full bg-surface border border-line-2 mt-6">
              <button
                onClick={() => setCycle('MONTHLY')}
                className={`px-5 py-2 rounded-full text-xs font-bold transition-colors ${
                  cycle === 'MONTHLY' ? 'bg-brand text-brand-on' : 'text-ink-2'
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setCycle('YEARLY')}
                className={`px-5 py-2 rounded-full text-xs font-bold transition-colors ${
                  cycle === 'YEARLY' ? 'bg-brand text-brand-on' : 'text-ink-2'
                }`}
              >
                Yearly <span className="ml-1 opacity-85">(Save ~17%)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
            {plans.map((plan) => {
              const price = cycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice;
              const isDark = plan.isEnterpriseStyle;
              const isPop = plan.isPopular;

              return (
                <div
                  key={plan.code}
                  className={`relative flex flex-col p-6 rounded-[24px] transition-transform duration-200 hover:-translate-y-1 ${
                    isDark
                      ? 'tc-plan-dark'
                      : isPop
                        ? 'tc-card border-2 border-brand bg-gradient-to-b from-tint/60 via-surface to-surface'
                        : 'tc-card'
                  }`}
                >
                  {isPop && (
                    <span className="absolute -top-3.5 left-5 px-3 py-1 rounded-full bg-[#FFC21A] text-[#16130E] border border-[#16130E] text-[11px] font-extrabold shadow-[2px_2px_0_#16130E]">
                      MOST POPULAR
                    </span>
                  )}
                  {isDark && (
                    <span className="absolute -top-3.5 left-5 px-3 py-1 rounded-full bg-[#FFC21A] text-[#16130E] text-[11px] font-extrabold">
                      ENTERPRISE CHAIN
                    </span>
                  )}

                  <div className="mb-4">
                    <h3 className={`text-xl font-display font-extrabold ${isDark ? 'text-[#EFF6F1]' : 'text-ink'}`}>
                      {plan.name}
                    </h3>
                    <p className={`text-xs mt-1 ${isDark ? 'text-[#A5B8AC]' : 'text-ink-3'}`}>
                      {plan.tagline}
                    </p>
                  </div>

                  <div className="flex items-baseline gap-1.5 mb-5">
                    <span className={`text-4xl font-display font-extrabold tabular-nums ${isDark ? 'text-[#FFC21A]' : 'text-ink'}`}>
                      {formatBDT(price)}
                    </span>
                    <span className={`text-xs font-semibold ${isDark ? 'text-[#A5B8AC]' : 'text-ink-3'}`}>
                      /{cycle === 'YEARLY' ? 'year' : 'month'}
                    </span>
                  </div>

                  <ul className={`space-y-2.5 text-xs flex-1 mb-6 ${isDark ? 'text-[#D6E4DC]' : 'text-ink-2'}`}>
                    <li className="flex items-center gap-2">
                      <Check className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#FFC21A]' : 'text-brand'}`} />
                      Up to <strong>{plan.limits.maxBranches >= 999 ? 'Unlimited' : plan.limits.maxBranches}</strong> Branches
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#FFC21A]' : 'text-brand'}`} />
                      Up to <strong>{plan.limits.maxUsers >= 999 ? 'Unlimited' : plan.limits.maxUsers}</strong> Staff Users
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#FFC21A]' : 'text-brand'}`} />
                      Up to <strong>{plan.limits.maxMedicines.toLocaleString()}</strong> Medicines
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#FFC21A]' : 'text-brand'}`} />
                      POS, FEFO Batches & Thermal Print
                    </li>
                    {plan.features.loyalty && (
                      <li className="flex items-center gap-2">
                        <Check className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#FFC21A]' : 'text-brand'}`} />
                        Loyalty Points & Customer Dues
                      </li>
                    )}
                    {plan.features.customRoles && (
                      <li className="flex items-center gap-2">
                        <Check className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#FFC21A]' : 'text-brand'}`} />
                        Custom Roles & PDF/Excel Reports
                      </li>
                    )}
                    {plan.features.apiAccess && (
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 shrink-0 text-[#FFC21A]" />
                        API Access & Priority SLA
                      </li>
                    )}
                  </ul>

                  <Link
                    href={`/register?plan=${plan.code}&cycle=${cycle}`}
                    className={`w-full py-2.5 text-center text-xs font-extrabold ${
                      isDark ? 'tc-btn-gold' : isPop ? 'tc-btn-brand' : 'tc-btn-ghost'
                    }`}
                  >
                    {plan.trialDays > 0 ? `Start ${plan.trialDays}-Day Free Trial` : 'Get Started Free'}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-line py-8 px-4 text-center text-xs text-ink-3">
        © {new Date().getFullYear()} PharmaCookies Cloud — Multi-Tenant Pharmacy POS & Healthcare SaaS Platform.
      </footer>
    </div>
  );
}
