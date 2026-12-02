'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Boxes,
  Building2,
  ClipboardList,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Pill,
  Receipt,
  Settings,
  Shield,
  ShoppingCart,
  Sparkles,
  Sun,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Badge, BrandLogo } from '@/components/ui/Primitives';
import { TenantAccessGate } from '@/components/layout/TenantAccessGate';
import { AdminNotificationBell } from '@/components/layout/AdminNotificationBell';
import { SiteCreditFooter } from '@/components/layout/SiteCreditFooter';
import { formatBDT, formatDate } from '@/lib/format';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  permission?: string;
}

const SUPER_ADMIN_NAV: NavItem[] = [
  { label: 'Platform Overview', href: '/admin', icon: <LayoutDashboard className="w-4 h-4" /> },
  { label: 'Pharmacies (Tenants)', href: '/admin/tenants', icon: <Building2 className="w-4 h-4" /> },
  { label: 'Subscription Plans', href: '/admin/plans', icon: <Sparkles className="w-4 h-4" /> },
  { label: 'Payments & Billing', href: '/admin/payments', icon: <CreditCard className="w-4 h-4" /> },
  { label: 'Announcements', href: '/admin/announcements', icon: <Megaphone className="w-4 h-4" /> },
  { label: 'Platform Settings', href: '/admin/settings', icon: <Settings className="w-4 h-4" /> },
  { label: 'Platform Audit Logs', href: '/admin/audit-logs', icon: <Activity className="w-4 h-4" /> },
];

const TENANT_NAV: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard className="w-4 h-4" />, permission: 'dashboard.view' },
  { label: 'POS Billing', href: '/dashboard/pos', icon: <ShoppingCart className="w-4 h-4" />, permission: 'pos.access' },
  { label: 'Medicines', href: '/dashboard/medicines', icon: <Pill className="w-4 h-4" />, permission: 'medicines.view' },
  { label: 'Inventory & FEFO', href: '/dashboard/inventory', icon: <Boxes className="w-4 h-4" />, permission: 'inventory.view' },
  { label: 'Purchases & Suppliers', href: '/dashboard/purchases', icon: <Truck className="w-4 h-4" />, permission: 'purchases.view' },
  { label: 'Sales & Returns', href: '/dashboard/sales', icon: <Receipt className="w-4 h-4" />, permission: 'sales.view' },
  { label: 'Prescriptions', href: '/dashboard/prescriptions', icon: <FileText className="w-4 h-4" />, permission: 'prescriptions.view' },
  { label: 'Customers & Dues', href: '/dashboard/customers', icon: <Users className="w-4 h-4" />, permission: 'customers.view' },
  { label: 'Finance & Register', href: '/dashboard/finance', icon: <Wallet className="w-4 h-4" />, permission: 'expenses.view' },
  { label: 'Reports & Analytics', href: '/dashboard/reports', icon: <BarChart3 className="w-4 h-4" />, permission: 'reports.view' },
  { label: 'Subscription & Plan', href: '/dashboard/subscription', icon: <CreditCard className="w-4 h-4" /> },
  { label: 'Staff, Roles & Branches', href: '/dashboard/users', icon: <Shield className="w-4 h-4" />, permission: 'users.view' },
  { label: 'Audit Logs', href: '/dashboard/audit-logs', icon: <ClipboardList className="w-4 h-4" />, permission: 'audit_logs.view' },
  { label: 'Shop Settings', href: '/dashboard/settings', icon: <Settings className="w-4 h-4" />, permission: 'settings.manage' },
];

export function AppShell({
  children,
  mode,
}: {
  children: React.ReactNode;
  mode: 'admin' | 'tenant';
}) {
  const {
    session,
    loading,
    activeBranchId,
    setActiveBranchId,
    theme,
    toggleTheme,
    logout,
    can,
  } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      router.replace('/login');
      return;
    }
    if (mode === 'admin' && !session.user.isSuperAdmin) {
      router.replace('/dashboard');
      return;
    }
    if (mode === 'tenant' && session.user.isSuperAdmin) {
      router.replace('/admin');
      return;
    }
    const isLockedTenant =
      mode === 'tenant' &&
      session.tenant &&
      ['PENDING_APPROVAL', 'PAST_DUE', 'SUSPENDED', 'CANCELLED'].includes(session.tenant.status);

    if (
      mode === 'tenant' &&
      session.tenant &&
      !isLockedTenant &&
      !session.tenant.onboardingCompleted &&
      session.user.roleKey === 'PHARMACY_OWNER' &&
      pathname !== '/onboarding'
    ) {
      router.replace('/onboarding');
    }
  }, [loading, session, mode, router, pathname]);

  if (loading || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand/20 border border-brand animate-pulse" />
          <p className="text-sm text-ink-3 font-medium">Loading workspace...</p>
        </div>
      </div>
    );
  }

  // Strict SaaS Gate: block all pharmacy screens until Super Admin approves & payment is cleared
  if (
    mode === 'tenant' &&
    session.tenant &&
    ['PENDING_APPROVAL', 'PAST_DUE', 'SUSPENDED', 'CANCELLED'].includes(session.tenant.status)
  ) {
    return <TenantAccessGate />;
  }

  const navItems =
    mode === 'admin'
      ? SUPER_ADMIN_NAV
      : TENANT_NAV.filter((item) => !item.permission || can(item.permission));

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F1A14] text-[#EFF6F1] border-r border-[#2B4134]">
      <div className="px-5 h-16 flex items-center justify-between border-b border-[#2B4134]">
        <Link href={mode === 'admin' ? '/admin' : '/dashboard'}>
          <BrandLogo
            lightText
            subtitle={mode === 'admin' ? 'SaaS Super Admin' : session.tenant?.tenantCode}
          />
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#A5B8AC] hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {mode === 'tenant' && session.tenant && (
        <div className="px-4 py-3 border-b border-[#2B4134] bg-[#16241C]/70">
          <div className="text-xs font-bold text-[#EFF6F1] truncate">{session.tenant.name}</div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#3DDC97]/15 text-[#6EE7B7] border border-[#3DDC97]/30">
              {session.effectivePlan?.planName || session.tenant.activePlanCode}
            </span>
            <span className="text-[11px] text-[#A5B8AC]">{session.user.roleName || session.user.roleKey}</span>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {navItems.map((item) => {
          const isRoot = item.href === '/admin' || item.href === '/dashboard';
          const active = isRoot
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-semibold transition-colors ${
                active
                  ? 'bg-[#3DDC97] text-[#04140C] shadow-sm'
                  : 'text-[#C1CFC6] hover:bg-[#1F3127] hover:text-[#EFF6F1]'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#2B4134]">
        <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[#16241C]">
          <div className="w-8 h-8 rounded-full bg-[#3DDC97]/20 text-[#6EE7B7] font-display font-bold text-xs flex items-center justify-center shrink-0">
            {session.user.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[#EFF6F1] truncate">{session.user.name}</div>
            <div className="text-[11px] text-[#A5B8AC] truncate">{session.user.email}</div>
          </div>
          <button
            onClick={async () => {
              await logout();
              router.replace('/login');
            }}
            title="Sign out"
            className="p-1.5 rounded-lg text-[#A5B8AC] hover:text-red-400 hover:bg-[#1F3127] transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-bg text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[70] lg:hidden bg-black/60 backdrop-blur-sm no-print"
          onClick={() => setMobileOpen(false)}
        >
          <div className="w-72 h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-40 h-16 bg-bg/95 backdrop-blur border-b border-line px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-line-2 text-ink hover:border-brand"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            {mode === 'tenant' && session.branches.length > 0 && (
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-brand hidden sm:block" />
                <select
                  value={activeBranchId}
                  onChange={(e) => setActiveBranchId(e.target.value)}
                  aria-label="Active Branch"
                  className="bg-surface border border-line-2 rounded-full px-3.5 py-1.5 text-xs font-bold text-ink focus:outline-none focus:border-brand"
                >
                  {session.branches.length > 1 && <option value="ALL">All Branches</option>}
                  {session.branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === 'admin' && (
              <Badge tone="brand">
                <Shield className="w-3 h-3" /> SaaS Platform Super Admin Console
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {mode === 'tenant' && can('pos.access') && pathname !== '/dashboard/pos' && (
              <Link
                href="/dashboard/pos"
                className="tc-btn-brand px-4 py-1.5 text-xs inline-flex items-center gap-1.5"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Open POS</span>
              </Link>
            )}

            {mode === 'admin' && <AdminNotificationBell />}

            <button
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
              className="w-9 h-9 rounded-full border border-line-2 bg-surface flex items-center justify-center text-ink-2 hover:text-brand hover:border-brand transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {mode === 'tenant' && session.renewalInfo?.inGracePeriod && (
            <div
              role="alert"
              className="mb-5 p-3.5 sm:px-5 rounded-2xl border border-red-500/50 bg-red-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print"
            >
              <div className="flex items-start sm:items-center gap-3 text-xs sm:text-sm">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <span className="font-bold text-ink">
                    পেমেন্ট বাকি — Subscription expired on {formatDate(session.renewalInfo.dueDate)}
                  </span>{' '}
                  <span className="text-ink-2">
                    POS চালু আছে আর মাত্র{' '}
                    <strong className="text-red-300">
                      {session.renewalInfo.graceDaysLeft ?? 0} দিন
                    </strong>
                    {session.renewalInfo.graceEndsAt
                      ? ` (${formatDate(session.renewalInfo.graceEndsAt)} পর্যন্ত)`
                      : ''}
                    । এর মধ্যে{' '}
                    <strong className="text-red-300 tabular-nums">
                      {formatBDT(session.renewalInfo.renewalAmount)}
                    </strong>{' '}
                    পেমেন্ট না দিলে অ্যাকাউন্ট লক হয়ে যাবে।
                  </span>
                </div>
              </div>
              <Link
                href="/dashboard/subscription"
                className="tc-btn-brand px-4 py-1.5 text-xs font-bold shrink-0 text-center"
              >
                Pay Now
              </Link>
            </div>
          )}
          {mode === 'tenant' && session.renewalInfo?.needsRenewalSoon && (
            <div className="mb-5 p-3.5 sm:px-5 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
              <div className="flex items-start sm:items-center gap-3 text-xs sm:text-sm">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <span className="font-bold text-ink">
                    Subscription Renewal Due in {Math.max(0, session.renewalInfo.daysUntilExpiry)}{' '}
                    day(s)
                  </span>{' '}
                  <span className="text-ink-2">
                    ({formatDate(session.renewalInfo.dueDate)}) — Payable amount:{' '}
                    <strong className="text-amber-300 tabular-nums">
                      {formatBDT(session.renewalInfo.renewalAmount)}
                    </strong>
                    . Renew early to avoid service interruption.
                  </span>
                </div>
              </div>
              <Link
                href="/dashboard/subscription"
                className="tc-btn-brand px-4 py-1.5 text-xs font-bold shrink-0 text-center"
              >
                Pay &amp; Renew Now
              </Link>
            </div>
          )}
          {children}
        </main>

        <SiteCreditFooter compact />
      </div>
    </div>
  );
}
