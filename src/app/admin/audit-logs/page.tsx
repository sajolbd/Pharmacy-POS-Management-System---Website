'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { Badge, Card, PageHeader, PaginationBar } from '@/components/ui/Primitives';
import { PaginationMeta } from '@/types';

interface AuditRow {
  _id: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  module: string;
  action: string;
  summary: string;
  createdAt: string;
  tenantId?: { name: string; tenantCode: string } | null;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const q = new URLSearchParams({
      page: String(page),
      limit: '25',
      ...(search ? { search } : {}),
    });
    const res = await api.get<AuditRow[]>(`/admin/audit-logs?${q.toString()}`);
    setLogs(res.data);
    setMeta(res.meta);
  }, [page, search]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform"
        accent="Audit Logs"
        subtitle="Immutable chronological record of Super Admin and cross-tenant security events."
      />
      <Card className="p-5">
        <div className="relative max-w-md mb-4">
          <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search summary, actor email, action..."
            className="tc-input pl-10"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Tenant</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Module / Action</th>
                <th className="py-2.5 px-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="py-3 px-3 whitespace-nowrap text-ink-3">
                    {formatDateTime(l.createdAt)}
                  </td>
                  <td className="py-3 px-3 font-mono">
                    {l.tenantId ? `${l.tenantId.name} (${l.tenantId.tenantCode})` : 'PLATFORM'}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-ink">{l.actorName}</div>
                    <div className="text-ink-3">{l.actorEmail}</div>
                  </td>
                  <td className="py-3 px-3">
                    <Badge tone="brand">{l.module}</Badge>{' '}
                    <span className="font-mono text-ink-2">{l.action}</span>
                  </td>
                  <td className="py-3 px-3 text-ink-2">{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar meta={meta} onPageChange={setPage} />
      </Card>
    </div>
  );
}
