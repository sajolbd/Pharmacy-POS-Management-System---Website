'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  CornerDownLeft,
  Download,
  History,
  Layers,
  Plus,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { formatBDT, formatDate } from '@/lib/format';
import { Badge, Button } from '@/components/ui/Primitives';
import { Medicine } from '@/types';
import {
  defaultExpiryShort,
  generateBatchCode,
  LastRateEntry,
  parseExpiryInput,
  PurchaseLineRow,
  round2,
  SupplierSummary,
} from './purchaseUtils';

interface QuickEntryProps {
  selectedSupplier: SupplierSummary | null;
  allowCrossCompany: boolean;
  companyMeds: Medicine[];
  loadingMeds: boolean;
  lastRates: Record<string, LastRateEntry>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onAddLine: (row: PurchaseLineRow) => void;
  onAddLowStock: () => void;
  onDownloadTemplate: () => void;
  onImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onOpenQuickMed: (prefillName?: string) => void;
}

export function PurchaseQuickEntryBar({
  selectedSupplier,
  allowCrossCompany,
  companyMeds,
  loadingMeds,
  lastRates,
  searchInputRef,
  onAddLine,
  onAddLowStock,
  onDownloadTemplate,
  onImportFile,
  onOpenQuickMed,
}: QuickEntryProps) {
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);

  // Active staged medicine waiting to enter Batch/Exp/Qty/TP/MRP
  const [stagedMed, setStagedMed] = useState<Medicine | null>(null);
  const [unitMode, setUnitMode] = useState<'PACK' | 'PIECE'>('PIECE');
  const [packSize, setPackSize] = useState(10);
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryText, setExpiryText] = useState(defaultExpiryShort(18).display);
  const [qty, setQty] = useState<number>(10);
  const [bonus, setBonus] = useState<number>(0);
  const [tp, setTp] = useState<number>(0);
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [mrp, setMrp] = useState<number>(0);
  const [rackLocation, setRackLocation] = useState('');

  // Refs for Enter-to-next-field keyboard flow (just like Marg / Tally / PharmaPOS)
  const batchRef = useRef<HTMLInputElement>(null);
  const expRef = useRef<HTMLInputElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);
  const bonusRef = useRef<HTMLInputElement>(null);
  const tpRef = useRef<HTMLInputElement>(null);
  const discRef = useRef<HTMLInputElement>(null);
  const mrpRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Reset staged item when company changes
  useEffect(() => {
    setStagedMed(null);
    setQuery('');
    setDropdownOpen(false);
  }, [selectedSupplier?._id, allowCrossCompany]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return companyMeds.slice(0, 12);
    return companyMeds
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.genericName.toLowerCase().includes(q) ||
          m.barcode.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [companyMeds, query]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query]);

  function selectMedicine(med: Medicine) {
    const last = lastRates[med._id];
    const pSize = Math.max(1, med.packSize || 1);
    const preferPack = pSize > 1;
    const baseTp = last?.purchasePrice ?? med.purchasePrice;
    const baseMrp = last?.sellingPrice ?? med.sellingPrice;

    setStagedMed(med);
    setQuery(`${med.name} ${med.strength}`);
    setDropdownOpen(false);
    setPackSize(pSize);
    setUnitMode(preferPack ? 'PACK' : 'PIECE');
    setBatchNumber(generateBatchCode());
    setExpiryText(defaultExpiryShort(18).display);
    setQty(preferPack ? 5 : 50);
    setBonus(0);
    setTp(round2(preferPack ? baseTp * pSize : baseTp));
    setDiscountPercent(last?.discountPercent || 0);
    setMrp(round2(preferPack ? baseMrp * pSize : baseMrp));
    setRackLocation(med.rackLocation || '');

    setTimeout(() => {
      batchRef.current?.focus();
      batchRef.current?.select();
    }, 20);
  }

  function handleToggleUnit(next: 'PACK' | 'PIECE') {
    if (next === unitMode || !stagedMed) return;
    const factor = Math.max(1, packSize);
    if (next === 'PACK') {
      setTp((prev) => round2(prev * factor));
      setMrp((prev) => round2(prev * factor));
      setQty((prev) => Math.max(1, Math.round(prev / factor)));
    } else {
      setTp((prev) => round2(prev / factor));
      setMrp((prev) => round2(prev / factor));
      setQty((prev) => Math.max(1, Math.round(prev * factor)));
    }
    setUnitMode(next);
  }

  function commitStagedRow() {
    if (!stagedMed) return;
    const parsedExp = parseExpiryInput(expiryText);
    if (parsedExp.status === 'INVALID') {
      expRef.current?.focus();
      expRef.current?.select();
      return;
    }
    if (!batchNumber.trim()) {
      batchRef.current?.focus();
      return;
    }
    const last = lastRates[stagedMed._id];
    onAddLine({
      key: `${stagedMed._id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      medicineId: stagedMed._id,
      medicineName: stagedMed.name,
      genericName: stagedMed.genericName,
      strength: stagedMed.strength,
      unitMode,
      packSize: Math.max(1, packSize),
      batchNumber: batchNumber.trim().toUpperCase(),
      expiryText: parsedExp.display,
      expiryDate: parsedExp.iso,
      qty: Math.max(1, Number(qty) || 1),
      bonus: Math.max(0, Number(bonus) || 0),
      tp: Math.max(0, Number(tp) || 0),
      discountPercent: Math.min(100, Math.max(0, Number(discountPercent) || 0)),
      mrp: Math.max(0, Number(mrp) || 0),
      lastUnitTp: last?.purchasePrice ?? stagedMed.purchasePrice,
      rackLocation: rackLocation.trim() || undefined,
    });

    // Clear and jump straight back to Medicine Search for blazing-fast multi-item challan entry
    setStagedMed(null);
    setQuery('');
    setDropdownOpen(false);
    setTimeout(() => searchInputRef.current?.focus(), 20);
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setDropdownOpen(true);
      setHighlightIdx((i) => Math.min(Math.max(0, matches.length - 1), i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const q = query.trim().toLowerCase();
      // Exact barcode scan match takes top priority
      const exactBarcode = companyMeds.find((m) => m.barcode.toLowerCase() === q);
      if (exactBarcode) {
        selectMedicine(exactBarcode);
        return;
      }
      if (matches[highlightIdx]) {
        selectMedicine(matches[highlightIdx]);
      }
    }
  }

  function onFieldEnter(nextRef?: React.RefObject<HTMLInputElement | null>) {
    return (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (nextRef?.current) {
          nextRef.current.focus();
          nextRef.current.select();
        } else {
          commitStagedRow();
        }
      }
    };
  }

  const parsedExp = parseExpiryInput(expiryText);
  const factor = unitMode === 'PACK' ? Math.max(1, packSize) : 1;
  const stagedNet = round2(qty * tp * (1 - discountPercent / 100));
  const stagedTotalUnits = (qty + bonus) * factor;
  const stagedEffUnitCost = stagedTotalUnits > 0 ? stagedNet / stagedTotalUnits : tp / factor;
  const stagedUnitMrp = mrp / factor;
  const stagedMargin =
    stagedUnitMrp > 0 ? Math.round(((stagedUnitMrp - stagedEffUnitCost) / stagedUnitMrp) * 1000) / 10 : 0;
  const lastRate = stagedMed ? lastRates[stagedMed._id] : undefined;

  return (
    <div
      ref={containerRef}
      className="rounded-2xl border border-brand/35 bg-bg-2/70 p-3.5 space-y-3"
    >
      {/* Top Toolbar: Company-Bound Search + Bulk Tools */}
      <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
        <div className="relative flex-1">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-brand absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                value={query}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setDropdownOpen(true);
                  if (stagedMed) setStagedMed(null);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder={
                  loadingMeds
                    ? 'Loading company catalog...'
                    : allowCrossCompany
                      ? 'Scan barcode or search ANY medicine [F2]...'
                      : `Scan barcode or search ${selectedSupplier?.name || 'company'} medicines (${companyMeds.length}) [F2]...`
                }
                className="tc-input pl-9 pr-24 py-2 text-sm font-semibold"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 text-[10px] font-bold text-ink-3 bg-surface px-2 py-0.5 rounded-md border border-line">
                <Barcode className="w-3 h-3 text-brand" /> F2
              </span>
            </div>
          </div>

          {/* Autocomplete Dropdown (strictly filtered to selected company) */}
          {dropdownOpen && (
            <div className="absolute z-30 mt-1.5 w-full rounded-xl border border-line-2 bg-surface shadow-2xl overflow-hidden">
              <div className="px-3 py-1.5 bg-bg-2 border-b border-line flex items-center justify-between text-[11px]">
                <span className="font-bold text-ink-2 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-brand" />
                  {allowCrossCompany
                    ? `All Catalog (${companyMeds.length} medicines)`
                    : `${selectedSupplier?.name || 'Company'} Catalog (${companyMeds.length} medicines)`}
                </span>
                <span className="text-ink-3">↑↓ navigate • Enter select • Esc close</span>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-line">
                {matches.length === 0 ? (
                  <div className="p-4 text-center space-y-2">
                    <p className="text-xs text-ink-3">
                      {query.trim()
                        ? `No medicine matching "${query}" under ${selectedSupplier?.name || 'this company'}.`
                        : `No medicines registered under ${selectedSupplier?.name || 'this company'} yet.`}
                    </p>
                    {selectedSupplier && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setDropdownOpen(false);
                          onOpenQuickMed(query.trim());
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" /> Register{' '}
                        {query.trim() ? `"${query.trim()}"` : 'Medicine'} under {selectedSupplier.name}
                      </Button>
                    )}
                  </div>
                ) : (
                  matches.map((m, idx) => {
                    const lr = lastRates[m._id];
                    return (
                      <button
                        key={m._id}
                        type="button"
                        onMouseEnter={() => setHighlightIdx(idx)}
                        onClick={() => selectMedicine(m)}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-3 transition-colors ${idx === highlightIdx ? 'bg-tint' : 'hover:bg-bg-2/70'
                          }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-ink truncate">
                            {m.name}{' '}
                            <span className="font-normal text-ink-3">
                              {m.strength} • {m.dosageForm}
                            </span>
                          </div>
                          <div className="text-[11px] text-ink-3 truncate">
                            {m.genericName} •{' '}
                            <span className="font-mono">{m.barcode}</span>
                            {m.packSize > 1 ? ` • 1 Pack = ${m.packSize} pcs` : ''}
                            {allowCrossCompany ? ` • ${m.manufacturer}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-right">
                          <div className="text-[11px] tabular-nums">
                            <div className="font-bold text-ink">
                              TP {formatBDT(lr?.purchasePrice ?? m.purchasePrice)} / MRP{' '}
                              {formatBDT(lr?.sellingPrice ?? m.sellingPrice)}
                            </div>
                            <div className="text-[10px] text-ink-3">
                              {lr ? `Last: ${formatDate(lr.receivedDate)}` : 'Catalog rate'}
                            </div>
                          </div>
                          <Badge
                            tone={
                              m.stockStatus === 'OUT_OF_STOCK'
                                ? 'danger'
                                : m.stockStatus === 'LOW_STOCK'
                                  ? 'warning'
                                  : 'success'
                            }
                          >
                            {m.availableStock ?? 0} pcs
                          </Badge>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Fast POS Actions */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onAddLowStock}
            title="Auto-fill low-stock medicines of this company (F4)"
            className="px-2.5 py-2 rounded-xl border border-brand/40 bg-tint text-brand text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90"
          >
            <AlertTriangle className="w-3.5 h-3.5" /> Low Stock (F4)
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickMed('')}
            className="px-2.5 py-2 rounded-xl border border-line-2 bg-surface text-ink-2 hover:border-brand text-xs font-bold inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5 text-brand" /> New Med
          </button>
          <label className="px-2.5 py-2 rounded-xl border border-line-2 bg-surface text-ink-2 hover:border-brand text-xs font-bold cursor-pointer inline-flex items-center gap-1">
            <Upload className="w-3.5 h-3.5 text-brand" /> Excel/CSV
            <input type="file" accept=".xlsx,.xls,.csv" onChange={onImportFile} className="hidden" />
          </label>
          <button
            type="button"
            onClick={onDownloadTemplate}
            title="Download company Excel template"
            className="p-2 rounded-xl border border-line-2 bg-surface text-ink-2 hover:border-brand"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Staged Fast Keyboard Entry Row (appears immediately once a medicine is selected/scanned) */}
      {stagedMed && (
        <div className="rounded-xl border border-brand/40 bg-surface p-3 space-y-2.5">
          {/* Last Purchase Memory Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pb-2 border-b border-line">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-ink text-xs">
                {stagedMed.name} {stagedMed.strength}
              </span>
              <Badge tone="neutral">{stagedMed.genericName}</Badge>
              <Badge
                tone={
                  stagedMed.stockStatus === 'OUT_OF_STOCK'
                    ? 'danger'
                    : stagedMed.stockStatus === 'LOW_STOCK'
                      ? 'warning'
                      : 'success'
                }
              >
                In Stock: {stagedMed.availableStock ?? 0} pcs
              </Badge>
              {packSize > 1 && (
                <span className="inline-flex items-center gap-1 text-brand font-bold">
                  <Layers className="w-3 h-3" /> 1 Pack = {packSize} pcs
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-ink-3">
              {lastRate ? (
                <span className="inline-flex items-center gap-1 font-semibold text-ink-2">
                  <History className="w-3 h-3 text-brand" />
                  Last ({formatDate(lastRate.receivedDate)}): TP {formatBDT(lastRate.purchasePrice)}/pc •
                  MRP {formatBDT(lastRate.sellingPrice)}/pc • Batch {lastRate.batchNumber}
                </span>
              ) : (
                <span>
                  Catalog: TP {formatBDT(stagedMed.purchasePrice)}/pc • MRP{' '}
                  {formatBDT(stagedMed.sellingPrice)}/pc
                </span>
              )}
            </div>
          </div>

          {/* Single-Row Keyboard Entry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2 items-end">
            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">
                Purchase Unit
              </label>
              <div className="grid grid-cols-2 rounded-xl border border-line-2 overflow-hidden text-[11px] font-bold">
                <button
                  type="button"
                  disabled={packSize <= 1}
                  onClick={() => handleToggleUnit('PACK')}
                  className={`py-1.5 px-1 transition-colors ${unitMode === 'PACK'
                    ? 'bg-brand text-brand-on'
                    : 'bg-bg text-ink-3 disabled:opacity-40'
                    }`}
                >
                  Pack ×{packSize}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleUnit('PIECE')}
                  className={`py-1.5 px-1 transition-colors ${unitMode === 'PIECE' ? 'bg-brand text-brand-on' : 'bg-bg text-ink-3'
                    }`}
                >
                  Piece ×1
                </button>
              </div>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">
                Batch No *
              </label>
              <input
                ref={batchRef}
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                onKeyDown={onFieldEnter(expRef)}
                placeholder="B26-01A"
                className="tc-input py-1.5 px-2 text-xs font-mono uppercase font-bold"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">
                Exp MM/YY
              </label>
              <input
                ref={expRef}
                value={expiryText}
                onChange={(e) => setExpiryText(e.target.value)}
                onKeyDown={onFieldEnter(qtyRef)}
                placeholder="08/28"
                className={`tc-input py-1.5 px-2 text-xs font-mono font-bold ${parsedExp.status === 'EXPIRED' || parsedExp.status === 'INVALID'
                  ? 'border-[var(--danger)] text-[var(--danger)]'
                  : parsedExp.status === 'NEAR_EXPIRY'
                    ? 'border-[#FFC21A] text-[#B45309] dark:text-[#FFC21A]'
                    : ''
                  }`}
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">
                {unitMode === 'PACK' ? 'Packs *' : 'Qty *'}
              </label>
              <input
                ref={qtyRef}
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                onKeyDown={onFieldEnter(bonusRef)}
                className="tc-input py-1.5 px-2 text-xs font-bold tabular-nums"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">Free</label>
              <input
                ref={bonusRef}
                type="number"
                min={0}
                value={bonus}
                onChange={(e) => setBonus(Math.max(0, Number(e.target.value) || 0))}
                onKeyDown={onFieldEnter(tpRef)}
                className="tc-input py-1.5 px-2 text-xs tabular-nums"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">
                {unitMode === 'PACK' ? 'Pack TP' : 'Unit TP'}
              </label>
              <input
                ref={tpRef}
                type="number"
                step="0.01"
                min={0}
                value={tp}
                onChange={(e) => setTp(Math.max(0, Number(e.target.value) || 0))}
                onKeyDown={onFieldEnter(discRef)}
                className="tc-input py-1.5 px-2 text-xs tabular-nums"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">Disc%</label>
              <input
                ref={discRef}
                type="number"
                step="0.5"
                min={0}
                max={100}
                value={discountPercent}
                onChange={(e) =>
                  setDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                }
                onKeyDown={onFieldEnter(mrpRef)}
                className="tc-input py-1.5 px-2 text-xs tabular-nums"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-[10px] font-bold uppercase text-ink-3 mb-1">
                {unitMode === 'PACK' ? 'Pack MRP' : 'MRP'}
              </label>
              <input
                ref={mrpRef}
                type="number"
                step="0.01"
                min={0}
                value={mrp}
                onChange={(e) => setMrp(Math.max(0, Number(e.target.value) || 0))}
                onKeyDown={onFieldEnter(undefined)}
                className="tc-input py-1.5 px-2 text-xs tabular-nums"
              />
            </div>

            <div className="lg:col-span-2 flex items-center justify-between gap-2">
              <div className="text-[11px] tabular-nums leading-tight">
                <div className="font-extrabold text-ink">{formatBDT(stagedNet)}</div>
                <div
                  className={
                    stagedMargin <= 0
                      ? 'text-[var(--danger)] font-bold'
                      : 'text-brand font-semibold'
                  }
                >
                  {stagedTotalUnits} pcs • {stagedMargin}%
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={commitStagedRow}
                disabled={parsedExp.status === 'EXPIRED' || parsedExp.status === 'INVALID'}
              >
                <CornerDownLeft className="w-3.5 h-3.5" /> Add
              </Button>
            </div>
          </div>

          {(parsedExp.status === 'EXPIRED' ||
            parsedExp.status === 'NEAR_EXPIRY' ||
            parsedExp.status === 'INVALID' ||
            stagedMargin <= 0) && (
              <div className="flex flex-wrap gap-3 text-[11px] font-bold pt-1">
                {parsedExp.status === 'INVALID' && (
                  <span className="text-[var(--danger)]">
                    Invalid Expiry format — type MM/YY (e.g. 08/28)
                  </span>
                )}
                {parsedExp.status === 'EXPIRED' && (
                  <span className="text-[var(--danger)]">
                    Expired batch ({parsedExp.display}) — cannot stock expired medicine!
                  </span>
                )}
                {parsedExp.status === 'NEAR_EXPIRY' && (
                  <span className="text-[#B45309] dark:text-[#FFC21A]">
                    Short expiry warning: expires in {parsedExp.daysLeft} days ({parsedExp.display})
                  </span>
                )}
                {stagedMargin <= 0 && (
                  <span className="text-[var(--danger)]">
                    Loss Alert: MRP ({formatBDT(stagedUnitMrp)}/pc) is not above effective cost (
                    {formatBDT(stagedEffUnitCost)}/pc)
                  </span>
                )}
              </div>
            )}
        </div>
      )}
    </div>
  );
}
