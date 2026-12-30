'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  BookmarkPlus,
  CheckCircle2,
  CreditCard,
  FileClock,
  Minus,
  Plus,
  ShoppingCart,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, generateIdempotencyKey } from '@/lib/format';
import { Badge, Button, Card, Modal } from '@/components/ui/Primitives';
import { PosCatalogPanel } from '@/components/pos/PosCatalogPanel';
import { PosDraftsModal, SaleDraftRecord } from '@/components/pos/PosDraftsModal';
import { PrintableSale, ReceiptView } from '@/components/pos/ReceiptView';
import { Medicine } from '@/types';

// In-memory SPA catalog cache keyed by `${tenantId}:${branchId}` for 0ms repeat POS opens
const posCatalogMemoryCache = new Map<string, Medicine[]>();

interface CartLine {
  medicine: Medicine;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
}

interface CustomerOption {
  _id: string;
  name: string;
  phone: string;
  dueBalance: number;
  loyaltyPoints: number;
}

type PayMethod = 'CASH' | 'BKASH' | 'NAGAD' | 'CARD' | 'BANK';

interface PaymentEntry {
  method: PayMethod;
  amount: number;
  reference: string;
}

function PosTerminalInner() {
  const { session, activeBranchId, toast } = useAuth();
  const params = useSearchParams();
  const rxIdParam = params.get('rxId');

  const effectiveBranchId =
    activeBranchId && activeBranchId !== 'ALL'
      ? activeBranchId
      : session?.branches?.[0]?._id || '';

  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'IN_STOCK'>('ALL');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [catalog, setCatalog] = useState<Medicine[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);

  const [customerId, setCustomerId] = useState('');
  const [prescriptionId, setPrescriptionId] = useState(rxIdParam || '');
  const [cartDiscountPercent, setCartDiscountPercent] = useState(0);
  const [loyaltyPointsRedeemed, setLoyaltyPointsRedeemed] = useState(0);

  const [payments, setPayments] = useState<PaymentEntry[]>([
    { method: 'CASH', amount: 0, reference: '' },
  ]);
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey('POS'));
  const [checkingOut, setCheckingOut] = useState(false);
  const [completedSale, setCompletedSale] = useState<PrintableSale | null>(null);

  const [quickCustModal, setQuickCustModal] = useState(false);
  const [newCust, setNewCust] = useState({ name: '', phone: '', address: '' });

  // Hold / Draft Sales state
  const [drafts, setDrafts] = useState<SaleDraftRecord[]>([]);
  const [draftsModalOpen, setDraftsModalOpen] = useState(false);
  const [saveDraftModalOpen, setSaveDraftModalOpen] = useState(false);
  const [draftLabel, setDraftLabel] = useState('');
  const [activeDraft, setActiveDraft] = useState<SaleDraftRecord | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const loadSeqRef = useRef(0);
  const cacheKey = session?.tenant?._id && effectiveBranchId
    ? `${session.tenant._id}:${effectiveBranchId}`
    : '';

  // Load full branch catalog ONCE so typing filters instantaneously in 0ms (no network lag per keypress!)
  // Uses the single-request /medicines/catalog endpoint; falls back to the paginated
  // list endpoint if the backend predates it.
  const loadCatalog = useCallback(async () => {
    if (!effectiveBranchId) return;
    const seq = ++loadSeqRef.current;

    const cached = cacheKey ? posCatalogMemoryCache.get(cacheKey) : undefined;
    if (cached && cached.length > 0) {
      setCatalog(cached);
      setCatalogLoading(false);
    } else {
      setCatalogLoading(true);
    }

    try {
      let fullCatalog: Medicine[] | null = null;
      try {
        const res = await api.get<Medicine[]>('/medicines/catalog?limit=3000', effectiveBranchId);
        if (seq !== loadSeqRef.current) return;
        fullCatalog = res.data || [];
      } catch {
        // Legacy backend without /medicines/catalog: paginate the list endpoint instead.
        const firstRes = await api.get<Medicine[]>(
          '/medicines?limit=300&page=1',
          effectiveBranchId
        );
        if (seq !== loadSeqRef.current) return;
        const firstBatch = firstRes.data || [];
        const totalPages = firstRes.meta?.totalPages || 1;
        if (totalPages > 1) {
          const restPages = Array.from({ length: Math.min(totalPages - 1, 4) }, (_, idx) =>
            api
              .get<Medicine[]>(`/medicines?limit=300&page=${idx + 2}`, effectiveBranchId)
              .then((r) => r.data || [])
              .catch(() => [] as Medicine[])
          );
          const extra = await Promise.all(restPages);
          if (seq !== loadSeqRef.current) return;
          fullCatalog = [...firstBatch, ...extra.flat()];
        } else {
          fullCatalog = firstBatch;
        }
      }

      if (seq !== loadSeqRef.current) return;
      setCatalog(fullCatalog);
      if (cacheKey) posCatalogMemoryCache.set(cacheKey, fullCatalog);
      setCatalogLoading(false);
    } finally {
      if (seq === loadSeqRef.current) setCatalogLoading(false);
    }
  }, [effectiveBranchId, cacheKey]);

  const loadCustomers = useCallback(async () => {
    const res = await api.get<CustomerOption[]>('/customers?limit=100');
    setCustomers(res.data);
  }, []);

  const loadDrafts = useCallback(async () => {
    if (!effectiveBranchId) return;
    const res = await api.get<SaleDraftRecord[]>('/sales/drafts', effectiveBranchId);
    setDrafts(res.data || []);
  }, [effectiveBranchId]);

  useEffect(() => {
    loadCatalog().catch(() => {});
  }, [loadCatalog]);

  useEffect(() => {
    loadCustomers().catch(() => {});
  }, [loadCustomers]);

  useEffect(() => {
    loadDrafts().catch(() => {});
  }, [loadDrafts]);

  // Preload from Prescription "Dispense to POS"
  useEffect(() => {
    if (!rxIdParam || !effectiveBranchId || catalog.length === 0) return;
    api
      .get<Array<{ _id: string; customerId?: { _id: string }; items: Array<{ medicineId?: { _id: string }; quantity: number }> }>>(
        '/customers/prescriptions/list?limit=50'
      )
      .then((res) => {
        const rx = res.data.find((r) => r._id === rxIdParam);
        if (!rx) return;
        setPrescriptionId(rx._id);
        if (rx.customerId?._id) setCustomerId(rx.customerId._id);
        const lines: CartLine[] = [];
        for (const item of rx.items) {
          const med = catalog.find((m) => m._id === item.medicineId?._id);
          if (med && (med.availableStock || 0) > 0) {
            lines.push({
              medicine: med,
              quantity: Math.min(item.quantity, med.availableStock || 1),
              unitPrice: med.activeSellingPrice ?? med.sellingPrice,
              discountAmount: 0,
            });
          }
        }
        if (lines.length > 0) {
          setCart(lines);
          toast(`Loaded ${lines.length} prescribed medicines into POS cart`);
        }
      })
      .catch(() => {});
  }, [rxIdParam, effectiveBranchId, catalog.length, toast]);

  const addToCart = useCallback(
    (med: Medicine) => {
      const avail = med.availableStock ?? 0;
      if (avail <= 0) {
        toast(`"${med.name}" is out of valid non-expired stock in this branch`, 'error');
        return;
      }
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.medicine._id === med._id);
        if (idx >= 0) {
          const nextQty = prev[idx].quantity + 1;
          if (nextQty > avail) {
            toast(`Only ${avail} valid units available for ${med.name}`, 'error');
            return prev;
          }
          return prev.map((c, i) => (i === idx ? { ...c, quantity: nextQty } : c));
        }
        return [
          ...prev,
          {
            medicine: med,
            quantity: 1,
            unitPrice: med.activeSellingPrice ?? med.sellingPrice,
            discountAmount: 0,
          },
        ];
      });
    },
    [toast]
  );

  // Barcode lookup handler (instant local match first, falls back to server barcode lookup)
  async function handleBarcodeScan(e: React.FormEvent) {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;
    const localMatch = catalog.find(
      (m) => (m.barcode || '').trim().toLowerCase() === code.toLowerCase()
    );
    if (localMatch) {
      addToCart(localMatch);
      setBarcodeInput('');
      return;
    }
    try {
      const res = await api.get<Medicine>(`/medicines/barcode/${encodeURIComponent(code)}`, effectiveBranchId);
      addToCart(res.data);
      setBarcodeInput('');
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Barcode not found', 'error');
    }
  }

  // Auto-focus search bar on POS open + F2 shortcut
  useEffect(() => {
    searchRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectedCustomer = customers.find((c) => c._id === customerId) || null;
  const redeemValue = session?.tenant?.settings?.loyaltyRedeemValue ?? 1;

  const totals = useMemo(() => {
    const subtotal = cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);
    const itemDiscount = cart.reduce((s, c) => s + c.discountAmount, 0);
    const afterItem = Math.max(0, subtotal - itemDiscount);
    const clampedPct = Math.min(100, Math.max(0, cartDiscountPercent));
    const cartDisc = Math.round(((afterItem * clampedPct) / 100) * 100) / 100;
    const afterCart = Math.max(0, afterItem - cartDisc);
    const loyaltyDisc = Math.min(afterCart, loyaltyPointsRedeemed * redeemValue);
    const grandTotal = Math.round(Math.max(0, afterCart - loyaltyDisc) * 100) / 100;
    const tendered = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const change = Math.max(0, Math.round((tendered - grandTotal) * 100) / 100);
    const due = Math.max(0, Math.round((grandTotal - tendered) * 100) / 100);
    return { subtotal, itemDiscount, cartDisc, loyaltyDisc, grandTotal, tendered, change, due };
  }, [cart, cartDiscountPercent, loyaltyPointsRedeemed, redeemValue, payments]);

  // Auto-sync single payment amount when cart changes
  useEffect(() => {
    if (payments.length === 1) {
      setPayments([{ ...payments[0], amount: totals.grandTotal }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totals.grandTotal]);

  async function handleCheckout() {
    if (cart.length === 0) {
      toast('Add at least one medicine to cart', 'error');
      return;
    }
    if (totals.due > 0 && !customerId) {
      toast('Select or create a customer to record a due/partial sale', 'error');
      return;
    }
    setCheckingOut(true);
    try {
      const res = await api.post<PrintableSale>(
        '/sales',
        {
          branchId: effectiveBranchId,
          draftId: activeDraft?._id || undefined,
          idempotencyKey,
          customerId: customerId || undefined,
          prescriptionId: prescriptionId || undefined,
          items: cart.map((c) => ({
            medicineId: c.medicine._id,
            quantity: c.quantity,
            unitPrice: c.unitPrice,
            discountAmount: c.discountAmount,
          })),
          cartDiscountType: 'PERCENT',
          cartDiscountValue: Math.min(100, Math.max(0, cartDiscountPercent)),
          vatRate: 0,
          loyaltyPointsRedeemed,
          payments: payments.filter((p) => Number(p.amount) > 0),
        },
        effectiveBranchId
      );

      setCompletedSale(res.data);
      setCart([]);
      setCartDiscountPercent(0);
      setLoyaltyPointsRedeemed(0);
      setPrescriptionId('');
      setActiveDraft(null);
      setPayments([{ method: 'CASH', amount: 0, reference: '' }]);
      setIdempotencyKey(generateIdempotencyKey('POS'));
      toast(`Invoice ${res.data.invoiceNumber} created with automatic FEFO deduction!`);
      loadCatalog();
      loadCustomers();
      loadDrafts();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Checkout failed', 'error');
    } finally {
      setCheckingOut(false);
    }
  }

  function openSaveDraftPrompt() {
    if (cart.length === 0) {
      toast('Add at least one medicine to save as draft', 'error');
      return;
    }
    setDraftLabel(activeDraft?.label || selectedCustomer?.name || '');
    setSaveDraftModalOpen(true);
  }

  async function handleSaveDraft(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;
    setSavingDraft(true);
    try {
      const body = {
        branchId: effectiveBranchId,
        label: draftLabel.trim() || selectedCustomer?.name || 'Walk-in Customer',
        customerId: customerId || undefined,
        prescriptionId: prescriptionId || undefined,
        cartDiscountPercent: Math.min(100, Math.max(0, cartDiscountPercent)),
        loyaltyPointsRedeemed,
        items: cart.map((c) => ({
          medicineId: c.medicine._id,
          quantity: c.quantity,
          unitPrice: c.unitPrice,
          discountAmount: c.discountAmount,
        })),
      };

      const res = activeDraft
        ? await api.patch<SaleDraftRecord>(`/sales/drafts/${activeDraft._id}`, body, effectiveBranchId)
        : await api.post<SaleDraftRecord>('/sales/drafts', body, effectiveBranchId);

      setCart([]);
      setCustomerId('');
      setPrescriptionId('');
      setCartDiscountPercent(0);
      setLoyaltyPointsRedeemed(0);
      setActiveDraft(null);
      setDraftLabel('');
      setSaveDraftModalOpen(false);
      setPayments([{ method: 'CASH', amount: 0, reference: '' }]);
      toast(res.message || `Saved draft ${res.data.draftNumber}`);
      await loadDrafts();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Could not save draft', 'error');
    } finally {
      setSavingDraft(false);
    }
  }

  function handleResumeDraft(draft: SaleDraftRecord) {
    const restored: CartLine[] = [];
    const skipped: string[] = [];

    for (const item of draft.items) {
      const liveMed = catalog.find((m) => m._id === item.medicineId);
      const avail = liveMed?.availableStock ?? 0;
      if (!liveMed || avail <= 0) {
        skipped.push(item.medicineName);
        continue;
      }
      restored.push({
        medicine: liveMed,
        quantity: Math.min(item.quantity, avail),
        unitPrice: item.unitPrice,
        discountAmount: item.discountAmount || 0,
      });
    }

    if (restored.length === 0) {
      toast('None of the medicines in this draft have available stock right now', 'error');
      return;
    }

    setCart(restored);
    setCustomerId(draft.customerId || '');
    setPrescriptionId(draft.prescriptionId || '');
    setCartDiscountPercent(draft.cartDiscountPercent || 0);
    setLoyaltyPointsRedeemed(draft.loyaltyPointsRedeemed || 0);
    setActiveDraft(draft);
    setDraftsModalOpen(false);
    if (skipped.length > 0) {
      toast(`Resumed ${draft.draftNumber} (skipped out-of-stock: ${skipped.join(', ')})`);
    } else {
      toast(`Resumed draft ${draft.draftNumber} into POS Cart`);
    }
  }

  async function handleDeleteDraft(draft: SaleDraftRecord) {
    setDeletingDraftId(draft._id);
    try {
      await api.delete(`/sales/drafts/${draft._id}`, effectiveBranchId);
      if (activeDraft?._id === draft._id) setActiveDraft(null);
      toast(`Deleted draft ${draft.draftNumber}`);
      await loadDrafts();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Could not delete draft', 'error');
    } finally {
      setDeletingDraftId(null);
    }
  }

  async function handleQuickAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await api.post<CustomerOption>('/customers', newCust);
      setCustomers((prev) => [res.data, ...prev]);
      setCustomerId(res.data._id);
      setQuickCustModal(false);
      setNewCust({ name: '', phone: '', address: '' });
      toast('Customer registered & selected');
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Could not add customer', 'error');
    }
  }

  const branchName = session?.branches.find((b) => b._id === effectiveBranchId)?.name;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left 7 Cols: Search, Barcode Scanner & Medicine Grid */}
      <PosCatalogPanel
        catalog={catalog}
        catalogLoading={catalogLoading}
        search={search}
        onSearchChange={setSearch}
        stockFilter={stockFilter}
        onStockFilterChange={setStockFilter}
        barcodeInput={barcodeInput}
        onBarcodeInputChange={setBarcodeInput}
        onBarcodeScan={handleBarcodeScan}
        onSelectMedicine={addToCart}
        searchRef={searchRef}
        branchName={branchName}
        prescriptionLinked={Boolean(prescriptionId)}
      />

      {/* Right 5 Cols: Cart, Discounts, Split Payments & Checkout */}
      <Card className="xl:col-span-5 p-4 sm:p-5 space-y-4 sticky top-20">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
          <div className="flex items-center gap-2 min-w-0">
            <ShoppingCart className="w-5 h-5 text-brand shrink-0" />
            <h2 className="font-display font-extrabold text-lg">POS Cart</h2>
            <Badge tone="brand">{cart.reduce((s, c) => s + c.quantity, 0)} items</Badge>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDraftsModalOpen(true)}
              className={`px-2.5 py-1 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                drafts.length > 0
                  ? 'border-amber-500/50 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                  : 'border-line-2 bg-bg text-ink-2 hover:border-brand'
              }`}
            >
              <FileClock className="w-3.5 h-3.5" />
              Drafts ({drafts.length})
            </button>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCart([]);
                  setActiveDraft(null);
                }}
                className="text-xs font-bold text-[var(--danger)] hover:underline"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {activeDraft && (
          <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-between gap-2 text-xs">
            <span className="text-ink truncate">
              Editing Draft <strong className="font-mono text-amber-300">{activeDraft.draftNumber}</strong>
              {activeDraft.label ? ` • ${activeDraft.label}` : ''}
            </span>
            <button
              type="button"
              onClick={() => setActiveDraft(null)}
              title="Detach draft (will save as new draft if held again)"
              className="text-ink-3 hover:text-ink p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Customer Selector */}
        <div className="flex gap-2">
          <select
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value);
              setLoyaltyPointsRedeemed(0);
            }}
            className="tc-input flex-1 text-xs"
          >
            <option value="">Walk-in Customer</option>
            {customers.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} ({c.phone}) — Pts: {c.loyaltyPoints}
                {c.dueBalance > 0 ? ` | Due: ৳${c.dueBalance}` : ''}
              </option>
            ))}
          </select>
          <Button size="sm" variant="ghost" onClick={() => setQuickCustModal(true)}>
            <UserPlus className="w-4 h-4" />
          </Button>
        </div>

        {/* Cart Lines */}
        <div className="max-h-56 overflow-y-auto divide-y divide-line">
          {cart.length === 0 ? (
            <div className="py-10 text-center text-xs text-ink-3">
              Search or scan a medicine barcode to start billing.
            </div>
          ) : (
            cart.map((line, idx) => (
              <div key={line.medicine._id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-ink truncate">{line.medicine.name}</div>
                  <div className="text-[11px] text-ink-3 tabular-nums">
                    {formatBDT(line.unitPrice)} × {line.quantity} ={' '}
                    <strong className="text-ink">
                      {formatBDT(line.unitPrice * line.quantity - line.discountAmount)}
                    </strong>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCart((prev) =>
                        prev
                          .map((c, i) => (i === idx ? { ...c, quantity: c.quantity - 1 } : c))
                          .filter((c) => c.quantity > 0)
                      )
                    }
                    className="w-7 h-7 rounded-lg border border-line-2 flex items-center justify-center hover:border-brand"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={line.medicine.availableStock || 999}
                    value={line.quantity}
                    onChange={(e) => {
                      const val = Math.max(
                        1,
                        Math.min(line.medicine.availableStock || 999, Number(e.target.value) || 1)
                      );
                      setCart((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, quantity: val } : c))
                      );
                    }}
                    className="w-12 text-center text-xs font-bold bg-bg border border-line-2 rounded-lg py-1 tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => addToCart(line.medicine)}
                    className="w-7 h-7 rounded-lg border border-line-2 flex items-center justify-center hover:border-brand"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-ink-3 hover:text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Discount & Loyalty */}
        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-line text-xs">
          <div>
            <label className="text-[10px] font-bold uppercase text-ink-3">Discount (%)</label>
            <div className="flex mt-1">
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={cartDiscountPercent}
                onChange={(e) => {
                  const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                  setCartDiscountPercent(val);
                }}
                className="tc-input py-1.5 px-2 text-xs rounded-r-none"
              />
              <span className="px-2.5 flex items-center bg-bg-2 border border-l-0 border-line-2 rounded-r-xl font-bold text-ink-2">
                %
              </span>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-ink-3">
              Redeem Pts {selectedCustomer ? `(${selectedCustomer.loyaltyPoints})` : ''}
            </label>
            <input
              type="number"
              min={0}
              disabled={!selectedCustomer || selectedCustomer.loyaltyPoints <= 0}
              max={selectedCustomer?.loyaltyPoints || 0}
              value={loyaltyPointsRedeemed}
              onChange={(e) =>
                setLoyaltyPointsRedeemed(
                  Math.min(selectedCustomer?.loyaltyPoints || 0, Number(e.target.value) || 0)
                )
              }
              className="tc-input py-1.5 px-2 text-xs mt-1 disabled:opacity-40"
            />
          </div>
        </div>

        {/* Split / Multi Payment Rows */}
        <div className="space-y-2 pt-2 border-t border-line">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink-2 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-brand" /> Payment Methods (Split Supported)
            </span>
            <button
              type="button"
              onClick={() =>
                setPayments((prev) => [...prev, { method: 'BKASH', amount: totals.due, reference: '' }])
              }
              className="text-[11px] font-bold text-brand hover:underline"
            >
              + Split Payment
            </button>
          </div>

          {payments.map((pay, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
              <select
                value={pay.method}
                onChange={(e) =>
                  setPayments((prev) =>
                    prev.map((p, i) =>
                      i === idx ? { ...p, method: e.target.value as PayMethod } : p
                    )
                  )
                }
                className="tc-input col-span-4 py-1.5 px-2 text-xs font-bold"
              >
                <option value="CASH">Cash</option>
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="CARD">Card</option>
                <option value="BANK">Bank</option>
              </select>
              <input
                type="number"
                min={0}
                step="0.01"
                value={pay.amount}
                onChange={(e) =>
                  setPayments((prev) =>
                    prev.map((p, i) => (i === idx ? { ...p, amount: Number(e.target.value) } : p))
                  )
                }
                placeholder="Amount"
                className="tc-input col-span-4 py-1.5 px-2 text-xs font-bold tabular-nums"
              />
              <input
                value={pay.reference}
                onChange={(e) =>
                  setPayments((prev) =>
                    prev.map((p, i) => (i === idx ? { ...p, reference: e.target.value } : p))
                  )
                }
                placeholder={pay.method === 'CASH' ? 'Note' : 'TrxID'}
                className="tc-input col-span-3 py-1.5 px-2 text-xs font-mono"
              />
              {payments.length > 1 && (
                <button
                  type="button"
                  onClick={() => setPayments((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-ink-3 hover:text-[var(--danger)] flex justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Totals Summary */}
        <div className="p-3.5 rounded-2xl bg-bg-2 border border-line space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-ink-3">Subtotal</span>
            <span className="font-bold tabular-nums">{formatBDT(totals.subtotal)}</span>
          </div>
          {totals.cartDisc > 0 && (
            <div className="flex justify-between text-brand">
              <span>Discount ({cartDiscountPercent}%)</span>
              <span className="font-bold tabular-nums">-{formatBDT(totals.cartDisc)}</span>
            </div>
          )}
          {totals.loyaltyDisc > 0 && (
            <div className="flex justify-between text-brand">
              <span>Loyalty Points ({loyaltyPointsRedeemed} pts)</span>
              <span className="font-bold tabular-nums">-{formatBDT(totals.loyaltyDisc)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-display font-extrabold pt-2 border-t border-line">
            <span>Grand Total</span>
            <span className="text-brand tabular-nums">{formatBDT(totals.grandTotal)}</span>
          </div>
          <div className="flex justify-between text-[11px] pt-1">
            <span>Change: <strong className="tabular-nums">{formatBDT(totals.change)}</strong></span>
            <span className={totals.due > 0 ? 'text-[var(--orange)] font-bold' : ''}>
              Due: <strong className="tabular-nums">{formatBDT(totals.due)}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-2">
          <Button
            type="button"
            size="lg"
            variant="ghost"
            disabled={cart.length === 0 || savingDraft}
            onClick={openSaveDraftPrompt}
            className="col-span-5"
          >
            <BookmarkPlus className="w-4 h-4" />
            {activeDraft ? 'Update Draft' : 'Save Draft'}
          </Button>
          <Button
            type="button"
            size="lg"
            disabled={checkingOut || cart.length === 0}
            onClick={handleCheckout}
            className="col-span-7"
          >
            <Sparkles className="w-4 h-4" />
            {checkingOut ? 'Processing...' : `Complete — ${formatBDT(totals.grandTotal)}`}
          </Button>
        </div>
      </Card>

      {/* Held / Draft Sales List Modal */}
      <PosDraftsModal
        open={draftsModalOpen}
        onClose={() => setDraftsModalOpen(false)}
        drafts={drafts}
        activeDraftId={activeDraft?._id}
        deletingId={deletingDraftId}
        onResume={handleResumeDraft}
        onDelete={handleDeleteDraft}
      />

      {/* Save / Hold Draft Label Modal */}
      <Modal
        open={saveDraftModalOpen}
        onClose={() => setSaveDraftModalOpen(false)}
        title={activeDraft ? `Update Draft ${activeDraft.draftNumber}` : 'Hold Sale as Draft'}
        subtitle="Save current cart without deducting stock so you can serve the next customer."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveDraft} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">
              Draft Note / Customer Label (Optional)
            </label>
            <input
              autoFocus
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              placeholder="e.g. Counter 2, Karim Uncle, Waiting for prescription..."
              className="tc-input"
              maxLength={120}
            />
          </div>
          <div className="p-3 rounded-xl bg-bg-2 border border-line text-xs flex items-center justify-between">
            <span className="text-ink-2">
              {cart.length} medicine(s) • {cart.reduce((s, c) => s + c.quantity, 0)} pcs
            </span>
            <strong className="font-display text-sm text-brand tabular-nums">
              {formatBDT(totals.grandTotal)}
            </strong>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setSaveDraftModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingDraft}>
              <BookmarkPlus className="w-4 h-4" />
              {savingDraft ? 'Saving...' : activeDraft ? 'Update Draft' : 'Save Draft'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Post-Sale Thermal / PDF Receipt Modal */}
      <Modal
        open={Boolean(completedSale)}
        onClose={() => setCompletedSale(null)}
        title="Sale Completed"
        subtitle="Stock deducted automatically via FEFO. Print 80mm/58mm receipt or download PDF."
        maxWidth="max-w-xl"
      >
        {completedSale && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 p-3 rounded-xl bg-tint border border-brand/30 text-xs font-bold text-brand">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Invoice {completedSale.invoiceNumber} recorded successfully!
            </div>
            <ReceiptView
              sale={completedSale}
              tenant={session?.tenant || null}
              branchName={branchName}
            />
          </div>
        )}
      </Modal>

      {/* Quick Customer Registration Modal */}
      <Modal open={quickCustModal} onClose={() => setQuickCustModal(false)} title="Quick Add Customer">
        <form onSubmit={handleQuickAddCustomer} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Full Name *</label>
            <input
              required
              value={newCust.name}
              onChange={(e) => setNewCust({ ...newCust, name: e.target.value })}
              className="tc-input"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Phone *</label>
            <input
              required
              value={newCust.phone}
              onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })}
              className="tc-input"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Address</label>
            <input
              value={newCust.address}
              onChange={(e) => setNewCust({ ...newCust, address: e.target.value })}
              className="tc-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setQuickCustModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Add & Select</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function PosPage() {
  return (
    <Suspense fallback={<div className="text-sm text-ink-3">Loading POS terminal...</div>}>
      <PosTerminalInner />
    </Suspense>
  );
}
