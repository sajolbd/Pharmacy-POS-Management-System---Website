'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  BellRing,
  Check,
  CheckCircle2,
  CreditCard,
  Mail,
  RefreshCw,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate, formatDateTime } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader, PaginationBar } from '@/components/ui/Primitives';
import { PaginationMeta } from '@/types';

interface PaymentRow {
  _id: string;
  invoiceNumber: string;
  planCode: string;
  billingCycle: string;
  gateway: string;
  gatewayTransactionId?: string;
  payerAccount?: string;
  amount: number;
  discountAmount: number;
  promoCode?: string;
  status: string;
  notes?: string;
  paidAt?: string;
  createdAt: string;
  tenantId?: {
    _id: string;
    name: string;
    tenantCode: string;
    status?: string;
    profile?: { email?: string; phone?: string };
  };
}

interface RenewalQueueItem {
  tenantId: string;
  tenantCode: string;
  pharmacyName: string;
  ownerEmail: string;
  phone: string;
  tenantStatus: string;
  planCode: string;
  planName: string;
  billingCycle: string;
  renewalAmount: number;
  dueDate: string;
  daysLeft: number;
  lastReminderSentAt: string | null;
}

interface EmailLogItem {
  _id: string;
  pharmacyName?: string;
  to: string;
  subject: string;
  type: string;
  amount?: number;
  daysBeforeDue?: number;
  status: 'SENT' | 'LOGGED_NO_SMTP' | 'FAILED';
  errorMessage?: string;
  sentAt: string;
}

function AdminPaymentsInner() {
  const searchParams = useSearchParams();
  const { toast } = useAuth();

  const initialTab = (searchParams.get('tab') as 'payments' | 'reminders' | 'emails') || 'payments';
  const [activeTab, setActiveTab] = useState<'payments' | 'reminders' | 'emails'>(initialTab);

  // Tab 1: Payments
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [page, setPage] = useState(1);
  const [gateway, setGateway] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [rejectRow, setRejectRow] = useState<PaymentRow | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  // Tab 2 & 3: Reminders & Email Logs
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [renewals, setRenewals] = useState<RenewalQueueItem[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLogItem[]>([]);
  const [runningSweep, setRunningSweep] = useState(false);
  const [sendingTenantId, setSendingTenantId] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    const q = new URLSearchParams({ page: String(page), limit: '20', gateway, status });
    const res = await api.get<PaymentRow[]>(`/admin/payments?${q.toString()}`);
    setRows(res.data);
    setMeta(res.meta);
  }, [page, gateway, status]);

  const loadReminders = useCallback(async () => {
    const res = await api.get<{
      smtpConfigured: boolean;
      upcomingRenewals: RenewalQueueItem[];
      emailLogs: EmailLogItem[];
    }>('/admin/billing/reminders?withinDays=14');
    setSmtpConfigured(res.data.smtpConfigured);
    setRenewals(res.data.upcomingRenewals);
    setEmailLogs(res.data.emailLogs);
  }, []);

  useEffect(() => {
    loadPayments().catch(() => {});
  }, [loadPayments]);

  useEffect(() => {
    loadReminders().catch(() => {});
  }, [loadReminders]);

  async function updatePayment(id: string, nextStatus: string, notes?: string) {
    try {
      const res = await api.patch(`/admin/payments/${id}`, { status: nextStatus, notes });
      toast(res.message || `Payment marked as ${nextStatus}`);
      await Promise.all([loadPayments(), loadReminders()]);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Update failed', 'error');
    }
  }

  async function runAutoSweep(tenantId?: string) {
    if (tenantId) setSendingTenantId(tenantId);
    else setRunningSweep(true);
    try {
      const res = await api.post<{ checked: number; remindersSent: number; expiredCount: number }>(
        '/admin/billing/run-reminders',
        tenantId ? { tenantId } : { reminderWindowDays: 7 }
      );
      toast(
        res.message ||
          `Sent ${res.data.remindersSent} renewal reminder(s), expired ${res.data.expiredCount}`
      );
      await loadReminders();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Reminder sweep failed', 'error');
    } finally {
      setRunningSweep(false);
      setSendingTenantId(null);
    }
  }

  const pendingCount = rows.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments, Approvals &"
        accent="7-Day Reminders"
        subtitle="Verify registration/renewal payments to activate pharmacies, and automate 7-day advance billing reminder emails."
      />

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-2 transition-colors ${
            activeTab === 'payments'
              ? 'bg-brand text-brand-on border-brand'
              : 'bg-surface border-line text-ink-2 hover:border-brand/50'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          Payments &amp; Approvals
          {pendingCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-[#04140C] text-[10px] font-extrabold">
              {pendingCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reminders')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-2 transition-colors ${
            activeTab === 'reminders'
              ? 'bg-brand text-brand-on border-brand'
              : 'bg-surface border-line text-ink-2 hover:border-brand/50'
          }`}
        >
          <BellRing className="w-3.5 h-3.5" />
          7-Day Renewal Alerts ({renewals.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('emails')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-2 transition-colors ${
            activeTab === 'emails'
              ? 'bg-brand text-brand-on border-brand'
              : 'bg-surface border-line text-ink-2 hover:border-brand/50'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          Email Delivery Logs ({emailLogs.length})
        </button>
      </div>

      {/* TAB 1: PAYMENTS & APPROVALS */}
      {activeTab === 'payments' && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <select
              value={gateway}
              onChange={(e) => {
                setGateway(e.target.value);
                setPage(1);
              }}
              className="tc-input w-44"
            >
              <option value="ALL">All Gateways</option>
              <option value="BKASH">bKash</option>
              <option value="NAGAD">Nagad</option>
              <option value="SSLCOMMERZ">SSLCommerz</option>
              <option value="MANUAL">Manual / Bank</option>
            </select>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="tc-input w-44"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending Approval</option>
              <option value="COMPLETED">Completed</option>
              <option value="FAILED">Failed / Rejected</option>
              <option value="REFUNDED">Refunded</option>
            </select>
            <Button
              size="sm"
              variant={status === 'PENDING' ? 'brand' : 'ghost'}
              onClick={() => {
                setStatus(status === 'PENDING' ? 'ALL' : 'PENDING');
                setPage(1);
              }}
            >
              Pending Only
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase text-ink-3">
                <tr>
                  <th className="py-3 px-3">Invoice</th>
                  <th className="py-3 px-3">Pharmacy</th>
                  <th className="py-3 px-3">Plan / Cycle</th>
                  <th className="py-3 px-3">Gateway, Sender &amp; TrxID</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((p) => (
                  <tr
                    key={p._id}
                    className={`hover:bg-bg-2/40 ${p.status === 'PENDING' ? 'bg-amber-500/[0.04]' : ''}`}
                  >
                    <td className="py-3 px-3 font-mono text-xs font-bold">
                      <div>{p.invoiceNumber}</div>
                      <div className="text-[11px] text-ink-3 font-sans">
                        {formatDateTime(p.paidAt || p.createdAt)}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-ink">{p.tenantId?.name || 'Unknown'}</div>
                      <div className="text-xs text-ink-3 font-mono">
                        {p.tenantId?.tenantCode}
                        {p.tenantId?.profile?.phone ? ` • ${p.tenantId.profile.phone}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <Badge tone="brand">{p.planCode}</Badge>
                      <span className="ml-1.5 text-ink-3">{p.billingCycle}</span>
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          tone={
                            p.gateway === 'BKASH'
                              ? 'bkash'
                              : p.gateway === 'NAGAD'
                                ? 'nagad'
                                : 'info'
                          }
                        >
                          <CreditCard className="w-3 h-3" /> {p.gateway}
                        </Badge>
                        {p.payerAccount && (
                          <span className="text-[11px] text-ink-2">{p.payerAccount}</span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-ink mt-1">
                        {p.gatewayTransactionId || (
                          <span className="text-amber-400">No TrxID submitted</span>
                        )}
                      </div>
                      {p.notes && (
                        <div className="text-[11px] text-ink-3 truncate max-w-xs">{p.notes}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-bold tabular-nums">
                      <div>{formatBDT(p.amount)}</div>
                      {p.discountAmount > 0 && (
                        <div className="text-[11px] text-brand">
                          -{formatBDT(p.discountAmount)} ({p.promoCode})
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        tone={
                          p.status === 'COMPLETED'
                            ? 'success'
                            : p.status === 'PENDING'
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {p.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex gap-1.5">
                        {p.status === 'PENDING' && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => updatePayment(p._id, 'COMPLETED', 'Verified by Super Admin')}
                            >
                              <Check className="w-3.5 h-3.5" /> Verify &amp; Activate
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setRejectRow(p);
                                setRejectNote('');
                              }}
                            >
                              <XCircle className="w-3.5 h-3.5 text-[var(--danger)]" />
                            </Button>
                          </>
                        )}
                        {p.status === 'COMPLETED' && p.amount > 0 && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => updatePayment(p._id, 'REFUNDED')}
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Refund
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar meta={meta} onPageChange={setPage} />
        </Card>
      )}

      {/* TAB 2: 7-DAY RENEWAL REMINDERS */}
      {activeTab === 'reminders' && (
        <div className="space-y-4">
          <Card className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display font-bold text-base">
                  Automated 7-Day Advance Billing Reminders
                </h3>
                <Badge tone={smtpConfigured ? 'success' : 'warning'}>
                  {smtpConfigured ? 'SMTP Live Inbox Delivery' : 'SMTP Not Set (Logged in DB)'}
                </Badge>
              </div>
              <p className="text-xs text-ink-3 max-w-2xl">
                Runs automatically every day at <strong>9:00 AM BDT</strong> via Vercel Cron. Any
                monthly/yearly paid pharmacy within <strong>7 days</strong> of expiry receives an
                email with their exact payable amount in BDT, due date, and bKash/Nagad merchant
                numbers. Expired accounts automatically transition to <code>PAST_DUE</code>.
              </p>
            </div>
            <Button onClick={() => runAutoSweep()} disabled={runningSweep}>
              <RefreshCw className={`w-4 h-4 ${runningSweep ? 'animate-spin' : ''}`} />
              {runningSweep ? 'Running Sweep...' : 'Run 7-Day Auto-Reminder Now'}
            </Button>
          </Card>

          <Card className="p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs uppercase text-ink-3">
                  <tr>
                    <th className="py-3 px-3">Pharmacy &amp; Email</th>
                    <th className="py-3 px-3">Plan / Cycle</th>
                    <th className="py-3 px-3 text-right">Renewal Amount</th>
                    <th className="py-3 px-3">Due Date &amp; Countdown</th>
                    <th className="py-3 px-3">Last Mail Sent</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {renewals.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs text-ink-3">
                        No paid pharmacies are due for renewal within the next 14 days.
                      </td>
                    </tr>
                  ) : (
                    renewals.map((r) => (
                      <tr key={r.tenantId} className="hover:bg-bg-2/40">
                        <td className="py-3 px-3">
                          <div className="font-bold text-ink">{r.pharmacyName}</div>
                          <div className="text-xs text-ink-3 font-mono">
                            {r.ownerEmail} • {r.phone}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs">
                          <Badge tone="brand">{r.planName}</Badge>
                          <span className="ml-1.5 text-ink-3">{r.billingCycle}</span>
                        </td>
                        <td className="py-3 px-3 text-right font-display font-extrabold text-brand tabular-nums">
                          {formatBDT(r.renewalAmount)}
                        </td>
                        <td className="py-3 px-3 text-xs">
                          <div className="font-semibold text-ink">{formatDate(r.dueDate)}</div>
                          <Badge
                            tone={
                              r.daysLeft <= 0 ? 'danger' : r.daysLeft <= 7 ? 'warning' : 'info'
                            }
                          >
                            {r.daysLeft <= 0
                              ? `Overdue (${Math.abs(r.daysLeft)}d)`
                              : `${r.daysLeft} day(s) left`}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-xs text-ink-3">
                          {r.lastReminderSentAt ? formatDateTime(r.lastReminderSentAt) : 'Not sent yet'}
                        </td>
                        <td className="py-3 px-3 text-right">
                          {r.lastReminderSentAt ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled
                              title={`Already sent on ${formatDateTime(r.lastReminderSentAt)}`}
                              className="opacity-70 cursor-not-allowed"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-brand" />
                              Mail Sent
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={sendingTenantId === r.tenantId}
                              onClick={() => runAutoSweep(r.tenantId)}
                            >
                              <Send className="w-3.5 h-3.5" />
                              {sendingTenantId === r.tenantId ? 'Sending...' : 'Send Email Now'}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: EMAIL DELIVERY LOGS */}
      {activeTab === 'emails' && (
        <Card className="p-5">
          {!smtpConfigured && (
            <div className="mb-4 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
              <strong>Note:</strong> Live SMTP credentials (<code>SMTP_HOST</code>,{' '}
              <code>SMTP_USER</code>, <code>SMTP_PASS</code>) are not configured on backend Vercel
              Environment Variables yet. Every email is cleanly generated and recorded below with{' '}
              <code>LOGGED_NO_SMTP</code>. Add Gmail App Password or Resend SMTP env vars on Vercel
              to deliver straight to owners&apos; inboxes.
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase text-ink-3">
                <tr>
                  <th className="py-3 px-3">Sent At</th>
                  <th className="py-3 px-3">Recipient &amp; Pharmacy</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Subject</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {emailLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-ink-3">
                      No billing or approval emails dispatched yet.
                    </td>
                  </tr>
                ) : (
                  emailLogs.map((log) => (
                    <tr key={log._id} className="hover:bg-bg-2/40 text-xs">
                      <td className="py-3 px-3 text-ink-3 whitespace-nowrap">
                        {formatDateTime(log.sentAt)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-ink">{log.pharmacyName || 'Platform'}</div>
                        <div className="font-mono text-[11px] text-ink-3">{log.to}</div>
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          tone={
                            log.type === 'PAYMENT_APPROVED'
                              ? 'success'
                              : log.type === 'PAYMENT_REJECTED' || log.type === 'SUBSCRIPTION_PAST_DUE'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {log.type}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-ink-2 max-w-md truncate">{log.subject}</td>
                      <td className="py-3 px-3 text-right font-bold tabular-nums">
                        {log.amount !== undefined ? formatBDT(log.amount) : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          tone={
                            log.status === 'SENT'
                              ? 'success'
                              : log.status === 'LOGGED_NO_SMTP'
                                ? 'info'
                                : 'danger'
                          }
                        >
                          {log.status}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Reject Payment Modal */}
      <Modal
        open={Boolean(rejectRow)}
        onClose={() => setRejectRow(null)}
        title={`Reject Payment ${rejectRow?.invoiceNumber || ''}`}
        subtitle="The pharmacy remains locked and will be emailed with your reason to resubmit."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!rejectRow) return;
            await updatePayment(
              rejectRow._id,
              'FAILED',
              rejectNote.trim() || 'Transaction ID could not be verified'
            );
            setRejectRow(null);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Reason *</label>
            <textarea
              required
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="e.g. TrxID did not match merchant account statement"
              className="tc-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRejectRow(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger">
              Reject &amp; Notify Owner
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function AdminPaymentsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-ink-3">Loading payments...</div>}>
      <AdminPaymentsInner />
    </Suspense>
  );
}
