'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Ban, CheckCircle2, CreditCard, Search, Sliders, XCircle } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader, PaginationBar } from '@/components/ui/Primitives';
import { PaginationMeta, PlanCode } from '@/types';

interface TenantRow {
  _id: string;
  tenantCode: string;
  name: string;
  slug: string;
  customSubdomain?: string;
  status: string;
  activePlanCode: PlanCode;
  profile: { email: string; phone: string; city?: string };
  limitOverrides?: { maxBranches?: number; maxUsers?: number; maxMedicines?: number };
  createdAt: string;
  latestSubscription?: {
    _id: string;
    planCode: PlanCode;
    billingCycle: string;
    status: string;
    currentPeriodEnd: string;
    finalAmount: number;
  } | null;
  latestPayment?: {
    _id: string;
    invoiceNumber: string;
    gateway: string;
    payerAccount?: string;
    gatewayTransactionId?: string;
    amount: number;
    status: string;
    notes?: string;
  } | null;
  metrics: { branches: number; users: number; salesCount: number; gmv: number };
}

function AdminTenantsInner() {
  const searchParams = useSearchParams();
  const { toast } = useAuth();
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'ALL');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editTenant, setEditTenant] = useState<TenantRow | null>(null);
  const [overrideForm, setOverrideForm] = useState({
    planCode: 'PROFESSIONAL' as PlanCode,
    maxBranches: '',
    maxUsers: '',
  });

  const [rejectTarget, setRejectTarget] = useState<TenantRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadTenants = useCallback(async () => {
    const q = new URLSearchParams({
      page: String(page),
      limit: '15',
      status: statusFilter,
      ...(search ? { search } : {}),
    });
    const res = await api.get<TenantRow[]>(`/admin/tenants?${q.toString()}`);
    setTenants(res.data);
    setMeta(res.meta);
  }, [page, statusFilter, search]);

  useEffect(() => {
    loadTenants().catch(() => {});
  }, [loadTenants]);

  async function setStatus(id: string, status: string, reason?: string) {
    setBusyId(id);
    try {
      await api.patch(`/admin/tenants/${id}/status`, { status, reason });
      toast(`Tenant status updated to ${status}`);
      loadTenants();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Update failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function approveWithPayment(t: TenantRow) {
    setBusyId(t._id);
    try {
      await api.post(`/admin/tenants/${t._id}/approve-payment`, {
        paymentId: t.latestPayment?._id,
        notes: 'Payment verified & approved by Super Admin',
      });
      toast(`Payment verified and "${t.name}" is now ACTIVE!`);
      loadTenants();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Approval failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function submitRejection(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectTarget || !rejectReason.trim()) return;
    setBusyId(rejectTarget._id);
    try {
      await api.post(`/admin/tenants/${rejectTarget._id}/reject-payment`, {
        paymentId: rejectTarget.latestPayment?._id,
        reason: rejectReason.trim(),
      });
      toast(`Payment rejected for "${rejectTarget.name}" — owner emailed to resubmit`);
      setRejectTarget(null);
      setRejectReason('');
      loadTenants();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Rejection failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function saveOverrides(e: React.FormEvent) {
    e.preventDefault();
    if (!editTenant) return;
    try {
      const limitOverrides: Record<string, number> = {};
      if (overrideForm.maxBranches) limitOverrides.maxBranches = Number(overrideForm.maxBranches);
      if (overrideForm.maxUsers) limitOverrides.maxUsers = Number(overrideForm.maxUsers);

      await api.patch(`/admin/tenants/${editTenant._id}/overrides`, {
        planCode: overrideForm.planCode,
        ...(Object.keys(limitOverrides).length ? { limitOverrides } : {}),
      });
      toast('Tenant plan & quota overrides saved');
      setEditTenant(null);
      loadTenants();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to save overrides', 'error');
    }
  }

  const quickFilters = [
    { key: 'ALL', label: 'All Pharmacies' },
    { key: 'PENDING_APPROVAL', label: 'Pending Approval' },
    { key: 'ACTIVE', label: 'Active' },
    { key: 'PAST_DUE', label: 'Past Due' },
    { key: 'SUSPENDED', label: 'Suspended' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy"
        accent="Tenants & Approvals"
        subtitle="Verify registration payments & TrxIDs, approve pharmacy access, manage plan overrides, and monitor GMV."
      />

      <Card className="p-4 sm:p-5">
        {/* Quick Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {quickFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setStatusFilter(f.key);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                statusFilter === f.key
                  ? f.key === 'PENDING_APPROVAL'
                    ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                    : 'bg-brand text-brand-on border-brand'
                  : 'bg-bg border-line text-ink-2 hover:border-brand/50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by pharmacy name, PHM code, email..."
              className="tc-input pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="tc-input sm:w-48"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="ACTIVE">Active</option>
            <option value="TRIAL">Trial</option>
            <option value="PAST_DUE">Past Due</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-3 px-3">Pharmacy & Owner</th>
                <th className="py-3 px-3">Plan & Renewal</th>
                <th className="py-3 px-3">Payment & TrxID</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Usage & GMV</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tenants.map((t) => {
                const lp = t.latestPayment;
                const needsVerification =
                  t.status === 'PENDING_APPROVAL' ||
                  t.status === 'PAST_DUE' ||
                  lp?.status === 'PENDING';
                return (
                  <tr
                    key={t._id}
                    className={`hover:bg-bg-2/50 ${
                      t.status === 'PENDING_APPROVAL' ? 'bg-amber-500/[0.04]' : ''
                    }`}
                  >
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-ink">{t.name}</div>
                      <div className="text-xs text-ink-3 font-mono">
                        {t.tenantCode} • {t.profile.email}
                      </div>
                      <div className="text-[11px] text-ink-3">
                        {t.profile.phone} • Joined {formatDate(t.createdAt)}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-xs">
                      <div className="flex items-center gap-1.5">
                        <Badge tone="brand">{t.activePlanCode}</Badge>
                        <span className="text-ink-3">
                          {t.latestSubscription?.billingCycle || 'MONTHLY'}
                        </span>
                      </div>
                      {t.latestSubscription?.currentPeriodEnd && (
                        <div className="text-[11px] text-ink-3 mt-1">
                          Valid until: {formatDate(t.latestSubscription.currentPeriodEnd)}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-xs">
                      {lp ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-ink tabular-nums">
                              {formatBDT(lp.amount)}
                            </span>
                            <Badge
                              tone={
                                lp.gateway === 'BKASH'
                                  ? 'bkash'
                                  : lp.gateway === 'NAGAD'
                                    ? 'nagad'
                                    : 'info'
                              }
                            >
                              <CreditCard className="w-3 h-3" /> {lp.gateway}
                            </Badge>
                            <Badge
                              tone={
                                lp.status === 'COMPLETED'
                                  ? 'success'
                                  : lp.status === 'PENDING'
                                    ? 'warning'
                                    : 'danger'
                              }
                            >
                              {lp.status}
                            </Badge>
                          </div>
                          <div className="font-mono text-[11px] text-ink-2">
                            {lp.gatewayTransactionId ? (
                              <>TrxID: {lp.gatewayTransactionId}</>
                            ) : (
                              <span className="text-amber-400">TrxID not submitted</span>
                            )}
                          </div>
                          {lp.payerAccount && (
                            <div className="text-[11px] text-ink-3">From: {lp.payerAccount}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-ink-3">No payment record</span>
                      )}
                    </td>

                    <td className="py-3.5 px-3">
                      <Badge
                        tone={
                          t.status === 'ACTIVE'
                            ? 'success'
                            : t.status === 'TRIAL'
                              ? 'info'
                              : t.status === 'PENDING_APPROVAL'
                                ? 'warning'
                                : 'danger'
                        }
                      >
                        {t.status}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-3 text-right tabular-nums text-xs">
                      <div className="font-bold text-ink">{formatBDT(t.metrics.gmv)}</div>
                      <div className="text-ink-3">
                        {t.metrics.branches} br • {t.metrics.users} usr
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-right">
                      <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                        {needsVerification && (
                          <Button
                            size="sm"
                            disabled={busyId === t._id}
                            onClick={() => approveWithPayment(t)}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verify &amp; Approve
                          </Button>
                        )}
                        {needsVerification && lp?.status === 'PENDING' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busyId === t._id}
                            onClick={() => {
                              setRejectTarget(t);
                              setRejectReason('');
                            }}
                          >
                            <XCircle className="w-3.5 h-3.5 text-[var(--danger)]" /> Reject
                          </Button>
                        )}
                        {t.status === 'SUSPENDED' && (
                          <Button
                            size="sm"
                            disabled={busyId === t._id}
                            onClick={() => setStatus(t._id, 'ACTIVE')}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Restore
                          </Button>
                        )}
                        {t.status !== 'SUSPENDED' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Suspend Pharmacy"
                            disabled={busyId === t._id}
                            onClick={() => setStatus(t._id, 'SUSPENDED', 'Suspended by admin')}
                          >
                            <Ban className="w-3.5 h-3.5 text-[var(--danger)]" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditTenant(t);
                            setOverrideForm({
                              planCode: t.activePlanCode,
                              maxBranches: t.limitOverrides?.maxBranches
                                ? String(t.limitOverrides.maxBranches)
                                : '',
                              maxUsers: t.limitOverrides?.maxUsers
                                ? String(t.limitOverrides.maxUsers)
                                : '',
                            });
                          }}
                        >
                          <Sliders className="w-3.5 h-3.5" /> Limits
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <PaginationBar meta={meta} onPageChange={setPage} />
      </Card>

      {/* Reject Payment Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject Payment Proof — ${rejectTarget?.name || ''}`}
        subtitle="The pharmacy stays locked and receives an email with your reason so they can resubmit a valid TrxID."
      >
        <form onSubmit={submitRejection} className="space-y-4">
          {rejectTarget?.latestPayment && (
            <div className="p-3 rounded-xl bg-bg-2 border border-line text-xs space-y-1">
              <div>
                <strong>Invoice:</strong> {rejectTarget.latestPayment.invoiceNumber} •{' '}
                <strong>Amount:</strong> {formatBDT(rejectTarget.latestPayment.amount)}
              </div>
              <div className="font-mono">
                {rejectTarget.latestPayment.gateway} • TrxID:{' '}
                {rejectTarget.latestPayment.gatewayTransactionId || 'None'}
              </div>
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Rejection Reason *</label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. TrxID not found in bKash merchant statement, or amount paid was short."
              className="tc-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={busyId === rejectTarget?._id}>
              Reject Payment &amp; Notify Owner
            </Button>
          </div>
        </form>
      </Modal>

      {/* Limits Override Modal */}
      <Modal
        open={Boolean(editTenant)}
        onClose={() => setEditTenant(null)}
        title={`Configure Tenant — ${editTenant?.name || ''}`}
        subtitle="Switch subscription tier or override plan usage quotas for this pharmacy."
      >
        <form onSubmit={saveOverrides} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Active Subscription Plan</label>
            <select
              value={overrideForm.planCode}
              onChange={(e) => setOverrideForm({ ...overrideForm, planCode: e.target.value as PlanCode })}
              className="tc-input"
            >
              <option value="FREE">FREE</option>
              <option value="BASIC">BASIC</option>
              <option value="PROFESSIONAL">PROFESSIONAL</option>
              <option value="ENTERPRISE">ENTERPRISE</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Max Branches Override</label>
              <input
                type="number"
                min={1}
                placeholder="Default from plan"
                value={overrideForm.maxBranches}
                onChange={(e) => setOverrideForm({ ...overrideForm, maxBranches: e.target.value })}
                className="tc-input"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Max Users Override</label>
              <input
                type="number"
                min={1}
                placeholder="Default from plan"
                value={overrideForm.maxUsers}
                onChange={(e) => setOverrideForm({ ...overrideForm, maxUsers: e.target.value })}
                className="tc-input"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditTenant(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Overrides</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function AdminTenantsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-ink-3">Loading tenants...</div>}>
      <AdminTenantsInner />
    </Suspense>
  );
}
