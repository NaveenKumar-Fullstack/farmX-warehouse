'use client';
import {useState, type ReactNode} from 'react';
import {useSearchParams} from 'next/navigation';
import {RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {stepHref, type FlowConfig} from '@/components/flow/GuidedFlowKit';
import {useDashScope} from '@/components/dashboard/useDash';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useKeyset} from '@/api/useKeyset';
import {FieldModal, fieldCls, FlowField} from '@/components/gate/FieldModal';
import {useLoad} from '@/api/useOp';
import {isApiError} from '@/api/errors';
import {cn} from '@/lib/hooks';
import {returnsRepository as repo, type AuditEntry, type ReturnDetail, type ReturnFilter, type ReturnStatus, type ReturnSummary} from '@/repositories/returns.repository';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

/** Shared config + pieces of the "Returns & Reverse Logistics" guided screens (W17 returns, W14.10 RTV). */

export const RETURNS_FLOW: FlowConfig = {
  module: 'Returns & Reverse Logistics',
  num: '08',
  base: '/returns',
  steps: [
    {slug: '', label: 'Return Requests', code: 'W8.01'},
    {slug: 'pickup', label: 'RTO & Reverse Pickup', code: 'W8.02'},
    {slug: 'receiving', label: 'Return Receiving', code: 'W8.03'},
    {slug: 'qc', label: 'Return QC', code: 'W8.04'},
    {slug: 'disposition', label: 'Return Disposition', code: 'W8.05'},
    {slug: 'refund', label: 'Refund / Credit Note Status', code: 'W8.06'},
    {slug: 'vendor', label: 'Return to Vendor', code: 'W8.07'},
  ],
  prevOut: {label: 'Dispatch & Delivery', href: '/dispatch'},
  nextOut: {label: 'Vendor Stock', href: '/vendors/stock'},
};
export const returnsHref = (slug: string, id?: string) => stepHref(RETURNS_FLOW, slug, id ? `id=${encodeURIComponent(id)}` : undefined);

/** Permission keys (per warehouse from /me). */
export const RK = {
  view: 'returns.view',
  manage: 'returns.manage',
  receive: 'inventory.receive',
  restock: 'quality.hold_release',
  hold: 'quality.hold_create',
  rtvView: 'quality.view',
  rtvManage: 'receiving.debit_note_manage',
  stockView: 'inventory.view',
} as const;

export function useRtScope() {
  const s = useDashScope();
  return {...s, can: useCan()};
}

/** The reverse journey shown on the overview and pickup timeline. */
export const JOURNEY = ['Requested', 'Pickup scheduled', 'Picked up', 'Received', 'Inspected', 'Closed'];
const STEP_OF: Record<ReturnStatus, number> = {
  EXPECTED: 1,
  PICKUP_SCHEDULED: 2,
  PICKED_UP: 3,
  RECEIVED: 4,
  INSPECTED: 5,
  CLOSED: 6,
  CANCELLED: 0,
};
export const stepOf = (s: ReturnStatus) => STEP_OF[s];

export const paise = (p: number | null | undefined) => (p === null || p === undefined ? '—' : `₹${(p / 100).toLocaleString('en-IN', {maximumFractionDigits: 2})}`);
export const rupees = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : `₹${Number(v).toLocaleString('en-IN', {maximumFractionDigits: 2})}`);
export const nf = (n: number | null | undefined, digits = 0) => (n === null || n === undefined ? '—' : n.toLocaleString('en-IN', {maximumFractionDigits: digits}));
export const humanize = (s: string | null | undefined) => (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : '—');
export const dateText = (iso: string | null | undefined, time = false) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        ...(time ? {hour: '2-digit', minute: '2-digit'} : {}),
      })
    : '—';
export const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

const TONE: Record<string, StatusTone> = {
  EXPECTED: 'orange',
  PICKUP_SCHEDULED: 'amber',
  PICKED_UP: 'blue',
  RECEIVED: 'sky',
  INSPECTED: 'purple',
  CLOSED: 'green',
  CANCELLED: 'grey',
  DRAFT: 'orange',
  APPROVED: 'blue',
  DISPATCHED: 'sky',
  INTACT: 'green',
  OPENED: 'amber',
  PACKAGING_DAMAGED: 'amber',
  DAMAGED: 'red',
  RESELLABLE: 'green',
  EXPIRED: 'red',
  NOT_ELIGIBLE: 'grey',
  RESTOCK: 'green',
  HOLD: 'amber',
  RTV: 'blue',
  DISPOSAL: 'red',
  OVERDUE: 'red',
  DUE_TODAY: 'orange',
  DUE_SOON: 'amber',
};
export const StatusTag = ({s, label}: {s: string | null | undefined; label?: string | null}) => (s ? <Tag tone={TONE[s] ?? 'grey'}>{label || humanize(s)}</Tag> : <span className="text-ink-3">—</span>);

/** Next screen for a return in a given state. */
export const nextStep = (s: ReturnStatus) => (s === 'EXPECTED' || s === 'PICKUP_SCHEDULED' ? 'pickup' : s === 'PICKED_UP' ? 'receiving' : s === 'RECEIVED' ? 'qc' : s === 'INSPECTED' ? 'disposition' : 'refund');

export function Empty({children}: {children: ReactNode}) {
  return <p className="py-6 text-center text-[0.84rem] text-ink-2">{children}</p>;
}
export function Note({children, tone = 'muted'}: {children: ReactNode; tone?: 'muted' | 'orange' | 'red' | 'green'}) {
  const cls = {
    muted: 'bg-muted text-ink-2',
    orange: 'bg-orange-soft text-brand',
    red: 'bg-red-soft text-red',
    green: 'bg-green-soft text-green',
  }[tone];
  return <p className={cn('rounded-lg px-3 py-2 text-[0.78rem]', cls)}>{children}</p>;
}

/** Keyset list of returns for a filter (server-side status / type / search). */
export const useReturns = (f: ReturnFilter) => useKeyset((c, sig) => repo.list(f, c, 20, {signal: sig}), [f]);
export type ReturnList = ReturnType<typeof useReturns>;

/** Loading / error / empty states + Load more around a keyset list. */
export function ListState<T>({
  list,
  empty,
  children,
}: {
  list: {
    status: string;
    error?: unknown;
    items: T[];
    next: string | null;
    loadMore: () => unknown;
    retry: () => void;
  };
  empty: ReactNode;
  children: ReactNode;
}) {
  if (list.status === 'error' && list.items.length === 0) return <ApiErrorState error={list.error} onRetry={list.retry} />;
  if (list.status === 'loading' && list.items.length === 0) return <PageSkeleton />;
  if (list.items.length === 0) return <Empty>{empty}</Empty>;
  return (
    <>
      {children}
      <Pager meta={list.next ? {nextCursor: list.next} : undefined} page={1} limit={20} onLoadMore={() => void list.loadMore()} loading={list.status === 'loading'} />
    </>
  );
}

/** Selected return id: `?id=` when it is in the list, else the first row. */
export function useSelected(items: ReturnSummary[]) {
  const want = useSearchParams().get('id');
  const [sel, setSel] = useState<string | null>(null);
  const id = sel ?? (want && items.some(r => r.id === want) ? want : (items[0]?.id ?? want ?? null));
  return [id, setSel] as const;
}
export const useReturn = (id: string | null) => useLoad(sig => (id ? repo.get(id, {signal: sig}) : Promise.resolve(null)), [id]);

/** Return chooser (native select over the loaded rows). */
export function ReturnPicker({list, value, onChange}: {list: ReturnSummary[]; value: string | null; onChange: (id: string) => void}) {
  return (
    <select value={value ?? ''} onChange={e => onChange(e.target.value)} aria-label="Return" className="h-9 w-[340px] max-w-full rounded-lg border border-line bg-surface px-2 text-[0.8rem]">
      {list.map(r => (
        <option key={r.id} value={r.id}>
          {r.returnNo} · {r.productSummary ?? r.shipmentNo} · {r.statusLabel}
        </option>
      ))}
    </select>
  );
}

/** Return summary tiles for the case being worked on. */
export function CaseSummary({r}: {r: ReturnDetail}) {
  const tiles: [string, ReactNode][] = [
    ['Order return', r.orderReturnNo ?? (r.type === 'RTO' ? 'RTO (failed delivery)' : '—')],
    ['Shipment', r.shipmentNo],
    ['Units', `${nf(r.receivedUnits)} received / ${nf(r.lines.reduce((n, l) => n + l.qty, 0))} approved`],
    ['Pickup', r.pickup.date ? `${r.pickup.date}${r.pickup.attempts ? ` · attempt ${r.pickup.attempts}` : ''}` : '—'],
    ['RT receipt', r.receiptNo ?? '—'],
    ['Status', <StatusTag key="s" s={r.status} label={r.statusLabel} />],
  ];
  return (
    <div className="grid gap-3 md:grid-cols-[260px_1fr]">
      <div className="rounded-xl border border-line bg-surface p-3 shadow-card">
        <p className="text-[0.95rem] font-bold">{r.returnNo}</p>
        <p className="mt-1 text-[0.74rem] text-ink-2">
          {r.type === 'RTO' ? 'RTO' : 'Customer return'}
          {r.biological ? ' · cold chain' : ''}
        </p>
        <ul className="mt-2 space-y-0.5 text-[0.74rem]">
          {r.lines.map(l => (
            <li key={l.orderLineNo}>
              <b>{l.name ?? l.sku ?? 'Product'}</b> <span className="text-ink-3">{l.sku}</span> · {l.qty} approved
            </li>
          ))}
        </ul>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map(([k, v]) => (
          <div key={k} className="min-w-0 rounded-xl border border-line bg-surface px-3 py-2.5 shadow-card">
            <p className="text-[0.7rem] text-ink-2">{k}</p>
            <div className="mt-0.5 truncate text-[0.84rem] font-bold">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Loads the selected return and renders its states. */
export function WithReturn({id, children}: {id: string | null; children: (r: ReturnDetail, reload: () => void) => ReactNode}) {
  const res = useReturn(id);
  if (!id) return null;
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  return <>{children(res.data, res.retry)}</>;
}

/** Audit trail of a return or RTV (newest first). */
export function History({rows}: {rows: AuditEntry[] | undefined}) {
  if (!rows?.length) return <Empty>No history yet.</Empty>;
  return (
    <ol className="space-y-2 text-[0.78rem]">
      {rows.map(h => (
        <li key={h.id} className="flex gap-3 border-b border-line pb-2">
          <span className="w-36 shrink-0 text-ink-3">{dateText(h.createdAt, true)}</span>
          <span>
            <b>{humanize(h.action.split('.').pop())}</b>
            {h.reason ? <span className="text-ink-2"> · {h.reason}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Return requests register (W8.01): C51 product, reason, value. */
export function ReturnRegister({list}: {list: ReturnList}) {
  return (
    <ListState list={list} empty="No returns match these filters.">
      <RTable head={['Return', 'Order / shipment', 'Product', 'Reason', 'Value', 'Units', 'Status', 'Action']} minW={980}>
        {list.items.map(r => (
          <tr key={r.id}>
            <RTd className="font-semibold whitespace-nowrap">
              {r.returnNo}
              <p className="text-[0.66rem] font-normal text-ink-3">
                {r.type === 'RTO' ? 'RTO' : 'Customer return'} · {dateText(r.createdAt)}
              </p>
            </RTd>
            <RTd className="whitespace-nowrap">
              {r.orderReturnNo ?? '—'}
              <p className="text-[0.66rem] text-ink-3">{r.shipmentNo}</p>
            </RTd>
            <RTd>{r.productSummary ?? '—'}</RTd>
            <RTd className="max-w-[200px]">{r.reason ? humanize(r.reason) : '—'}</RTd>
            <RTd className="whitespace-nowrap">{paise(r.valuePaise)}</RTd>
            <RTd>
              {nf(r.receivedUnits)} / {nf(r.units)}
            </RTd>
            <RTd>
              <StatusTag s={r.status} label={r.statusLabel} />
            </RTd>
            <RTd>
              <SmallBtn href={returnsHref(nextStep(r.status), r.id)} arrow>
                Open
              </SmallBtn>
            </RTd>
          </tr>
        ))}
      </RTable>
    </ListState>
  );
}

/** Server-side tabs. */
export function Tabs<S extends string>({tabs, value, onChange}: {tabs: readonly {key: S; label: string}[]; value: S; onChange: (s: S) => void}) {
  return (
    <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">
      {tabs.map(t => (
        <button
          key={t.key || 'all'}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={cn('rounded-lg border px-3 py-1.5 text-[0.76rem] font-semibold', value === t.key ? 'border-brand bg-orange-soft text-brand' : 'border-line bg-surface text-ink-2 hover:border-brand')}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const inputCls = 'h-9 rounded-lg border border-line bg-surface px-2 text-[0.8rem] outline-none focus:border-brand';
export const FieldError = ({msg}: {msg?: string}) => (msg ? <p className="mt-1 text-[0.72rem] text-red">{msg}</p> : null);

/** Field error by name from a 422 (keys may be `body.x` / `body.lines.0.x`). */
export const fe = (errs: Record<string, string>, name: string) => Object.entries(errs).find(([k]) => k === name || k.endsWith(`.${name}`))?.[1];
/** All field errors of a 422, for forms with repeated rows. */
export function FieldErrors({errs}: {errs: Record<string, string>}) {
  const list = Object.entries(errs);
  if (!list.length) return null;
  return (
    <ul className="mt-3 space-y-0.5 rounded-lg bg-red-soft px-3 py-2 text-[0.74rem] text-red">
      {list.map(([k, v]) => (
        <li key={k}>
          <b>{k.replace(/^body\./, '')}</b>: {v}
        </li>
      ))}
    </ul>
  );
}

/** Reason dialog (5–500 chars, the backend REASON rule). */
export function ReasonModal({
  open,
  title,
  sub,
  primary,
  busy,
  error,
  tone = 'brand',
  onSubmit,
  onClose,
}: {
  open: boolean;
  title: string;
  sub?: ReactNode;
  primary: string;
  busy: boolean;
  error?: string;
  tone?: 'brand' | 'red';
  onSubmit: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const ok = reason.trim().length >= 5;
  return (
    <FieldModal open={open} title={title} sub={sub} primary={primary} tone={tone} busy={busy} error={error} disabled={!ok} onPrimary={() => onSubmit(reason.trim())} onClose={onClose}>
      <FlowField label="Reason (at least 5 characters)" required>
        <textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={500} rows={3} className={cn(fieldCls, 'py-2')} />
      </FlowField>
    </FieldModal>
  );
}

/** A business 409 (any reason except VERSION_CONFLICT) is shown in place instead of the generic reload toast. */
export const business409 = (show: (msg: string) => void) => (e: unknown) => {
  if (!isApiError(e) || e.status !== 409) return false;
  const reason = (e.details as {reason?: string} | undefined)?.reason;
  if (!reason || reason === 'VERSION_CONFLICT') return false;
  show(e.message);
  return true;
};
