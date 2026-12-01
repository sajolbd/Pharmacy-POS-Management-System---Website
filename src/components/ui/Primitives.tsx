'use client';

import React from 'react';
import { Pill, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { PaginationMeta } from '@/types';

export function BrandLogo({
  compact = false,
  lightText = false,
  subtitle,
}: {
  compact?: boolean;
  lightText?: boolean;
  subtitle?: string;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="w-9 h-9 rounded-xl bg-brand flex items-center justify-center text-brand-on shadow-sm shrink-0">
        <Pill className="w-5 h-5" strokeWidth={2.4} />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div
            className={`font-display font-extrabold text-lg tracking-tight ${
              lightText ? 'text-[#EFF6F1]' : 'text-ink'
            }`}
          >
            Pharma<span className="text-brand">Cookies</span>
          </div>
          {subtitle && (
            <div
              className={`text-[11px] font-medium ${
                lightText ? 'text-[#A5B8AC]' : 'text-ink-3'
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function Card({
  children,
  className = '',
  hover = false,
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div className={`tc-card ${hover ? 'tc-card-hover' : ''} ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  accent,
  subtitle,
  actions,
}: {
  title: string;
  accent?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          {title}{' '}
          {accent && <span className="tc-serif-accent text-3xl sm:text-4xl">{accent}</span>}
        </h1>
        {subtitle && <p className="text-sm text-ink-3 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'brand',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  tone?: 'brand' | 'warning' | 'danger' | 'info' | 'gold';
}) {
  const toneClass =
    tone === 'danger'
      ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
      : tone === 'warning'
        ? 'bg-[var(--yellow-soft)] text-[var(--orange)]'
        : tone === 'gold'
          ? 'bg-[var(--yellow-soft)] text-[#B8860B] dark:text-[#FFC21A]'
          : tone === 'info'
            ? 'bg-sky-500/10 text-sky-500'
            : 'bg-tint text-brand';

  return (
    <Card hover className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">{label}</p>
          <p className="text-2xl sm:text-[1.65rem] font-display font-extrabold text-ink tabular-nums mt-1.5 truncate">
            {value}
          </p>
          {hint && <p className="text-xs text-ink-3 mt-1 truncate">{hint}</p>}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${toneClass}`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  tone?: 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'bkash' | 'nagad';
  className?: string;
}) {
  const styles: Record<string, string> = {
    brand: 'bg-tint text-brand border-brand/30',
    success: 'bg-tint text-brand border-brand/30',
    warning: 'bg-[var(--yellow-soft)] text-[#B45309] dark:text-[#FFC21A] border-[#FFC21A]/40',
    danger: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/30',
    info: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30',
    neutral: 'bg-bg-2 text-ink-2 border-line-2',
    bkash: 'bg-[#E2136E]/15 text-[var(--pay-bkash)] border-[#E2136E]/35',
    nagad: 'bg-[#EC1C24]/15 text-[var(--pay-nagad)] border-[#EC1C24]/35',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = 'brand',
  size = 'md',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'brand' | 'ghost' | 'gold' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass =
    size === 'sm'
      ? 'px-3 py-1.5 text-xs gap-1.5'
      : size === 'lg'
        ? 'px-6 py-3 text-sm gap-2'
        : 'px-4 py-2 text-sm gap-2';

  const variantClass =
    variant === 'brand'
      ? 'tc-btn-brand'
      : variant === 'gold'
        ? 'tc-btn-gold'
        : variant === 'danger'
          ? 'bg-[var(--danger)] text-white rounded-full font-bold hover:opacity-90'
          : 'tc-btn-ghost';

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center whitespace-nowrap ${sizeClass} ${variantClass} ${className}`}
    >
      {children}
    </button>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`tc-card w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-line">
          <div>
            <h3 className="text-lg font-display font-bold text-ink">{title}</h3>
            {subtitle && <p className="text-xs text-ink-3 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-line-2 flex items-center justify-center text-ink-3 hover:text-ink hover:border-ink transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-12 h-12 rounded-2xl bg-tint text-brand flex items-center justify-center mb-3">
        {icon}
      </div>
      <h4 className="font-display font-bold text-base text-ink">{title}</h4>
      <p className="text-sm text-ink-3 max-w-sm mt-1">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PaginationBar({
  meta,
  onPageChange,
}: {
  meta?: PaginationMeta;
  onPageChange: (page: number) => void;
}) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-4 border-t border-line text-xs text-ink-3">
      <span>
        Showing page <strong className="text-ink">{meta.page}</strong> of{' '}
        <strong className="text-ink">{meta.totalPages}</strong> ({meta.total} records)
      </span>
      <div className="flex items-center gap-2">
        <button
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
          className="tc-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1 disabled:opacity-40"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </button>
        <button
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
          className="tc-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1 disabled:opacity-40"
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
