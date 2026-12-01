'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Pill, Plus, Search, Trash2, Wand2 } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader, PaginationBar } from '@/components/ui/Primitives';
import { Medicine, PaginationMeta } from '@/types';

const EMPTY_FORM = {
  name: '',
  genericName: '',
  brand: '',
  manufacturer: '',
  supplierId: '',
  category: 'Analgesic',
  dosageForm: 'Tablet',
  strength: '',
  unit: 'Piece',
  packSize: 10,
  barcode: '',
  purchasePrice: 0,
  sellingPrice: 0,
  reorderLevel: 20,
  rackLocation: '',
  prescriptionRequired: false,
  addOpeningBatch: false,
  batchNumber: '',
  expiryDate: '',
  openingQty: 50,
};

export default function MedicinesPage() {
  const { activeBranchId, toast, can } = useAuth();
  const [rows, setRows] = useState<Medicine[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [suppliers, setSuppliers] = useState<Array<{ _id: string; name: string }>>([]);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    const q = new URLSearchParams({
      page: String(page),
      limit: '20',
      stockStatus: stockFilter,
      ...(supplierFilter !== 'ALL' ? { supplierId: supplierFilter } : {}),
      ...(search ? { search } : {}),
    });
    const res = await api.get<Medicine[]>(`/medicines?${q.toString()}`, activeBranchId || undefined);
    setRows(res.data);
    setMeta(res.meta);
  }, [page, search, stockFilter, supplierFilter, activeBranchId]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  useEffect(() => {
    api
      .get<Array<{ _id: string; name: string }>>('/purchases/suppliers?limit=100')
      .then((r) => setSuppliers(r.data))
      .catch(() => {});
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        genericName: form.genericName,
        brand: form.brand,
        manufacturer: form.manufacturer,
        ...(form.supplierId ? { supplierId: form.supplierId } : {}),
        category: form.category,
        dosageForm: form.dosageForm,
        strength: form.strength,
        unit: form.unit,
        packSize: Number(form.packSize),
        barcode: form.barcode,
        purchasePrice: Number(form.purchasePrice),
        sellingPrice: Number(form.sellingPrice),
        reorderLevel: Number(form.reorderLevel),
        rackLocation: form.rackLocation,
        prescriptionRequired: form.prescriptionRequired,
      };

      if (!editId && form.addOpeningBatch && form.batchNumber && form.expiryDate) {
        payload.initialBatch = {
          branchId: activeBranchId !== 'ALL' ? activeBranchId : undefined,
          batchNumber: form.batchNumber,
          expiryDate: form.expiryDate,
          quantity: Number(form.openingQty),
          purchasePrice: Number(form.purchasePrice),
          sellingPrice: Number(form.sellingPrice),
        };
      }

      if (editId) {
        await api.patch(`/medicines/${editId}`, payload);
        toast('Medicine updated');
      } else {
        await api.post('/medicines', payload);
        toast('Medicine added to catalog');
      }
      setModalOpen(false);
      setEditId(null);
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Save failed', 'error');
    }
  }

  async function archiveMed(id: string) {
    try {
      await api.delete(`/medicines/${id}`);
      toast('Medicine archived');
      load();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Could not archive', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medicine"
        accent="Catalog"
        subtitle="Manage generic names, brands, manufacturers, barcodes, pricing, and real-time branch stock."
        actions={
          can('medicines.manage') && (
            <Button
              onClick={() => {
                setEditId(null);
                setForm({
                  ...EMPTY_FORM,
                  barcode: `894${Math.floor(100000000 + Math.random() * 900000000)}`,
                });
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" /> Add Medicine
            </Button>
          )
        }
      />

      <Card className="p-5">
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search brand, generic, manufacturer, barcode..."
              className="tc-input pl-10"
            />
          </div>
          <select
            value={supplierFilter}
            onChange={(e) => {
              setSupplierFilter(e.target.value);
              setPage(1);
            }}
            className="tc-input sm:w-56"
          >
            <option value="ALL">All Companies</option>
            {suppliers.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value);
              setPage(1);
            }}
            className="tc-input sm:w-44"
          >
            <option value="ALL">All Stock Status</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="LOW_STOCK">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3">
              <tr>
                <th className="py-3 px-3">Medicine & Generic</th>
                <th className="py-3 px-3">Category / Form</th>
                <th className="py-3 px-3">Barcode</th>
                <th className="py-3 px-3 text-right">Purchase / MRP</th>
                <th className="py-3 px-3 text-right">Branch Stock</th>
                <th className="py-3 px-3">Next FEFO Exp</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((m) => (
                <tr key={m._id} className="hover:bg-bg-2/40">
                  <td className="py-3 px-3">
                    <div className="font-bold text-ink flex items-center gap-1.5">
                      <Pill className="w-3.5 h-3.5 text-brand shrink-0" />
                      {m.name} <span className="text-ink-3 font-normal">{m.strength}</span>
                      {m.prescriptionRequired && <Badge tone="info">Rx</Badge>}
                    </div>
                    <div className="text-xs text-ink-3">
                      {m.genericName} • {m.manufacturer}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-xs">
                    <div className="font-semibold text-ink-2">{m.category}</div>
                    <div className="text-ink-3">
                      {m.dosageForm} {m.rackLocation ? `• Rack ${m.rackLocation}` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-xs text-ink-2">{m.barcode}</td>
                  <td className="py-3 px-3 text-right tabular-nums text-xs">
                    <div className="text-ink-3">Buy: {formatBDT(m.purchasePrice)}</div>
                    <div className="font-bold text-ink">MRP: {formatBDT(m.sellingPrice)}</div>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <Badge
                      tone={
                        m.stockStatus === 'OUT_OF_STOCK'
                          ? 'danger'
                          : m.stockStatus === 'LOW_STOCK'
                            ? 'warning'
                            : 'success'
                      }
                    >
                      {m.availableStock ?? 0} {m.unit}
                    </Badge>
                    {(m.expiredStock ?? 0) > 0 && (
                      <div className="text-[10px] text-[var(--danger)] font-bold mt-0.5">
                        +{m.expiredStock} expired
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-xs font-mono text-ink-3">
                    {formatDate(m.nearestExpiry)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    {can('medicines.manage') && (
                      <div className="inline-flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditId(m._id);
                            setForm({
                              ...EMPTY_FORM,
                              name: m.name,
                              genericName: m.genericName,
                              brand: m.brand,
                              manufacturer: m.manufacturer,
                              supplierId:
                                typeof m.supplierId === 'object' && m.supplierId
                                  ? m.supplierId._id
                                  : typeof m.supplierId === 'string'
                                    ? m.supplierId
                                    : '',
                              category: m.category,
                              dosageForm: m.dosageForm,
                              strength: m.strength,
                              unit: m.unit,
                              packSize: m.packSize,
                              barcode: m.barcode,
                              purchasePrice: m.purchasePrice,
                              sellingPrice: m.sellingPrice,
                              reorderLevel: m.reorderLevel,
                              rackLocation: m.rackLocation || '',
                              prescriptionRequired: m.prescriptionRequired,
                            });
                            setModalOpen(true);
                          }}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => archiveMed(m._id)}>
                          <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar meta={meta} onPageChange={setPage} />
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? 'Edit Medicine' : 'Add New Medicine'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Medicine Name *</label>
              <input
                required
                className="tc-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Napa Extend"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Generic Name *</label>
              <input
                required
                className="tc-input"
                value={form.genericName}
                onChange={(e) => setForm({ ...form, genericName: e.target.value })}
                placeholder="e.g. Paracetamol"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Brand *</label>
              <input
                required
                className="tc-input"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">
                Pharmaceutical Company (Supplier) *
              </label>
              <select
                className="tc-input"
                value={form.supplierId}
                onChange={(e) => {
                  const sup = suppliers.find((s) => s._id === e.target.value);
                  setForm({
                    ...form,
                    supplierId: e.target.value,
                    manufacturer: sup ? sup.name : form.manufacturer,
                  });
                }}
              >
                <option value="">Select Company...</option>
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Manufacturer Label *</label>
              <input
                required
                className="tc-input"
                value={form.manufacturer}
                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                placeholder="Auto-filled from selected company"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Category *</label>
              <input
                required
                className="tc-input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Dosage Form *</label>
              <select
                className="tc-input"
                value={form.dosageForm}
                onChange={(e) => setForm({ ...form, dosageForm: e.target.value })}
              >
                {['Tablet', 'Capsule', 'Syrup', 'Injection', 'Ointment', 'Drops', 'Inhaler', 'Sachet'].map(
                  (d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Strength *</label>
              <input
                required
                className="tc-input"
                value={form.strength}
                onChange={(e) => setForm({ ...form, strength: e.target.value })}
                placeholder="e.g. 500mg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Barcode *</label>
              <div className="flex gap-1.5">
                <input
                  required
                  className="tc-input font-mono"
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setForm({
                      ...form,
                      barcode: `894${Math.floor(100000000 + Math.random() * 900000000)}`,
                    })
                  }
                >
                  <Wand2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Purchase Price (BDT)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                required
                className="tc-input"
                value={form.purchasePrice}
                onChange={(e) => setForm({ ...form, purchasePrice: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Selling Price / MRP (BDT)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                required
                className="tc-input"
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Low-Stock Reorder Level</label>
              <input
                type="number"
                min={0}
                className="tc-input"
                value={form.reorderLevel}
                onChange={(e) => setForm({ ...form, reorderLevel: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Shelf / Rack Location</label>
              <input
                className="tc-input"
                value={form.rackLocation}
                onChange={(e) => setForm({ ...form, rackLocation: e.target.value })}
                placeholder="e.g. A-04 / FRIDGE-1"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={form.prescriptionRequired}
              onChange={(e) => setForm({ ...form, prescriptionRequired: e.target.checked })}
            />
            Prescription Required (Rx)
          </label>

          {!editId && (
            <div className="p-3.5 rounded-xl bg-bg-2 border border-line space-y-3">
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.addOpeningBatch}
                  onChange={(e) => setForm({ ...form, addOpeningBatch: e.target.checked })}
                />
                Add initial opening stock batch immediately
              </label>
              {form.addOpeningBatch && (
                <div className="grid grid-cols-3 gap-2">
                  <input
                    required
                    placeholder="Batch No."
                    className="tc-input text-xs uppercase font-mono"
                    value={form.batchNumber}
                    onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                  />
                  <input
                    required
                    type="date"
                    className="tc-input text-xs"
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  />
                  <input
                    required
                    type="number"
                    min={1}
                    placeholder="Qty"
                    className="tc-input text-xs"
                    value={form.openingQty}
                    onChange={(e) => setForm({ ...form, openingQty: Number(e.target.value) })}
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editId ? 'Update Medicine' : 'Save Medicine'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
