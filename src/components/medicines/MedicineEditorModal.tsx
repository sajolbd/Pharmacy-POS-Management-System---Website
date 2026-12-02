'use client';

import React from 'react';
import { Wand2 } from 'lucide-react';
import { Button, Modal } from '@/components/ui/Primitives';

export interface MedicineFormState {
  name: string;
  genericName: string;
  brand: string;
  manufacturer: string;
  supplierId: string;
  category: string;
  dosageForm: string;
  strength: string;
  unit: string;
  packSize: number;
  barcode: string;
  purchasePrice: number;
  sellingPrice: number;
  reorderLevel: number;
  rackLocation: string;
  prescriptionRequired: boolean;
  addOpeningBatch: boolean;
  batchNumber: string;
  expiryDate: string;
  openingQty: number;
}

export const EMPTY_MEDICINE_FORM: MedicineFormState = {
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

const DOSAGE_FORMS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Suspension',
  'Injection',
  'Ointment',
  'Cream',
  'Drops',
  'Inhaler',
  'Sachet',
  'Suppository',
];

const CATEGORIES = [
  'Analgesic',
  'Antibiotic',
  'Antihistamine',
  'Antifungal',
  'Anthelmintic',
  'Antiviral',
  'Cardiovascular',
  'Dermatology',
  'Diabetes',
  'ENT',
  'Gastric',
  'Gastrointestinal',
  'Hormone',
  'Neurology',
  'Pediatric',
  'Rehydration',
  'Respiratory',
  'Supplement',
  'Vitamin',
  'General',
];

export function MedicineEditorModal({
  open,
  editId,
  form,
  setForm,
  suppliers,
  saving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  editId: string | null;
  form: MedicineFormState;
  setForm: React.Dispatch<React.SetStateAction<MedicineFormState>>;
  suppliers: Array<{ _id: string; name: string }>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const marginPct =
    form.sellingPrice > 0
      ? Math.round(((form.sellingPrice - form.purchasePrice) / form.sellingPrice) * 1000) / 10
      : 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editId ? 'Edit Medicine Details' : 'Add New Medicine'}
      subtitle={
        editId
          ? 'Update medicine name, generic, pharmaceutical company, pack size, TP/MRP, or rack.'
          : 'Register a medicine directly under its pharmaceutical company.'
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Medicine Name *</label>
            <input
              required
              className="tc-input"
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  name: e.target.value,
                  brand: prev.brand || e.target.value,
                }))
              }
              placeholder="e.g. Seclo 20mg"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Generic Name *</label>
            <input
              required
              className="tc-input"
              value={form.genericName}
              onChange={(e) => setForm((prev) => ({ ...prev, genericName: e.target.value }))}
              placeholder="e.g. Omeprazole"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Pharmaceutical Company *
            </label>
            <select
              required
              className="tc-input font-semibold"
              value={form.supplierId}
              onChange={(e) => {
                const sup = suppliers.find((s) => s._id === e.target.value);
                setForm((prev) => ({
                  ...prev,
                  supplierId: e.target.value,
                  manufacturer: sup ? sup.name : prev.manufacturer,
                }));
              }}
            >
              <option value="">Select Pharmaceutical Company...</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Brand *</label>
            <input
              required
              className="tc-input"
              value={form.brand}
              onChange={(e) => setForm((prev) => ({ ...prev, brand: e.target.value }))}
              placeholder="Brand name"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Category *</label>
            <input
              required
              list="bd-med-categories"
              className="tc-input"
              value={form.category}
              onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
            />
            <datalist id="bd-med-categories">
              {CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Dosage Form *</label>
              <select
                className="tc-input"
                value={form.dosageForm}
                onChange={(e) => setForm((prev) => ({ ...prev, dosageForm: e.target.value }))}
              >
                {DOSAGE_FORMS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Strength *</label>
              <input
                required
                className="tc-input"
                value={form.strength}
                onChange={(e) => setForm((prev) => ({ ...prev, strength: e.target.value }))}
                placeholder="500mg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Pack Size (Pcs/Pack)</label>
              <input
                type="number"
                min={1}
                required
                className="tc-input tabular-nums"
                value={form.packSize}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, packSize: Math.max(1, Number(e.target.value) || 1) }))
                }
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Unit</label>
              <select
                className="tc-input"
                value={form.unit}
                onChange={(e) => setForm((prev) => ({ ...prev, unit: e.target.value }))}
              >
                {['Piece', 'Bottle', 'Tube', 'Vial', 'Sachet', 'Pen', 'Box'].map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Barcode *</label>
            <div className="flex gap-1.5">
              <input
                required
                className="tc-input font-mono"
                value={form.barcode}
                onChange={(e) => setForm((prev) => ({ ...prev, barcode: e.target.value }))}
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                title="Generate barcode"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    barcode: `894${Math.floor(100000000 + Math.random() * 900000000)}`,
                  }))
                }
              >
                <Wand2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Unit TP / Buy Price (৳) *</label>
            <input
              type="number"
              step="0.01"
              min={0}
              required
              className="tc-input tabular-nums"
              value={form.purchasePrice}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, purchasePrice: Number(e.target.value) || 0 }))
              }
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-ink-2">Unit MRP / Sell Price (৳) *</label>
              <span
                className={`text-[11px] font-bold ${
                  marginPct <= 0 ? 'text-[var(--danger)]' : 'text-brand'
                }`}
              >
                Margin {marginPct}%
              </span>
            </div>
            <input
              type="number"
              step="0.01"
              min={0}
              required
              className="tc-input tabular-nums font-bold"
              value={form.sellingPrice}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, sellingPrice: Number(e.target.value) || 0 }))
              }
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Low-Stock Alert Level</label>
            <input
              type="number"
              min={0}
              className="tc-input tabular-nums"
              value={form.reorderLevel}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, reorderLevel: Math.max(0, Number(e.target.value) || 0) }))
              }
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Shelf / Rack Location</label>
            <input
              className="tc-input"
              value={form.rackLocation}
              onChange={(e) => setForm((prev) => ({ ...prev, rackLocation: e.target.value }))}
              placeholder="e.g. A-04 / FRIDGE-1"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={form.prescriptionRequired}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, prescriptionRequired: e.target.checked }))
            }
          />
          Prescription Required (Rx)
        </label>

        {!editId && (
          <div className="p-3.5 rounded-xl bg-bg-2 border border-line space-y-3">
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={form.addOpeningBatch}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, addOpeningBatch: e.target.checked }))
                }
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
                  onChange={(e) => setForm((prev) => ({ ...prev, batchNumber: e.target.value }))}
                />
                <input
                  required
                  type="date"
                  className="tc-input text-xs"
                  value={form.expiryDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, expiryDate: e.target.value }))}
                />
                <input
                  required
                  type="number"
                  min={1}
                  placeholder="Qty"
                  className="tc-input text-xs"
                  value={form.openingQty}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, openingQty: Number(e.target.value) || 1 }))
                  }
                />
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-line">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : editId ? 'Update Medicine' : 'Save Medicine'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
