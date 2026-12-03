'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Edit3,
  FileText,
  Pill,
  Plus,
  Search,
  ShoppingCart,
  Stethoscope,
  Trash2,
  Upload,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader } from '@/components/ui/Primitives';
import { Medicine } from '@/types';

interface PrescriptionItem {
  key: string;
  medicineId?: string;
  medicineName: string;
  strength?: string;
  manufacturer?: string;
  dosageInstruction: string;
  durationDays: number;
  quantity: number;
}

interface PrescriptionRow {
  _id: string;
  prescriptionNumber: string;
  patientName: string;
  patientPhone?: string;
  patientAge?: number;
  doctorName: string;
  doctorRegistration?: string;
  doctorSpecialty?: string;
  hospitalName?: string;
  diagnosis?: string;
  status: string;
  prescribedDate: string;
  attachmentDataUrl?: string;
  attachmentName?: string;
  notes?: string;
  items: Array<{
    medicineId?: { _id: string; name: string } | string;
    medicineName: string;
    dosageInstruction: string;
    durationDays?: number;
    quantity: number;
  }>;
}

const DOSAGE_PRESETS = [
  '1+0+1 after meal',
  '1+1+1 after meal',
  '1+0+0 before meal',
  '0+0+1 after meal',
  '1+0+1 before meal',
  'SOS (when needed)',
];

const EMPTY_HEADER = {
  patientName: '',
  patientPhone: '',
  patientAge: '',
  doctorName: '',
  doctorRegistration: '',
  hospitalName: '',
  diagnosis: '',
  notes: '',
  attachmentDataUrl: '',
  attachmentName: '',
};

/** Estimate total quantity from standard Bangladesh dosage notation (e.g. "1+0+1") and days */
function estimateQtyFromDosage(dosage: string, days: number): number | null {
  const m = /(\d+)\s*\+\s*(\d+)\s*\+\s*(\d+)/.exec(dosage);
  if (!m) return null;
  const perDay = Number(m[1]) + Number(m[2]) + Number(m[3]);
  if (perDay <= 0 || days <= 0) return null;
  return perDay * days;
}

export default function PrescriptionsPage() {
  const { activeBranchId, session, toast } = useAuth();
  const [rows, setRows] = useState<PrescriptionRow[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [listSearch, setListSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'DISPENSED'>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editRxId, setEditRxId] = useState<string | null>(null);
  const [header, setHeader] = useState(EMPTY_HEADER);
  const [rxItems, setRxItems] = useState<PrescriptionItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Fast searchable medicine picker inside the modal
  const [medQuery, setMedQuery] = useState('');
  const [medDropdownOpen, setMedDropdownOpen] = useState(false);
  const [medHighlight, setMedHighlight] = useState(0);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Autocomplete for the custom/unlisted medicine name inputs on item rows
  const [rowSuggest, setRowSuggest] = useState<{ key: string; highlight: number } | null>(null);

  const load = useCallback(async () => {
    const res = await api.get<PrescriptionRow[]>(
      '/customers/prescriptions/list?limit=100',
      activeBranchId || undefined
    );
    setRows(res.data);
  }, [activeBranchId]);

  useEffect(() => {
    load().catch(() => {});
    // Full-branch catalog so suggestions cover every medicine, not just the first page
    api
      .get<Medicine[]>('/medicines/catalog?limit=3000', activeBranchId || undefined)
      .then((r) => setMedicines(r.data))
      .catch(() =>
        api
          .get<Medicine[]>('/medicines?limit=300&sortBy=name&sortOrder=asc', activeBranchId || undefined)
          .then((r) => setMedicines(r.data))
          .catch(() => {})
      );
  }, [load, activeBranchId]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (pickerRef.current && !pickerRef.current.contains(target)) {
        setMedDropdownOpen(false);
      }
      if (rowSuggest && !target.closest('[data-rx-med-suggest]')) {
        setRowSuggest(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [rowSuggest]);

  const filteredMedicines = useMemo(() => {
    const q = medQuery.trim().toLowerCase();
    if (!q) return medicines.slice(0, 15);
    return medicines
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.genericName.toLowerCase().includes(q) ||
          m.manufacturer.toLowerCase().includes(q) ||
          m.barcode.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [medicines, medQuery]);

  const filteredRows = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return rows.filter((rx) => {
      if (statusFilter !== 'ALL' && rx.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rx.prescriptionNumber.toLowerCase().includes(q) ||
        rx.patientName.toLowerCase().includes(q) ||
        (rx.patientPhone || '').toLowerCase().includes(q) ||
        rx.doctorName.toLowerCase().includes(q) ||
        rx.items.some((i) => i.medicineName.toLowerCase().includes(q))
      );
    });
  }, [rows, listSearch, statusFilter]);

  function openNewModal() {
    setEditRxId(null);
    setHeader(EMPTY_HEADER);
    setRxItems([]);
    setMedQuery('');
    setModalOpen(true);
  }

  function openEditModal(rx: PrescriptionRow) {
    setEditRxId(rx._id);
    setHeader({
      patientName: rx.patientName,
      patientPhone: rx.patientPhone || '',
      patientAge: rx.patientAge ? String(rx.patientAge) : '',
      doctorName: rx.doctorName,
      doctorRegistration: rx.doctorRegistration || '',
      hospitalName: rx.hospitalName || '',
      diagnosis: rx.diagnosis || '',
      notes: rx.notes || '',
      attachmentDataUrl: rx.attachmentDataUrl || '',
      attachmentName: rx.attachmentName || '',
    });
    setRxItems(
      rx.items.map((item, idx) => {
        const medId =
          typeof item.medicineId === 'object' && item.medicineId
            ? item.medicineId._id
            : typeof item.medicineId === 'string'
              ? item.medicineId
              : undefined;
        const catalogMatch = medId ? medicines.find((m) => m._id === medId) : undefined;
        return {
          key: `edit-${idx}-${Date.now()}`,
          medicineId: medId,
          medicineName: item.medicineName,
          strength: catalogMatch?.strength,
          manufacturer: catalogMatch?.manufacturer,
          dosageInstruction: item.dosageInstruction || '1+0+1 after meal',
          durationDays: item.durationDays || 7,
          quantity: item.quantity || 10,
        };
      })
    );
    setMedQuery('');
    setModalOpen(true);
  }

  function addCatalogMedicine(med: Medicine) {
    if (rxItems.some((i) => i.medicineId === med._id)) {
      toast(`"${med.name}" is already in this prescription`, 'info');
      setMedQuery('');
      setMedDropdownOpen(false);
      return;
    }
    const defaultDosage = '1+0+1 after meal';
    const defaultDays = 7;
    setRxItems((prev) => [
      ...prev,
      {
        key: `${med._id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        medicineId: med._id,
        medicineName: med.name,
        strength: med.strength,
        manufacturer: med.manufacturer,
        dosageInstruction: defaultDosage,
        durationDays: defaultDays,
        quantity: estimateQtyFromDosage(defaultDosage, defaultDays) || 14,
      },
    ]);
    setMedQuery('');
    setMedDropdownOpen(false);
    setMedHighlight(0);
  }

  function addCustomMedicine(name?: string) {
    const cleanName = (name ?? medQuery).trim();
    const defaultDosage = '1+0+1 after meal';
    const defaultDays = 7;
    setRxItems((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        medicineName: cleanName,
        dosageInstruction: defaultDosage,
        durationDays: defaultDays,
        quantity: 14,
      },
    ]);
    setMedQuery('');
    setMedDropdownOpen(false);
  }

  function updateItem(key: string, patch: Partial<PrescriptionItem>, recalcQty = false) {
    setRxItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const next = { ...item, ...patch };
        if (recalcQty) {
          const est = estimateQtyFromDosage(next.dosageInstruction, next.durationDays);
          if (est) next.quantity = est;
        }
        return next;
      })
    );
  }

  function removeItem(key: string) {
    setRxItems((prev) => prev.filter((item) => item.key !== key));
  }

  // Catalog suggestions for a custom row's medicine-name input
  function rowSuggestions(item: PrescriptionItem): Medicine[] {
    const q = item.medicineName.trim().toLowerCase();
    if (!q) return [];
    const added = new Set(rxItems.map((i) => i.medicineId).filter(Boolean));
    return medicines
      .filter(
        (m) =>
          !added.has(m._id) &&
          (m.name.toLowerCase().includes(q) ||
            m.genericName.toLowerCase().includes(q) ||
            m.manufacturer.toLowerCase().includes(q) ||
            m.barcode.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }

  // Turn a custom row into a catalog-linked medicine row
  function pickRowSuggestion(key: string, med: Medicine) {
    if (rxItems.some((i) => i.medicineId === med._id)) {
      toast(`"${med.name}" is already in this prescription`, 'info');
      setRowSuggest(null);
      return;
    }
    updateItem(key, {
      medicineId: med._id,
      medicineName: med.name,
      strength: med.strength,
      manufacturer: med.manufacturer,
    });
    setRowSuggest(null);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast('Prescription file must be under 2 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setHeader((prev) => ({
        ...prev,
        attachmentDataUrl: String(reader.result || ''),
        attachmentName: file.name,
      }));
    };
    reader.readAsDataURL(file);
  }

  async function savePrescription(e: React.FormEvent) {
    e.preventDefault();
    const validItems = rxItems.filter((i) => i.medicineName.trim().length > 0);
    if (validItems.length === 0) {
      toast('Add at least one medicine to the prescription', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const targetBranch =
        activeBranchId && activeBranchId !== 'ALL' ? activeBranchId : session?.branches[0]?._id;
      const payload = {
        branchId: targetBranch,
        patientName: header.patientName.trim(),
        patientPhone: header.patientPhone.trim(),
        patientAge: header.patientAge ? Number(header.patientAge) : undefined,
        doctorName: header.doctorName.trim(),
        doctorRegistration: header.doctorRegistration.trim(),
        hospitalName: header.hospitalName.trim(),
        diagnosis: header.diagnosis.trim(),
        notes: header.notes.trim(),
        attachmentDataUrl: header.attachmentDataUrl,
        attachmentName: header.attachmentName,
        items: validItems.map((item) => ({
          medicineId: item.medicineId || undefined,
          medicineName: item.medicineName.trim(),
          dosageInstruction: item.dosageInstruction.trim() || '1+0+1 after meal',
          durationDays: Math.max(1, Number(item.durationDays) || 1),
          quantity: Math.max(1, Number(item.quantity) || 1),
        })),
      };

      if (editRxId) {
        await api.patch(`/customers/prescriptions/${editRxId}`, payload);
        toast(`Prescription updated (${validItems.length} medicines)`);
      } else {
        await api.post('/customers/prescriptions', payload, targetBranch);
        toast(`Prescription saved with ${validItems.length} medicine(s)`);
      }
      setModalOpen(false);
      setEditRxId(null);
      setHeader(EMPTY_HEADER);
      setRxItems([]);
      load();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to save prescription', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Prescription"
        accent="Management"
        subtitle="Record multi-medicine clinical prescriptions, doctor BMDC credentials, scan uploads, and dispense all items directly to POS."
        actions={
          <Button onClick={openNewModal}>
            <Plus className="w-4 h-4" /> New Prescription
          </Button>
        }
      />

      {/* Search & Status Filter */}
      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={listSearch}
            onChange={(e) => setListSearch(e.target.value)}
            placeholder="Search Rx #, patient, phone, doctor, or medicine..."
            className="tc-input pl-10 text-xs"
          />
        </div>
        <div className="flex gap-1.5">
          {(['ALL', 'PENDING', 'DISPENSED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-colors ${
                statusFilter === st
                  ? 'bg-brand text-brand-on border-brand'
                  : 'bg-surface text-ink-2 border-line-2 hover:border-brand'
              }`}
            >
              {st === 'ALL' ? `All (${rows.length})` : st}
            </button>
          ))}
        </div>
      </Card>

      {/* Prescriptions Grid */}
      {filteredRows.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <p className="text-sm font-bold text-ink">No prescriptions found</p>
          <p className="text-xs text-ink-3">
            Click &quot;New Prescription&quot; to record a patient&apos;s prescription with multiple medicines.
          </p>
          <Button size="sm" onClick={openNewModal}>
            <Plus className="w-3.5 h-3.5" /> Record First Prescription
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredRows.map((rx) => (
            <Card key={rx._id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand">
                        {rx.prescriptionNumber}
                      </span>
                      <Badge tone={rx.status === 'DISPENSED' ? 'success' : 'warning'}>
                        {rx.status}
                      </Badge>
                      <Badge tone="neutral">{rx.items.length} med(s)</Badge>
                    </div>
                    <h3 className="font-display font-bold text-base text-ink mt-1.5">
                      {rx.patientName}{' '}
                      {rx.patientAge ? (
                        <span className="text-xs font-normal text-ink-3">({rx.patientAge} yrs)</span>
                      ) : null}
                      {rx.patientPhone ? (
                        <span className="text-xs font-normal text-ink-3 ml-1.5">
                          • {rx.patientPhone}
                        </span>
                      ) : null}
                    </h3>
                    <div className="text-xs text-ink-3 flex items-center gap-1.5 mt-0.5">
                      <Stethoscope className="w-3.5 h-3.5 text-brand" />
                      {rx.doctorName}{' '}
                      {rx.doctorRegistration ? `(${rx.doctorRegistration})` : ''}{' '}
                      {rx.hospitalName ? `• ${rx.hospitalName}` : ''}
                    </div>
                  </div>
                  <span className="text-xs text-ink-3 shrink-0">{formatDate(rx.prescribedDate)}</span>
                </div>

                {rx.diagnosis && (
                  <div className="mt-3 px-3 py-1.5 rounded-lg bg-bg-2 text-xs text-ink-2">
                    <strong>Diagnosis:</strong> {rx.diagnosis}
                  </div>
                )}

                <div className="mt-3 space-y-1.5">
                  {rx.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg border border-line"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-ink">
                          {idx + 1}. {item.medicineName}
                        </span>
                        <span className="text-ink-3 ml-2">
                          {item.dosageInstruction}
                          {item.durationDays ? ` (${item.durationDays}d)` : ''}
                        </span>
                      </div>
                      <Badge tone="neutral">Qty {item.quantity}</Badge>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line">
                {rx.attachmentDataUrl ? (
                  <a
                    href={rx.attachmentDataUrl}
                    download={rx.attachmentName || `${rx.prescriptionNumber}.png`}
                    className="text-xs font-bold text-brand hover:underline inline-flex items-center gap-1"
                  >
                    <FileText className="w-3.5 h-3.5" /> View Scan ({rx.attachmentName || 'Attachment'})
                  </a>
                ) : (
                  <span className="text-xs text-ink-3">Digital Rx Record</span>
                )}

                <div className="flex items-center gap-1.5">
                  {rx.status !== 'DISPENSED' && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => openEditModal(rx)}>
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </Button>
                      <Link
                        href={`/dashboard/pos?rxId=${rx._id}`}
                        className="tc-btn-brand px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" /> Dispense to POS
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Multi-Medicine Record / Edit Prescription Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editRxId ? 'Edit Prescription' : 'Record New Prescription'}
        subtitle="Add as many prescribed medicines as needed with dosage schedules and duration."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={savePrescription} className="space-y-4">
          {/* Patient & Doctor Details */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label className="block text-xs font-bold text-ink-2 mb-1">Patient Name *</label>
              <input
                required
                className="tc-input"
                value={header.patientName}
                onChange={(e) => setHeader({ ...header, patientName: e.target.value })}
                placeholder="Patient full name"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-bold text-ink-2 mb-1">Patient Phone</label>
              <input
                className="tc-input"
                value={header.patientPhone}
                onChange={(e) => setHeader({ ...header, patientPhone: e.target.value })}
                placeholder="017XX-XXXXXX"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-ink-2 mb-1">Age (yrs)</label>
              <input
                type="number"
                min={0}
                max={130}
                className="tc-input"
                value={header.patientAge}
                onChange={(e) => setHeader({ ...header, patientAge: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Doctor Name *</label>
              <input
                required
                className="tc-input"
                value={header.doctorName}
                onChange={(e) => setHeader({ ...header, doctorName: e.target.value })}
                placeholder="Dr. A.K.M. Rahman"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">BMDC Reg No.</label>
              <input
                className="tc-input font-mono"
                value={header.doctorRegistration}
                onChange={(e) => setHeader({ ...header, doctorRegistration: e.target.value })}
                placeholder="A-45210"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Hospital / Clinic</label>
              <input
                className="tc-input"
                value={header.hospitalName}
                onChange={(e) => setHeader({ ...header, hospitalName: e.target.value })}
                placeholder="Square / Popular / DMC"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Diagnosis</label>
              <input
                className="tc-input"
                value={header.diagnosis}
                onChange={(e) => setHeader({ ...header, diagnosis: e.target.value })}
                placeholder="e.g. Viral Fever / Hypertension"
              />
            </div>
          </div>

          {/* Multi-Medicine Prescription Builder */}
          <div className="p-3.5 rounded-2xl bg-bg-2 border border-line space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Pill className="w-4 h-4 text-brand" />
                <span className="text-xs font-extrabold text-ink">
                  Prescribed Medicines
                </span>
                <Badge tone="brand">{rxItems.length} added</Badge>
              </div>
              <button
                type="button"
                onClick={() => addCustomMedicine('')}
                className="text-[11px] font-bold text-brand hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add Custom / Unlisted Medicine
              </button>
            </div>

            {/* Fast Searchable Medicine Autocomplete */}
            <div ref={pickerRef} className="relative">
              <Search className="w-4 h-4 text-brand absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={medQuery}
                onFocus={() => setMedDropdownOpen(true)}
                onChange={(e) => {
                  setMedQuery(e.target.value);
                  setMedDropdownOpen(true);
                  setMedHighlight(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setMedDropdownOpen(true);
                    setMedHighlight((h) => Math.min(Math.max(0, filteredMedicines.length - 1), h + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setMedHighlight((h) => Math.max(0, h - 1));
                  } else if (e.key === 'Escape') {
                    setMedDropdownOpen(false);
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filteredMedicines[medHighlight]) {
                      addCatalogMedicine(filteredMedicines[medHighlight]);
                    } else if (medQuery.trim()) {
                      addCustomMedicine(medQuery.trim());
                    }
                  }
                }}
                placeholder="Search medicine by name, generic, or company & press Enter to add..."
                className="tc-input pl-9 py-2 text-xs font-semibold"
              />

              {medDropdownOpen && (
                <div className="absolute z-30 mt-1 w-full rounded-xl border border-line-2 bg-surface shadow-2xl max-h-56 overflow-y-auto divide-y divide-line">
                  {filteredMedicines.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => addCustomMedicine(medQuery)}
                      className="w-full px-3 py-2.5 text-left text-xs text-brand font-bold hover:bg-tint flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add &quot;{medQuery.trim() || 'Custom Medicine'}&quot; manually
                    </button>
                  ) : (
                    filteredMedicines.map((m, idx) => (
                      <button
                        key={m._id}
                        type="button"
                        onMouseEnter={() => setMedHighlight(idx)}
                        onClick={() => addCatalogMedicine(m)}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs ${
                          idx === medHighlight ? 'bg-tint' : 'hover:bg-bg-2/70'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-ink truncate">
                            {m.name} <span className="font-normal text-ink-3">{m.strength}</span>
                          </div>
                          <div className="text-[11px] text-ink-3 truncate">
                            {m.genericName} • {m.manufacturer}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge tone={(m.availableStock ?? 0) > 0 ? 'success' : 'warning'}>
                            Stock {m.availableStock ?? 0}
                          </Badge>
                          <span className="w-6 h-6 rounded-full bg-tint text-brand flex items-center justify-center">
                            <Plus className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Added Medicines List */}
            {rxItems.length === 0 ? (
              <div className="py-5 text-center text-xs text-ink-3 border border-dashed border-line-2 rounded-xl">
                Search &amp; click medicines above to add multiple medicines to this prescription (1, 2, 5, 10+…).
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {rxItems.map((item, idx) => (
                  <div
                    key={item.key}
                    className="p-2.5 rounded-xl bg-surface border border-line space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        {item.medicineId ? (
                          <div>
                            <span className="text-xs font-extrabold text-ink">
                              {idx + 1}. {item.medicineName}{' '}
                              {item.strength && (
                                <span className="font-normal text-ink-3">{item.strength}</span>
                              )}
                            </span>
                            {item.manufacturer && (
                              <span className="text-[11px] text-ink-3 ml-1.5">
                                • {item.manufacturer}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="relative" data-rx-med-suggest>
                            <input
                              required
                              placeholder={`#${idx + 1} Medicine name & strength *`}
                              value={item.medicineName}
                              onChange={(e) => {
                                updateItem(item.key, { medicineName: e.target.value });
                                setRowSuggest({ key: item.key, highlight: 0 });
                              }}
                              onFocus={() => setRowSuggest({ key: item.key, highlight: 0 })}
                              onKeyDown={(e) => {
                                const suggestions = rowSuggestions(item);
                                if (e.key === 'ArrowDown' && suggestions.length > 0) {
                                  e.preventDefault();
                                  setRowSuggest((prev) => ({
                                    key: item.key,
                                    highlight: Math.min(
                                      suggestions.length - 1,
                                      (prev?.key === item.key ? prev.highlight : -1) + 1
                                    ),
                                  }));
                                } else if (e.key === 'ArrowUp' && suggestions.length > 0) {
                                  e.preventDefault();
                                  setRowSuggest((prev) => ({
                                    key: item.key,
                                    highlight: Math.max(
                                      0,
                                      (prev?.key === item.key ? prev.highlight : 1) - 1
                                    ),
                                  }));
                                } else if (e.key === 'Escape') {
                                  setRowSuggest(null);
                                } else if (e.key === 'Enter') {
                                  const active =
                                    rowSuggest?.key === item.key
                                      ? suggestions[rowSuggest.highlight]
                                      : suggestions[0];
                                  if (active) {
                                    e.preventDefault();
                                    pickRowSuggestion(item.key, active);
                                  }
                                }
                              }}
                              className="tc-input py-1 px-2 text-xs font-bold"
                            />

                            {rowSuggest?.key === item.key &&
                              item.medicineName.trim().length > 0 &&
                              rowSuggestions(item).length > 0 && (
                                <div className="absolute z-30 mt-1 w-full rounded-xl border border-line-2 bg-surface shadow-2xl max-h-48 overflow-y-auto divide-y divide-line">
                                  {rowSuggestions(item).map((m, sIdx) => (
                                    <button
                                      key={m._id}
                                      type="button"
                                      onMouseEnter={() =>
                                        setRowSuggest({ key: item.key, highlight: sIdx })
                                      }
                                      onClick={() => pickRowSuggestion(item.key, m)}
                                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs ${
                                        rowSuggest.highlight === sIdx ? 'bg-tint' : 'hover:bg-bg-2/70'
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <div className="font-bold text-ink truncate">
                                          {m.name}{' '}
                                          <span className="font-normal text-ink-3">{m.strength}</span>
                                        </div>
                                        <div className="text-[11px] text-ink-3 truncate">
                                          {m.genericName} • {m.manufacturer}
                                        </div>
                                      </div>
                                      <Badge tone={(m.availableStock ?? 0) > 0 ? 'success' : 'warning'}>
                                        Stock {m.availableStock ?? 0}
                                      </Badge>
                                    </button>
                                  ))}
                                </div>
                              )}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.key)}
                        title="Remove medicine"
                        className="p-1 text-ink-3 hover:text-[var(--danger)] shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <div className="sm:col-span-7">
                        <input
                          required
                          placeholder="Dosage (e.g. 1+0+1 after meal)"
                          value={item.dosageInstruction}
                          onChange={(e) =>
                            updateItem(item.key, { dosageInstruction: e.target.value }, true)
                          }
                          className="tc-input py-1 px-2 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          value={item.durationDays}
                          onChange={(e) =>
                            updateItem(
                              item.key,
                              { durationDays: Math.max(1, Number(e.target.value) || 1) },
                              true
                            )
                          }
                          title="Duration in days"
                          className="tc-input py-1 px-2 text-xs tabular-nums"
                        />
                        <span className="text-[10px] font-bold text-ink-3 shrink-0">days</span>
                      </div>
                      <div className="sm:col-span-3 flex items-center gap-1">
                        <span className="text-[10px] font-bold text-ink-3 shrink-0">Qty</span>
                        <input
                          required
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(item.key, {
                              quantity: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="tc-input py-1 px-2 text-xs font-bold tabular-nums"
                        />
                      </div>
                    </div>

                    {/* Quick Bangladesh Doctor Dosage Presets */}
                    <div className="flex flex-wrap gap-1">
                      {DOSAGE_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            updateItem(item.key, { dosageInstruction: preset }, true)
                          }
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                            item.dosageInstruction === preset
                              ? 'bg-tint border-brand text-brand'
                              : 'bg-bg border-line text-ink-3 hover:border-brand'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Scan Upload */}
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Upload Prescription Scan (PNG / JPG / PDF, max 2MB)
            </label>
            <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-line-2 cursor-pointer hover:border-brand text-xs text-ink-2">
              <Upload className="w-4 h-4 text-brand" />
              {header.attachmentName || 'Choose prescription image or PDF'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-line">
            <span className="text-xs text-ink-3">
              Total Prescribed: <strong className="text-ink">{rxItems.length} medicine(s)</strong>
            </span>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || rxItems.length === 0}>
                {submitting ? 'Saving...' : editRxId ? 'Update Prescription' : 'Save Prescription'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
