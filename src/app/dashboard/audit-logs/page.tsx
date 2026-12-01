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
}

export default function TenantAuditLogsPage() {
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
    const res = await api.get<AuditRow[]>(`/tenant/audit-logs?${q.toString()}`);
    setLogs(res.data);
    setMeta(res.meta);
  }, [page, search]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity &"
        accent="Audit Trail"
        subtitle="Complete tenant-isolated history of POS billing, stock edits, purchases, payments, and settings."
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
            placeholder="Search activity summary, staff email, action..."
            className="tc-input pl-10"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Date & Time</th>
                <th className="py-2.5 px-3">Staff Actor</th>
                <th className="py-2.5 px-3">Module / Action</th>
                <th className="py-2.5 px-3">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="py-3 px-3 whitespace-nowrap text-ink-3">
                    {formatDateTime(l.createdAt)}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-ink">{l.actorName}</div>
                    <div className="text-ink-3">{l.actorRole}</div>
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
