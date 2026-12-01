'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle2, Search, Sliders } from 'lucide-react';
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
  metrics: { branches: number; users: number; salesCount: number; gmv: number };
}

export default function AdminTenantsPage() {
  const { toast } = useAuth();
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [editTenant, setEditTenant] = useState<TenantRow | null>(null);
  const [overrideForm, setOverrideForm] = useState({
    planCode: 'PROFESSIONAL' as PlanCode,
    maxBranches: '',
    maxUsers: '',
  });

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
    try {
      await api.patch(`/admin/tenants/${id}/status`, { status, reason });
      toast(`Tenant status updated to ${status}`);
      loadTenants();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Update failed', 'error');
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy"
        accent="Tenants"
        subtitle="Approve registrations, monitor GMV/usage, manage plan overrides, and suspend abusive accounts."
      />

      <Card className="p-4 sm:p-5">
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
            <option value="ACTIVE">Active</option>
            <option value="TRIAL">Trial</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="PAST_DUE">Past Due</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-3 px-3">Pharmacy & Code</th>
                <th className="py-3 px-3">Plan</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Usage</th>
                <th className="py-3 px-3 text-right">POS GMV</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tenants.map((t) => (
                <tr key={t._id} className="hover:bg-bg-2/50">
                  <td className="py-3.5 px-3">
                    <div className="font-bold text-ink">{t.name}</div>
                    <div className="text-xs text-ink-3 font-mono">
                      {t.tenantCode} • {t.profile.email}
                      {t.customSubdomain ? ` • ${t.customSubdomain}.pharmacookies.com` : ''}
                    </div>
                    <div className="text-[11px] text-ink-3">Joined {formatDate(t.createdAt)}</div>
                  </td>
                  <td className="py-3.5 px-3">
                    <Badge tone="brand">{t.activePlanCode}</Badge>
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
                  <td className="py-3.5 px-3 text-right tabular-nums text-xs text-ink-2">
                    <div>{t.metrics.branches} branches • {t.metrics.users} users</div>
                    <div className="text-ink-3">{t.metrics.salesCount} invoices</div>
                  </td>
                  <td className="py-3.5 px-3 text-right font-bold tabular-nums text-ink">
                    {formatBDT(t.metrics.gmv)}
                  </td>
                  <td className="py-3.5 px-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {(t.status === 'PENDING_APPROVAL' || t.status === 'SUSPENDED') && (
                        <Button
                          size="sm"
                          onClick={() => setStatus(t._id, 'ACTIVE')}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </Button>
                      )}
                      {t.status !== 'SUSPENDED' && (
                        <Button
                          size="sm"
                          variant="ghost"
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
                            maxBranches: t.limitOverrides?.maxBranches ? String(t.limitOverrides.maxBranches) : '',
                            maxUsers: t.limitOverrides?.maxUsers ? String(t.limitOverrides.maxUsers) : '',
                          });
                        }}
                      >
                        <Sliders className="w-3.5 h-3.5" /> Limits
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar meta={meta} onPageChange={setPage} />
      </Card>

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
