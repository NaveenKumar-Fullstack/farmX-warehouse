'use client';
/** Scope, number formats and small states shared by the Module 01 dashboard screens. */
import {useMemo, type ReactNode} from 'react';
import {errorMessage, isForbidden, isNotAvailable} from '@/api/errors';
import {ComingSoon} from '../ui/ApiStates';
import {Building2} from 'lucide-react';
import {rangeDates} from '@/lib/dateRange';
import {cn} from '@/lib/hooks';
import {useScope} from '@/store';
import {useWarehouseOptions} from '@/store/shell';
import {Card} from '../ui/primitives';

/** Selected warehouse (undefined = All warehouses) and the hero date range as IST days. */
export function useDashScope() {
  const warehouse = useScope(s => s.warehouse);
  const range = useScope(s => s.range);
  const warehouseId = warehouse && warehouse !== 'all' ? warehouse : undefined;
  const period = useMemo(() => rangeDates(range), [range]);
  return {warehouse, warehouseId, range, period};
}

export const nf = (n: number | null | undefined, digits = 0) => (n === null || n === undefined ? '—' : n.toLocaleString('en-IN', {maximumFractionDigits: digits}));
export const pctText = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n.toLocaleString('en-IN', {maximumFractionDigits: 1})}%`);
/** ₹ amount from a decimal string: ₹3.86 Cr / ₹12.4 L / ₹8,250. */
export function money(amount: string | number | null | undefined): string {
  if (amount === null || amount === undefined || amount === '') return '—';
  const v = Number(amount);
  if (!Number.isFinite(v)) return '—';
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(1)} L`;
  return `₹${v.toLocaleString('en-IN', {maximumFractionDigits: 0})}`;
}
export const minutesText = (m: number | null | undefined) => (m === null || m === undefined ? '—' : m >= 60 ? `${(m / 60).toFixed(1)} h` : `${Math.round(m)} min`);
export const timeText = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—');
export const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};
export const label = (code: string | null | undefined) => (code ? code.replaceAll('_', ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase()) : '—');

/** "▲ 4.2% vs yesterday" — only for routes that send a delta (X3). Null → nothing. */
export function DeltaText({pct, vs = 'yesterday', className}: {pct: number | null | undefined; vs?: string; className?: string}) {
  if (pct === null || pct === undefined) return null;
  const up = pct >= 0;
  return (
    <span className={cn('text-[0.86rem] font-semibold', up ? 'text-[#0f9d63]' : 'text-[#d33a2c]', className)}>
      {up ? '▲' : '▼'} {Math.abs(pct).toLocaleString('en-IN', {maximumFractionDigits: 1})}% <span className="font-normal text-ink-3">vs {vs}</span>
    </span>
  );
}

/** For routes that need one warehouse while "All warehouses" is selected. */
export function PickWarehouse({what, className}: {what: string; className?: string}) {
  const options = useWarehouseOptions().filter(o => o.id !== 'all');
  const setWarehouse = useScope(s => s.setWarehouse);
  return (
    <Card className={cn('flex flex-col items-center py-10 text-center', className)}>
      <span className="grid size-11 place-items-center rounded-2xl bg-muted text-ink-3">
        <Building2 size={20} />
      </span>
      <p className="mt-3 font-semibold">Choose one warehouse</p>
      <p className="mt-1 max-w-sm text-[0.88rem] text-ink-3">{what} is shown per warehouse.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {options.slice(0, 6).map(o => (
          <button key={o.id} type="button" onClick={() => setWarehouse(o.id)} className="rounded-lg border border-line px-3 py-1.5 text-[0.86rem] font-medium hover:border-brand hover:text-brand">
            {o.label}
          </button>
        ))}
      </div>
    </Card>
  );
}


/** One block of a screen: skeleton while loading, a compact error with retry, else the content. */
export function Block<T>({s, children, className, h = 'h-40'}: {s: {status: string; data?: T; error?: unknown; retry: () => void}; children: (d: T) => ReactNode; className?: string; h?: string}) {
  if (s.status === 'error' && s.data === undefined) {
    if (isForbidden(s.error)) return <p className={cn('rounded-xl bg-muted px-3 py-4 text-center text-[0.86rem] text-ink-3', className)}>Not part of your role for this warehouse.</p>;
    if (isNotAvailable(s.error)) return <div className={cn('py-4 text-center', className)}><ComingSoon /></div>;
    return (
      <div className={cn('flex flex-col items-center gap-2 rounded-xl bg-red-soft/40 px-3 py-4 text-center text-[0.86rem]', className)}>
        <span className="text-ink-2">{errorMessage(s.error)}</span>
        <button type="button" onClick={s.retry} className="font-semibold text-brand hover:underline">
          Try again
        </button>
      </div>
    );
  }
  if (s.data === undefined) return <div className={cn('animate-pulse rounded-xl bg-muted', h, className)} />;
  return <>{children(s.data)}</>;
}
