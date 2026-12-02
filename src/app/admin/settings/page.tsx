'use client';

import React, { useEffect, useState } from 'react';
import { Database, HardDrive, KeyRound, Mail, Save, Shield, Server } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatDateTime } from '@/lib/format';
import { Badge, Button, Card, PageHeader } from '@/components/ui/Primitives';

interface PlatformSettingsPayload {
  settings: {
    branding: {
      platformName: string;
      tagline: string;
      supportEmail: string;
      supportPhone: string;
      primaryDomain: string;
    };
    notifications: {
      smtpHost: string;
      smtpPort: number;
      fromEmail: string;
      emailEnabled: boolean;
      smsProvider: string;
      smsSenderId: string;
      smsEnabled: boolean;
    };
    subscriptionConfig: {
      defaultTrialDays: number;
      gracePeriodDays: number;
      autoSuspendOnExpiry: boolean;
      requireAdminApproval: boolean;
    };
    paymentGateways: {
      bkash: { enabled: boolean; sandbox: boolean; merchantNumber: string };
      nagad: { enabled: boolean; sandbox: boolean; merchantNumber: string };
      sslcommerz: { enabled: boolean; sandbox: boolean; storeId: string };
    };
    security: {
      maxLoginAttempts: number;
      enforceStrongPasswords: boolean;
      maintenanceMode: boolean;
    };
    backup: {
      autoBackupEnabled: boolean;
      frequency: 'DAILY' | 'WEEKLY';
      retentionDays: number;
      lastBackupAt?: string;
    };
  };
  monitoring: {
    status: string;
    uptimeSeconds: number;
    memoryRssMb: number;
    memoryHeapUsedMb: number;
    smtpConfigured?: boolean;
    cronSecretConfigured?: boolean;
    collections: { tenants: number; users: number; medicines: number; sales: number };
  };
}

export default function AdminSettingsPage() {
  const { toast } = useAuth();
  const [payload, setPayload] = useState<PlatformSettingsPayload | null>(null);
  const [saving, setSaving] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [updatingPwd, setUpdatingPwd] = useState(false);

  useEffect(() => {
    api.get<PlatformSettingsPayload>('/admin/settings').then((r) => setPayload(r.data)).catch(() => {});
  }, []);

  async function saveAll(e: React.FormEvent) {
    e.preventDefault();
    if (!payload) return;
    setSaving(true);
    try {
      await api.patch('/admin/settings', payload.settings);
      toast('SaaS Platform settings saved');
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function triggerBackup() {
    try {
      const res = await api.post<{ snapshotId: string; createdAt: string }>('/admin/backup');
      toast(`Backup snapshot ${res.data.snapshotId} created`);
      const fresh = await api.get<PlatformSettingsPayload>('/admin/settings');
      setPayload(fresh.data);
    } catch {
      toast('Backup failed', 'error');
    }
  }

  async function sendTestEmail() {
    setTestingEmail(true);
    try {
      const res = await api.post('/admin/settings/test-email', {});
      toast(res.message || 'Test email dispatched');
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Test email failed', 'error');
    } finally {
      setTestingEmail(false);
    }
  }

  async function changeAdminPassword() {
    if (!pwdForm.currentPassword || pwdForm.newPassword.length < 6) {
      toast('Enter current password and a new password (min 6 chars).', 'error');
      return;
    }
    setUpdatingPwd(true);
    try {
      await api.post('/auth/change-password', pwdForm);
      toast('Super Admin password updated successfully!');
      setPwdForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Password change failed', 'error');
    } finally {
      setUpdatingPwd(false);
    }
  }

  if (!payload) return <div className="text-sm text-ink-3">Loading platform configuration...</div>;
  const s = payload.settings;
  const m = payload.monitoring;

  const updateSettings = (next: PlatformSettingsPayload['settings']) =>
    setPayload({ ...payload, settings: next });

  return (
    <form onSubmit={saveAll} className="space-y-6">
      <PageHeader
        title="SaaS Platform"
        accent="Settings"
        subtitle="Configure platform branding, payment gateways, notifications, security, and database backups."
        actions={
          <Button type="submit" disabled={saving}>
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        }
      />

      {/* System Monitoring Bar */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-tint text-brand flex items-center justify-center">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-base">System Health & Backup</h3>
                <Badge tone={m.status === 'HEALTHY' ? 'success' : 'danger'}>{m.status}</Badge>
              </div>
              <p className="text-xs text-ink-3 mt-0.5 tabular-nums">
                Uptime: {Math.floor(m.uptimeSeconds / 60)}m • RAM: {m.memoryRssMb} MB • Tenants:{' '}
                {m.collections.tenants} • Sales: {m.collections.sales} • Last Backup:{' '}
                {formatDateTime(s.backup.lastBackupAt)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={m.smtpConfigured ? 'success' : 'warning'}>
              {m.smtpConfigured ? 'SMTP Live' : 'SMTP Not Set'}
            </Badge>
            <Button type="button" variant="ghost" onClick={sendTestEmail} disabled={testingEmail}>
              <Mail className="w-4 h-4" /> {testingEmail ? 'Sending...' : 'Send Test Email'}
            </Button>
            <Button type="button" variant="ghost" onClick={triggerBackup}>
              <HardDrive className="w-4 h-4" /> Trigger Snapshot Backup
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Branding */}
        <Card className="p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Platform Branding</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Platform Name</label>
              <input
                className="tc-input"
                value={s.branding.platformName}
                onChange={(e) =>
                  updateSettings({ ...s, branding: { ...s.branding, platformName: e.target.value } })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Primary Domain</label>
              <input
                className="tc-input font-mono"
                value={s.branding.primaryDomain}
                onChange={(e) =>
                  updateSettings({ ...s, branding: { ...s.branding, primaryDomain: e.target.value } })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Support Email</label>
              <input
                className="tc-input"
                value={s.branding.supportEmail}
                onChange={(e) =>
                  updateSettings({ ...s, branding: { ...s.branding, supportEmail: e.target.value } })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Support Phone</label>
              <input
                className="tc-input"
                value={s.branding.supportPhone}
                onChange={(e) =>
                  updateSettings({ ...s, branding: { ...s.branding, supportPhone: e.target.value } })
                }
              />
            </div>
          </div>
        </Card>

        {/* Payment Gateways */}
        <Card className="p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Subscription Payment Gateways</h3>
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-bg-2 flex flex-wrap items-center justify-between gap-2">
              <Badge tone="bkash">bKash</Badge>
              <input
                className="tc-input w-44 py-1.5 text-xs"
                value={s.paymentGateways.bkash.merchantNumber}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    paymentGateways: {
                      ...s.paymentGateways,
                      bkash: { ...s.paymentGateways.bkash, merchantNumber: e.target.value },
                    },
                  })
                }
              />
              <label className="inline-flex items-center gap-1.5 font-bold">
                <input
                  type="checkbox"
                  checked={s.paymentGateways.bkash.enabled}
                  onChange={(e) =>
                    updateSettings({
                      ...s,
                      paymentGateways: {
                        ...s.paymentGateways,
                        bkash: { ...s.paymentGateways.bkash, enabled: e.target.checked },
                      },
                    })
                  }
                />
                Enabled
              </label>
            </div>

            <div className="p-3 rounded-xl bg-bg-2 flex flex-wrap items-center justify-between gap-2">
              <Badge tone="nagad">Nagad</Badge>
              <input
                className="tc-input w-44 py-1.5 text-xs"
                value={s.paymentGateways.nagad.merchantNumber}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    paymentGateways: {
                      ...s.paymentGateways,
                      nagad: { ...s.paymentGateways.nagad, merchantNumber: e.target.value },
                    },
                  })
                }
              />
              <label className="inline-flex items-center gap-1.5 font-bold">
                <input
                  type="checkbox"
                  checked={s.paymentGateways.nagad.enabled}
                  onChange={(e) =>
                    updateSettings({
                      ...s,
                      paymentGateways: {
                        ...s.paymentGateways,
                        nagad: { ...s.paymentGateways.nagad, enabled: e.target.checked },
                      },
                    })
                  }
                />
                Enabled
              </label>
            </div>

            <div className="p-3 rounded-xl bg-bg-2 flex flex-wrap items-center justify-between gap-2">
              <Badge tone="info">SSLCommerz</Badge>
              <input
                className="tc-input w-44 py-1.5 text-xs font-mono"
                value={s.paymentGateways.sslcommerz.storeId}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    paymentGateways: {
                      ...s.paymentGateways,
                      sslcommerz: { ...s.paymentGateways.sslcommerz, storeId: e.target.value },
                    },
                  })
                }
              />
              <label className="inline-flex items-center gap-1.5 font-bold">
                <input
                  type="checkbox"
                  checked={s.paymentGateways.sslcommerz.enabled}
                  onChange={(e) =>
                    updateSettings({
                      ...s,
                      paymentGateways: {
                        ...s.paymentGateways,
                        sslcommerz: { ...s.paymentGateways.sslcommerz, enabled: e.target.checked },
                      },
                    })
                  }
                />
                Enabled
              </label>
            </div>
          </div>
        </Card>

        {/* Notifications (Email & SMS) */}
        <Card className="p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Email & SMS Notifications</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">SMTP Host</label>
              <input
                className="tc-input"
                value={s.notifications.smtpHost}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    notifications: { ...s.notifications, smtpHost: e.target.value },
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">From Email</label>
              <input
                className="tc-input"
                value={s.notifications.fromEmail}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    notifications: { ...s.notifications, fromEmail: e.target.value },
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">SMS Gateway Provider</label>
              <input
                className="tc-input"
                value={s.notifications.smsProvider}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    notifications: { ...s.notifications, smsProvider: e.target.value },
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">SMS Sender ID</label>
              <input
                className="tc-input font-mono"
                value={s.notifications.smsSenderId}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    notifications: { ...s.notifications, smsSenderId: e.target.value },
                  })
                }
              />
            </div>
          </div>
        </Card>

        {/* Subscription & Security Policies */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-brand" />
            <h3 className="font-display font-bold text-base">Subscription & Security Controls</h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Default Trial Days</label>
              <input
                type="number"
                className="tc-input"
                value={s.subscriptionConfig.defaultTrialDays}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    subscriptionConfig: {
                      ...s.subscriptionConfig,
                      defaultTrialDays: Number(e.target.value),
                    },
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Grace Period Days</label>
              <input
                type="number"
                min={0}
                max={30}
                className="tc-input"
                value={s.subscriptionConfig.gracePeriodDays}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    subscriptionConfig: {
                      ...s.subscriptionConfig,
                      gracePeriodDays: Math.min(30, Math.max(0, Math.floor(Number(e.target.value) || 0))),
                    },
                  })
                }
              />
              <p className="text-[10px] text-ink-3 mt-1">
                Days a paid pharmacy can keep using POS after expiry (0 = lock immediately, max 30).
              </p>
            </div>
          </div>
          <div className="space-y-2 pt-2 text-xs">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={s.subscriptionConfig.requireAdminApproval}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    subscriptionConfig: {
                      ...s.subscriptionConfig,
                      requireAdminApproval: e.target.checked,
                    },
                  })
                }
              />
              Require manual Super Admin approval for new pharmacy registrations
            </label>
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={s.subscriptionConfig.autoSuspendOnExpiry}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    subscriptionConfig: {
                      ...s.subscriptionConfig,
                      autoSuspendOnExpiry: e.target.checked,
                    },
                  })
                }
              />
              Auto-restrict expired subscriptions after grace period
            </label>
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={s.backup.autoBackupEnabled}
                onChange={(e) =>
                  updateSettings({
                    ...s,
                    backup: { ...s.backup, autoBackupEnabled: e.target.checked },
                  })
                }
              />
              <Database className="w-3.5 h-3.5 text-brand" /> Enable automated daily database backups
            </label>
          </div>
        </Card>
      </div>

      {/* Super Admin Security: Change Password */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <KeyRound className="w-4 h-4 text-brand" />
          <h3 className="font-display font-bold text-base">Super Admin Password</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Current Password</label>
            <input
              type="password"
              value={pwdForm.currentPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
              placeholder="Current password"
              className="tc-input"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">New Password (min 6 chars)</label>
            <input
              type="password"
              value={pwdForm.newPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
              placeholder="Strong new password"
              className="tc-input"
            />
          </div>
          <Button type="button" onClick={changeAdminPassword} disabled={updatingPwd}>
            <KeyRound className="w-4 h-4" /> {updatingPwd ? 'Updating...' : 'Update Password'}
          </Button>
        </div>
      </Card>
    </form>
  );
}
