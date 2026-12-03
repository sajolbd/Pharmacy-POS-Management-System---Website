'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CopyPlus,
  FileSpreadsheet,
  Keyboard,
  PackagePlus,
  Printer,
  RotateCcw,
  Trash2,
  Wand2,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, generateIdempotencyKey } from '@/lib/format';
import { Badge, Button, Card } from '@/components/ui/Primitives';
import { Medicine } from '@/types';
import { PurchaseQuickEntryBar } from './PurchaseQuickEntryBar';
import {
  addDaysIso,
  clearPurchaseDraft,
  computeLineMetrics,
  defaultExpiryShort,
  draftStorageKey,
  generateBatchCode,
  LastRateEntry,
  loadPurchaseDraft,
  parseExpiryInput,
  PrefillPoWorkbench,
  printPurchaseVoucher,
  PurchaseInvoiceRow,
  PurchaseLineRow,
  round2,
  savePurchaseDraft,
  SupplierSummary,
} from './purchaseUtils';

export type { PrefillPoWorkbench, SupplierSummary };

export function PurchaseWorkbench({
  suppliers,
  initialSupplierId,
  prefillPo,
  onCompleted,
  onClearPrefill,
  onOpenNewCompany,
}: {
  suppliers: SupplierSummary[];
  initialSupplierId?: string;
  prefillPo?: PrefillPoWorkbench | null;
  onCompleted: (savedInvoice?: PurchaseInvoiceRow) => void;
  onClearPrefill?: () => void;
  onOpenNewCompany?: () => void;
}) {
  const { activeBranchId, session, toast } = useAuth();
  const branchId =
    activeBranchId && activeBranchId !== 'ALL' ? activeBranchId : session?.branches[0]?._id || '';
  const storageKey = draftStorageKey(session?.tenant?._id, branchId);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const [supplierId, setSupplierId] = useState(initialSupplierId || suppliers[0]?._id || '');
  const [allowCrossCompany, setAllowCrossCompany] = useState(false);
  const [purchaseOrderId, setPurchaseOrderId] = useState<string | undefined>(undefined);
  const [supplierInvoiceRef, setSupplierInvoiceRef] = useState('');
  const [receivedDate, setReceivedDate] = useState(todayIso);
  const [dueDate, setDueDate] = useState(addDaysIso(todayIso, 30));
  const [purchaseType, setPurchaseType] = useState<'CREDIT' | 'CASH'>('CREDIT');
  const [challanExpectedTotal, setChallanExpectedTotal] = useState('');
  const [notes, setNotes] = useState('');

  const [extraDiscMode, setExtraDiscMode] = useState<'AMOUNT' | 'PERCENT'>('AMOUNT');
  const [extraDiscValue, setExtraDiscValue] = useState(0);
  const [roundOff, setRoundOff] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'CARD'>('BANK');

  const [companyMeds, setCompanyMeds] = useState<Medicine[]>([]);
  const [lastRates, setLastRates] = useState<Record<string, LastRateEntry>>({});
  const [loadingMeds, setLoadingMeds] = useState(false);
  const [items, setItems] = useState<PurchaseLineRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);

  // Inline Quick-Register Medicine bound directly to selected company
  const [showQuickMed, setShowQuickMed] = useState(false);
  const [quickMed, setQuickMed] = useState({
    name: '',
    genericName: '',
    strength: '500mg',
    dosageForm: 'Tablet',
    category: 'General',
    packSize: 10,
    barcode: '',
    purchasePrice: 0,
    sellingPrice: 0,
    rackLocation: '',
  });

  const selectedSupplier = suppliers.find((s) => s._id === supplierId) || null;

  // Restore saved draft on mount (if not prefilling a PO or specific supplier)
  useEffect(() => {
    if (prefillPo || initialSupplierId) return;
    const draft = loadPurchaseDraft(storageKey);
    if (draft && draft.items.length > 0) {
      setSupplierId(draft.supplierId || suppliers[0]?._id || '');
      setAllowCrossCompany(draft.allowCrossCompany);
      setSupplierInvoiceRef(draft.supplierInvoiceRef);
      setReceivedDate(draft.receivedDate || todayIso);
      setDueDate(draft.dueDate || addDaysIso(todayIso, 30));
      setPurchaseType(draft.purchaseType || 'CREDIT');
      setChallanExpectedTotal(draft.challanExpectedTotal || '');
      setNotes(draft.notes || '');
      setExtraDiscMode(draft.extraDiscMode || 'AMOUNT');
      setExtraDiscValue(draft.extraDiscValue || 0);
      setRoundOff(draft.roundOff || 0);
      setPaidAmount(draft.paidAmount || 0);
      setPaymentMethod(draft.paymentMethod || 'BANK');
      setItems(draft.items);
      setHasDraft(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Auto-save draft whenever items change
  useEffect(() => {
    if (items.length === 0) {
      clearPurchaseDraft(storageKey);
      setHasDraft(false);
      return;
    }
    savePurchaseDraft(storageKey, {
      savedAt: new Date().toISOString(),
      supplierId,
      allowCrossCompany,
      supplierInvoiceRef,
      receivedDate,
      dueDate,
      purchaseType,
      challanExpectedTotal,
      notes,
      extraDiscMode,
      extraDiscValue,
      roundOff,
      paidAmount,
      paymentMethod,
      items,
    });
    setHasDraft(true);
  }, [
    storageKey,
    supplierId,
    allowCrossCompany,
    supplierInvoiceRef,
    receivedDate,
    dueDate,
    purchaseType,
    challanExpectedTotal,
    notes,
    extraDiscMode,
    extraDiscValue,
    roundOff,
    paidAmount,
    paymentMethod,
    items,
  ]);

  useEffect(() => {
    if (initialSupplierId) {
      setSupplierId(initialSupplierId);
    } else if (!supplierId && suppliers[0]?._id) {
      setSupplierId(suppliers[0]._id);
    }
  }, [initialSupplierId, suppliers, supplierId]);

  // Auto-update Credit Due Date when supplier or receivedDate changes
  useEffect(() => {
    const terms = selectedSupplier?.paymentTermsDays ?? 30;
    setDueDate(addDaysIso(receivedDate, terms));
  }, [receivedDate, selectedSupplier?._id, selectedSupplier?.paymentTermsDays]);

  // Fetch strictly medicines of selected company + last purchase rates
  const loadCompanyCatalog = useCallback(async () => {
    if (!supplierId && !allowCrossCompany) {
      setCompanyMeds([]);
      setLastRates({});
      return;
    }
    setLoadingMeds(true);
    try {
      const medQ = new URLSearchParams({ limit: '300' });
      const rateQ = new URLSearchParams();
      if (!allowCrossCompany && supplierId) {
        medQ.set('supplierId', supplierId);
        rateQ.set('supplierId', supplierId);
      }
      const [medRes, rateRes] = await Promise.all([
        api.get<Medicine[]>(`/medicines?${medQ.toString()}`, branchId || undefined),
        api.get<Record<string, LastRateEntry>>(`/purchases/last-rates?${rateQ.toString()}`),
      ]);
      setCompanyMeds(medRes.data);
      setLastRates(rateRes.data || {});
    } catch {
      setCompanyMeds([]);
    } finally {
      setLoadingMeds(false);
    }
  }, [supplierId, allowCrossCompany, branchId]);

  useEffect(() => {
    loadCompanyCatalog();
  }, [loadCompanyCatalog]);

  // Prefill from Purchase Order
  useEffect(() => {
    if (!prefillPo) return;
    const defExp = defaultExpiryShort(18);
    setSupplierId(prefillPo.supplierId);
    setPurchaseOrderId(prefillPo.purchaseOrderId);
    setSupplierInvoiceRef(prefillPo.poNumber);
    setNotes(`Goods received against ${prefillPo.poNumber}`);
    setItems(
      prefillPo.items.map((pi, idx) => ({
        key: `po-${idx}-${Date.now()}`,
        medicineId: pi.medicineId,
        medicineName: pi.medicineName,
        unitMode: 'PIECE',
        packSize: 1,
        batchNumber: generateBatchCode(),
        expiryText: defExp.display,
        expiryDate: defExp.iso,
        qty: Math.max(1, pi.remainingQty),
        bonus: 0,
        tp: pi.expectedUnitCost || 0,
        discountPercent: 0,
        mrp: round2((pi.expectedUnitCost || 0) * 1.2),
        lastUnitTp: pi.expectedUnitCost || undefined,
      }))
    );
  }, [prefillPo]);

  function handleSupplierChange(nextId: string) {
    if (nextId === supplierId) return;
    setSupplierId(nextId);
    if (!allowCrossCompany) {
      setItems([]);
      setPurchaseOrderId(undefined);
      onClearPrefill?.();
    }
    setShowQuickMed(false);
  }

  const addAllCompanyLowStock = useCallback(() => {
    const lowMeds = companyMeds.filter(
      (m) => m.stockStatus === 'LOW_STOCK' || m.stockStatus === 'OUT_OF_STOCK'
    );
    if (lowMeds.length === 0) {
      toast(`No low-stock medicines under ${selectedSupplier?.name || 'this company'}`, 'info');
      return;
    }
    const existingIds = new Set(items.map((i) => i.medicineId));
    const toAdd = lowMeds.filter((m) => !existingIds.has(m._id));
    if (toAdd.length === 0) {
      toast('All low-stock medicines of this company are already in the voucher', 'info');
      return;
    }
    const defExp = defaultExpiryShort(18);
    setItems((prev) => [
      ...prev,
      ...toAdd.map((med) => {
        const last = lastRates[med._id];
        const pSize = Math.max(1, med.packSize || 1);
        const usePack = pSize > 1;
        const unitTp = last?.purchasePrice ?? med.purchasePrice;
        const unitMrp = last?.sellingPrice ?? med.sellingPrice;
        const neededBase = Math.max(20, (med.reorderLevel || 20) * 2);
        return {
          key: `low-${med._id}-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
          medicineId: med._id,
          medicineName: med.name,
          genericName: med.genericName,
          strength: med.strength,
          unitMode: (usePack ? 'PACK' : 'PIECE') as 'PACK' | 'PIECE',
          packSize: pSize,
          batchNumber: generateBatchCode(),
          expiryText: defExp.display,
          expiryDate: defExp.iso,
          qty: usePack ? Math.max(1, Math.ceil(neededBase / pSize)) : neededBase,
          bonus: 0,
          tp: round2(usePack ? unitTp * pSize : unitTp),
          discountPercent: last?.discountPercent || 0,
          mrp: round2(usePack ? unitMrp * pSize : unitMrp),
          lastUnitTp: unitTp,
          rackLocation: med.rackLocation,
        };
      }),
    ]);
    toast(`Auto-filled ${toAdd.length} low-stock medicines from ${selectedSupplier?.name}`);
  }, [companyMeds, items, lastRates, selectedSupplier?.name, toast]);

  function updateRow(key: string, patch: Partial<PurchaseLineRow>) {
    setItems((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function toggleRowUnit(row: PurchaseLineRow) {
    if (row.packSize <= 1) return;
    const nextMode = row.unitMode === 'PACK' ? 'PIECE' : 'PACK';
    const f = row.packSize;
    updateRow(row.key, {
      unitMode: nextMode,
      tp: round2(nextMode === 'PACK' ? row.tp * f : row.tp / f),
      mrp: round2(nextMode === 'PACK' ? row.mrp * f : row.mrp / f),
      qty: Math.max(1, nextMode === 'PACK' ? Math.round(row.qty / f) : Math.round(row.qty * f)),
      bonus: nextMode === 'PACK' ? Math.round(row.bonus / f) : Math.round(row.bonus * f),
    });
  }

  function splitBatchRow(row: PurchaseLineRow) {
    const clone: PurchaseLineRow = {
      ...row,
      key: `split-${row.medicineId}-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
      batchNumber: generateBatchCode(),
      qty: 1,
      bonus: 0,
    };
    setItems((prev) => {
      const idx = prev.findIndex((r) => r.key === row.key);
      if (idx === -1) return [...prev, clone];
      return [...prev.slice(0, idx + 1), clone, ...prev.slice(idx + 1)];
    });
  }

  function removeRow(key: string) {
    setItems((prev) => prev.filter((r) => r.key !== key));
  }

  async function handleQuickCreateCompanyMed(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSupplier) {
      toast('Select a pharmaceutical company first', 'error');
      return;
    }
    if (!quickMed.name.trim() || !quickMed.genericName.trim()) {
      toast('Medicine Name & Generic Name are required', 'error');
      return;
    }
    try {
      const barcode =
        quickMed.barcode.trim() || `894${Math.floor(100000000 + Math.random() * 900000000)}`;
      const res = await api.post<Medicine>('/medicines', {
        name: quickMed.name.trim(),
        genericName: quickMed.genericName.trim(),
        brand: quickMed.name.trim(),
        manufacturer: selectedSupplier.name,
        supplierId: selectedSupplier._id,
        category: quickMed.category,
        dosageForm: quickMed.dosageForm,
        strength: quickMed.strength,
        packSize: Math.max(1, Number(quickMed.packSize) || 1),
        barcode,
        purchasePrice: Number(quickMed.purchasePrice),
        sellingPrice: Number(quickMed.sellingPrice),
        rackLocation: quickMed.rackLocation.trim(),
      });
      const created = res.data;
      setCompanyMeds((prev) => [created, ...prev]);
      const defExp = defaultExpiryShort(18);
      const pSize = Math.max(1, created.packSize || 1);
      const usePack = pSize > 1;
      setItems((prev) => [
        ...prev,
        {
          key: `new-${created._id}-${Date.now()}`,
          medicineId: created._id,
          medicineName: created.name,
          genericName: created.genericName,
          strength: created.strength,
          unitMode: (usePack ? 'PACK' : 'PIECE') as 'PACK' | 'PIECE',
          packSize: pSize,
          batchNumber: generateBatchCode(),
          expiryText: defExp.display,
          expiryDate: defExp.iso,
          qty: usePack ? 5 : 50,
          bonus: 0,
          tp: round2(usePack ? created.purchasePrice * pSize : created.purchasePrice),
          discountPercent: 0,
          mrp: round2(usePack ? created.sellingPrice * pSize : created.sellingPrice),
          rackLocation: created.rackLocation,
        },
      ]);
      setShowQuickMed(false);
      setQuickMed({
        name: '',
        genericName: '',
        strength: '500mg',
        dosageForm: 'Tablet',
        category: 'General',
        packSize: 10,
        barcode: '',
        purchasePrice: 0,
        sellingPrice: 0,
        rackLocation: '',
      });
      toast(`Registered "${created.name}" under ${selectedSupplier.name} & added to voucher`);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Could not create medicine', 'error');
    }
  }

  async function downloadTemplate() {
    const XLSX = await import('xlsx');
    const defExp = defaultExpiryShort(18);
    const sample = companyMeds.slice(0, 4).map((m, i) => ({
      barcode: m.barcode,
      medicineName: m.name,
      unitMode: m.packSize > 1 ? 'PACK' : 'PIECE',
      batchNumber: `B26-IMP0${i + 1}`,
      expiry: defExp.display,
      quantity: m.packSize > 1 ? 5 : 50,
      bonus: 0,
      tp: round2(m.packSize > 1 ? m.purchasePrice * m.packSize : m.purchasePrice),
      discountPercent: 0,
      mrp: round2(m.packSize > 1 ? m.sellingPrice * m.packSize : m.sellingPrice),
    }));
    const ws = XLSX.utils.json_to_sheet(
      sample.length > 0
        ? sample
        : [
          {
            barcode: '894110000102',
            medicineName: 'Seclo 20mg',
            unitMode: 'PACK',
            batchNumber: 'B26-IMP01',
            expiry: defExp.display,
            quantity: 10,
            bonus: 1,
            tp: 48,
            discountPercent: 5,
            mrp: 60,
          },
        ]
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ChallanImport');
    XLSX.writeFile(
      wb,
      `${(selectedSupplier?.name || 'company').toLowerCase().replace(/\s+/g, '-')}-challan-template.xlsx`
    );
  }

  async function handleBulkImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const XLSX = await import('xlsx');
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      const byBarcode = new Map(companyMeds.map((m) => [m.barcode.trim().toLowerCase(), m]));
      const byName = new Map(companyMeds.map((m) => [m.name.trim().toLowerCase(), m]));
      const defExp = defaultExpiryShort(18);
      const imported: PurchaseLineRow[] = [];
      const createdMeds: Medicine[] = [];
      let skipped = 0;

      for (const row of rows) {
        const origBarcode = String(row.barcode || row.Barcode || '').trim();
        const origName = String(row.medicineName || row.Medicine || row.name || '').trim();
        const rawBarcode = origBarcode.toLowerCase();
        const rawName = origName.toLowerCase();
        let med = (rawBarcode && byBarcode.get(rawBarcode)) || (rawName && byName.get(rawName));

        // Auto-register new medicine under selected company if genericName is provided in the sheet
        if (!med && selectedSupplier && origName) {
          const rawGeneric = String(row.genericName || row.Generic || '').trim();
          if (rawGeneric) {
            const rawUnitCreate = String(row.unitMode || row.Unit || 'PIECE').toUpperCase();
            const rawPackSize = Math.max(1, Number(row.packSize || row.PackSize || 1));
            const multCreate = rawUnitCreate === 'PACK' && rawPackSize > 1 ? rawPackSize : 1;
            const rawTpCreate = Number(row.tp ?? row.purchasePrice ?? row.TP ?? 0);
            const rawMrpCreate = Number(row.mrp ?? row.sellingPrice ?? row.MRP ?? 0);
            try {
              const createdRes = await api.post<Medicine>('/medicines', {
                name: origName,
                genericName: rawGeneric,
                brand: origName,
                manufacturer: selectedSupplier.name,
                supplierId: selectedSupplier._id,
                category: String(row.category || row.Category || 'General').trim() || 'General',
                dosageForm: String(row.dosageForm || row.DosageForm || 'Tablet').trim() || 'Tablet',
                strength: String(row.strength || row.Strength || 'Standard').trim() || 'Standard',
                packSize: rawPackSize,
                barcode:
                  origBarcode || `894${Math.floor(100000000 + Math.random() * 900000000)}`,
                purchasePrice: round2(rawTpCreate / multCreate),
                sellingPrice: round2(rawMrpCreate / multCreate),
                rackLocation: String(row.rackLocation || row.Rack || '').trim(),
              });
              med = createdRes.data;
              createdMeds.push(med);
              byBarcode.set(med.barcode.trim().toLowerCase(), med);
              byName.set(med.name.trim().toLowerCase(), med);
            } catch {
              // Fall through to skipped if barcode belongs to another company or invalid
            }
          }
        }

        if (!med) {
          skipped += 1;
          continue;
        }
        let expStr = String(row.expiry || row.expiryDate || row.Expiry || defExp.display).trim();
        if (/^\d{5}$/.test(expStr)) {
          expStr = new Date((Number(expStr) - 25569) * 86400 * 1000).toISOString().slice(0, 10);
        }
        const parsed = parseExpiryInput(expStr);
        const rawUnit = String(row.unitMode || row.Unit || 'PIECE').toUpperCase();
        const pSize = Math.max(1, med.packSize || Number(row.packSize || 1) || 1);
        const unitMode: 'PACK' | 'PIECE' = rawUnit === 'PACK' && pSize > 1 ? 'PACK' : 'PIECE';
        const mult = unitMode === 'PACK' ? pSize : 1;

        imported.push({
          key: `imp-${med._id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          medicineId: med._id,
          medicineName: med.name,
          genericName: med.genericName,
          strength: med.strength,
          unitMode,
          packSize: pSize,
          batchNumber: String(row.batchNumber || row.Batch || generateBatchCode()).trim().toUpperCase(),
          expiryText: parsed.status !== 'INVALID' ? parsed.display : defExp.display,
          expiryDate: parsed.status !== 'INVALID' ? parsed.iso : defExp.iso,
          qty: Math.max(1, Number(row.quantity || row.Qty || 1)),
          bonus: Math.max(0, Number(row.bonus || row.bonusQuantity || row.Bonus || 0)),
          tp: Number(row.tp ?? row.purchasePrice ?? row.TP ?? round2(med.purchasePrice * mult)),
          discountPercent: Math.min(100, Math.max(0, Number(row.discountPercent || 0))),
          mrp: Number(row.mrp ?? row.sellingPrice ?? row.MRP ?? round2(med.sellingPrice * mult)),
          lastUnitTp: med.purchasePrice,
          rackLocation: String(row.rackLocation || row.Rack || med.rackLocation || '').trim() || undefined,
        });
      }

      if (createdMeds.length > 0) {
        setCompanyMeds((prev) => [...createdMeds, ...prev]);
      }

      if (imported.length > 0) {
        setItems((prev) => [...prev, ...imported]);
        toast(
          `Imported ${imported.length} lines for ${selectedSupplier?.name}${createdMeds.length > 0 ? ` (${createdMeds.length} new meds registered)` : ''
          }${skipped > 0 ? ` (${skipped} skipped)` : ''}`
        );
      } else {
        toast(`No rows matched medicines of ${selectedSupplier?.name || 'selected company'}`, 'error');
      }
    } catch {
      toast('Could not parse Excel/CSV file', 'error');
    } finally {
      e.target.value = '';
    }
  }

  const summary = useMemo(() => {
    let grossTotal = 0;
    let itemDiscountTotal = 0;
    let subtotal = 0;
    let totalBasePaid = 0;
    let totalBaseBonus = 0;
    let expiredCount = 0;
    let invalidExpiryCount = 0;

    for (const r of items) {
      const m = computeLineMetrics(r);
      grossTotal += m.grossLine;
      itemDiscountTotal += m.itemDiscount;
      subtotal += m.lineNet;
      totalBasePaid += m.baseQty;
      totalBaseBonus += m.baseBonus;
      const exp = parseExpiryInput(r.expiryText);
      if (exp.status === 'EXPIRED') expiredCount += 1;
      if (exp.status === 'INVALID') invalidExpiryCount += 1;
    }

    grossTotal = round2(grossTotal);
    itemDiscountTotal = round2(itemDiscountTotal);
    subtotal = round2(subtotal);

    const extraDiscountAmount =
      extraDiscMode === 'PERCENT'
        ? round2((subtotal * Math.min(100, Math.max(0, extraDiscValue))) / 100)
        : round2(Math.max(0, extraDiscValue));

    const preRoundTotal = Math.max(0, round2(subtotal - extraDiscountAmount));
    const grandTotal = Math.max(0, round2(preRoundTotal + roundOff));
    const dueAmount = Math.max(0, round2(grandTotal - paidAmount));

    const expectedVal = challanExpectedTotal.trim() ? Number(challanExpectedTotal) : null;
    const challanDiff =
      expectedVal !== null && !Number.isNaN(expectedVal) ? round2(grandTotal - expectedVal) : null;

    return {
      grossTotal,
      itemDiscountTotal,
      subtotal,
      extraDiscountAmount,
      preRoundTotal,
      grandTotal,
      dueAmount,
      totalBasePaid,
      totalBaseBonus,
      expiredCount,
      invalidExpiryCount,
      challanDiff,
    };
  }, [items, extraDiscMode, extraDiscValue, roundOff, paidAmount, challanExpectedTotal]);

  // Keep Paid synced if operator chose Cash Purchase mode
  useEffect(() => {
    if (purchaseType === 'CASH') {
      setPaidAmount(summary.grandTotal);
    }
  }, [purchaseType, summary.grandTotal]);

  const submitPurchase = useCallback(
    async (andPrint = false) => {
      if (!supplierId) {
        toast('Select a pharmaceutical company first', 'error');
        return;
      }
      if (items.length === 0) {
        toast('Add at least one medicine to the purchase voucher', 'error');
        return;
      }
      if (summary.invalidExpiryCount > 0) {
        toast('Fix invalid expiry dates (use MM/YY format, e.g. 08/28)', 'error');
        return;
      }
      if (summary.expiredCount > 0) {
        toast('Remove expired batches before saving purchase into sellable stock', 'error');
        return;
      }

      setSubmitting(true);
      try {
        const res = await api.post<PurchaseInvoiceRow>(
          '/purchases/invoices',
          {
            branchId,
            supplierId,
            purchaseOrderId,
            supplierInvoiceRef,
            receivedDate,
            dueDate,
            purchaseType,
            idempotencyKey: generateIdempotencyKey('PINV'),
            discountAmount: summary.extraDiscountAmount,
            roundOff: round2(roundOff),
            paidAmount: Math.min(summary.grandTotal, round2(paidAmount)),
            paymentMethod,
            allowCrossCompany,
            notes,
            items: items.map((r) => {
              const m = computeLineMetrics(r);
              const exp = parseExpiryInput(r.expiryText);
              return {
                medicineId: r.medicineId,
                batchNumber: r.batchNumber.trim().toUpperCase(),
                expiryDate: exp.iso || r.expiryDate,
                unitMode: r.unitMode,
                packSize: r.packSize,
                packQuantity: r.unitMode === 'PACK' ? r.qty : undefined,
                packBonus: r.unitMode === 'PACK' ? r.bonus : 0,
                quantity: m.baseQty,
                bonusQuantity: m.baseBonus,
                purchasePrice: m.unitTp,
                discountPercent: r.discountPercent,
                sellingPrice: m.unitMrp,
                rackLocation: r.rackLocation,
              };
            }),
          },
          branchId
        );

        const saved = res.data;
        toast(
          `Voucher ${saved.invoiceNumber} saved! ${summary.totalBasePaid + summary.totalBaseBonus} pcs added to FEFO stock.`
        );
        if (andPrint && saved) {
          printPurchaseVoucher(
            saved,
            session?.tenant?.name || 'PharmaCookies Pharmacy',
            session?.tenant?.profile?.address
          );
        }

        clearPurchaseDraft(storageKey);
        setItems([]);
        setSupplierInvoiceRef('');
        setChallanExpectedTotal('');
        setExtraDiscValue(0);
        setRoundOff(0);
        setPaidAmount(0);
        setNotes('');
        setPurchaseOrderId(undefined);
        onClearPrefill?.();
        onCompleted(saved);
      } catch (err) {
        toast(err instanceof ApiClientError ? err.message : 'Failed to save purchase', 'error');
      } finally {
        setSubmitting(false);
      }
    },
    [
      supplierId,
      items,
      summary,
      branchId,
      purchaseOrderId,
      supplierInvoiceRef,
      receivedDate,
      dueDate,
      purchaseType,
      roundOff,
      paidAmount,
      paymentMethod,
      allowCrossCompany,
      notes,
      session?.tenant?.name,
      session?.tenant?.profile?.address,
      storageKey,
      onClearPrefill,
      onCompleted,
      toast,
    ]
  );

  // Real-life Pharmacy POS Keyboard Shortcuts (F2 Search, F4 Low Stock, F8 Full Pay, Ctrl+Enter Save)
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === 'F4') {
        e.preventDefault();
        addAllCompanyLowStock();
      } else if (e.key === 'F8') {
        e.preventDefault();
        setPurchaseType('CASH');
        setPaidAmount(summary.grandTotal);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!submitting && items.length > 0) submitPurchase(false);
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [addAllCompanyLowStock, summary.grandTotal, submitting, items.length, submitPurchase]);

  return (
    <div className="space-y-3.5">
      {/* 1. REAL POS VOUCHER HEADER STRIP (Company + Challan + Dates + Bill Verification) */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold uppercase text-ink-3">
                Pharmaceutical Company *
              </label>
              {onOpenNewCompany && (
                <button
                  type="button"
                  onClick={onOpenNewCompany}
                  className="text-[11px] font-bold text-brand hover:underline"
                >
                  + New Company
                </button>
              )}
            </div>
            <select
              required
              value={supplierId}
              onChange={(e) => handleSupplierChange(e.target.value)}
              className="tc-input font-bold text-sm"
            >
              <option value="">Select Company...</option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.medicineCount ?? 0} meds)
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-ink-3 mb-1">
              Challan / Inv Ref
            </label>
            <input
              value={supplierInvoiceRef}
              onChange={(e) => setSupplierInvoiceRef(e.target.value)}
              placeholder="SQ-2026-8841"
              className="tc-input font-mono text-xs font-bold"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-ink-3 mb-1">
              Challan Date
            </label>
            <input
              type="date"
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
              className="tc-input text-xs"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-ink-3 mb-1">
              Credit Due ({selectedSupplier?.paymentTermsDays ?? 30}d)
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="tc-input text-xs"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-ink-3 mb-1">
              Bill Type
            </label>
            <div className="grid grid-cols-2 rounded-xl border border-line-2 overflow-hidden text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setPurchaseType('CREDIT');
                  setPaidAmount(0);
                }}
                className={`py-2 transition-colors ${purchaseType === 'CREDIT' ? 'bg-brand text-brand-on' : 'bg-bg text-ink-3'
                  }`}
              >
                Credit
              </button>
              <button
                type="button"
                onClick={() => {
                  setPurchaseType('CASH');
                  setPaidAmount(summary.grandTotal);
                }}
                className={`py-2 transition-colors ${purchaseType === 'CASH' ? 'bg-brand text-brand-on' : 'bg-bg text-ink-3'
                  }`}
              >
                Cash
              </button>
            </div>
          </div>
        </div>

        {/* Secondary Info Strip: Payable Balance, Wholesaler Mode, Paper Challan Total Check */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-line text-xs">
          <div className="flex flex-wrap items-center gap-4">
            {selectedSupplier && (
              <span>
                <span className="text-ink-3">Company Payable: </span>
                <strong
                  className={
                    selectedSupplier.outstandingBalance > 0
                      ? 'text-[var(--orange)] tabular-nums'
                      : 'text-brand tabular-nums'
                  }
                >
                  {formatBDT(selectedSupplier.outstandingBalance)}
                </strong>
              </span>
            )}
            <label className="inline-flex items-center gap-1.5 font-semibold text-ink-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowCrossCompany}
                onChange={(e) => setAllowCrossCompany(e.target.checked)}
              />
              Multi-brand Wholesaler / Distributor Mode
            </label>
            {purchaseOrderId && <Badge tone="info">Receiving against PO</Badge>}
            {hasDraft && (
              <span className="inline-flex items-center gap-1 text-[11px] text-brand font-bold">
                • Draft auto-saved
              </span>
            )}
          </div>

          {/* Paper Challan Total Match Checker */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-ink-3">Challan Total Check:</span>
            <input
              type="number"
              step="0.01"
              min={0}
              value={challanExpectedTotal}
              onChange={(e) => setChallanExpectedTotal(e.target.value)}
              placeholder="Paper bill ৳"
              className="tc-input py-1 px-2 text-xs w-28 tabular-nums font-bold"
            />
            {summary.challanDiff !== null && (
              <Badge tone={Math.abs(summary.challanDiff) < 0.01 ? 'success' : 'warning'}>
                {Math.abs(summary.challanDiff) < 0.01 ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" /> Matched
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3 h-3" /> Diff{' '}
                    {summary.challanDiff > 0 ? '+' : ''}
                    {formatBDT(summary.challanDiff)}
                  </>
                )}
              </Badge>
            )}
          </div>
        </div>
      </Card>

      {/* 2. KEYBOARD-FIRST POS QUICK ENTRY BAR */}
      <PurchaseQuickEntryBar
        selectedSupplier={selectedSupplier}
        allowCrossCompany={allowCrossCompany}
        companyMeds={companyMeds}
        loadingMeds={loadingMeds}
        lastRates={lastRates}
        searchInputRef={searchInputRef}
        onAddLine={(row) => setItems((prev) => [...prev, row])}
        onAddLowStock={addAllCompanyLowStock}
        onDownloadTemplate={downloadTemplate}
        onImportFile={handleBulkImport}
        onOpenQuickMed={(prefill) => {
          if (prefill) setQuickMed((q) => ({ ...q, name: prefill }));
          setShowQuickMed(true);
        }}
      />

      {/* Optional Inline New Medicine Registration under Selected Company */}
      {showQuickMed && selectedSupplier && (
        <Card className="p-4 border-brand/50 bg-bg-2/80">
          <form onSubmit={handleQuickCreateCompanyMed} className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-bold text-brand text-sm">
                Quick Register New Medicine under {selectedSupplier.name}
              </div>
              <button
                type="button"
                onClick={() => setShowQuickMed(false)}
                className="text-ink-3 hover:text-ink font-bold"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              <input
                required
                placeholder="Brand / Name *"
                className="tc-input py-1.5 text-xs lg:col-span-2"
                value={quickMed.name}
                onChange={(e) => setQuickMed({ ...quickMed, name: e.target.value })}
              />
              <input
                required
                placeholder="Generic Name *"
                className="tc-input py-1.5 text-xs lg:col-span-2"
                value={quickMed.genericName}
                onChange={(e) => setQuickMed({ ...quickMed, genericName: e.target.value })}
              />
              <input
                placeholder="Strength (500mg)"
                className="tc-input py-1.5 text-xs"
                value={quickMed.strength}
                onChange={(e) => setQuickMed({ ...quickMed, strength: e.target.value })}
              />
              <input
                type="number"
                min={1}
                placeholder="Pcs/Pack (10)"
                title="Pieces per Strip/Box"
                className="tc-input py-1.5 text-xs"
                value={quickMed.packSize}
                onChange={(e) => setQuickMed({ ...quickMed, packSize: Number(e.target.value) || 1 })}
              />
              <input
                type="number"
                step="0.01"
                placeholder="Unit TP (৳)"
                className="tc-input py-1.5 text-xs"
                value={quickMed.purchasePrice || ''}
                onChange={(e) =>
                  setQuickMed({ ...quickMed, purchasePrice: Number(e.target.value) })
                }
              />
              <input
                type="number"
                step="0.01"
                placeholder="Unit MRP (৳)"
                className="tc-input py-1.5 text-xs"
                value={quickMed.sellingPrice || ''}
                onChange={(e) =>
                  setQuickMed({ ...quickMed, sellingPrice: Number(e.target.value) })
                }
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <input
                  placeholder="Barcode (auto if blank)"
                  className="tc-input py-1.5 text-xs font-mono w-44"
                  value={quickMed.barcode}
                  onChange={(e) => setQuickMed({ ...quickMed, barcode: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() =>
                    setQuickMed({
                      ...quickMed,
                      barcode: `894${Math.floor(100000000 + Math.random() * 900000000)}`,
                    })
                  }
                  title="Generate barcode"
                  className="px-2 py-1.5 rounded-lg border border-line-2 bg-surface"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                </button>
                <input
                  placeholder="Rack (e.g. A-04)"
                  className="tc-input py-1.5 text-xs w-28"
                  value={quickMed.rackLocation}
                  onChange={(e) => setQuickMed({ ...quickMed, rackLocation: e.target.value })}
                />
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setShowQuickMed(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  Register & Add to Voucher
                </Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {/* 3. FULL-WIDTH REAL POS PURCHASE VOUCHER GRID */}
      <Card className="overflow-hidden">
        <div className="px-4 py-2.5 bg-bg-2 border-b border-line flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-brand" />
            <span className="font-display font-bold text-sm text-ink">Purchase Voucher Grid</span>
            <Badge tone="brand">{items.length} line(s)</Badge>
            <Badge tone="neutral">
              {summary.totalBasePaid}
              {summary.totalBaseBonus > 0 ? ` + ${summary.totalBaseBonus} free` : ''} total pcs
            </Badge>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setItems([]);
                clearPurchaseDraft(storageKey);
                toast('Voucher cleared', 'info');
              }}
              className="text-xs font-bold text-[var(--danger)] hover:underline inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Clear Voucher
            </button>
          )}
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          {items.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-2">
              <p className="text-sm font-bold text-ink">
                Ready for {selectedSupplier?.name || 'Company'} Purchase Entry
              </p>
              <p className="text-xs text-ink-3 max-w-lg mx-auto">
                Press <kbd className="px-1.5 py-0.5 rounded bg-bg-2 border border-line font-mono">F2</kbd> to
                scan barcode or search a medicine, type <strong>Batch → Exp (MM/YY) → Qty → Free → TP → MRP</strong>{' '}
                and hit <kbd className="px-1.5 py-0.5 rounded bg-bg-2 border border-line font-mono">Enter</kbd> —
                or click <strong>Low Stock (F4)</strong> / <strong>Excel/CSV</strong> to load in bulk.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-bg-2/90 sticky top-0 z-10 border-b border-line uppercase text-[10px] text-ink-3">
                <tr>
                  <th className="py-2.5 px-2.5 w-8 text-center">#</th>
                  <th className="py-2.5 px-2 min-w-[180px]">Medicine & Rate Info</th>
                  <th className="py-2.5 px-1.5 w-24">Unit</th>
                  <th className="py-2.5 px-1.5 min-w-[105px]">Batch *</th>
                  <th className="py-2.5 px-1.5 w-24">Exp (MM/YY)</th>
                  <th className="py-2.5 px-1.5 w-16">Qty *</th>
                  <th className="py-2.5 px-1.5 w-16">Free</th>
                  <th className="py-2.5 px-1.5 w-24">TP (৳)</th>
                  <th className="py-2.5 px-1.5 w-16">Disc %</th>
                  <th className="py-2.5 px-1.5 w-24">MRP (৳)</th>
                  <th className="py-2.5 px-2 text-right w-20">Margin</th>
                  <th className="py-2.5 px-2.5 text-right w-24">Net (৳)</th>
                  <th className="py-2.5 px-2 text-right w-16">Act</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((r, idx) => {
                  const m = computeLineMetrics(r);
                  const exp = parseExpiryInput(r.expiryText);
                  return (
                    <tr
                      key={r.key}
                      className={`hover:bg-bg-2/40 ${exp.status === 'EXPIRED' ? 'bg-red-500/5' : ''
                        }`}
                    >
                      <td className="py-2 px-2.5 text-center font-mono text-ink-3">{idx + 1}</td>
                      <td className="py-2 px-2">
                        <div className="font-bold text-ink">
                          {r.medicineName}{' '}
                          {r.strength && <span className="font-normal text-ink-3">{r.strength}</span>}
                        </div>
                        <div className="text-[10px] text-ink-3 flex flex-wrap items-center gap-1.5">
                          <span>
                            = {m.totalBaseUnits} pcs (Eff. {formatBDT(m.effectiveUnitCost)}/pc)
                          </span>
                          {Math.abs(m.tpChangePct) >= 1 && (
                            <span
                              className={
                                m.tpChangePct > 0
                                  ? 'text-[var(--orange)] font-bold'
                                  : 'text-brand font-bold'
                              }
                            >
                              {m.tpChangePct > 0 ? `▲ +${m.tpChangePct}% TP` : `▼ ${m.tpChangePct}% TP`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-1.5 px-1.5">
                        <button
                          type="button"
                          disabled={r.packSize <= 1}
                          onClick={() => toggleRowUnit(r)}
                          title={r.packSize > 1 ? 'Click to switch Pack / Piece' : 'Single piece item'}
                          className={`px-2 py-1 rounded-lg border text-[11px] font-bold w-full ${r.unitMode === 'PACK'
                            ? 'border-brand/50 bg-tint text-brand'
                            : 'border-line-2 bg-bg text-ink-2'
                            } disabled:opacity-60`}
                        >
                          {r.unitMode === 'PACK' ? `Pack ×${r.packSize}` : 'Piece'}
                        </button>
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          required
                          value={r.batchNumber}
                          onChange={(e) => updateRow(r.key, { batchNumber: e.target.value })}
                          className="tc-input py-1 px-1.5 text-xs font-mono uppercase font-semibold"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          required
                          value={r.expiryText}
                          onChange={(e) => {
                            const val = e.target.value;
                            const p = parseExpiryInput(val);
                            updateRow(r.key, {
                              expiryText: val,
                              expiryDate: p.iso || r.expiryDate,
                            });
                          }}
                          placeholder="08/28"
                          className={`tc-input py-1 px-1.5 text-xs font-mono font-bold ${exp.status === 'EXPIRED' || exp.status === 'INVALID'
                            ? 'border-[var(--danger)] text-[var(--danger)]'
                            : exp.status === 'NEAR_EXPIRY'
                              ? 'border-[#FFC21A] text-[#B45309] dark:text-[#FFC21A]'
                              : ''
                            }`}
                        />
                        {exp.status === 'EXPIRED' && (
                          <div className="text-[9px] font-bold text-[var(--danger)] mt-0.5">EXPIRED</div>
                        )}
                        {exp.status === 'NEAR_EXPIRY' && (
                          <div className="text-[9px] font-bold text-[#B45309] dark:text-[#FFC21A] mt-0.5">
                            {exp.daysLeft}d left
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          required
                          type="number"
                          min={1}
                          value={r.qty}
                          onChange={(e) =>
                            updateRow(r.key, { qty: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="tc-input py-1 px-1.5 text-xs font-bold tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          min={0}
                          value={r.bonus}
                          onChange={(e) =>
                            updateRow(r.key, { bonus: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="tc-input py-1 px-1.5 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          required
                          type="number"
                          step="0.01"
                          min={0}
                          value={r.tp}
                          onChange={(e) =>
                            updateRow(r.key, { tp: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="tc-input py-1 px-1.5 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          max={100}
                          value={r.discountPercent}
                          onChange={(e) =>
                            updateRow(r.key, {
                              discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                            })
                          }
                          className="tc-input py-1 px-1.5 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-1.5 px-1.5">
                        <input
                          required
                          type="number"
                          step="0.01"
                          min={0}
                          value={r.mrp}
                          onChange={(e) =>
                            updateRow(r.key, { mrp: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="tc-input py-1 px-1.5 text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums">
                        <span
                          className={`font-bold ${m.marginPct <= 0
                            ? 'text-[var(--danger)]'
                            : m.marginPct < 10
                              ? 'text-[var(--orange)]'
                              : 'text-brand'
                            }`}
                        >
                          {m.marginPct}%
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-right font-extrabold tabular-nums text-ink">
                        {formatBDT(m.lineNet)}
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => splitBatchRow(r)}
                            title="Split / Add another batch of this medicine"
                            className="p-1 text-ink-3 hover:text-brand"
                          >
                            <CopyPlus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeRow(r.key)}
                            title="Remove row"
                            className="p-1 text-ink-3 hover:text-[var(--danger)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* 4. BOTTOM REAL-LIFE POS SETTLEMENT & VOUCHER FOOTER */}
      <Card className="p-4 bg-bg-2/70">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          {/* Notes & Shortcut Legend */}
          <div className="lg:col-span-3 space-y-2">
            <div>
              <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">
                MR / Delivery Remarks
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Delivered by Square Depot van"
                className="tc-input py-1.5 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-ink-3">
              <Keyboard className="w-3 h-3 text-brand" />
              <span>F2 Search</span>•<span>F4 Low Stock</span>•<span>F8 Full Pay</span>•
              <span>Ctrl+Enter Save</span>
            </div>
          </div>

          {/* Discount & Round-Off Controls */}
          <div className="lg:col-span-4 grid grid-cols-3 gap-2 items-end">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-bold uppercase text-ink-3">Bill Disc</label>
                <div className="flex gap-1 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setExtraDiscMode('AMOUNT')}
                    className={extraDiscMode === 'AMOUNT' ? 'text-brand underline' : 'text-ink-3'}
                  >
                    ৳
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtraDiscMode('PERCENT')}
                    className={extraDiscMode === 'PERCENT' ? 'text-brand underline' : 'text-ink-3'}
                  >
                    %
                  </button>
                </div>
              </div>
              <input
                type="number"
                min={0}
                step="0.01"
                value={extraDiscValue}
                onChange={(e) => setExtraDiscValue(Math.max(0, Number(e.target.value) || 0))}
                className="tc-input py-1.5 text-xs tabular-nums"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-bold uppercase text-ink-3">Round Off</label>
                <button
                  type="button"
                  onClick={() =>
                    setRoundOff(round2(Math.round(summary.preRoundTotal) - summary.preRoundTotal))
                  }
                  className="text-[10px] font-bold text-brand hover:underline"
                >
                  Auto
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                value={roundOff}
                onChange={(e) => setRoundOff(Number(e.target.value) || 0)}
                className="tc-input py-1.5 text-xs tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">
                Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(
                    e.target.value as 'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'CARD'
                  )
                }
                className="tc-input py-1.5 text-xs font-bold"
              >
                <option value="BANK">Bank</option>
                <option value="CASH">Cash</option>
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="CARD">Card</option>
              </select>
            </div>
          </div>

          {/* Paid Now + Grand Total + Save / Save & Print */}
          <div className="lg:col-span-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="w-full sm:w-36">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-bold uppercase text-ink-3">Paid Now (৳)</label>
                <div className="flex gap-1.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setPurchaseType('CASH');
                      setPaidAmount(summary.grandTotal);
                    }}
                    className="text-brand hover:underline"
                  >
                    Full
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPurchaseType('CREDIT');
                      setPaidAmount(round2(summary.grandTotal * 0.5));
                    }}
                    className="text-ink-2 hover:underline"
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPurchaseType('CREDIT');
                      setPaidAmount(0);
                    }}
                    className="text-ink-3 hover:underline"
                  >
                    Due
                  </button>
                </div>
              </div>
              <input
                type="number"
                min={0}
                step="0.01"
                value={paidAmount}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  setPaidAmount(val);
                  if (val < summary.grandTotal) setPurchaseType('CREDIT');
                }}
                className="tc-input py-1.5 text-xs font-extrabold tabular-nums"
              />
            </div>

            <div className="text-right text-xs space-y-0.5 shrink-0">
              <div className="text-[11px] text-ink-3 tabular-nums">
                Gross {formatBDT(summary.grossTotal)}
                {summary.itemDiscountTotal + summary.extraDiscountAmount > 0 && (
                  <span className="text-brand">
                    {' '}
                    − Disc {formatBDT(summary.itemDiscountTotal + summary.extraDiscountAmount)}
                  </span>
                )}
              </div>
              <div>
                <span className="text-ink-3 mr-1">Net Payable:</span>
                <strong className="text-lg font-display text-brand tabular-nums">
                  {formatBDT(summary.grandTotal)}
                </strong>
              </div>
              <div className="text-[11px] text-ink-3">
                Due:{' '}
                <Badge tone={summary.dueAmount > 0 ? 'warning' : 'success'}>
                  {formatBDT(summary.dueAmount)}
                </Badge>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 shrink-0">
              <Button
                type="button"
                disabled={submitting || items.length === 0}
                onClick={() => submitPurchase(false)}
              >
                <PackagePlus className="w-4 h-4" />
                {submitting ? 'Saving...' : 'Save Purchase'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={submitting || items.length === 0}
                onClick={() => submitPurchase(true)}
              >
                <Printer className="w-3.5 h-3.5" /> Save & Print GRN
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
