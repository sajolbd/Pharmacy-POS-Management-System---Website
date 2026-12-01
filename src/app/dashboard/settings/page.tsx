'use client';

import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Button, Card, PageHeader } from '@/components/ui/Primitives';

export default function TenantSettingsPage() {
  const { session, refreshSession, toast } = useAuth();
  const [saving, setSaving] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: '',
    customSubdomain: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    tradeLicense: '',
    drugLicense: '',
    binNumber: '',
  });

  const [settingsForm, setSettingsForm] = useState({
    currency: 'BDT',
    currencySymbol: '৳',
    vatRate: 0,
    vatInclusive: false,
    invoicePrefix: 'INV',
    thermalPaperWidth: '80mm' as '58mm' | '80mm',
    showBatchOnReceipt: true,
    receiptHeader: '',
    receiptFooter: '',
    loyaltyEnabled: true,
    loyaltyEarnPerAmount: 100,
    loyaltyRedeemValue: 1,
    defaultLowStockThreshold: 20,
    expiryWarningDays: 60,
    bkashMerchant: '',
    nagadMerchant: '',
    bankDetails: '',
  });

  useEffect(() => {
    const t = session?.tenant;
    if (!t) return;
    setProfileForm({
      name: t.name || '',
      customSubdomain: t.customSubdomain || '',
      email: t.profile.email || '',
      phone: t.profile.phone || '',
      address: t.profile.address || '',
      city: t.profile.city || '',
      tradeLicense: t.profile.tradeLicense || '',
      drugLicense: t.profile.drugLicense || '',
      binNumber: t.profile.binNumber || '',
    });
    setSettingsForm({
      currency: t.settings.currency || 'BDT',
      currencySymbol: t.settings.currencySymbol || '৳',
      vatRate: t.settings.vatRate ?? 0,
      vatInclusive: Boolean(t.settings.vatInclusive),
      invoicePrefix: t.settings.invoicePrefix || 'INV',
      thermalPaperWidth: t.settings.thermalPaperWidth || '80mm',
      showBatchOnReceipt: t.settings.showBatchOnReceipt !== false,
      receiptHeader: t.settings.receiptHeader || '',
      receiptFooter: t.settings.receiptFooter || '',
      loyaltyEnabled: Boolean(t.settings.loyaltyEnabled),
      loyaltyEarnPerAmount: t.settings.loyaltyEarnPerAmount || 100,
      loyaltyRedeemValue: t.settings.loyaltyRedeemValue || 1,
      defaultLowStockThreshold: t.settings.defaultLowStockThreshold || 20,
      expiryWarningDays: t.settings.expiryWarningDays || 60,
      bkashMerchant: t.settings.paymentMethods?.bkashMerchant || '',
      nagadMerchant: t.settings.paymentMethods?.nagadMerchant || '',
      bankDetails: t.settings.paymentMethods?.bankDetails || '',
    });
  }, [session?.tenant]);

  async function saveAll(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/tenant/profile', {
        name: profileForm.name,
        customSubdomain: profileForm.customSubdomain,
        profile: {
          email: profileForm.email,
          phone: profileForm.phone,
          address: profileForm.address,
          city: profileForm.city,
          tradeLicense: profileForm.tradeLicense,
          drugLicense: profileForm.drugLicense,
          binNumber: profileForm.binNumber,
        },
      });
      await api.patch('/tenant/settings', {
        currency: settingsForm.currency,
        currencySymbol: settingsForm.currencySymbol,
        vatRate: Number(settingsForm.vatRate),
        vatInclusive: settingsForm.vatInclusive,
        invoicePrefix: settingsForm.invoicePrefix.toUpperCase(),
        thermalPaperWidth: settingsForm.thermalPaperWidth,
        showBatchOnReceipt: settingsForm.showBatchOnReceipt,
        receiptHeader: settingsForm.receiptHeader,
        receiptFooter: settingsForm.receiptFooter,
        loyaltyEnabled: settingsForm.loyaltyEnabled,
        loyaltyEarnPerAmount: Number(settingsForm.loyaltyEarnPerAmount),
        loyaltyRedeemValue: Number(settingsForm.loyaltyRedeemValue),
        defaultLowStockThreshold: Number(settingsForm.defaultLowStockThreshold),
        expiryWarningDays: Number(settingsForm.expiryWarningDays),
        paymentMethods: {
          cash: true,
          card: true,
          bkash: true,
          nagad: true,
          bank: true,
          bkashMerchant: settingsForm.bkashMerchant,
          nagadMerchant: settingsForm.nagadMerchant,
          bankDetails: settingsForm.bankDetails,
        },
      });
      await refreshSession();
      toast('Pharmacy profile & POS settings saved');
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={saveAll} className="space-y-6">
      <PageHeader
        title="Pharmacy"
        accent="Settings"
        subtitle="Configure shop branding, licenses, thermal receipt customization, VAT (BDT), and payment accounts."
        actions={
          <Button type="submit" disabled={saving}>
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Configuration'}
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Shop Profile & Licenses</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-ink-2 mb-1">Pharmacy Name</label>
              <input
                className="tc-input"
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Custom Subdomain</label>
              <input
                className="tc-input font-mono"
                value={profileForm.customSubdomain}
                onChange={(e) => setProfileForm({ ...profileForm, customSubdomain: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Phone</label>
              <input
                className="tc-input"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-ink-2 mb-1">Address</label>
              <input
                className="tc-input"
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">DGDA Drug License</label>
              <input
                className="tc-input font-mono"
                value={profileForm.drugLicense}
                onChange={(e) => setProfileForm({ ...profileForm, drugLicense: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Trade License / BIN</label>
              <input
                className="tc-input font-mono"
                value={profileForm.tradeLicense}
                onChange={(e) => setProfileForm({ ...profileForm, tradeLicense: e.target.value })}
              />
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Invoice, Thermal Receipt & VAT (BDT)</h3>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Invoice Prefix</label>
              <input
                className="tc-input uppercase font-mono"
                value={settingsForm.invoicePrefix}
                onChange={(e) => setSettingsForm({ ...settingsForm, invoicePrefix: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">VAT Rate (%)</label>
              <input
                type="number"
                step="0.1"
                className="tc-input"
                value={settingsForm.vatRate}
                onChange={(e) => setSettingsForm({ ...settingsForm, vatRate: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Thermal Width</label>
              <select
                className="tc-input"
                value={settingsForm.thermalPaperWidth}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    thermalPaperWidth: e.target.value as '58mm' | '80mm',
                  })
                }
              >
                <option value="80mm">80mm</option>
                <option value="58mm">58mm</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Receipt Header Message</label>
            <input
              className="tc-input"
              value={settingsForm.receiptHeader}
              onChange={(e) => setSettingsForm({ ...settingsForm, receiptHeader: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Receipt Footer & Return Terms</label>
            <input
              className="tc-input"
              value={settingsForm.receiptFooter}
              onChange={(e) => setSettingsForm({ ...settingsForm, receiptFooter: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={settingsForm.showBatchOnReceipt}
              onChange={(e) =>
                setSettingsForm({ ...settingsForm, showBatchOnReceipt: e.target.checked })
              }
            />
            Print FEFO Batch Numbers & Expiry Dates on Thermal Receipts
          </label>
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Merchant Payment Accounts</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">bKash Merchant / Wallet</label>
              <input
                className="tc-input font-mono"
                value={settingsForm.bkashMerchant}
                onChange={(e) => setSettingsForm({ ...settingsForm, bkashMerchant: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Nagad Merchant / Wallet</label>
              <input
                className="tc-input font-mono"
                value={settingsForm.nagadMerchant}
                onChange={(e) => setSettingsForm({ ...settingsForm, nagadMerchant: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-ink-2 mb-1">Bank Account Details</label>
              <input
                className="tc-input"
                value={settingsForm.bankDetails}
                onChange={(e) => setSettingsForm({ ...settingsForm, bankDetails: e.target.value })}
              />
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-display font-bold text-base">Loyalty & Inventory Thresholds</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Earn 1 Point Per (BDT)</label>
              <input
                type="number"
                min={1}
                className="tc-input"
                value={settingsForm.loyaltyEarnPerAmount}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, loyaltyEarnPerAmount: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">1 Point Value (BDT)</label>
              <input
                type="number"
                step="0.5"
                min={0}
                className="tc-input"
                value={settingsForm.loyaltyRedeemValue}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, loyaltyRedeemValue: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Expiry Warning Window (Days)</label>
              <input
                type="number"
                min={7}
                className="tc-input"
                value={settingsForm.expiryWarningDays}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, expiryWarningDays: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Default Low-Stock Qty</label>
              <input
                type="number"
                min={1}
                className="tc-input"
                value={settingsForm.defaultLowStockThreshold}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    defaultLowStockThreshold: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>
        </Card>
      </div>
    </form>
  );
}
