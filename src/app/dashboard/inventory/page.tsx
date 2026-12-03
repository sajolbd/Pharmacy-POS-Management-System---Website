'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  Clock,
  History,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { daysUntil, formatBDT, formatDate, formatDateTime } from '@/lib/format';
import { Badge, Button, Card, Modal, PageHeader } from '@/components/ui/Primitives';
import { Medicine } from '@/types';

interface BatchRow {
  _id: string;
  batchNumber: string;
  expiryDate: string;
  purchasePrice: number;
  sellingPrice: number;
  quantityReceived: number;
  quantityRemaining: number;
  medicineId?: { _id: string; name: string; genericName: string; strength: string };
  branchId?: { _id: string; name: string; code: string };
}

interface MovementRow {
  _id: string;
  batchNumber: string;
  type: string;
  quantity: number;
  balanceAfter?: number;
  referenceNumber?: string;
  reason?: string;
  createdAt: string;
  medicineId?: { name: string };
  branchId?: { name: string };
}

interface TransferRow {
  _id: string;
  transferNumber: string;
  status: string;
  createdAt: string;
  fromBranchId?: { name: string };
  toBranchId?: { name: string };
  items: Array<{ medicineName: string; batchNumber: string; quantity: number }>;
}

export default function InventoryPage() {
  const { activeBranchId, session, toast } = useAuth();
  const [tab, setTab] = useState<'batches' | 'alerts' | 'transfers' | 'movements'>('batches');
  const [expiryFilter, setExpiryFilter] = useState('ALL');
  const [movementFilter, setMovementFilter] = useState<'ALL' | 'ADJUSTMENT' | 'SALE' | 'PURCHASE' | 'TRANSFER'>('ALL');
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [transfers, setTransfers] = useState<TransferRow[]>([]);
  const [alerts, setAlerts] = useState<{
    expiredBatches: BatchRow[];
    expiringSoonBatches: BatchRow[];
    lowStock: Array<{ _id: string; name: string; strength: string; availableStock: number; reorderLevel: number }>;
    outOfStock: Array<{ _id: string; name: string; strength: string }>;
  } | null>(null);
  const [medicines, setMedicines] = useState<Medicine[]>([]);

  // Modals
  const [batchModal, setBatchModal] = useState(false);
  const [batchForm, setBatchForm] = useState({
    medicineId: '',
    batchNumber: '',
    expiryDate: '',
    purchasePrice: 0,
    sellingPrice: 0,
    quantity: 50,
  });

  const [adjustBatch, setAdjustBatch] = useState<BatchRow | null>(null);
  const [adjustForm, setAdjustForm] = useState({
    type: 'ADJUSTMENT_OUT' as 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'EXPIRED_WRITEOFF',
    quantity: 1,
    reason: '',
  });

  const [transferModal, setTransferModal] = useState(false);
  const [transferForm, setTransferForm] = useState({
    fromBranchId: '',
    toBranchId: '',
    sourceBatchId: '',
    quantity: 5,
    notes: '',
  });

  const loadAll = useCallback(async () => {
    const [bRes, aRes, tRes] = await Promise.all([
      api.get<BatchRow[]>(
        `/inventory/batches?limit=100&expiryStatus=${expiryFilter}`,
        activeBranchId || undefined
      ),
      api.get<typeof alerts>('/inventory/alerts', activeBranchId || undefined),
      api.get<TransferRow[]>('/inventory/transfers?limit=30'),
    ]);
    setBatches(bRes.data);
    setAlerts(aRes.data);
    setTransfers(tRes.data);
  }, [activeBranchId, expiryFilter]);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  const loadMovements = useCallback(async () => {
    const q = movementFilter === 'ALL' ? '' : `&category=${movementFilter}`;
    const mRes = await api.get<MovementRow[]>(
      `/inventory/movements?limit=50${q}`,
      activeBranchId || undefined
    );
    setMovements(mRes.data);
  }, [activeBranchId, movementFilter]);

  useEffect(() => {
    loadMovements().catch(() => {});
  }, [loadMovements]);

  useEffect(() => {
    api.get<Medicine[]>('/medicines?limit=100').then((r) => setMedicines(r.data)).catch(() => {});
  }, []);

  async function saveBatch(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post(
        '/inventory/batches',
        {
          ...batchForm,
          branchId: activeBranchId !== 'ALL' ? activeBranchId : session?.branches[0]?._id,
        },
        activeBranchId !== 'ALL' ? activeBranchId : undefined
      );
      toast('Stock batch added');
      setBatchModal(false);
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Failed to add batch', 'error');
    }
  }

  async function submitAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustBatch) return;
    try {
      await api.post('/inventory/adjust', {
        batchId: adjustBatch._id,
        type: adjustForm.type,
        quantity: Number(adjustForm.quantity),
        reason: adjustForm.reason || 'Stock verification adjustment',
      });
      toast('Stock adjusted & movement logged');
      setAdjustBatch(null);
      loadAll();
      loadMovements();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Adjustment failed', 'error');
    }
  }

  async function submitTransfer(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post('/inventory/transfers', {
        fromBranchId: transferForm.fromBranchId,
        toBranchId: transferForm.toBranchId,
        notes: transferForm.notes,
        items: [{ sourceBatchId: transferForm.sourceBatchId, quantity: Number(transferForm.quantity) }],
      });
      toast('Inter-branch stock transfer completed!');
      setTransferModal(false);
      loadAll();
    } catch (err) {
      toast(err instanceof ApiClientError ? err.message : 'Transfer failed', 'error');
    }
  }

  const branches = session?.branches || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory &"
        accent="FEFO Batches"
        subtitle="Batch-wise expiry control, stock adjustments, inter-branch transfers, and movement ledger."
        actions={
          <>
            {branches.length > 1 && (
              <Button
                variant="ghost"
                onClick={() => {
                  setTransferForm({
                    fromBranchId: branches[0]._id,
                    toBranchId: branches[1]._id,
                    sourceBatchId: '',
                    quantity: 5,
                    notes: '',
                  });
                  setTransferModal(true);
                }}
              >
                <ArrowLeftRight className="w-4 h-4" /> Transfer Stock
              </Button>
            )}
            <Button onClick={() => setBatchModal(true)}>
              <Plus className="w-4 h-4" /> Add Batch Stock
            </Button>
          </>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'batches', label: 'FEFO Batches', icon: <Boxes className="w-3.5 h-3.5" /> },
            { id: 'alerts', label: 'Expiry & Stock Alerts', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
            { id: 'transfers', label: 'Branch Transfers', icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
            { id: 'movements', label: 'Stock History', icon: <History className="w-3.5 h-3.5" /> },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
              tab === t.id
                ? 'bg-brand text-brand-on border-brand'
                : 'bg-surface text-ink-2 border-line-2 hover:border-brand'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === 'batches' && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <select
              value={expiryFilter}
              onChange={(e) => setExpiryFilter(e.target.value)}
              className="tc-input w-52 text-xs font-bold"
            >
              <option value="ALL">All Active Batches</option>
              <option value="EXPIRED">Expired Only</option>
              <option value="EXPIRING_30">Expiring in 30 Days</option>
              <option value="EXPIRING_60">Expiring in 60 Days</option>
              <option value="EXPIRING_90">Expiring in 90 Days</option>
              <option value="HEALTHY">Healthy (90+ Days)</option>
            </select>
            <span className="text-xs text-ink-3">Sorted by earliest expiry date (FEFO order)</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase text-ink-3">
                <tr>
                  <th className="py-2.5 px-3">Medicine</th>
                  <th className="py-2.5 px-3">Branch</th>
                  <th className="py-2.5 px-3">Batch No</th>
                  <th className="py-2.5 px-3">Expiry Status</th>
                  <th className="py-2.5 px-3 text-right">Remaining</th>
                  <th className="py-2.5 px-3 text-right">Cost / MRP</th>
                  <th className="py-2.5 px-3 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {batches.map((b) => {
                  const days = daysUntil(b.expiryDate);
                  const expired = days !== null && days < 0;
                  const soon = days !== null && days >= 0 && days <= 60;
                  return (
                    <tr key={b._id} className="hover:bg-bg-2/40">
                      <td className="py-3 px-3">
                        <div className="font-bold text-ink">{b.medicineId?.name}</div>
                        <div className="text-xs text-ink-3">
                          {b.medicineId?.genericName} • {b.medicineId?.strength}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs">{b.branchId?.name}</td>
                      <td className="py-3 px-3 font-mono text-xs font-bold">{b.batchNumber}</td>
                      <td className="py-3 px-3">
                        <Badge tone={expired ? 'danger' : soon ? 'warning' : 'success'}>
                          <Clock className="w-3 h-3" /> {formatDate(b.expiryDate)}
                          {days !== null ? (expired ? ` (${Math.abs(days)}d ago)` : ` (${days}d)`) : ''}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold tabular-nums">
                        {b.quantityRemaining}
                      </td>
                      <td className="py-3 px-3 text-right text-xs tabular-nums">
                        {formatBDT(b.purchasePrice)} / <strong>{formatBDT(b.sellingPrice)}</strong>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setAdjustBatch(b);
                            setAdjustForm({
                              type: expired ? 'EXPIRED_WRITEOFF' : 'ADJUSTMENT_OUT',
                              quantity: expired ? b.quantityRemaining : 1,
                              reason: expired ? 'Expired stock write-off' : '',
                            });
                          }}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'alerts' && alerts && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="p-5">
            <h3 className="font-display font-bold text-base text-[var(--danger)] mb-3">
              Expired Stock ({alerts.expiredBatches.length})
            </h3>
            <div className="divide-y divide-line">
              {alerts.expiredBatches.map((b) => (
                <div key={b._id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">{b.medicineId?.name}</div>
                    <div className="text-[11px] text-ink-3 font-mono">
                      {b.batchNumber} • Exp {formatDate(b.expiryDate)}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setAdjustBatch(b);
                      setAdjustForm({
                        type: 'EXPIRED_WRITEOFF',
                        quantity: b.quantityRemaining,
                        reason: 'Expired batch removal',
                      });
                    }}
                  >
                    Write Off ({b.quantityRemaining})
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-display font-bold text-base text-[var(--orange)] mb-3">
              Out of Stock & Low Stock ({alerts.outOfStock.length + alerts.lowStock.length})
            </h3>
            <div className="divide-y divide-line">
              {alerts.outOfStock.map((m) => (
                <div key={m._id} className="py-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold">
                    {m.name} {m.strength}
                  </span>
                  <Badge tone="danger">OUT OF STOCK</Badge>
                </div>
              ))}
              {alerts.lowStock.map((m) => (
                <div key={m._id} className="py-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold">
                    {m.name} {m.strength}
                  </span>
                  <Badge tone="warning">
                    {m.availableStock} / min {m.reorderLevel}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'transfers' && (
        <Card className="p-5">
          <h3 className="font-display font-bold text-base mb-4">Inter-Branch Transfer History</h3>
          <div className="divide-y divide-line">
            {transfers.length === 0 ? (
              <p className="text-xs text-ink-3 py-8 text-center">No branch stock transfers yet.</p>
            ) : (
              transfers.map((tr) => (
                <div key={tr._id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-bold text-brand">{tr.transferNumber}</div>
                    <div className="text-xs text-ink-2 mt-0.5">
                      {tr.fromBranchId?.name} → <strong>{tr.toBranchId?.name}</strong>
                    </div>
                    <div className="text-[11px] text-ink-3">
                      {tr.items.map((i) => `${i.medicineName} (${i.batchNumber} × ${i.quantity})`).join(', ')}
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge tone="success">{tr.status}</Badge>
                    <div className="text-[11px] text-ink-3 mt-1">{formatDateTime(tr.createdAt)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {tab === 'movements' && (
        <Card className="p-5 overflow-x-auto">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {(
              [
                ['ALL', 'All Movements'],
                ['ADJUSTMENT', 'Adjustments & Write-offs'],
                ['SALE', 'Sales'],
                ['PURCHASE', 'Purchases'],
                ['TRANSFER', 'Transfers'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setMovementFilter(val)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  movementFilter === val
                    ? 'bg-brand text-brand-on border-brand'
                    : 'bg-surface text-ink-2 border-line-2 hover:border-brand'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line uppercase text-ink-3">
              <tr>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Medicine</th>
                <th className="py-2.5 px-3">Batch</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Balance</th>
                <th className="py-2.5 px-3">Reason / Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {movements.map((mv) => (
                <tr key={mv._id}>
                  <td className="py-2.5 px-3 whitespace-nowrap text-ink-3">{formatDateTime(mv.createdAt)}</td>
                  <td className="py-2.5 px-3 font-bold text-ink">{mv.medicineId?.name}</td>
                  <td className="py-2.5 px-3 font-mono">{mv.batchNumber}</td>
                  <td className="py-2.5 px-3">
                    <Badge tone={mv.quantity > 0 ? 'success' : 'warning'}>{mv.type}</Badge>
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-extrabold tabular-nums ${
                      mv.quantity > 0 ? 'text-brand' : 'text-[var(--orange)]'
                    }`}
                  >
                    {mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-ink-2">
                    {mv.balanceAfter ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 text-ink-3">
                    {mv.referenceNumber ? `${mv.referenceNumber} — ` : ''}
                    {mv.reason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Add Batch Modal */}
      <Modal open={batchModal} onClose={() => setBatchModal(false)} title="Add Inventory Batch">
        <form onSubmit={saveBatch} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Medicine *</label>
            <select
              required
              className="tc-input"
              value={batchForm.medicineId}
              onChange={(e) => {
                const m = medicines.find((x) => x._id === e.target.value);
                setBatchForm({
                  ...batchForm,
                  medicineId: e.target.value,
                  purchasePrice: m?.purchasePrice || 0,
                  sellingPrice: m?.sellingPrice || 0,
                });
              }}
            >
              <option value="">Select medicine...</option>
              {medicines.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name} ({m.strength})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Batch Number *</label>
              <input
                required
                className="tc-input uppercase font-mono"
                value={batchForm.batchNumber}
                onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Expiry Date *</label>
              <input
                required
                type="date"
                className="tc-input"
                value={batchForm.expiryDate}
                onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Quantity *</label>
              <input
                required
                type="number"
                min={1}
                className="tc-input"
                value={batchForm.quantity}
                onChange={(e) => setBatchForm({ ...batchForm, quantity: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">Purchase Price (BDT)</label>
              <input
                required
                type="number"
                step="0.01"
                className="tc-input"
                value={batchForm.purchasePrice}
                onChange={(e) =>
                  setBatchForm({ ...batchForm, purchasePrice: Number(e.target.value) })
                }
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold text-ink-2 mb-1">Selling Price / MRP (BDT)</label>
              <input
                required
                type="number"
                step="0.01"
                className="tc-input"
                value={batchForm.sellingPrice}
                onChange={(e) =>
                  setBatchForm({ ...batchForm, sellingPrice: Number(e.target.value) })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setBatchModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Batch</Button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustBatch)}
        onClose={() => setAdjustBatch(null)}
        title={`Adjust Batch ${adjustBatch?.batchNumber || ''}`}
        subtitle={`${adjustBatch?.medicineId?.name || ''} — Available: ${adjustBatch?.quantityRemaining ?? 0}`}
      >
        <form onSubmit={submitAdjust} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Adjustment Type</label>
            <select
              className="tc-input"
              value={adjustForm.type}
              onChange={(e) =>
                setAdjustForm({
                  ...adjustForm,
                  type: e.target.value as 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'EXPIRED_WRITEOFF',
                })
              }
            >
              <option value="ADJUSTMENT_OUT">Stock Out (Damage / Count Loss)</option>
              <option value="ADJUSTMENT_IN">Stock In (Count Surplus)</option>
              <option value="EXPIRED_WRITEOFF">Expired Write-Off</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Quantity *</label>
            <input
              required
              type="number"
              min={1}
              className="tc-input"
              value={adjustForm.quantity}
              onChange={(e) => setAdjustForm({ ...adjustForm, quantity: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Reason *</label>
            <input
              required
              className="tc-input"
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
              placeholder="Explain adjustment for audit trail"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setAdjustBatch(null)}>
              Cancel
            </Button>
            <Button type="submit">Apply Adjustment</Button>
          </div>
        </form>
      </Modal>

      {/* Inter-Branch Transfer Modal */}
      <Modal
        open={transferModal}
        onClose={() => setTransferModal(false)}
        title="Inter-Branch Stock Transfer"
        subtitle="Atomically moves batch stock from source branch to destination branch."
      >
        <form onSubmit={submitTransfer} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">From Branch</label>
              <select
                className="tc-input"
                value={transferForm.fromBranchId}
                onChange={(e) => setTransferForm({ ...transferForm, fromBranchId: e.target.value })}
              >
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-2 mb-1">To Branch</label>
              <select
                className="tc-input"
                value={transferForm.toBranchId}
                onChange={(e) => setTransferForm({ ...transferForm, toBranchId: e.target.value })}
              >
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Source Batch *</label>
            <select
              required
              className="tc-input"
              value={transferForm.sourceBatchId}
              onChange={(e) => setTransferForm({ ...transferForm, sourceBatchId: e.target.value })}
            >
              <option value="">Select batch from source branch...</option>
              {batches
                .filter((b) => b.branchId?._id === transferForm.fromBranchId && b.quantityRemaining > 0)
                .map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.medicineId?.name} — Batch {b.batchNumber} (Avail: {b.quantityRemaining})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Transfer Quantity *</label>
            <input
              required
              type="number"
              min={1}
              className="tc-input"
              value={transferForm.quantity}
              onChange={(e) => setTransferForm({ ...transferForm, quantity: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-2 mb-1">Notes</label>
            <input
              className="tc-input"
              value={transferForm.notes}
              onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setTransferModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Transfer Stock</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
