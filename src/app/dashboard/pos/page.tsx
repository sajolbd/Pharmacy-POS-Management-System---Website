'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Barcode,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatBDT, formatDate, generateIdempotencyKey } from '@/lib/format';
import { Badge, Button, Card, Modal } from '@/components/ui/Primitives';
import { PrintableSale, ReceiptView } from '@/components/pos/ReceiptView';
import { Medicine } from '@/types';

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
  const [barcodeInput, setBarcodeInput] = useState('');
  const [catalog, setCatalog] = useState<Medicine[]>([]);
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

  const searchRef = useRef<HTMLInputElement>(null);

  const loadCatalog = useCallback(async () => {
    if (!effectiveBranchId) return;
    const q = new URLSearchParams({ limit: '250', ...(search ? { search } : {}) });
    const res = await api.get<Medicine[]>(`/medicines?${q.toString()}`, effectiveBranchId);
    setCatalog(res.data);
  }, [effectiveBranchId, search]);

  const loadCustomers = useCallback(async () => {
    const res = await api.get<CustomerOption[]>('/customers?limit=100');
    setCustomers(res.data);
  }, []);

  useEffect(() => {
    loadCatalog().catch(() => {});
  }, [loadCatalog]);

  useEffect(() => {
    loadCustomers().catch(() => {});
  }, [loadCustomers]);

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

  // Barcode lookup handler (works with USB/Bluetooth hardware barcode scanners sending Enter)
  async function handleBarcodeScan(e: React.FormEvent) {
    e.preventDefault();
    const code = barcodeInput.trim();
    if (!code) return;
    try {
      const res = await api.get<Medicine>(`/medicines/barcode/${encodeURIComponent(code)}`, effectiveBranchId);
      addToCart(res.data);
      setBarcodeInput('');
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Barcode not found', 'error');
    }
  }

  // Keyboard shortcuts: F2 focuses search
  useEffect(() => {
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
      setPayments([{ method: 'CASH', amount: 0, reference: '' }]);
      setIdempotencyKey(generateIdempotencyKey('POS'));
      toast(`Invoice ${res.data.invoiceNumber} created with automatic FEFO deduction!`);
      loadCatalog();
      loadCustomers();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Checkout failed', 'error');
    } finally {
      setCheckingOut(false);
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
      <div className="xl:col-span-7 space-y-4">
        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search medicine, generic, brand... (F2)"
                className="tc-input pl-10"
              />
            </div>

            <form onSubmit={handleBarcodeScan} className="relative flex gap-2">
              <div className="relative flex-1">
                <Barcode className="w-4 h-4 text-brand absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="Scan barcode & press Enter..."
                  className="tc-input pl-10 font-mono"
                />
              </div>
              <Button type="submit" size="sm" variant="ghost">
                Scan
              </Button>
            </form>
          </div>
          <div className="flex items-center justify-between text-[11px] text-ink-3 mt-2.5">
            <span>
              Active Branch: <strong className="text-brand">{branchName || 'Default'}</strong> •
              Automatic FEFO (First Expired, First Out) enabled
            </span>
            {prescriptionId && <Badge tone="info">Linked Prescription Active</Badge>}
          </div>
        </Card>

        {/* Medicine Catalog Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[calc(100vh-230px)] overflow-y-auto pr-1">
          {catalog.map((med) => {
            const avail = med.availableStock ?? 0;
            const out = avail <= 0;
            return (
              <button
                key={med._id}
                type="button"
                disabled={out}
                onClick={() => addToCart(med)}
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
                  <div className="text-[10px] text-ink-3 font-mono mt-1">{med.barcode}</div>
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
          })}
        </div>
      </div>

      {/* Right 5 Cols: Cart, Discounts, Split Payments & Checkout */}
      <Card className="xl:col-span-5 p-4 sm:p-5 space-y-4 sticky top-20">
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-brand" />
            <h2 className="font-display font-extrabold text-lg">POS Cart</h2>
            <Badge tone="brand">{cart.reduce((s, c) => s + c.quantity, 0)} items</Badge>
          </div>
          {cart.length > 0 && (
            <button
              onClick={() => setCart([])}
              className="text-xs font-bold text-[var(--danger)] hover:underline"
            >
              Clear
            </button>
          )}
        </div>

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

        <Button
          type="button"
          size="lg"
          disabled={checkingOut || cart.length === 0}
          onClick={handleCheckout}
          className="w-full"
        >
          <Sparkles className="w-4 h-4" />
          {checkingOut ? 'Processing FEFO Sale...' : `Complete Sale — ${formatBDT(totals.grandTotal)}`}
        </Button>
      </Card>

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
