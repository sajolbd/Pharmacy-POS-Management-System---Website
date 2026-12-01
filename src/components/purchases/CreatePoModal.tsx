'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Building2, ClipboardList, Plus, Search, Trash2 } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT } from '@/lib/format';
import { Badge, Button, Modal } from '@/components/ui/Primitives';
import { Medicine } from '@/types';
import { SupplierSummary } from './PurchaseWorkbench';

interface PoDraftItem {
  medicineId: string;
  medicineName: string;
  strength?: string;
  orderedQuantity: number;
  expectedUnitCost: number;
}

export function CreatePoModal({
  open,
  onClose,
  suppliers,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  suppliers: SupplierSummary[];
  onSuccess: () => void;
}) {
  const { activeBranchId, session, toast } = useAuth();
  const branchId =
    activeBranchId && activeBranchId !== 'ALL' ? activeBranchId : session?.branches[0]?._id || '';

  const [supplierId, setSupplierId] = useState('');
  const [companyMeds, setCompanyMeds] = useState<Medicine[]>([]);
  const [loadingMeds, setLoadingMeds] = useState(false);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<PoDraftItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const selectedSupplier = suppliers.find((s) => s._id === supplierId) || null;

  useEffect(() => {
    if (!open) return;
    if (suppliers[0] && !supplierId) setSupplierId(suppliers[0]._id);
    setItems([]);
    setNotes('');
    setQuery('');
    const nextWeek = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    setExpectedDeliveryDate(nextWeek);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const loadCompanyMeds = useCallback(async () => {
    if (!open || !supplierId) {
      setCompanyMeds([]);
      return;
    }
    setLoadingMeds(true);
    try {
      const res = await api.get<Medicine[]>(
        `/medicines?supplierId=${supplierId}&limit=250`,
        branchId || undefined
      );
      setCompanyMeds(res.data);
    } catch {
      setCompanyMeds([]);
    } finally {
      setLoadingMeds(false);
    }
  }, [open, supplierId, branchId]);

  useEffect(() => {
    loadCompanyMeds();
  }, [loadCompanyMeds]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return companyMeds.slice(0, 10);
    return companyMeds
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.genericName.toLowerCase().includes(q) ||
          m.barcode.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [companyMeds, query]);

  function addMed(med: Medicine) {
    setItems((prev) => {
      if (prev.some((i) => i.medicineId === med._id)) {
        return prev.map((i) =>
          i.medicineId === med._id ? { ...i, orderedQuantity: i.orderedQuantity + 50 } : i
        );
      }
      return [
        ...prev,
        {
          medicineId: med._id,
          medicineName: med.name,
          strength: med.strength,
          orderedQuantity: Math.max(20, (med.reorderLevel || 20) * 2),
          expectedUnitCost: med.purchasePrice,
        },
      ];
    });
    setQuery('');
  }

  function autoFillCompanyLowStock() {
    const lowMeds = companyMeds.filter(
      (m) => m.stockStatus === 'LOW_STOCK' || m.stockStatus === 'OUT_OF_STOCK'
    );
    if (lowMeds.length === 0) {
      toast(`No low-stock medicines under ${selectedSupplier?.name || 'this company'}`, 'info');
      return;
    }
    setItems(
      lowMeds.map((m) => ({
        medicineId: m._id,
        medicineName: m.name,
        strength: m.strength,
        orderedQuantity: Math.max(20, (m.reorderLevel || 20) * 2),
        expectedUnitCost: m.purchasePrice,
      }))
    );
    toast(`Loaded ${lowMeds.length} low-stock medicines from ${selectedSupplier?.name}`);
  }

  const totalAmount = items.reduce((s, i) => s + i.orderedQuantity * i.expectedUnitCost, 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supplierId || items.length === 0) {
      toast('Select a company and add at least one medicine', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api.post(
        '/purchases/orders',
        {
          branchId,
          supplierId,
          expectedDeliveryDate: expectedDeliveryDate || undefined,
          notes,
          items: items.map((i) => ({
            medicineId: i.medicineId,
            orderedQuantity: Number(i.orderedQuantity),
            expectedUnitCost: Number(i.expectedUnitCost),
          })),
        },
        branchId
      );
      toast(`Purchase Order created for ${selectedSupplier?.name} (${items.length} items)`);
      onSuccess();
      onClose();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to create PO', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Company Purchase Order (PO)"
      subtitle="Only medicines belonging to the selected Pharmaceutical Company are listed below."
      maxWidth="max-w-4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Pharmaceutical Company *
            </label>
            <select
              required
              className="tc-input font-bold"
              value={supplierId}
              onChange={(e) => {
                setSupplierId(e.target.value);
                setItems([]);
              }}
            >
              <option value="">Select company...</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.medicineCount ?? 0} meds)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Expected Delivery</label>
            <input
              type="date"
              className="tc-input"
              value={expectedDeliveryDate}
              onChange={(e) => setExpectedDeliveryDate(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Notes</label>
            <input
              className="tc-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery / MR note"
            />
          </div>
        </div>

        {/* Company-Filtered Medicine Picker */}
        <div className="p-3.5 rounded-2xl bg-bg-2 border border-line space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-ink flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-brand" />
              {selectedSupplier?.name || 'Select a company'} Medicines ({companyMeds.length})
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={autoFillCompanyLowStock}>
              <AlertTriangle className="w-3.5 h-3.5 text-[var(--orange)]" /> Auto-Fill Company Low Stock
            </Button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-brand absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (matches[0]) addMed(matches[0]);
                }
              }}
              placeholder="Search this company's medicines & press Enter..."
              className="tc-input pl-10"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {loadingMeds ? (
              <span className="text-xs text-ink-3">Loading...</span>
            ) : matches.length === 0 ? (
              <span className="text-xs text-ink-3">
                No medicines linked to {selectedSupplier?.name || 'this company'} yet.
              </span>
            ) : (
              matches.map((m) => (
                <button
                  key={m._id}
                  type="button"
                  onClick={() => addMed(m)}
                  className="px-2.5 py-1 rounded-full bg-surface border border-line-2 hover:border-brand text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3 h-3 text-brand" />
                  <span>{m.name}</span>
                  <Badge
                    tone={
                      m.stockStatus === 'OUT_OF_STOCK'
                        ? 'danger'
                        : m.stockStatus === 'LOW_STOCK'
                          ? 'warning'
                          : 'neutral'
                    }
                  >
                    {m.availableStock ?? 0}
                  </Badge>
                </button>
              ))
            )}
          </div>
        </div>

        {/* PO Items Table */}
        <div className="border border-line rounded-2xl overflow-hidden max-h-60 overflow-y-auto">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-ink-3">
              Select medicines of {selectedSupplier?.name || 'the company'} above to build this PO.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-bg-2 border-b border-line uppercase text-[10px] text-ink-3">
                <tr>
                  <th className="py-2 px-3">Medicine</th>
                  <th className="py-2 px-3 w-28">Order Qty</th>
                  <th className="py-2 px-3 w-32">Est. TP (৳)</th>
                  <th className="py-2 px-3 text-right w-28">Subtotal</th>
                  <th className="py-2 px-2 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((item) => (
                  <tr key={item.medicineId}>
                    <td className="py-2 px-3 font-bold text-ink">
                      {item.medicineName}{' '}
                      <span className="font-normal text-ink-3">{item.strength}</span>
                    </td>
                    <td className="py-1.5 px-3">
                      <input
                        type="number"
                        min={1}
                        value={item.orderedQuantity}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.medicineId === item.medicineId
                                ? { ...x, orderedQuantity: Math.max(1, Number(e.target.value) || 1) }
                                : x
                            )
                          )
                        }
                        className="tc-input py-1 px-2 text-xs font-bold tabular-nums"
                      />
                    </td>
                    <td className="py-1.5 px-3">
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={item.expectedUnitCost}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.medicineId === item.medicineId
                                ? { ...x, expectedUnitCost: Math.max(0, Number(e.target.value) || 0) }
                                : x
                            )
                          )
                        }
                        className="tc-input py-1 px-2 text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3 text-right font-bold tabular-nums">
                      {formatBDT(item.orderedQuantity * item.expectedUnitCost)}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) => prev.filter((x) => x.medicineId !== item.medicineId))
                        }
                        className="text-ink-3 hover:text-[var(--danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-line">
          <div className="text-sm">
            Estimated PO Total:{' '}
            <strong className="text-brand font-display text-base tabular-nums">
              {formatBDT(totalAmount)}
            </strong>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || items.length === 0}>
              <ClipboardList className="w-4 h-4" />
              {submitting ? 'Creating...' : `Create PO (${items.length} items)`}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
