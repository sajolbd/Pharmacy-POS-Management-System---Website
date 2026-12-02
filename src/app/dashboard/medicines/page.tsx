'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  Database,
  Edit3,
  Layers,
  PackageCheck,
  Pill,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate } from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  Modal,
  PageHeader,
  PaginationBar,
  StatCard,
} from '@/components/ui/Primitives';
import {
  EMPTY_MEDICINE_FORM,
  MedicineEditorModal,
  MedicineFormState,
} from '@/components/medicines/MedicineEditorModal';
import { Medicine, PaginationMeta } from '@/types';

interface CompanyStat {
  _id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  address?: string;
  paymentTermsDays?: number;
  medicineCount: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalStockUnits: number;
}

interface CompanyMeta {
  totalCompanies: number;
  totalMedicines: number;
  bdCatalogCompanies: number;
  bdCatalogMedicines: number;
}

interface InlineEditDraft {
  purchasePrice: number;
  sellingPrice: number;
  packSize: number;
  rackLocation: string;
}

export default function MedicinesPage() {
  const { activeBranchId, toast, can } = useAuth();
  const canManage = can('medicines.manage');

  const [companies, setCompanies] = useState<CompanyStat[]>([]);
  const [companyMeta, setCompanyMeta] = useState<CompanyMeta | null>(null);
  const [companySearch, setCompanySearch] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('ALL');

  const [rows, setRows] = useState<Medicine[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [loadingList, setLoadingList] = useState(false);
  const reqSeqRef = useRef(0);

  // Sync BD Pharma Catalog button state
  const [syncingBd, setSyncingBd] = useState(false);

  // Quick Inline Edit mode
  const [quickEditMode, setQuickEditMode] = useState(false);
  const [inlineDrafts, setInlineDrafts] = useState<Record<string, InlineEditDraft>>({});
  const [savingInlineId, setSavingInlineId] = useState<string | null>(null);

  // Full Edit / Create Medicine Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<MedicineFormState>(EMPTY_MEDICINE_FORM);
  const [savingMed, setSavingMed] = useState(false);

  // Quick New Company Modal
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [newCompany, setNewCompany] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    address: '',
    paymentTermsDays: 30,
  });

  const loadCompanies = useCallback(async () => {
    const [compRes, metaRes] = await Promise.all([
      api.get<CompanyStat[]>('/medicines/companies', activeBranchId || undefined),
      api.get<{ categories: string[] }>('/medicines/meta'),
    ]);
    setCompanies(compRes.data);
    setCompanyMeta((compRes.meta as unknown as CompanyMeta) || null);
    setCategories(metaRes.data?.categories || []);
  }, [activeBranchId]);

  const loadMedicines = useCallback(async () => {
    const seq = ++reqSeqRef.current;
    setLoadingList(true);
    try {
      const q = new URLSearchParams({
        page: String(page),
        limit: selectedCompanyId !== 'ALL' ? '100' : '30',
        sortBy: 'name',
        sortOrder: 'asc',
        stockStatus: stockFilter,
        ...(selectedCompanyId !== 'ALL' ? { supplierId: selectedCompanyId } : {}),
        ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await api.get<Medicine[]>(`/medicines?${q.toString()}`, activeBranchId || undefined);
      if (seq !== reqSeqRef.current) return;
      setRows(res.data);
      setMeta(res.meta);
    } catch {
      if (seq === reqSeqRef.current) setRows([]);
    } finally {
      if (seq === reqSeqRef.current) setLoadingList(false);
    }
  }, [page, search, categoryFilter, stockFilter, selectedCompanyId, activeBranchId]);

  useEffect(() => {
    loadCompanies().catch(() => {});
  }, [loadCompanies]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMedicines().catch(() => {});
    }, search.trim() ? 120 : 0);
    return () => clearTimeout(timer);
  }, [loadMedicines, search]);

  // Seed inline drafts whenever rows refresh while quickEditMode is active
  useEffect(() => {
    if (!quickEditMode) return;
    const next: Record<string, InlineEditDraft> = {};
    for (const m of rows) {
      next[m._id] = {
        purchasePrice: m.purchasePrice,
        sellingPrice: m.sellingPrice,
        packSize: m.packSize || 1,
        rackLocation: m.rackLocation || '',
      };
    }
    setInlineDrafts(next);
  }, [quickEditMode, rows]);

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.contactPerson || '').toLowerCase().includes(q)
    );
  }, [companies, companySearch]);

  const selectedCompany = useMemo(
    () => companies.find((c) => c._id === selectedCompanyId) || null,
    [companies, selectedCompanyId]
  );

  const summaryStats = useMemo(() => {
    let inStock = 0;
    let lowOrOut = 0;
    for (const c of companies) {
      inStock += c.inStockCount;
      lowOrOut += c.lowStockCount + c.outOfStockCount;
    }
    return { inStock, lowOrOut };
  }, [companies]);

  async function handleSyncBdCatalog() {
    setSyncingBd(true);
    try {
      const res = await api.post<{
        companiesCreated: number;
        medicinesAdded: number;
        totalCompanies: number;
        totalMedicines: number;
      }>('/medicines/sync-bd-catalog');
      toast(
        `BD Pharma Catalog loaded! +${res.data.companiesCreated} companies, +${res.data.medicinesAdded} medicines (${res.data.totalCompanies} companies total)`
      );
      await Promise.all([loadCompanies(), loadMedicines()]);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Catalog sync failed', 'error');
    } finally {
      setSyncingBd(false);
    }
  }

  function openAddModal(preselectSupplierId?: string) {
    const targetSupId =
      preselectSupplierId || (selectedCompanyId !== 'ALL' ? selectedCompanyId : '');
    const sup = companies.find((c) => c._id === targetSupId);
    setEditId(null);
    setForm({
      ...EMPTY_MEDICINE_FORM,
      supplierId: targetSupId,
      manufacturer: sup?.name || '',
      barcode: `894${Math.floor(100000000 + Math.random() * 900000000)}`,
    });
    setModalOpen(true);
  }

  function openEditModal(m: Medicine) {
    const supId =
      typeof m.supplierId === 'object' && m.supplierId
        ? m.supplierId._id
        : typeof m.supplierId === 'string'
          ? m.supplierId
          : '';
    setEditId(m._id);
    setForm({
      ...EMPTY_MEDICINE_FORM,
      name: m.name,
      genericName: m.genericName,
      brand: m.brand,
      manufacturer: m.manufacturer,
      supplierId: supId,
      category: m.category,
      dosageForm: m.dosageForm,
      strength: m.strength,
      unit: m.unit,
      packSize: m.packSize || 1,
      barcode: m.barcode,
      purchasePrice: m.purchasePrice,
      sellingPrice: m.sellingPrice,
      reorderLevel: m.reorderLevel,
      rackLocation: m.rackLocation || '',
      prescriptionRequired: m.prescriptionRequired,
    });
    setModalOpen(true);
  }

  async function handleSaveMedicine(e: React.FormEvent) {
    e.preventDefault();
    setSavingMed(true);
    try {
      const sup = companies.find((c) => c._id === form.supplierId);
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        genericName: form.genericName.trim(),
        brand: (form.brand || form.name).trim(),
        manufacturer: sup ? sup.name : form.manufacturer.trim(),
        ...(form.supplierId ? { supplierId: form.supplierId } : {}),
        category: form.category.trim(),
        dosageForm: form.dosageForm,
        strength: form.strength.trim(),
        unit: form.unit,
        packSize: Number(form.packSize) || 1,
        barcode: form.barcode.trim(),
        purchasePrice: Number(form.purchasePrice),
        sellingPrice: Number(form.sellingPrice),
        reorderLevel: Number(form.reorderLevel),
        rackLocation: form.rackLocation.trim(),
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
        toast(`Updated "${form.name}"`);
      } else {
        await api.post('/medicines', payload);
        toast(`Added "${form.name}" under ${sup?.name || 'catalog'}`);
      }
      setModalOpen(false);
      setEditId(null);
      setForm(EMPTY_MEDICINE_FORM);
      await Promise.all([loadCompanies(), loadMedicines()]);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Save failed', 'error');
    } finally {
      setSavingMed(false);
    }
  }

  async function saveInlineRow(med: Medicine) {
    const draft = inlineDrafts[med._id];
    if (!draft) return;
    setSavingInlineId(med._id);
    try {
      await api.patch(`/medicines/${med._id}`, {
        purchasePrice: Number(draft.purchasePrice),
        sellingPrice: Number(draft.sellingPrice),
        packSize: Math.max(1, Number(draft.packSize) || 1),
        rackLocation: draft.rackLocation.trim(),
      });
      toast(`Saved "${med.name}" (TP ${formatBDT(draft.purchasePrice)} / MRP ${formatBDT(draft.sellingPrice)})`);
      loadMedicines();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Inline update failed', 'error');
    } finally {
      setSavingInlineId(null);
    }
  }

  async function archiveMed(med: Medicine) {
    if (!window.confirm(`Archive "${med.name}" from active catalog?`)) return;
    try {
      await api.delete(`/medicines/${med._id}`);
      toast(`Archived "${med.name}"`);
      await Promise.all([loadCompanies(), loadMedicines()]);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Could not archive', 'error');
    }
  }

  async function handleCreateCompany(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api.post<{ _id: string; name: string }>('/purchases/suppliers', newCompany);
      toast(`Registered "${res.data.name}"`);
      setCompanyModalOpen(false);
      setNewCompany({ name: '', contactPerson: '', phone: '', address: '', paymentTermsDays: 30 });
      await loadCompanies();
      setSelectedCompanyId(res.data._id);
      setPage(1);
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to add company', 'error');
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bangladesh Medicines"
        accent="by Company"
        subtitle="Browse & edit medicines company-wise across all major Bangladeshi pharmaceutical companies."
        actions={
          canManage && (
            <>
              <Button variant="ghost" onClick={handleSyncBdCatalog} disabled={syncingBd}>
                <RefreshCw className={`w-4 h-4 ${syncingBd ? 'animate-spin' : ''}`} />
                {syncingBd
                  ? 'Syncing BD Catalog...'
                  : `Load BD Catalog (${companyMeta?.bdCatalogCompanies || 22} Co.)`}
              </Button>
              <Button variant="ghost" onClick={() => setCompanyModalOpen(true)}>
                <Building2 className="w-4 h-4" /> + Company
              </Button>
              <Button onClick={() => openAddModal()}>
                <Plus className="w-4 h-4" /> Add Medicine
              </Button>
            </>
          )
        }
      />

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          label="Pharma Companies"
          value={String(companies.length)}
          hint={`BD master: ${companyMeta?.bdCatalogCompanies || 22} top companies`}
          icon={<Building2 className="w-5 h-5" />}
          tone="brand"
        />
        <StatCard
          label="Total Medicines"
          value={String(companyMeta?.totalMedicines ?? rows.length)}
          hint="Company-bound & editable"
          icon={<Pill className="w-5 h-5" />}
          tone="info"
        />
        <StatCard
          label="In Stock"
          value={String(summaryStats.inStock)}
          hint="Available in active branch"
          icon={<PackageCheck className="w-5 h-5" />}
          tone="brand"
        />
        <StatCard
          label="Low / Out of Stock"
          value={String(summaryStats.lowOrOut)}
          hint="Ready to reorder by company"
          icon={<Layers className="w-5 h-5" />}
          tone={summaryStats.lowOrOut > 0 ? 'warning' : 'gold'}
        />
      </div>

      {/* Company-Wise Split Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: All Bangladesh Pharmaceutical Companies */}
        <Card className="lg:col-span-4 xl:col-span-3 p-3.5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-line">
            <div className="text-xs font-extrabold text-ink flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-brand" />
              BD Companies ({companies.length})
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => setCompanyModalOpen(true)}
                className="text-[11px] font-bold text-brand hover:underline"
              >
                + Add
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={companySearch}
              onChange={(e) => setCompanySearch(e.target.value)}
              placeholder="Search company (Square, Navana...)"
              className="tc-input pl-8 py-1.5 text-xs"
            />
          </div>

          <div className="space-y-1 max-h-[560px] overflow-y-auto pr-1">
            {/* All Companies Item */}
            <button
              type="button"
              onClick={() => {
                setSelectedCompanyId('ALL');
                setPage(1);
              }}
              className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2 transition-colors border ${
                selectedCompanyId === 'ALL'
                  ? 'bg-tint border-brand text-brand'
                  : 'bg-bg border-transparent hover:bg-bg-2 text-ink'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">All Companies</div>
                <div className="text-[10px] text-ink-3">Complete Bangladesh catalog</div>
              </div>
              <Badge tone={selectedCompanyId === 'ALL' ? 'brand' : 'neutral'}>
                {companyMeta?.totalMedicines ?? 0}
              </Badge>
            </button>

            {filteredCompanies.map((c) => {
              const active = selectedCompanyId === c._id;
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => {
                    setSelectedCompanyId(c._id);
                    setPage(1);
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2 transition-colors border ${
                    active
                      ? 'bg-tint border-brand'
                      : 'bg-surface border-transparent hover:bg-bg-2/80 hover:border-line'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-bold truncate ${
                        active ? 'text-brand' : 'text-ink'
                      }`}
                    >
                      {c.name}
                    </div>
                    <div className="text-[10px] text-ink-3 flex items-center gap-1.5 mt-0.5">
                      <span className="text-brand font-semibold">{c.inStockCount} in</span>
                      <span>•</span>
                      <span>{c.outOfStockCount + c.lowStockCount} low/out</span>
                    </div>
                  </div>
                  <Badge tone={active ? 'brand' : c.medicineCount > 0 ? 'neutral' : 'warning'}>
                    {c.medicineCount}
                  </Badge>
                </button>
              );
            })}

            {filteredCompanies.length === 0 && (
              <div className="py-6 text-center text-xs text-ink-3">No matching companies</div>
            )}
          </div>
        </Card>

        {/* RIGHT PANEL: Selected Company's Medicines Table + Full & Inline Edit */}
        <Card className="lg:col-span-8 xl:col-span-9 p-4 sm:p-5 space-y-4">
          {/* Selected Company Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-line">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display font-extrabold text-lg text-ink truncate">
                  {selectedCompany ? selectedCompany.name : 'All Bangladesh Companies'}
                </h2>
                <Badge tone="brand">
                  {selectedCompany ? selectedCompany.medicineCount : companyMeta?.totalMedicines ?? rows.length}{' '}
                  medicines
                </Badge>
              </div>
              <p className="text-xs text-ink-3 mt-0.5 truncate">
                {selectedCompany
                  ? `${selectedCompany.contactPerson || 'Company Sales Desk'}${
                      selectedCompany.phone ? ` • ${selectedCompany.phone}` : ''
                    }${selectedCompany.address ? ` • ${selectedCompany.address}` : ''}`
                  : 'Select any company on the left to browse & edit only that company’s medicines.'}
              </p>
            </div>

            {canManage && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant={quickEditMode ? 'brand' : 'ghost'}
                  onClick={() => setQuickEditMode((v) => !v)}
                >
                  {quickEditMode ? (
                    <>
                      <X className="w-3.5 h-3.5" /> Done Quick Edit
                    </>
                  ) : (
                    <>
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Quick Price Edit
                    </>
                  )}
                </Button>
                {selectedCompany && (
                  <Button size="sm" onClick={() => openAddModal(selectedCompany._id)}>
                    <Plus className="w-3.5 h-3.5" /> Add to {selectedCompany.name.split(' ')[0]}
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  selectedCompany
                    ? `Search ${selectedCompany.name} medicines, generic, barcode...`
                    : 'Search brand, generic, company, barcode...'
                }
                className="tc-input pl-10 text-xs"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="tc-input sm:w-44 text-xs font-semibold"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={stockFilter}
              onChange={(e) => {
                setStockFilter(e.target.value);
                setPage(1);
              }}
              className="tc-input sm:w-40 text-xs font-semibold"
            >
              <option value="ALL">All Stock Status</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>
          </div>

          {/* Medicines Table */}
          <div className="overflow-x-auto">
            {loadingList ? (
              <div className="py-12 text-center text-xs text-ink-3">Loading medicines...</div>
            ) : rows.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <p className="text-xs text-ink-3">
                  No medicines found for the current company/filter.
                </p>
                {canManage && (
                  <div className="flex justify-center gap-2">
                    <Button size="sm" variant="ghost" onClick={handleSyncBdCatalog} disabled={syncingBd}>
                      <Database className="w-3.5 h-3.5" /> Load All 22 BD Companies
                    </Button>
                    <Button size="sm" onClick={() => openAddModal()}>
                      <Plus className="w-3.5 h-3.5" /> Add Medicine
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line text-[11px] uppercase text-ink-3">
                  <tr>
                    <th className="py-2.5 px-2.5">Medicine & Generic</th>
                    <th className="py-2.5 px-2">Category / Form</th>
                    <th className="py-2.5 px-2">Pack & Rack</th>
                    <th className="py-2.5 px-2 text-right">TP (Buy)</th>
                    <th className="py-2.5 px-2 text-right">MRP (Sell)</th>
                    <th className="py-2.5 px-2 text-right">Stock</th>
                    <th className="py-2.5 px-2">FEFO Exp</th>
                    <th className="py-2.5 px-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((m) => {
                    const draft = inlineDrafts[m._id];
                    const margin =
                      m.sellingPrice > 0
                        ? Math.round(((m.sellingPrice - m.purchasePrice) / m.sellingPrice) * 100)
                        : 0;
                    return (
                      <tr key={m._id} className="hover:bg-bg-2/40">
                        <td className="py-2.5 px-2.5">
                          <div className="font-bold text-ink flex items-center gap-1.5">
                            <Pill className="w-3.5 h-3.5 text-brand shrink-0" />
                            <span>
                              {m.name}{' '}
                              <span className="text-ink-3 font-normal">{m.strength}</span>
                            </span>
                            {m.prescriptionRequired && <Badge tone="info">Rx</Badge>}
                          </div>
                          <div className="text-[11px] text-ink-3 mt-0.5">
                            {m.genericName}
                            {selectedCompanyId === 'ALL' && (
                              <span className="text-ink-2 font-semibold"> • {m.manufacturer}</span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-2">
                          <div className="font-semibold text-ink-2">{m.category}</div>
                          <div className="text-[11px] text-ink-3">{m.dosageForm}</div>
                        </td>

                        <td className="py-2.5 px-2">
                          {quickEditMode && draft ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={1}
                                value={draft.packSize}
                                onChange={(e) =>
                                  setInlineDrafts((prev) => ({
                                    ...prev,
                                    [m._id]: {
                                      ...draft,
                                      packSize: Math.max(1, Number(e.target.value) || 1),
                                    },
                                  }))
                                }
                                title="Pack size"
                                className="tc-input py-1 px-1.5 text-xs w-14 tabular-nums"
                              />
                              <input
                                value={draft.rackLocation}
                                onChange={(e) =>
                                  setInlineDrafts((prev) => ({
                                    ...prev,
                                    [m._id]: { ...draft, rackLocation: e.target.value },
                                  }))
                                }
                                placeholder="Rack"
                                className="tc-input py-1 px-1.5 text-xs w-16 font-mono"
                              />
                            </div>
                          ) : (
                            <div>
                              <div className="font-semibold text-ink-2">
                                ×{m.packSize || 1} {m.unit}
                              </div>
                              <div className="text-[11px] text-ink-3 font-mono">
                                {m.rackLocation ? `Rack ${m.rackLocation}` : m.barcode}
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-2 text-right tabular-nums">
                          {quickEditMode && draft ? (
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              value={draft.purchasePrice}
                              onChange={(e) =>
                                setInlineDrafts((prev) => ({
                                  ...prev,
                                  [m._id]: {
                                    ...draft,
                                    purchasePrice: Math.max(0, Number(e.target.value) || 0),
                                  },
                                }))
                              }
                              className="tc-input py-1 px-1.5 text-xs w-20 text-right tabular-nums"
                            />
                          ) : (
                            <span className="text-ink-2">{formatBDT(m.purchasePrice)}</span>
                          )}
                        </td>

                        <td className="py-2.5 px-2 text-right tabular-nums">
                          {quickEditMode && draft ? (
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              value={draft.sellingPrice}
                              onChange={(e) =>
                                setInlineDrafts((prev) => ({
                                  ...prev,
                                  [m._id]: {
                                    ...draft,
                                    sellingPrice: Math.max(0, Number(e.target.value) || 0),
                                  },
                                }))
                              }
                              className="tc-input py-1 px-1.5 text-xs w-20 text-right font-bold tabular-nums"
                            />
                          ) : (
                            <div>
                              <div className="font-bold text-ink">{formatBDT(m.sellingPrice)}</div>
                              <div className="text-[10px] text-brand font-semibold">~{margin}%</div>
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-2 text-right">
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
                        </td>

                        <td className="py-2.5 px-2 font-mono text-[11px] text-ink-3">
                          {formatDate(m.nearestExpiry)}
                        </td>

                        <td className="py-2.5 px-2.5 text-right">
                          {canManage && (
                            <div className="inline-flex items-center gap-1">
                              {quickEditMode && (
                                <Button
                                  size="sm"
                                  disabled={savingInlineId === m._id}
                                  onClick={() => saveInlineRow(m)}
                                  title="Save inline edits"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Edit full medicine details"
                                onClick={() => openEditModal(m)}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Archive medicine"
                                onClick={() => archiveMed(m)}
                              >
                                <Trash2 className="w-3.5 h-3.5 text-[var(--danger)]" />
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <PaginationBar meta={meta} onPageChange={setPage} />
        </Card>
      </div>

      {/* Full Edit / Create Medicine Modal */}
      <MedicineEditorModal
        open={modalOpen}
        editId={editId}
        form={form}
        setForm={setForm}
        suppliers={companies}
        saving={savingMed}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveMedicine}
      />

      {/* Quick Register Pharmaceutical Company Modal */}
      <Modal
        open={companyModalOpen}
        onClose={() => setCompanyModalOpen(false)}
        title="Add Pharmaceutical Company"
        subtitle="Add a new Bangladeshi or multinational company to organize its medicines."
      >
        <form onSubmit={handleCreateCompany} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Company Name *</label>
            <input
              required
              placeholder="e.g. Unimed UniHealth Pharmaceuticals Ltd."
              className="tc-input"
              value={newCompany.name}
              onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Contact / MR Desk</label>
              <input
                className="tc-input"
                value={newCompany.contactPerson}
                onChange={(e) => setNewCompany({ ...newCompany, contactPerson: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Phone *</label>
              <input
                required
                className="tc-input"
                value={newCompany.phone}
                onChange={(e) => setNewCompany({ ...newCompany, phone: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Depot Address</label>
            <input
              className="tc-input"
              value={newCompany.address}
              onChange={(e) => setNewCompany({ ...newCompany, address: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCompanyModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Company</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
