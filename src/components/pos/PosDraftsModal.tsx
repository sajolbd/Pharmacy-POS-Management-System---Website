'use client';

import React from 'react';
import { Clock, Play, Trash2, User } from 'lucide-react';
import { formatBDT, formatDateTime } from '@/lib/format';
import { Badge, Button, Modal } from '@/components/ui/Primitives';

export interface SaleDraftItem {
  medicineId: string;
  medicineName: string;
  genericName?: string;
  barcode?: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
}

export interface SaleDraftRecord {
  _id: string;
  draftNumber: string;
  label: string;
  customerId?: string;
  customerName: string;
  prescriptionId?: string;
  items: SaleDraftItem[];
  cartDiscountPercent: number;
  loyaltyPointsRedeemed: number;
  subtotal: number;
  grandTotal: number;
  cashierName: string;
  updatedAt: string;
}

interface PosDraftsModalProps {
  open: boolean;
  onClose: () => void;
  drafts: SaleDraftRecord[];
  activeDraftId?: string | null;
  deletingId: string | null;
  onResume: (draft: SaleDraftRecord) => void;
  onDelete: (draft: SaleDraftRecord) => void;
}

export function PosDraftsModal({
  open,
  onClose,
  drafts,
  activeDraftId,
  deletingId,
  onResume,
  onDelete,
}: PosDraftsModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Held / Draft Sales (${drafts.length})`}
      subtitle="Resume any held customer bill back to POS Cart. No stock is deducted until Complete Sale."
      maxWidth="max-w-2xl"
    >
      {drafts.length === 0 ? (
        <div className="py-10 text-center text-xs text-ink-3 space-y-1">
          <div className="text-sm font-bold text-ink-2">No draft sales in this branch</div>
          <p>Add medicines to POS Cart and click &ldquo;Save Draft&rdquo; to hold a customer&apos;s bill.</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
          {drafts.map((d) => {
            const totalUnits = d.items.reduce((sum, it) => sum + it.quantity, 0);
            const isCurrent = activeDraftId === d._id;
            return (
              <div
                key={d._id}
                className={`p-3.5 rounded-xl border transition-colors ${
                  isCurrent
                    ? 'border-brand bg-brand/5'
                    : 'border-line bg-bg-2/40 hover:border-line-2'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand">
                        {d.draftNumber}
                      </span>
                      <span className="font-display font-bold text-sm text-ink truncate">
                        {d.label || d.customerName}
                      </span>
                      <Badge tone="neutral">
                        {d.items.length} med(s) • {totalUnits} pcs
                      </Badge>
                      {isCurrent && <Badge tone="brand">In Cart</Badge>}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-ink-3">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3 h-3" /> {d.customerName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatDateTime(d.updatedAt)}
                      </span>
                      <span>By {d.cashierName}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-display font-extrabold text-base text-brand tabular-nums">
                      {formatBDT(d.grandTotal)}
                    </div>
                    {d.cartDiscountPercent > 0 && (
                      <div className="text-[10px] text-ink-3">
                        Disc: {d.cartDiscountPercent}%
                      </div>
                    )}
                  </div>
                </div>

                {/* Item preview pills */}
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {d.items.slice(0, 6).map((it, idx) => (
                    <span
                      key={`${d._id}-${idx}`}
                      className="px-2 py-0.5 rounded-md bg-surface border border-line text-[11px] text-ink-2"
                    >
                      {it.medicineName}{' '}
                      <strong className="text-ink tabular-nums">×{it.quantity}</strong>
                    </span>
                  ))}
                  {d.items.length > 6 && (
                    <span className="px-2 py-0.5 rounded-md bg-surface border border-line text-[11px] text-ink-3">
                      +{d.items.length - 6} more
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 mt-3 pt-2.5 border-t border-line">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={deletingId === d._id}
                    onClick={() => onDelete(d)}
                    className="text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deletingId === d._id ? 'Deleting...' : 'Delete'}
                  </Button>
                  <Button type="button" size="sm" onClick={() => onResume(d)}>
                    <Play className="w-3.5 h-3.5" />
                    Resume to Cart
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
