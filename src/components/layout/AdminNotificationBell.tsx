'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Bell, Clock } from 'lucide-react';
import { api } from '@/lib/api';
import { formatBDT, formatDate } from '@/lib/format';
import { Badge } from '@/components/ui/Primitives';
import type { UpcomingRenewalRow } from '@/components/admin/SubscriptionExpiryPanel';

interface NotificationPayload {
  upcomingRenewals?: UpcomingRenewalRow[];
  pendingApprovals?: Array<{
    _id: string;
    name: string;
    tenantCode: string;
    activePlanCode: string;
    createdAt: string;
    latestPayment?: { amount?: number; gateway?: string } | null;
  }>;
}

export function AdminNotificationBell() {
  const [open, setOpen] = useState(false);
  const [renewals, setRenewals] = useState<UpcomingRenewalRow[]>([]);
  const [pending, setPending] = useState<NonNullable<NotificationPayload['pendingApprovals']>>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadAlerts = useCallback(async () => {
    const res = await api.get<NotificationPayload>('/admin/overview');
    setRenewals(res.data.upcomingRenewals || []);
    setPending(res.data.pendingApprovals || []);
  }, []);

  useEffect(() => {
    loadAlerts().catch(() => {});
  }, [loadAlerts]);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  const totalCount = renewals.length + pending.length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) loadAlerts().catch(() => {});
        }}
        title="Subscription Expiry & Approval Notifications"
        aria-label="Admin Notifications"
        className="relative w-9 h-9 rounded-full border border-line-2 bg-surface flex items-center justify-center text-ink-2 hover:text-brand hover:border-brand transition-colors"
      >
        <Bell className="w-4 h-4" />
        {totalCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
            {totalCount > 99 ? '99+' : totalCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-line-2 bg-surface shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between">
            <span className="font-display font-bold text-sm text-ink">
              Super Admin Notifications
            </span>
            <Badge tone={totalCount > 0 ? 'danger' : 'neutral'}>{totalCount}</Badge>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-line">
            {totalCount === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-ink-3">
                All clear! No subscriptions expiring within 7 days and no pending approvals.
              </div>
            ) : (
              <>
                {renewals.map((r) => (
                  <Link
                    key={`ren-${r.tenantId}`}
                    href="/admin/payments?tab=reminders"
                    onClick={() => setOpen(false)}
                    className="block px-4 py-3 hover:bg-bg-2 transition-colors"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          r.daysLeft <= 0 ? 'text-red-400' : 'text-amber-400'
                        }`}
                      />
                      <div className="min-w-0 flex-1 text-xs">
                        <div className="font-bold text-ink truncate">{r.pharmacyName}</div>
                        <div className="text-ink-2 mt-0.5">
                          {r.inGracePeriod
                            ? `Grace period: ${r.graceDaysLeft}d left`
                            : r.daysLeft <= 0
                              ? `Expired on ${formatDate(r.dueDate)}`
                              : `Expires in ${r.daysLeft} day(s) (${formatDate(r.dueDate)})`}
                        </div>
                        <div className="text-[11px] text-ink-3 mt-0.5 flex items-center justify-between">
                          <span>
                            {r.planCode} • {r.billingCycle}
                          </span>
                          <strong className="text-brand tabular-nums">
                            {formatBDT(r.renewalAmount)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}

                {pending.map((p) => (
                  <Link
                    key={`pen-${p._id}`}
                    href="/admin/tenants?status=PENDING_APPROVAL"
                    onClick={() => setOpen(false)}
                    className="block px-4 py-3 hover:bg-bg-2 transition-colors"
                  >
                    <div className="flex items-start gap-2.5">
                      <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1 text-xs">
                        <div className="font-bold text-ink truncate">
                          Approval Pending: {p.name}
                        </div>
                        <div className="text-[11px] text-ink-3 mt-0.5 flex items-center justify-between">
                          <span>
                            {p.activePlanCode} • {formatDate(p.createdAt)}
                          </span>
                          <strong className="text-brand tabular-nums">
                            {formatBDT(p.latestPayment?.amount ?? 0)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </>
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-line bg-bg-2/50 flex items-center justify-between text-xs">
            <Link
              href="/admin"
              onClick={() => setOpen(false)}
              className="font-bold text-brand hover:underline"
            >
              View Overview
            </Link>
            <Link
              href="/admin/payments?tab=reminders"
              onClick={() => setOpen(false)}
              className="font-bold text-ink-2 hover:text-brand"
            >
              Renewal Queue →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
