'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Megaphone, Plus, Power, Trash2 } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatDateTime } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader } from '@/components/ui/Primitives';
import { AnnouncementItem } from '@/types';

export default function AdminAnnouncementsPage() {
  const { toast } = useAuth();
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    message: '',
    type: 'INFO' as 'INFO' | 'WARNING' | 'MAINTENANCE' | 'PROMO',
  });

  const load = useCallback(async () => {
    const res = await api.get<AnnouncementItem[]>('/admin/announcements');
    setItems(res.data);
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function createItem(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/admin/announcements', form);
      toast('Announcement published to tenant dashboards');
      setOpen(false);
      setForm({ title: '', message: '', type: 'INFO' });
      load();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to publish', 'error');
    }
  }

  async function toggleActive(item: AnnouncementItem) {
    await api.patch(`/admin/announcements/${item._id}`, { isActive: !item.isActive });
    toast(item.isActive ? 'Announcement paused' : 'Announcement live');
    load();
  }

  async function removeItem(id: string) {
    await api.delete(`/admin/announcements/${id}`);
    toast('Announcement removed');
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform"
        accent="Announcements"
        subtitle="Broadcast live banners for maintenance windows, releases, and promo campaigns to pharmacies."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="w-4 h-4" /> New Announcement
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((a) => (
          <Card key={a._id} className="p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      a.type === 'PROMO'
                        ? 'brand'
                        : a.type === 'WARNING' || a.type === 'MAINTENANCE'
                          ? 'warning'
                          : 'info'
                    }
                  >
                    <Megaphone className="w-3 h-3" /> {a.type}
                  </Badge>
                  <Badge tone={a.isActive ? 'success' : 'neutral'}>
                    {a.isActive ? 'LIVE' : 'PAUSED'}
                  </Badge>
                </div>
                <span className="text-[11px] text-ink-3">{formatDateTime(a.createdAt)}</span>
              </div>
              <h3 className="font-display font-bold text-base text-ink mt-3">{a.title}</h3>
              <p className="text-sm text-ink-2 mt-1 leading-relaxed">{a.message}</p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
              <Button size="sm" variant="ghost" onClick={() => toggleActive(a)}>
                <Power className="w-3.5 h-3.5" /> {a.isActive ? 'Pause' : 'Activate'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => removeItem(a._id)}>
                <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Publish Platform Announcement">
        <form onSubmit={createItem} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Banner Type</label>
            <select
              value={form.type}
              onChange={(e) =>
                setForm({
                  ...form,
                  type: e.target.value as 'INFO' | 'WARNING' | 'MAINTENANCE' | 'PROMO',
                })
              }
              className="tc-input"
            >
              <option value="INFO">Info Update</option>
              <option value="PROMO">Promotional Offer</option>
              <option value="WARNING">Important Warning</option>
              <option value="MAINTENANCE">Scheduled Maintenance</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="tc-input"
              placeholder="e.g. Scheduled Backup Maintenance"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Message *</label>
            <textarea
              required
              rows={3}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="tc-input"
              placeholder="Write the announcement shown to pharmacy tenants..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Publish Live</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
