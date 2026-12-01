'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText, Plus, ShoppingCart, Stethoscope, Upload } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader } from '@/components/ui/Primitives';
import { Medicine } from '@/types';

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
  items: Array<{
    medicineId?: { _id: string; name: string };
    medicineName: string;
    dosageInstruction: string;
    quantity: number;
  }>;
}

export default function PrescriptionsPage() {
  const { activeBranchId, session, toast } = useAuth();
  const [rows, setRows] = useState<PrescriptionRow[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    patientName: '',
    patientPhone: '',
    patientAge: '',
    doctorName: '',
    doctorRegistration: '',
    hospitalName: '',
    diagnosis: '',
    medicineId: '',
    medicineName: '',
    dosageInstruction: '1+0+1 after meal',
    quantity: 10,
    attachmentDataUrl: '',
    attachmentName: '',
  });

  const load = useCallback(async () => {
    const res = await api.get<PrescriptionRow[]>(
      '/customers/prescriptions/list?limit=50',
      activeBranchId || undefined
    );
    setRows(res.data);
  }, [activeBranchId]);

  useEffect(() => {
    load().catch(() => {});
    api.get<Medicine[]>('/medicines?limit=100').then((r) => setMedicines(r.data)).catch(() => {});
  }, [load]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast('Prescription file must be under 2 MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        attachmentDataUrl: String(reader.result || ''),
        attachmentName: file.name,
      }));
    };
    reader.readAsDataURL(file);
  }

  async function savePrescription(e: React.FormEvent) {
    e.preventDefault();
    try {
      const targetBranch =
        activeBranchId && activeBranchId !== 'ALL' ? activeBranchId : session?.branches[0]?._id;
      await api.post(
        '/customers/prescriptions',
        {
          branchId: targetBranch,
          patientName: form.patientName,
          patientPhone: form.patientPhone,
          patientAge: form.patientAge ? Number(form.patientAge) : undefined,
          doctorName: form.doctorName,
          doctorRegistration: form.doctorRegistration,
          hospitalName: form.hospitalName,
          diagnosis: form.diagnosis,
          attachmentDataUrl: form.attachmentDataUrl,
          attachmentName: form.attachmentName,
          items: [
            {
              medicineId: form.medicineId || undefined,
              medicineName: form.medicineName || 'Prescribed Medicine',
              dosageInstruction: form.dosageInstruction,
              quantity: Number(form.quantity),
            },
          ],
        },
        targetBranch
      );
      toast('Prescription saved');
      setModalOpen(false);
      load();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to save prescription', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prescription"
        accent="Management"
        subtitle="Store clinical prescriptions, doctor BMDC credentials, scan uploads, and dispense directly to POS."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> New Prescription
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {rows.map((rx) => (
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
                  </div>
                  <h3 className="font-display font-bold text-base text-ink mt-1.5">
                    {rx.patientName}{' '}
                    {rx.patientAge ? (
                      <span className="text-xs font-normal text-ink-3">({rx.patientAge} yrs)</span>
                    ) : null}
                  </h3>
                  <div className="text-xs text-ink-3 flex items-center gap-1.5 mt-0.5">
                    <Stethoscope className="w-3.5 h-3.5 text-brand" />
                    {rx.doctorName} {rx.doctorRegistration ? `(${rx.doctorRegistration})` : ''}{' '}
                    {rx.hospitalName ? `• ${rx.hospitalName}` : ''}
                  </div>
                </div>
                <span className="text-xs text-ink-3">{formatDate(rx.prescribedDate)}</span>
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
                    className="flex items-center justify-between text-xs p-2 rounded-lg border border-line"
                  >
                    <div>
                      <span className="font-bold text-ink">{item.medicineName}</span>
                      <span className="text-ink-3 ml-2">{item.dosageInstruction}</span>
                    </div>
                    <Badge tone="neutral">Qty {item.quantity}</Badge>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-line">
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

              {rx.status !== 'DISPENSED' && (
                <Link
                  href={`/dashboard/pos?rxId=${rx._id}`}
                  className="tc-btn-brand px-4 py-1.5 text-xs inline-flex items-center gap-1.5"
                >
                  <ShoppingCart className="w-3.5 h-3.5" /> Dispense to POS
                </Link>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record New Prescription" maxWidth="max-w-xl">
        <form onSubmit={savePrescription} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-ink-2 mb-1">Patient Name *</label>
              <input
                required
                className="tc-input"
                value={form.patientName}
                onChange={(e) => setForm({ ...form, patientName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Age</label>
              <input
                type="number"
                className="tc-input"
                value={form.patientAge}
                onChange={(e) => setForm({ ...form, patientAge: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Doctor Name *</label>
              <input
                required
                className="tc-input"
                value={form.doctorName}
                onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
                placeholder="Dr. A.K.M. Rahman"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">BMDC Reg No.</label>
              <input
                className="tc-input font-mono"
                value={form.doctorRegistration}
                onChange={(e) => setForm({ ...form, doctorRegistration: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Hospital / Clinic</label>
              <input
                className="tc-input"
                value={form.hospitalName}
                onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Diagnosis</label>
              <input
                className="tc-input"
                value={form.diagnosis}
                onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-bg-2 border border-line space-y-2">
            <div className="text-xs font-bold text-ink">Prescribed Medicine</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                className="tc-input text-xs sm:col-span-2"
                value={form.medicineId}
                onChange={(e) => {
                  const m = medicines.find((x) => x._id === e.target.value);
                  setForm({
                    ...form,
                    medicineId: e.target.value,
                    medicineName: m ? m.name : form.medicineName,
                  });
                }}
              >
                <option value="">Select from catalog...</option>
                {medicines.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name} ({m.strength})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                placeholder="Qty"
                className="tc-input text-xs"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              />
            </div>
            <input
              placeholder="Dosage instruction (e.g. 1+0+1 after meal)"
              className="tc-input text-xs"
              value={form.dosageInstruction}
              onChange={(e) => setForm({ ...form, dosageInstruction: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Upload Prescription Scan (PNG / JPG / PDF, max 2MB)
            </label>
            <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-line-2 cursor-pointer hover:border-brand text-xs text-ink-2">
              <Upload className="w-4 h-4 text-brand" />
              {form.attachmentName || 'Choose prescription image or PDF'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Prescription</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
