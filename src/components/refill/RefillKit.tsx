'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect, useState, type ReactNode} from 'react';
import {ArrowUpRight, Check, ChevronDown, FileDown, Home, Package, Search, Trash2, X, type LucideIcon} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage, isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {DeltaText, nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {productHref} from '@/components/stock/StockShell';
import {ApiErrorState, EmptyState, Skeleton} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {addDays, istToday} from '@/lib/dateRange';
import {CardLink} from '@/components/ui/CardLink';
import {cn} from '@/lib/hooks';
import {PRIORITIES, refillRepository as repo, type Named, type PrefillRow, type Priority, type RefillRequest, type RequestStatus} from '@/repositories/refill.repository';
import {stockRepository, type Alert, type ProductRow} from '@/repositories/stock.repository';
import {toast} from '@/store';
import {useCan, useWarehouses} from '@/store/shell';
import type {StatusTone} from '@/types';

/** Shared pieces of the "Stock Refill & Procurement" screens (W4.06 – W4.12). */

export const REQUEST_KEY = 'inventory.restock_request';
export const REFILL_TABS = [
  {label: 'Low Stock Alerts', href: '/in-stock/low-stock'},
  {label: 'Monthly Restock List', href: '/in-stock/restock/monthly'},
  {label: 'Create Refill Request', href: '/in-stock/restock/request'},
  {label: 'Stock Planning Dashboard', href: '/in-stock/restock/planning'},
  {label: 'Reorder Rules', href: '/in-stock/restock/rules'},
  {label: 'My Refill Requests', href: '/in-stock/restock/requests'},
  {label: 'Procurement Status / PO Tracking', href: '/in-stock/restock/po'},
  {label: 'Expected PO Deliveries', href: '/in-stock/restock/expected'},
] as const;

// ── formats ──
export const warehouseText = (w: Named | null | undefined) => w?.name ?? w?.code ?? '—';
/** "05 Dec 2026" from a date or an ISO time. */
export const dayText = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'}) : '—');
/** "Dec 2026" from "2026-12". */
export const monthText = (ym: string | null | undefined) => (ym ? new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', {month: 'short', year: 'numeric'}) : '—');
export const rupees = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : `₹${Number(v).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`);
const readable = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');

/** A value that settles 300 ms after the last change (server search). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Link to the request form with products (and their vendor) already filled in. */
export const requestHref = (o: {variantIds: readonly string[]; vendorId?: string | null; warehouseId?: string | null}) => {
  const p = new URLSearchParams({variantIds: o.variantIds.join(',')});
  if (o.vendorId) p.set('vendorId', o.vendorId);
  if (o.warehouseId) p.set('warehouseId', o.warehouseId);
  return `/in-stock/restock/request?${p}`;
};

const selCls = 'h-11 appearance-none rounded-xl border border-line bg-surface pr-9 pl-3.5 text-[0.9rem] shadow-card outline-none focus:border-brand';

/** Small native select with a chevron. */
export function MiniSelect({value, options, onChange, label, className}: {value: string; options: readonly string[]; onChange: (v: string) => void; label: string; className?: string}) {
  return (
    <span className={cn('relative inline-flex', className)}>
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={cn(selCls, 'w-full')}>
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

/** Breadcrumb + big title + subtitle + page actions. */
export function RefillHeader({title, subtitle, actions}: {title: string; subtitle: string; actions?: ReactNode}) {
  return (
    <div className="space-y-2">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[0.86rem] text-ink-2">
        <Link href="/dashboard" aria-label="Home" className="hover:text-brand">
          <Home size={15} />
        </Link>
        <Link href="/in-stock/restock" className="hover:text-brand">
          Stock Refill &amp; Procurement
        </Link>
        <span>&gt;</span>
        <span className="font-medium text-brand">{title}</span>
      </nav>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="text-[clamp(1.6rem,2.6vw,2rem)] leading-tight font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-[0.86rem] text-ink-2">{subtitle}</p>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
      </div>
    </div>
  );
}

/** White pill bar of module tabs; the active one is the orange gradient pill. */
export function RefillTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Refill views" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
      {REFILL_TABS.map(t => {
        const on = path === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'shrink-0 rounded-xl px-4 py-2.5 text-[0.82rem] font-semibold transition',
              on ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink-2 hover:bg-muted hover:text-ink',
            )}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** White card with a bold title row. */
export function RefillCard({title, action, children, className}: {title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('min-w-0 rounded-[20px] border border-line bg-surface p-4 shadow-card sm:p-5', className)}>
      {title ? (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="min-w-0 flex-1 basis-40 text-[0.98rem] font-bold tracking-tight">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

const TAG: Record<StatusTone, string> = {
  blue: 'bg-blue-soft text-[#2f5bd3] dark:text-blue',
  green: 'bg-green-soft text-[#128a5c] dark:text-green',
  orange: 'bg-orange-soft text-[#e2551b] dark:text-orange',
  amber: 'bg-[#fff3e4] text-[#b4570d] dark:bg-amber-soft dark:text-amber',
  red: 'bg-red-soft text-red',
  sky: 'bg-sky-soft text-sky',
  purple: 'bg-purple-soft text-purple',
  grey: 'bg-grey-soft text-ink-2',
};
/** Small rectangular status tag. */
export function Tag({tone = 'blue', children}: {tone?: StatusTone; children: ReactNode}) {
  return <span className={cn('inline-flex rounded-md px-2 py-1 text-[0.74rem] leading-none font-semibold whitespace-nowrap', TAG[tone])}>{children}</span>;
}

/** KPI card: icon tile, label, value and a hint. `value` undefined = loading; failed = "—". */
export function StatCard({icon: Icon, label, value, hint, tone = 'grey', failed, delta, href}: {href?: string; icon: LucideIcon; label: string; value: ReactNode; hint?: ReactNode; tone?: StatusTone; failed?: boolean; delta?: {pct: number | null | undefined; vs: string}}) {
  return (
    <CardLink href={href} className="flex min-w-0 items-start gap-3.5 rounded-[20px] border border-line bg-surface p-4 shadow-card sm:p-5">
      <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', TAG[tone])}>
        <Icon size={19} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.76rem] text-ink-2">{label}</p>
        {value === undefined && !failed ? <Skeleton className="mt-1.5 h-6 w-16" /> : <p className="text-[1.4rem] leading-tight font-bold break-words tabular-nums">{failed ? '—' : value}</p>}
        {failed ? <p className="mt-1 text-[0.72rem] text-ink-3">Not available right now</p> : hint ? <p className="mt-1 text-[0.72rem] text-ink-3">{hint}</p> : null}
        {delta && !failed ? <DeltaText pct={delta.pct} vs={delta.vs} className="mt-1 block text-[0.72rem]" /> : null}
      </div>
    </CardLink>
  );
}

/** Light table: grey header band with small bold labels, hairline rows. */
export function RTable({head, children, minW = 760}: {head: readonly ReactNode[]; children: ReactNode; minW?: number}) {
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full border-collapse text-left" style={{minWidth: minW}}>
        <thead className="bg-table-head text-[0.72rem] font-bold text-ink-2">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-2.5 py-3 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-[0.8rem] [&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">{children}</tbody>
      </table>
    </div>
  );
}
export const RTd = ({children, className}: {children?: ReactNode; className?: string}) => <td className={cn('px-2.5 py-3.5 align-middle', className)}>{children}</td>;

/** Loading / error / empty states of one list; the rest of the page keeps working. */
export function ListState({res, rows, empty, children}: {res: {status: 'loading' | 'success' | 'error'; data?: unknown; error?: unknown; retry: () => void}; rows: number; empty: {title: string; body?: string}; children: ReactNode}) {
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} title="Couldn’t load this list" className="border-0 shadow-none" />;
  if (res.data === undefined)
    return (
      <div className="space-y-2.5" aria-busy="true">
        {[0, 1, 2, 3, 4].map(i => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  return <div className={cn('transition-opacity', res.status === 'loading' && 'opacity-60')}>{rows ? children : <EmptyState {...empty} />}</div>;
}

const REQUEST_TONE: Record<RequestStatus, StatusTone> = {DRAFT: 'grey', PENDING_APPROVAL: 'orange', APPROVED: 'green', REJECTED: 'red', CANCELLED: 'grey', IN_TRANSIT: 'blue', PARTIALLY_RECEIVED: 'amber', RECEIVED: 'green', CLOSED: 'grey'};
export const RequestTag = ({r}: {r: {status: RequestStatus; statusLabel: string}}) => <Tag tone={REQUEST_TONE[r.status] ?? 'blue'}>{r.statusLabel}</Tag>;
export const PriorityTag = ({p}: {p: Priority}) => <Tag tone={p === 'URGENT' ? 'red' : p === 'HIGH' ? 'orange' : p === 'LOW' ? 'grey' : 'blue'}>{readable(p)}</Tag>;
const STATE: Record<Alert['state'], [StatusTone, string]> = {OUT: ['red', 'Out of stock'], LOW: ['amber', 'Low stock'], OK: ['green', 'Above minimum']};
export const StockStateTag = ({state}: {state: Alert['state']}) => <Tag tone={STATE[state][0]}>{STATE[state][1]}</Tag>;

/** Small white bordered button. */
export function SmallBtn({children, href, onClick, arrow, disabled}: {children: ReactNode; href?: string; onClick?: () => void; arrow?: boolean; disabled?: boolean}) {
  const cls = 'inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-[0.78rem] font-semibold whitespace-nowrap shadow-card transition hover:border-brand hover:text-brand disabled:opacity-50';
  const body = (
    <>
      {children}
      {arrow ? <ArrowUpRight size={13} /> : null}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} disabled={disabled} className={cls}>
      {body}
    </button>
  );
}

/** Product tile + name + SKU. */
export function ProductCell({name, sku, href, imageUrl}: {name: string | null; sku: string | null; href?: string; imageUrl?: string | null}) {
  return (
    <div className="flex max-w-[260px] min-w-[170px] items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-[#fff7f0] text-brand shadow-card dark:bg-muted" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {imageUrl ? <img src={imageUrl} alt="" className="size-full object-cover" /> : <Package size={17} />}
      </span>
      <div className="min-w-0">
        <p className="line-clamp-2 text-[0.82rem] font-semibold" title={name ?? undefined}>
          {href ? (
            <Link href={href} className="hover:text-brand">
              {name ?? '—'}
            </Link>
          ) : (
            (name ?? '—')
          )}
        </p>
        <p className="truncate text-[0.7rem] leading-tight text-ink-3" title={sku ?? undefined}>
          {sku ?? '—'}
        </p>
      </div>
    </div>
  );
}

/** Server search box. */
export function SearchBox({value, onChange, placeholder, maxLength = 80}: {value: string; onChange: (v: string) => void; placeholder: string; maxLength?: number}) {
  return (
    <label className="flex h-10 w-full min-w-0 items-center gap-2 rounded-xl border border-line bg-surface px-3 shadow-card focus-within:border-brand sm:w-72">
      <Search size={15} className="shrink-0 text-ink-3" />
      <input type="search" value={value} maxLength={maxLength} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="min-w-0 flex-1 bg-transparent text-[0.84rem] outline-none" />
    </label>
  );
}

/** Filter chips that go to the server. */
export function Chips<K extends string>({tabs, value, onChange, label}: {tabs: readonly {key: K; label: string}[]; value: K; onChange: (k: K) => void; label: string}) {
  return (
    <div role="tablist" aria-label={label} className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1 shadow-card">
      {tabs.map(t => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={cn('shrink-0 rounded-lg px-3.5 py-2 text-[0.78rem] font-semibold transition', value === t.key ? 'bg-orange-soft text-brand' : 'text-ink-2 hover:bg-muted hover:text-ink')}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const orangeBtn =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)] px-5 text-[0.86rem] font-semibold whitespace-nowrap text-white shadow-[0_10px_22px_-10px_#ff5a14] transition hover:brightness-105 disabled:opacity-50';
export const plainBtn =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-[0.84rem] font-semibold whitespace-nowrap shadow-card transition hover:border-brand disabled:opacity-50';

// ── low-stock rows (alerts / restock plan) ──

export const rowKey = (r: Alert) => `${r.warehouse.id}:${r.product.variantId}`;

/** Rows picked across pages. `start()` gives the request link, or explains why the rows cannot go together (null). */
export function useRefillSelection() {
  const [picked, setPicked] = useState<Map<string, Alert>>(new Map());
  const toggle = (r: Alert) =>
    setPicked(m => {
      const next = new Map(m);
      if (!next.delete(rowKey(r))) next.set(rowKey(r), r);
      return next;
    });
  const toggleAll = (rows: readonly Alert[]) =>
    setPicked(m => {
      const next = new Map(m);
      const all = rows.every(r => next.has(rowKey(r)));
      for (const r of rows) {
        if (all) next.delete(rowKey(r));
        else next.set(rowKey(r), r);
      }
      return next;
    });
  const start = (): string | null => {
    const rows = [...picked.values()];
    const first = rows[0];
    if (!first) return '/in-stock/restock/request';
    const vendors = new Set(rows.map(r => r.vendor?.id).filter((v): v is string => !!v));
    if (rows.some(r => r.warehouse.id !== first.warehouse.id)) toast.error('Select one warehouse at a time', 'A refill request is for a single receiving warehouse.');
    else if (rows.length > 100) toast.error('Select at most 100 products');
    else if (vendors.size > 1) toast.error('Select products of one vendor', 'Each refill request becomes one purchase order for one vendor.');
    else return requestHref({variantIds: rows.map(r => r.product.variantId), vendorId: [...vendors][0], warehouseId: first.warehouse.id});
    return null;
  };
  return {picked, toggle, toggleAll, start};
}
export type RefillSelection = ReturnType<typeof useRefillSelection>;

/** Products below their level with the suggested quantity (stock/alerts and stock/restock-plan share the shape). */
export function RefillRowsTable({rows, selection, action}: {rows: readonly Alert[]; selection?: RefillSelection; action: (r: Alert) => ReactNode}) {
  const all = !!selection && rows.length > 0 && rows.every(r => selection.picked.has(rowKey(r)));
  const head: ReactNode[] = ['Product & SKU', 'Brand · Vendor', 'Warehouse', 'Available / minimum', 'Target', 'Inbound', 'Suggested', 'Status', 'Action'];
  if (selection) head.unshift(<input type="checkbox" aria-label="Select every row on this page" checked={all} onChange={() => selection.toggleAll(rows)} className="size-4 accent-brand" />);
  return (
    <RTable minW={1000} head={head}>
      {rows.map(r => (
        <tr key={rowKey(r)} className="transition hover:bg-muted/40">
          {selection ? (
            <RTd className="w-10">
              <input type="checkbox" aria-label={`Select ${r.product.name}`} checked={selection.picked.has(rowKey(r))} onChange={() => selection.toggle(r)} className="size-4 accent-brand" />
            </RTd>
          ) : null}
          <RTd>
            <ProductCell name={r.product.name} sku={r.product.sku} href={productHref(r.product.variantId)} />
          </RTd>
          <RTd>
            <p className="max-w-[180px] truncate" title={r.brand ?? undefined}>
              {r.brand ?? '—'}
            </p>
            <p className="max-w-[180px] truncate text-[0.72rem] text-ink-3" title={r.vendor?.name ?? undefined}>
              {r.vendor?.name ?? 'No vendor mapped'}
            </p>
          </RTd>
          <RTd>
            <p className="max-w-[160px] truncate" title={warehouseText(r.warehouse)}>
              {warehouseText(r.warehouse)}
            </p>
          </RTd>
          <RTd>
            <p className="tabular-nums">
              <b>{nf(r.available)}</b> <span className="text-ink-3">/ {nf(r.minimum)}</span>
            </p>
            {r.levelPct !== null ? (
              <span className="mt-1.5 block h-1.5 w-24 overflow-hidden rounded-full bg-muted" title={`${r.levelPct}% of target`}>
                <span className={cn('block h-full rounded-full', r.state === 'OUT' ? 'bg-red' : r.state === 'LOW' ? 'bg-amber' : 'bg-green')} style={{width: `${Math.min(100, r.levelPct)}%`}} />
              </span>
            ) : null}
          </RTd>
          <RTd className="tabular-nums">{nf(r.target)}</RTd>
          <RTd className="tabular-nums">{nf(r.inbound)}</RTd>
          <RTd>
            <span className="inline-block rounded-md bg-orange-soft px-2.5 py-1 font-semibold text-[#e2551b] tabular-nums dark:text-orange">{nf(r.suggested)}</span>
          </RTd>
          <RTd>
            <StockStateTag state={r.state} />
          </RTd>
          <RTd>{action(r)}</RTd>
        </tr>
      ))}
    </RTable>
  );
}

// ── request form ──

const fieldCls = 'h-11 w-full min-w-0 rounded-xl border bg-surface px-3 text-[0.88rem] outline-none focus:border-brand';
function Field({label, error, children, className}: {label: string; error?: string; children: ReactNode; className?: string}) {
  return (
    <label className={cn('block min-w-0', className)}>
      <span className="mb-2 block text-[0.76rem] font-semibold">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[0.74rem] text-red">{error}</span> : null}
    </label>
  );
}

const dropCls = 'thin-scroll absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-line bg-surface shadow-pop';

/** Vendor search. With an empty box: the vendors mapped to `variantId`, else the first active vendors. */
function VendorPicker({value, onChange, variantId, error}: {value: Named | null; onChange: (v: Named) => void; variantId?: string; error?: string}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const term = useDebounced(text.trim());
  const res = useLoad(
    async (signal): Promise<{mapped: boolean; items: Named[]} | null> => {
      if (!open) return null;
      if (term) return {mapped: false, items: await repo.vendors({q: term}, {signal})};
      const mapped = variantId ? await repo.vendors({variantId}, {signal}) : [];
      return mapped.length ? {mapped: true, items: mapped} : {mapped: false, items: await repo.vendors({}, {signal})};
    },
    [open, term, variantId],
  );
  const pick = (v: Named) => {
    onChange({id: v.id, code: v.code, name: v.name});
    setOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
  };
  return (
    <div className="relative min-w-0" onBlur={e => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <span className="mb-2 block text-[0.76rem] font-semibold">Preferred vendor</span>
      <input
        aria-label="Preferred vendor"
        value={open ? text : (value?.name ?? value?.code ?? '')}
        placeholder={value?.name ?? 'Search vendor name or code'}
        maxLength={60}
        onFocus={() => {
          setText('');
          setOpen(true);
        }}
        onChange={e => setText(e.target.value)}
        className={cn(fieldCls, error ? 'border-red' : 'border-line')}
      />
      {open ? (
        <div className={dropCls} onMouseDown={e => e.preventDefault()}>
          {res.status === 'error' ? (
            <p className="px-3 py-3 text-[0.8rem] text-red">{errorMessage(res.error)}</p>
          ) : !res.data ? (
            <p className="px-3 py-3 text-[0.8rem] text-ink-3">Loading vendors…</p>
          ) : res.data.items.length ? (
            <>
              {res.data.mapped ? <p className="px-3 pt-2.5 pb-1 text-[0.7rem] font-semibold text-ink-3">Vendors that supply this product</p> : null}
              {res.data.items.map(v => (
                <button key={v.id} type="button" onClick={() => pick(v)} className="flex w-full min-w-0 items-center justify-between gap-3 px-3 py-2.5 text-left text-[0.82rem] hover:bg-muted focus:bg-muted">
                  <span className="min-w-0 truncate font-semibold">{v.name ?? '—'}</span>
                  <span className="shrink-0 text-[0.72rem] text-ink-3">{v.code ?? ''}</span>
                </button>
              ))}
            </>
          ) : (
            <p className="px-3 py-3 text-[0.8rem] text-ink-3">{term ? `No active vendor matches “${term}”.` : 'No active vendor is set up yet.'}</p>
          )}
        </div>
      ) : null}
      {error ? <span className="mt-1 block text-[0.74rem] text-red">{error}</span> : null}
    </div>
  );
}

/** Product search (name or SKU, 2+ characters). */
export function ProductPicker({warehouseId, onPick, placeholder = 'Search product name or SKU to add'}: {warehouseId?: string; onPick: (p: ProductRow) => void; placeholder?: string}) {
  const [text, setText] = useState('');
  const term = useDebounced(text.trim());
  const res = useLoad((signal): Promise<ProductRow[]> => (term.length < 2 ? Promise.resolve([]) : stockRepository.search(term, warehouseId, {signal})), [term, warehouseId]);
  return (
    <div className="relative min-w-0">
      <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 focus-within:border-brand">
        <Search size={15} className="shrink-0 text-ink-3" />
        <input value={text} maxLength={60} onChange={e => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none" />
        {text ? (
          <button type="button" aria-label="Clear search" onClick={() => setText('')} className="text-ink-3 hover:text-ink">
            <X size={14} />
          </button>
        ) : null}
      </label>
      {text.trim().length >= 2 ? (
        <div className={dropCls}>
          {res.status === 'loading' || term !== text.trim() ? (
            <p className="px-3 py-3 text-[0.8rem] text-ink-3">Searching…</p>
          ) : res.status === 'error' ? (
            <p className="px-3 py-3 text-[0.8rem] text-red">{errorMessage(res.error)}</p>
          ) : res.data?.length ? (
            res.data.map(p => (
              <button
                key={p.variantId}
                type="button"
                onClick={() => {
                  onPick(p);
                  setText('');
                }}
                className="flex w-full min-w-0 items-center justify-between gap-3 px-3 py-2.5 text-left text-[0.82rem] hover:bg-muted">
                <span className="min-w-0">
                  <b className="block truncate">{p.name}</b>
                  <span className="block truncate text-[0.72rem] text-ink-3">{p.sku}</span>
                </span>
                <span className="shrink-0 text-ink-2">{nf(p.available)} available</span>
              </button>
            ))
          ) : (
            <p className="px-3 py-3 text-[0.8rem] text-ink-3">No product matches “{term}”.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

export type FormProduct = {variantId: string; sku?: string | null; name?: string | null};
/** `qty` undefined = untouched: the suggested quantity is used. */
type Line = FormProduct & {qty?: string; price: string};
const MAX_QTY = 1_000_000;
const MAX_LINES = 100;
const withLine = (ls: Line[], p: FormProduct): Line[] => (ls.length >= MAX_LINES || ls.some(l => l.variantId === p.variantId) ? ls : [...ls, {variantId: p.variantId, sku: p.sku, name: p.name, price: ''}]);

/** Procurement request: products, quantities, vendor, date, priority. Saves a draft, or saves and submits. */
export function RefillForm({
  warehouseId,
  products = [],
  vendor: initialVendor,
  edit,
  add,
  onBack,
  onDone,
  onStale,
}: {
  warehouseId: string;
  products?: readonly FormProduct[];
  vendor?: Named | null;
  /** A DRAFT to edit. */
  edit?: RefillRequest;
  /** Adds this product when a new object arrives (the "Add" buttons next to the form). */
  add?: FormProduct | null;
  onBack?: () => void;
  onDone: (r: RefillRequest) => void;
  /** The draft changed elsewhere: load it again. */
  onStale?: () => void;
}) {
  const allowed = useCan()(REQUEST_KEY);
  const warehouse = useWarehouses().find(w => w.id === warehouseId);
  const [lines, setLines] = useState<Line[]>(() =>
    edit ? edit.lines.map(l => ({variantId: l.variantId, sku: l.sku, name: l.name, qty: String(l.requestedQty), price: l.unitPrice ?? ''})) : products.map(p => ({...p, price: ''})),
  );
  const [vendor, setVendor] = useState<Named | null>(edit?.vendor ?? initialVendor ?? null);
  const [requiredBy, setRequiredBy] = useState(edit?.requiredBy ?? addDays(istToday(), 7));
  const [priority, setPriority] = useState<Priority>(edit?.priority ?? 'NORMAL');
  const [notes, setNotes] = useState(edit?.notes ?? '');
  const [draft, setDraft] = useState<{id: string; version: number} | null>(edit ? {id: edit.id, version: edit.version} : null);
  const [tried, setTried] = useState(false);
  const saveW = useWrite();
  const submitW = useWrite();
  const busy = saveW.busy || submitW.busy;

  const ids = lines.map(l => l.variantId);
  const facts = useLoad((signal): Promise<PrefillRow[]> => (ids.length ? repo.prefill(warehouseId, ids, vendor?.id, {signal}) : Promise.resolve([])), [warehouseId, ids.join(','), vendor?.id]);

  useEffect(() => {
    if (add) setLines(ls => withLine(ls, add));
  }, [add]);
  const patch = (id: string, p: Partial<Line>) => setLines(ls => ls.map(l => (l.variantId === id ? {...l, ...p} : l)));

  const rows = lines.map(l => {
    const f = facts.data?.find(x => x.variantId === l.variantId);
    const qty = l.qty ?? (f?.suggestedQty ? String(f.suggestedQty) : '');
    const n = Number(qty);
    return {
      ...l,
      f,
      label: f?.name ?? l.name ?? null,
      qty,
      n,
      badQty: !Number.isInteger(n) || n < 1 || n > MAX_QTY,
      badPrice: l.price !== '' && (!/^\d+(\.\d{1,2})?$/.test(l.price) || Number(l.price) > 100_000_000),
    };
  });
  const value = rows.length && rows.every(r => r.price !== '' && !r.badPrice && !r.badQty) ? rows.reduce((s, r) => s + r.n * Number(r.price), 0) : null;

  // Backend field issues ("body.vendorId" or "vendorId") next to the local checks.
  const server: Record<string, string> = Object.fromEntries(Object.entries(saveW.fieldErrors).map(([k, v]) => [k.replace(/^body\./, ''), v]));
  const local = {
    lines: !rows.length
      ? 'Add at least one product.'
      : rows.some(r => r.badQty)
        ? 'Enter a whole-number quantity above 0 for every product.'
        : rows.some(r => r.badPrice)
          ? 'Enter prices as a number with at most 2 decimals.'
          : '',
    vendorId: vendor ? '' : 'Select the preferred vendor.',
    requiredBy: requiredBy && requiredBy >= istToday() ? '' : 'Pick today or a later date.',
  };
  const err = (k: keyof typeof local): string | undefined => (tried && local[k]) || (k === 'lines' ? Object.entries(server).find(([p]) => p.startsWith('lines'))?.[1] : server[k]) || undefined;

  const save = async (): Promise<RefillRequest | undefined> => {
    if (!vendor) return undefined;
    const body = {
      vendorId: vendor.id,
      requiredBy,
      priority,
      notes: notes.trim() || null,
      lines: rows.map(r => ({variantId: r.variantId, requestedQty: r.n, unitPrice: r.price === '' ? null : Number(r.price)})),
    };
    const reload = () => {
      if (edit) onStale?.();
      else if (draft)
        repo.request(draft.id).then(
          x => setDraft({id: x.id, version: x.version}),
          () => undefined,
        );
    };
    const r = await saveW.run(k => (draft ? repo.update(draft.id, draft.version, body, k) : repo.create({...body, destWarehouseId: warehouseId}, k)), {reload});
    if (r) setDraft({id: r.id, version: r.version});
    return r;
  };
  const finish = async (submit: boolean) => {
    setTried(true);
    if (Object.values(local).some(Boolean)) return;
    const saved = await save();
    if (!saved) return;
    if (!submit) {
      toast.success('Draft saved', saved.requestNo);
      onDone(saved);
      return;
    }
    const sent = await submitW.run(k => repo.submit(saved.id, k));
    if (!sent) return;
    toast.success('Refill request submitted', `${sent.requestNo} is waiting for approval`);
    onDone(sent);
  };

  return (
    <div className="min-w-0">
      {!allowed ? <p className="mb-4 rounded-xl bg-muted px-3.5 py-3 text-[0.82rem] text-ink-2">You can review the figures here. Raising a request needs the restock-request permission in this warehouse.</p> : null}
      <div className="grid gap-x-3 gap-y-5 sm:grid-cols-2">
        <Field label="Receiving warehouse">
          <input value={warehouse?.name ?? edit?.destination.name ?? '—'} readOnly className={cn(fieldCls, 'border-line bg-muted')} />
        </Field>
        <VendorPicker value={vendor} onChange={setVendor} variantId={ids[0]} error={err('vendorId')} />
        <Field label="Required by" error={err('requiredBy')}>
          <input type="date" value={requiredBy} min={istToday()} onChange={e => setRequiredBy(e.target.value)} className={cn(fieldCls, err('requiredBy') ? 'border-red' : 'border-line')} />
        </Field>
        <Field label="Priority" error={server.priority}>
          <span className="relative block">
            <select value={priority} onChange={e => setPriority(e.target.value as Priority)} className={cn(fieldCls, 'appearance-none border-line pr-9')}>
              {PRIORITIES.map(p => (
                <option key={p} value={p}>
                  {readable(p)}
                </option>
              ))}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
          </span>
        </Field>
      </div>

      <div className="mt-5 space-y-3">
        <p className="text-[0.76rem] font-semibold">Products</p>
        <ProductPicker warehouseId={warehouseId} onPick={p => setLines(ls => withLine(ls, p))} />
        {facts.status === 'error' && ids.length ? (
          <p className="rounded-lg bg-red-soft px-3 py-2 text-[0.8rem] text-red">
            Stock levels could not be loaded: {errorMessage(facts.error)}{' '}
            <button type="button" onClick={facts.retry} className="font-semibold underline">
              Try again
            </button>
          </p>
        ) : null}
        {rows.length ? (
          <div className="rounded-xl border border-line">
            <RTable head={['Product & SKU', 'Available', 'Minimum', 'Inbound', 'Suggested', 'Quantity', 'Unit price (₹, optional)', '']} minW={860}>
              {rows.map(r => (
                <tr key={r.variantId}>
                  <RTd>
                    <ProductCell name={r.label ?? (facts.status === 'loading' ? 'Loading…' : null)} sku={r.f?.sku ?? r.sku ?? null} />
                  </RTd>
                  <RTd className="tabular-nums">{nf(r.f?.available)}</RTd>
                  <RTd className="tabular-nums">{nf(r.f?.minimum)}</RTd>
                  <RTd className="tabular-nums">{nf(r.f?.inbound)}</RTd>
                  <RTd className="font-semibold tabular-nums">{nf(r.f?.suggestedQty)}</RTd>
                  <RTd>
                    <input
                      aria-label={`Quantity of ${r.label ?? 'product'}`}
                      value={r.qty}
                      inputMode="numeric"
                      placeholder="0"
                      onChange={e => patch(r.variantId, {qty: e.target.value.replace(/\D/g, '').slice(0, 7)})}
                      className={cn('h-10 w-24 rounded-lg border bg-surface px-2.5 text-[0.84rem] tabular-nums outline-none focus:border-brand', tried && r.badQty ? 'border-red' : 'border-line')}
                    />
                  </RTd>
                  <RTd>
                    <input
                      aria-label={`Unit price of ${r.label ?? 'product'}`}
                      value={r.price}
                      inputMode="decimal"
                      placeholder="Excl. GST"
                      onChange={e => patch(r.variantId, {price: e.target.value.replace(/[^\d.]/g, '')})}
                      className={cn('h-10 w-28 rounded-lg border bg-surface px-2.5 text-[0.84rem] tabular-nums outline-none focus:border-brand', tried && r.badPrice ? 'border-red' : 'border-line')}
                    />
                    {r.f?.lastPrice ? (
                      <button type="button" onClick={() => patch(r.variantId, {price: r.f?.lastPrice?.unitPrice ?? ''})} className="mt-1 block text-[0.7rem] text-brand hover:underline" title={`Use the last rate, from ${r.f.lastPrice.poNo}`}>
                        Last PO {rupees(r.f.lastPrice.unitPrice)}
                      </button>
                    ) : null}
                  </RTd>
                  <RTd>
                    <button type="button" aria-label={`Remove ${r.label ?? 'product'}`} onClick={() => setLines(ls => ls.filter(l => l.variantId !== r.variantId))} className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-red-soft hover:text-red">
                      <Trash2 size={15} />
                    </button>
                  </RTd>
                </tr>
              ))}
            </RTable>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-[0.84rem] text-ink-3">No product added yet. Search above, or pick one from the low-stock list.</p>
        )}
        {value !== null ? (
          <p className="text-right text-[0.84rem] text-ink-2">
            Estimated value excl. GST: <b className="text-ink">{rupees(value)}</b>
          </p>
        ) : null}
        {err('lines') ? <p className="rounded-lg bg-red-soft px-3 py-2 text-[0.82rem] text-red">{err('lines')}</p> : null}
      </div>

      <Field label="Manager note (optional)" error={server.notes} className="mt-5">
        <textarea value={notes} maxLength={500} onChange={e => setNotes(e.target.value)} className="min-h-20 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-[0.86rem] outline-none focus:border-brand" />
      </Field>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {onBack ? (
          <button type="button" onClick={onBack} className={plainBtn}>
            Back
          </button>
        ) : null}
        <span className="flex-1" />
        {allowed ? (
          <>
            <button type="button" disabled={busy} onClick={() => void finish(false)} className={plainBtn}>
              {saveW.busy ? 'Saving…' : 'Save draft'}
            </button>
            <button type="button" disabled={busy} onClick={() => void finish(true)} className={orangeBtn}>
              {submitW.busy ? 'Submitting…' : 'Submit for approval'}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Scrolling dialog used by the refill screens. */
export function RefillDialog({open, onClose, title, sub, children, wide}: {open: boolean; onClose: () => void; title: string; sub?: ReactNode; children: ReactNode; wide?: boolean}) {
  return (
    <Modal open={open} onClose={onClose} label={title} className={wide ? 'max-w-[980px]' : 'max-w-[560px]'}>
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-7">
        <div className="mb-5 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.35rem] leading-tight font-bold tracking-tight break-words sm:text-[1.6rem]">{title}</h2>
            {sub ? <p className="mt-1.5 text-[0.8rem] text-ink-2">{sub}</p> : null}
          </div>
          <button type="button" onClick={onClose} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-brand">
            <X size={14} /> Close
          </button>
        </div>
        {children}
      </div>
    </Modal>
  );
}

/** "Create refill request" for one low-stock row. */
export function RefillModal({row, onClose, onDone}: {row: Alert | null; onClose: () => void; onDone: (r: RefillRequest) => void}) {
  return (
    <RefillDialog wide open={!!row} onClose={onClose} title="Create Refill Request" sub="Once an admin approves the request, it becomes the vendor’s purchase order.">
      {row ? (
        <RefillForm key={rowKey(row)} warehouseId={row.warehouse.id} products={[{variantId: row.product.variantId, sku: row.product.sku, name: row.product.name}]} vendor={row.vendor} onBack={onClose} onDone={onDone} />
      ) : null}
    </RefillDialog>
  );
}

// ── request / PO detail ──

const STEPS = {PROCUREMENT: ['Request raised', 'Approval', 'PO issued', 'Inbound', 'Received'], TRANSFER: ['Request raised', 'Approval', 'Pick & dispatch', 'In transit', 'Received']} as const;
/** Steps finished so far (the next one is the current step). */
const DONE: Record<RequestStatus, number> = {DRAFT: 0, PENDING_APPROVAL: 1, APPROVED: 3, REJECTED: 1, CANCELLED: 0, IN_TRANSIT: 3, PARTIALLY_RECEIVED: 4, RECEIVED: 5, CLOSED: 5};

function RequestJourney({r}: {r: Pick<RefillRequest, 'type' | 'status'>}) {
  const stopped = r.status === 'REJECTED' || r.status === 'CANCELLED';
  const done = r.type === 'TRANSFER' && r.status === 'APPROVED' ? 2 : DONE[r.status];
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {STEPS[r.type].map((s, i) => {
        const ok = i < done;
        const now = i === done && !stopped;
        return (
          <li key={s} aria-current={now ? 'step' : undefined} className={cn('flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 sm:flex-col sm:text-center', now ? 'border-brand bg-orange-soft/50' : 'border-line')}>
            <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-[0.72rem] font-bold', ok ? 'bg-green-soft text-green' : now ? 'bg-brand text-white' : 'bg-muted text-ink-3')}>{ok ? <Check size={13} /> : i + 1}</span>
            <span className="min-w-0 text-[0.76rem] font-semibold">{i === 4 && r.status === 'CLOSED' ? 'Closed' : s}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function PoPdfButton({id, poNo}: {id: string; poNo: string}) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      saveFile(await repo.poPdf(id), `${poNo}.pdf`);
    } catch (e) {
      toast.error('Download failed', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <SmallBtn disabled={busy} onClick={() => void run()}>
      <FileDown size={13} /> {busy ? 'Preparing…' : 'PO PDF'}
    </SmallBtn>
  );
}

/** One request: journey, facts, lines and the maker's actions (submit, edit, cancel). Approval is done in the admin panel. */
function RequestDetail({id, onChanged}: {id: string; onChanged: () => void}) {
  const res = useLoad(signal => repo.request(id, {signal}), [id]);
  const allowed = useCan()(REQUEST_KEY);
  const submitW = useWrite();
  const cancelW = useWrite();
  const [cancelling, setCancelling] = useState(false);
  const [note, setNote] = useState('');
  const r = res.data;
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} className="border-0 shadow-none" />;
  if (!r) return <Skeleton className="h-72 w-full" />;

  const reload = () => {
    res.retry();
    onChanged();
  };
  // A state conflict says what is wrong ("Goods are already on the way…"): show it as it is.
  const onError = (e: unknown) => {
    if (!isApiError(e) || e.status !== 409) return false;
    toast.error('Not possible now', e.message);
    reload();
    return true;
  };
  const submit = async () => {
    if (await submitW.run(k => repo.submit(r.id, k), {success: 'Submitted for approval', onError, reload})) reload();
  };
  const cancel = async () => {
    if (!(await cancelW.run(k => repo.cancel(r.id, note.trim() || null, k), {success: 'Request cancelled', onError, reload}))) return;
    setCancelling(false);
    reload();
  };
  const procurement = r.type === 'PROCUREMENT';
  const facts: [string, ReactNode][] = [
    ['Status', <RequestTag key="status" r={r} />],
    ['Priority', <PriorityTag key="priority" p={r.priority} />],
    procurement ? ['Vendor', r.vendor?.name ?? '—'] : ['From warehouse', warehouseText(r.source)],
    ['Receiving warehouse', warehouseText(r.destination)],
    ['PO number', r.poNo ?? (procurement && (r.status === 'DRAFT' || r.status === 'PENDING_APPROVAL') ? 'Issued on approval' : '—')],
    [r.expectedAt ? 'Expected' : 'Required by', dayText(r.expectedAt ?? r.requiredBy)],
    ['Raised by', r.requestedBy?.name ?? '—'],
    ['Submitted', timeText(r.submittedAt)],
    ['Decided', timeText(r.decidedAt)],
    ['Plan month', monthText(r.periodMonth)],
  ];
  const texts = (
    [
      ['Note', r.notes],
      ['Decision note', r.decisionNote],
      ['Close reason', r.closeReason],
    ] as const
  ).filter(([, v]) => v);
  return (
    <div className="min-w-0 space-y-5">
      <RequestJourney r={r} />
      <dl className="grid gap-x-8 text-[0.84rem] sm:grid-cols-2">
        {facts.map(([k, v]) => (
          <div key={k} className="flex min-w-0 items-center justify-between gap-4 border-b border-line py-2.5">
            <dt className="shrink-0 text-ink-2">{k}</dt>
            <dd className="min-w-0 text-right font-semibold break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {texts.length ? (
        <div className="space-y-1 rounded-xl bg-muted px-3.5 py-3 text-[0.82rem] break-words">
          {texts.map(([k, v]) => (
            <p key={k}>
              <b>{k}:</b> {v}
            </p>
          ))}
        </div>
      ) : null}
      <RTable head={procurement ? ['Product & SKU', 'Requested', 'Approved', 'Received', 'Accepted', 'Rate', 'GST', 'Amount'] : ['Product & SKU', 'Requested', 'Approved', 'Dispatched', 'Received']} minW={procurement ? 780 : 620}>
        {r.lines.map(l => (
          <tr key={l.variantId}>
            <RTd>
              <ProductCell name={l.name} sku={l.sku} />
            </RTd>
            <RTd className="font-semibold tabular-nums">{nf(l.requestedQty)}</RTd>
            <RTd className="tabular-nums">{nf(l.approvedQty)}</RTd>
            {procurement ? null : <RTd className="tabular-nums">{nf(l.dispatchedQty)}</RTd>}
            <RTd className="tabular-nums">{nf(l.receivedQty)}</RTd>
            {procurement ? (
              <>
                <RTd className="tabular-nums">{nf(l.acceptedQty)}</RTd>
                <RTd className="tabular-nums">{rupees(l.unitPrice)}</RTd>
                <RTd>{l.gstRate === null ? '—' : `${Number(l.gstRate)}%`}</RTd>
                <RTd className="tabular-nums">{rupees(l.lineTotal)}</RTd>
              </>
            ) : null}
          </tr>
        ))}
      </RTable>
      {procurement ? (
        <p className="flex flex-wrap justify-end gap-x-6 gap-y-1 text-[0.84rem] text-ink-2">
          <span>
            Subtotal <b className="text-ink">{rupees(r.subtotal)}</b>
          </span>
          <span>
            GST <b className="text-ink">{rupees(r.taxTotal)}</b>
          </span>
          <span>
            Total <b className="text-ink">{rupees(r.total)}</b>
          </span>
        </p>
      ) : null}
      {r.status === 'PENDING_APPROVAL' ? <p className="rounded-xl bg-orange-soft px-3.5 py-3 text-[0.82rem]">Waiting for approval. An admin approves, rejects or sends it back in the FarmX Admin panel.</p> : null}

      {cancelling ? (
        <div className="space-y-3 rounded-xl border border-line p-3.5">
          <label className="block text-[0.8rem] font-semibold">
            Why are you cancelling {r.requestNo}? (optional)
            <input value={note} maxLength={500} onChange={e => setNote(e.target.value)} className={cn(fieldCls, 'mt-2 border-line font-normal')} />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setCancelling(false)} className={plainBtn}>
              Keep request
            </button>
            <button type="button" disabled={cancelW.busy} onClick={() => void cancel()} className={cn(plainBtn, 'text-red')}>
              {cancelW.busy ? 'Cancelling…' : 'Cancel request'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {r.poNo ? <PoPdfButton id={r.id} poNo={r.poNo} /> : null}
          {allowed && ['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(r.status) ? <SmallBtn onClick={() => setCancelling(true)}>Cancel request</SmallBtn> : null}
          {allowed && r.status === 'DRAFT' ? (
            <>
              <SmallBtn href={procurement ? `/in-stock/restock/request?edit=${r.id}` : `/transfer/create?edit=${r.id}`}>Edit draft</SmallBtn>
              <button type="button" disabled={submitW.busy} onClick={() => void submit()} className={orangeBtn}>
                {submitW.busy ? 'Submitting…' : 'Submit for approval'}
              </button>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function RequestDialog({row, onClose, onChanged}: {row: {id: string; requestNo?: string; poNo?: string | null} | null; onClose: () => void; onChanged: () => void}) {
  return (
    <RefillDialog wide open={!!row} onClose={onClose} title={row?.requestNo ?? 'Refill request'} sub={row?.poNo ? `Purchase order ${row.poNo}` : undefined}>
      {row ? <RequestDetail key={row.id} id={row.id} onChanged={onChanged} /> : null}
    </RefillDialog>
  );
}
