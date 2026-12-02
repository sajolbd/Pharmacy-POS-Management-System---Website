'use client';

import React, { useMemo } from 'react';
import { Barcode, Search, X } from 'lucide-react';
import { formatBDT, formatDate } from '@/lib/format';
import { Badge, Button, Card } from '@/components/ui/Primitives';
import { Medicine } from '@/types';

interface IndexedMedicine {
  med: Medicine;
  nameLower: string;
  genericLower: string;
  brandLower: string;
  barcodeLower: string;
  haystack: string;
}

interface PosCatalogPanelProps {
  catalog: Medicine[];
  catalogLoading: boolean;
  search: string;
  onSearchChange: (val: string) => void;
  stockFilter: 'ALL' | 'IN_STOCK';
  onStockFilterChange: (val: 'ALL' | 'IN_STOCK') => void;
  barcodeInput: string;
  onBarcodeInputChange: (val: string) => void;
  onBarcodeScan: (e: React.FormEvent) => void;
  onSelectMedicine: (med: Medicine) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
  branchName?: string;
  prescriptionLinked?: boolean;
}

export function PosCatalogPanel({
  catalog,
  catalogLoading,
  search,
  onSearchChange,
  stockFilter,
  onStockFilterChange,
  barcodeInput,
  onBarcodeInputChange,
  onBarcodeScan,
  onSelectMedicine,
  searchRef,
  branchName,
  prescriptionLinked,
}: PosCatalogPanelProps) {
  // Pre-compute lowercase search index ONCE whenever catalog changes (not per keystroke!)
  const indexedCatalog = useMemo<IndexedMedicine[]>(
    () =>
      catalog.map((med) => {
        const nameLower = (med.name || '').toLowerCase();
        const genericLower = (med.genericName || '').toLowerCase();
        const brandLower = (med.brand || '').toLowerCase();
        const mfgLower = (med.manufacturer || '').toLowerCase();
        const strengthLower = (med.strength || '').toLowerCase();
        const barcodeLower = (med.barcode || '').toLowerCase();
        const categoryLower = (med.category || '').toLowerCase();
        return {
          med,
          nameLower,
          genericLower,
          brandLower,
          barcodeLower,
          haystack: `${nameLower} ${genericLower} ${brandLower} ${mfgLower} ${strengthLower} ${barcodeLower} ${categoryLower}`,
        };
      }),
    [catalog]
  );

  const inStockCount = useMemo(
    () => catalog.reduce((count, med) => count + ((med.availableStock ?? 0) > 0 ? 1 : 0), 0),
    [catalog]
  );

  // Instant 0ms character-by-character filter + In-Stock-first & prefix-match ranking
  const filteredCatalog = useMemo(() => {
    const rawQuery = search.trim().toLowerCase();
    const tokens = rawQuery ? rawQuery.split(/\s+/).filter(Boolean) : [];

    const scored: Array<{ med: Medicine; score: number; nameLower: string }> = [];
    for (const item of indexedCatalog) {
      const avail = item.med.availableStock ?? 0;
      if (stockFilter === 'IN_STOCK' && avail <= 0) continue;

      if (tokens.length > 0) {
        const matchesAll = tokens.every((tok) => item.haystack.includes(tok));
        if (!matchesAll) continue;
      }

      // Ranking: In-stock ALWAYS first, then exact/prefix name/brand/generic match, then A-Z
      let score = avail > 0 ? 1000 : 0;
      if (rawQuery) {
        if (item.nameLower === rawQuery || item.barcodeLower === rawQuery) score += 500;
        else if (item.nameLower.startsWith(rawQuery) || item.brandLower.startsWith(rawQuery))
          score += 300;
        else if (item.genericLower.startsWith(rawQuery)) score += 200;
        else if (item.nameLower.includes(rawQuery)) score += 100;
      }

      scored.push({ med: item.med, score, nameLower: item.nameLower });
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.nameLower.localeCompare(b.nameLower);
    });

    return scored.map((entry) => entry.med);
  }, [indexedCatalog, search, stockFilter]);

  return (
    <div className="xl:col-span-7 space-y-4">
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && search.trim()) {
                  e.preventDefault();
                  const firstInStock = filteredCatalog.find((m) => (m.availableStock ?? 0) > 0);
                  if (firstInStock) {
                    onSelectMedicine(firstInStock);
                  }
                } else if (e.key === 'Escape' && search) {
                  onSearchChange('');
                }
              }}
              placeholder="Type medicine, generic, company... instant filter (F2)"
              className="tc-input pl-10 pr-9"
              autoComplete="off"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-ink-3 hover:text-ink"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <form onSubmit={onBarcodeScan} className="relative flex gap-2">
            <div className="relative flex-1">
              <Barcode className="w-4 h-4 text-brand absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={barcodeInput}
                onChange={(e) => onBarcodeInputChange(e.target.value)}
                placeholder="Scan barcode & press Enter..."
                className="tc-input pl-10 font-mono"
              />
            </div>
            <Button type="submit" size="sm" variant="ghost">
              Scan
            </Button>
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-3 mt-2.5">
          <span>
            Active Branch: <strong className="text-brand">{branchName || 'Default'}</strong> •
            In-stock first • FEFO enabled
          </span>
          <div className="flex items-center gap-1.5">
            {prescriptionLinked && <Badge tone="info">Linked Prescription Active</Badge>}
            <button
              type="button"
              onClick={() => onStockFilterChange('ALL')}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-colors ${
                stockFilter === 'ALL'
                  ? 'bg-brand text-brand-on border-brand'
                  : 'bg-bg border-line text-ink-2 hover:border-brand/50'
              }`}
            >
              All ({catalog.length})
            </button>
            <button
              type="button"
              onClick={() => onStockFilterChange('IN_STOCK')}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition-colors ${
                stockFilter === 'IN_STOCK'
                  ? 'bg-brand text-brand-on border-brand'
                  : 'bg-bg border-line text-ink-2 hover:border-brand/50'
              }`}
            >
              In Stock ({inStockCount})
            </button>
            {search.trim() && <Badge tone="brand">{filteredCatalog.length} found</Badge>}
          </div>
        </div>
      </Card>

      {/* Medicine Catalog Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[calc(100vh-230px)] overflow-y-auto pr-1">
        {catalogLoading && catalog.length === 0 ? (
          Array.from({ length: 9 }).map((_, i) => (
            <div
              key={i}
              className="tc-card p-3.5 h-28 animate-pulse flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="h-4 bg-bg-2 rounded w-3/4" />
                <div className="h-3 bg-bg-2 rounded w-1/2" />
              </div>
              <div className="h-5 bg-bg-2 rounded-full w-20" />
            </div>
          ))
        ) : filteredCatalog.length === 0 ? (
          <div className="col-span-full py-12 text-center space-y-2">
            <div className="text-sm font-bold text-ink-2">
              {search.trim()
                ? `No medicines match "${search.trim()}"`
                : stockFilter === 'IN_STOCK'
                  ? 'No in-stock medicines in this branch yet'
                  : 'No medicines found'}
            </div>
            {(search.trim() || stockFilter === 'IN_STOCK') && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  onSearchChange('');
                  onStockFilterChange('ALL');
                  searchRef.current?.focus();
                }}
              >
                Show All Medicines
              </Button>
            )}
          </div>
        ) : (
          filteredCatalog.map((med) => {
            const avail = med.availableStock ?? 0;
            const out = avail <= 0;
            return (
              <button
                key={med._id}
                type="button"
                disabled={out}
                onClick={() => onSelectMedicine(med)}
                className={`tc-card p-3.5 text-left transition-all flex flex-col justify-between ${
                  out
                    ? 'opacity-50 cursor-not-allowed'
                    : 'hover:border-brand hover:-translate-y-0.5 cursor-pointer'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display font-bold text-sm text-ink leading-tight">
                      {med.name}
                    </div>
                    <span className="font-display font-extrabold text-sm text-brand tabular-nums shrink-0">
                      {formatBDT(med.activeSellingPrice ?? med.sellingPrice)}
                    </span>
                  </div>
                  <div className="text-[11px] text-ink-3 mt-0.5 truncate">
                    {med.genericName} • {med.strength}
                  </div>
                  <div className="text-[10px] text-ink-3 font-mono mt-1 truncate">
                    {med.manufacturer || med.brand} • {med.barcode}
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-2 border-t border-line">
                  <Badge tone={out ? 'danger' : avail <= med.reorderLevel ? 'warning' : 'success'}>
                    {out ? 'Out of stock' : `${avail} in stock`}
                  </Badge>
                  {med.nearestExpiry && (
                    <span className="text-[10px] text-ink-3 font-mono">
                      Exp {formatDate(med.nearestExpiry)}
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
