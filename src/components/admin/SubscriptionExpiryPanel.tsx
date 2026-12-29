'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, BellRing, CalendarClock, CheckCircle2, Mail, Send } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate } from '@/lib/format';
import { Badge, Button, Card } from '@/components/ui/Primitives';

export interface UpcomingRenewalRow {
  tenantId: string;
  tenantCode: string;
  pharmacyName: string;
  ownerEmail: string;
  phone: string;
  tenantStatus: string;
  subscriptionStatus?: string;
  planCode: string;
  planName: string;
  billingCycle: string;
  renewalAmount: number;
  startDate?: string;
  dueDate: string;
  daysLeft: number;
  inGracePeriod?: boolean;
  graceEndsAt?: string | null;
  graceDaysLeft?: number;
  lastReminderSentAt?: string | null;
}

export interface ActiveSubscriptionRow {
  _id: string;
  tenantId: string;
  tenantCode: string;
  pharmacyName: string;
  ownerEmail: string;
  phone: string;
  tenantStatus: string;
  subscriptionStatus: string;
  planCode: string;
  planName: string;
  billingCycle: string;
  startDate: string;
  validUntil: string;
  daysLeft: number;
  amount: number;
  inGracePeriod?: boolean;
  graceEndsAt?: string | null;
  graceDaysLeft?: number;
}

interface Props {
  upcomingRenewals: UpcomingRenewalRow[];
  activeSubscriptions: ActiveSubscriptionRow[];
  onRefresh: () => Promise<void>;
}

function renderExpiryBadge(row: {
  planCode: string;
  daysLeft: number;
  inGracePeriod?: boolean;
  graceDaysLeft?: number;
}) {
  if (row.planCode === 'FREE') {
    return <Badge tone="neutral">Free Forever</Badge>;
  }
  if (row.inGracePeriod) {
    return (
      <Badge tone="danger">
        Grace: {row.graceDaysLeft ?? 0}d left
      </Badge>
    );
  }
  if (row.daysLeft < 0) {
    return <Badge tone="danger">Expired {Math.abs(row.daysLeft)}d ago</Badge>;
  }
  if (row.daysLeft === 0) {
    return <Badge tone="danger">Expires Today</Badge>;
  }
  if (row.daysLeft <= 7) {
    return <Badge tone="warning">Expires in {row.daysLeft}d</Badge>;
  }
  return <Badge tone="success">{row.daysLeft}d left</Badge>;
}

export function SubscriptionExpiryPanel({
  upcomingRenewals,
  activeSubscriptions,
  onRefresh,
}: Props) {
  const { toast } = useAuth();
  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);

  async function sendSingleReminder(row: UpcomingRenewalRow) {
    setRemindingId(row.tenantId);
    try {
      await api.post('/admin/billing/run-reminders', {
        reminderWindowDays: 7,
        tenantId: row.tenantId,
      });
      toast(`Renewal reminder sent to ${row.pharmacyName} (${row.ownerEmail})`);
      await onRefresh();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Could not send reminder', 'error');
    } finally {
      setRemindingId(null);
    }
  }

  async function runAllReminders() {
    setRunningAll(true);
    try {
      const res = await api.post<{ remindersSent: number; checked: number }>(
        '/admin/billing/run-reminders',
        { reminderWindowDays: 7 }
      );
      toast(
        `Reminder check done: ${res.data.remindersSent} email(s) sent out of ${res.data.checked} checked.`
      );
      await onRefresh();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to run reminders', 'error');
    } finally {
      setRunningAll(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* 7-Day Expiry Notifications Alert Card */}
      {upcomingRenewals.length > 0 && (
        <Card className="p-5 border-2 border-red-500/40 bg-red-500/5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-ink flex items-center gap-2">
                  Subscription Expiry Notifications (≤7 Days)
                  <Badge tone="danger">{upcomingRenewals.length} Alert(s)</Badge>
                </h3>
                <p className="text-xs text-ink-3">
                  এই ফার্মেসিগুলোর সাবস্ক্রিপশন আগামী ৭ দিনের মধ্যে শেষ হচ্ছে বা মেয়াদ পার হয়েছে।
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                disabled={runningAll}
                onClick={runAllReminders}
              >
                <Mail className="w-3.5 h-3.5" />
                {runningAll ? 'Sending...' : 'Send All 7d Reminders'}
              </Button>
              <Link
                href="/admin/payments?tab=reminders"
                className="text-xs font-bold text-brand hover:underline"
              >
                Renewal Queue →
              </Link>
            </div>
          </div>

          <div className="space-y-2.5">
            {upcomingRenewals.map((r) => (
              <div
                key={r.tenantId}
                className="p-3.5 rounded-xl bg-surface border border-line flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 ${
                        r.daysLeft <= 0 ? 'text-red-400' : 'text-amber-400'
                      }`}
                    />
                    <span className="font-bold text-sm text-ink">{r.pharmacyName}</span>
                    <Badge tone="info">
                      {r.planCode} • {r.billingCycle}
                    </Badge>
                    {renderExpiryBadge(r)}
                  </div>
                  <div className="text-xs text-ink-3 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span>{r.tenantCode}</span>
                    <span>
                      {r.ownerEmail} • {r.phone}
                    </span>
                    {r.startDate && (
                      <span>
                        Started: <strong className="text-ink-2">{formatDate(r.startDate)}</strong>
                      </span>
                    )}
                    <span>
                      Expires:{' '}
                      <strong className={r.daysLeft <= 0 ? 'text-red-400' : 'text-amber-300'}>
                        {formatDate(r.dueDate)}
                      </strong>
                    </span>
                    {r.inGracePeriod && r.graceEndsAt && (
                      <span className="text-red-400 font-semibold">
                        Locks on {formatDate(r.graceEndsAt)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <div className="text-left lg:text-right">
                    <div className="font-display font-extrabold text-base text-brand tabular-nums">
                      {formatBDT(r.renewalAmount)}
                    </div>
                    <div className="text-[11px] text-ink-3">
                      {r.lastReminderSentAt
                        ? `Reminded ${formatDate(r.lastReminderSentAt)}`
                        : 'Not reminded yet'}
                    </div>
                  </div>
                  {r.lastReminderSentAt ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled
                      className="opacity-70 cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-brand" />
                      Mail Sent
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={remindingId === r.tenantId}
                      onClick={() => sendSingleReminder(r)}
                    >
                      <Send className="w-3.5 h-3.5" />
                      {remindingId === r.tenantId ? 'Sending...' : 'Remind'}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* All Subscribed Pharmacies & Validity Dates */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand/15 text-brand flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-ink">
                Pharmacy Subscriptions &amp; Validity Dates ({activeSubscriptions.length})
              </h3>
              <p className="text-xs text-ink-3">
                প্রতিটি ফার্মেসির সাবস্ক্রিপশন শুরুর তারিখ, শেষ হওয়ার তারিখ ও বাকি দিন (শীঘ্রই শেষ হওয়াগুলো উপরে)
              </p>
            </div>
          </div>
          <Link href="/admin/tenants" className="text-xs font-bold text-brand hover:underline">
            Manage All Tenants →
          </Link>
        </div>

        {activeSubscriptions.length === 0 ? (
          <div className="py-8 text-center text-xs text-ink-3">
            No active pharmacy subscriptions yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase text-ink-3">
                  <th className="py-2.5 pr-3">Pharmacy</th>
                  <th className="py-2.5 px-3">Plan &amp; Cycle</th>
                  <th className="py-2.5 px-3">Start Date</th>
                  <th className="py-2.5 px-3">Expiry Date</th>
                  <th className="py-2.5 px-3">Time Left</th>
                  <th className="py-2.5 pl-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {activeSubscriptions.map((sub) => {
                  const expiringSoon = sub.planCode !== 'FREE' && sub.daysLeft <= 7;
                  return (
                    <tr
                      key={sub._id}
                      className={expiringSoon ? 'bg-amber-500/5' : undefined}
                    >
                      <td className="py-3 pr-3">
                        <div className="font-bold text-ink">{sub.pharmacyName}</div>
                        <div className="text-[11px] text-ink-3 font-mono">
                          {sub.tenantCode} • {sub.phone}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <Badge tone="brand">{sub.planCode}</Badge>
                          <span className="text-[11px] text-ink-3">{sub.billingCycle}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-ink-2 whitespace-nowrap">
                        {formatDate(sub.startDate)}
                      </td>
                      <td className="py-3 px-3 font-mono whitespace-nowrap">
                        <span
                          className={
                            sub.planCode === 'FREE'
                              ? 'text-ink-3'
                              : sub.daysLeft <= 0
                                ? 'text-red-400 font-bold'
                                : sub.daysLeft <= 7
                                  ? 'text-amber-300 font-bold'
                                  : 'text-ink font-semibold'
                          }
                        >
                          {sub.planCode === 'FREE' ? 'No Expiry' : formatDate(sub.validUntil)}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {renderExpiryBadge(sub)}
                      </td>
                      <td className="py-3 pl-3 text-right font-display font-bold tabular-nums text-ink whitespace-nowrap">
                        {formatBDT(sub.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
