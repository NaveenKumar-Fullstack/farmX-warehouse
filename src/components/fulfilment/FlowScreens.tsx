'use client';
/** Shared live building blocks for the Order Fulfilment screens (lists, states, reason dialogs, order lookup). */
import {useRouter} from 'next/navigation';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Search} from 'lucide-react';
import {errorMessage, isForbidden, isNotAvailable} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import type {Page, PageMeta} from '@/api/types';
import {saveFile} from '@/api/download';
import type {FileResult} from '@/api/types';
import {useDashScope} from '@/components/dashboard/useDash';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {InvBtn} from '@/components/inventory/InvKit';
import {ComingSoon, Pager} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as repo, type Paging} from '@/repositories/fulfilment-flow.repository';
import {toast, useScope} from '@/store';
import {RANGE_IDS, type RangeId} from '@/lib/dateRange';
import {MiniSelect} from '@/components/refill/RefillKit';
import {useMe} from '@/store/shell';
import {FlowCard, flowHref, type FlowSlug} from './FlowKit';

/**
 * A server list. `mode: 'page'` keeps page/limit and shows numbered pages from meta.total;
 * `mode: 'cursor'` appends with Load more from meta.nextCursor. Filters go in `deps` (page resets to 1).
 */
export function useList<T, M extends PageMeta = PageMeta>(load: (p: Paging, signal: AbortSignal) => Promise<Page<T, M>>, deps: unknown[], mode: 'page' | 'cursor' = 'page') {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [more, setMore] = useState<{items: T[]; meta?: M; loading: boolean}>({items: [], loading: false});
  const key = JSON.stringify(deps);
  const last = useRef(key);
  if (last.current !== key) {
    last.current = key;
    if (page !== 1) setPage(1);
  }
  const s = useLoad(sig => load(mode === 'page' ? {page, limit} : {limit}, sig), [key, page, limit]);
  useEffect(() => setMore({items: [], loading: false}), [s.data]);
  const loadMore = async () => {
    const cursor = (more.meta ?? s.data?.meta)?.nextCursor;
    if (!cursor || more.loading) return;
    setMore(m => ({...m, loading: true}));
    try {
      const r = await load({cursor, limit}, new AbortController().signal);
      setMore(m => ({items: [...m.items, ...r.items], meta: r.meta, loading: false}));
    } catch (e) {
      setMore(m => ({...m, loading: false}));
      toast.error('Could not load more', errorMessage(e));
    }
  };
  const rows = s.data ? [...s.data.items, ...more.items] : undefined;
  const meta = more.meta ?? s.data?.meta;
  return {
    ...s,
    rows,
    meta,
    pager: (
      <Pager
        meta={meta}
        page={page}
        limit={limit}
        onPage={setPage}
        onLimit={n => {
          setLimit(n);
          setPage(1);
        }}
        onLoadMore={loadMore}
        loading={more.loading}
        rowsShown={rows?.length}
      />
    ),
  };
}

/** Table body states: loading row, error (role / not available / retry), empty row, or the rows. */
export function Rows<T>({s, cols, empty = 'Nothing here yet.', children}: {s: {status: string; rows?: T[]; error?: unknown; retry: () => void}; cols: number; empty?: string; children: (rows: T[]) => ReactNode}) {
  const cell = (c: ReactNode, cls = 'text-ink-3') => (
    <tr>
      <td colSpan={cols} className={cn('px-3 py-8 text-center text-[0.86rem]', cls)}>
        {c}
      </td>
    </tr>
  );
  if (s.status === 'error' && !s.rows) {
    if (isForbidden(s.error)) return cell('Not part of your role for this warehouse.');
    if (isNotAvailable(s.error)) return cell(<ComingSoon />);
    return cell(
      <span>
        {errorMessage(s.error)}{' '}
        <button type="button" onClick={s.retry} className="font-semibold text-brand hover:underline">
          Try again
        </button>
      </span>,
      'text-ink-2',
    );
  }
  if (!s.rows) return cell(<span className="inline-block h-4 w-40 animate-pulse rounded bg-muted" />);
  if (!s.rows.length) return cell(empty);
  return <>{children(s.rows)}</>;
}

/** KPI tile row (value or —). */
export function KpiRow({items, className}: {items: {label: string; value: ReactNode; hint?: ReactNode; tone?: 'red' | 'green' | 'orange'}[]; className?: string}) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 md:grid-cols-4', items.length > 4 && 'xl:grid-cols-6', className)}>
      {items.map(k => (
        <div key={k.label} className="min-w-0 rounded-[16px] border border-line bg-surface p-3.5 shadow-card">
          <p className="truncate text-[0.76rem] text-ink-2">{k.label}</p>
          <p className={cn('text-[1.35rem] leading-tight font-bold', k.tone === 'red' && 'text-red', k.tone === 'green' && 'text-green', k.tone === 'orange' && 'text-brand')}>{k.value}</p>
          {k.hint ? <p className="text-[0.68rem] text-ink-3">{k.hint}</p> : null}
        </div>
      ))}
    </div>
  );
}

/** Tab pills fed by server counts. */
export function CountTabs<K extends string>({tabs, value, onChange}: {tabs: readonly {key: K; label: string; count?: number | null}[]; value: K; onChange: (k: K) => void}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist">
      {tabs.map(t => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={cn('rounded-full border px-3 py-1.5 text-[0.76rem] font-semibold', value === t.key ? 'border-brand bg-orange-soft text-brand' : 'border-line bg-surface text-ink-2 hover:border-brand')}>
          {t.label}
          {typeof t.count === 'number' ? <span className="ml-1.5 text-ink-3">{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** Search box that commits on Enter / blur (server-side `q`). */
export function SearchBox({value, onChange, placeholder = 'Search', className}: {value: string; onChange: (v: string) => void; placeholder?: string; className?: string}) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <label className={cn('flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[0.8rem]', className)}>
      <Search size={14} className="text-ink-3" />
      <input value={v} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && onChange(v.trim())} onBlur={() => v.trim() !== value && onChange(v.trim())} placeholder={placeholder} className="min-w-0 flex-1 bg-transparent outline-none" maxLength={80} />
    </label>
  );
}

/**
 * One write that needs a reason (5..500 chars) and optional extra fields. `fields` render inside the form;
 * the page owns their state. `onSubmit(reason)` runs inside useWrite on the page side.
 */
export function ReasonDialog({open, title, sub, primary, busy, disabled, onClose, onSubmit, fieldErrors, children, min = 5, required = true, tone, placeholder}: {open: boolean; title: string; sub?: ReactNode; primary: string; busy: boolean; disabled?: boolean; onClose: () => void; onSubmit: (reason: string) => void; fieldErrors?: Record<string, string>; children?: ReactNode; min?: number; required?: boolean; tone?: 'brand' | 'red'; placeholder?: string}) {
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (open) setReason('');
  }, [open]);
  const err = fieldErrors && (fieldErrors.reason ?? fieldErrors.note ?? Object.values(fieldErrors)[0]);
  const short = required ? reason.trim().length < min : reason.trim().length > 0 && reason.trim().length < min;
  return (
    <FieldModal open={open} title={title} sub={sub} primary={primary} onPrimary={() => onSubmit(reason.trim())} onClose={onClose} busy={busy} disabled={short || disabled} error={err} tone={tone}>
      {children}
      <FlowField label={required ? 'Reason' : 'Note (optional)'} required={required}>
        <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={500} placeholder={placeholder ?? `At least ${min} characters`} className={cn(fieldCls, 'min-h-20 py-2')} />
      </FlowField>
    </FieldModal>
  );
}

/** When a screen needs `?order=`: search orders by number / customer and open one. */
export function OrderLookup({slug, title = 'Choose an order', held}: {slug: FlowSlug; title?: string; held?: boolean}) {
  const router = useRouter();
  const {warehouseId} = useDashScope();
  const [q, setQ] = useState('');
  const list = useList((p, sig) => repo.orders({q: q || undefined, warehouseId, held}, {...p, limit: 8}, sig), [q, warehouseId, held]);
  return (
    <FlowCard title={title} action={<SearchBox value={q} onChange={setQ} placeholder="Order no, customer or PIN" className="w-[260px]" />}>
      <ul className="divide-y divide-line">
        {list.status === 'error' && !list.rows ? <li className="py-4 text-center text-[0.84rem] text-ink-2">{errorMessage(list.error)}</li> : null}
        {!list.rows && list.status !== 'error' ? <li className="h-10 animate-pulse rounded bg-muted" /> : null}
        {list.rows?.length === 0 ? <li className="py-4 text-center text-[0.84rem] text-ink-3">No matching orders.</li> : null}
        {list.rows?.map(o => (
          <li key={o.orderId}>
            <button type="button" onClick={() => router.push(flowHref(slug, o.orderId))} className="flex w-full items-center gap-3 py-2.5 text-left text-[0.84rem] hover:text-brand">
              <span className="font-bold">{o.orderNo}</span>
              <span className="flex-1 truncate text-ink-2">{o.customer.farmName ?? o.customer.name ?? '—'}</span>
              <span className="text-[0.74rem] text-ink-3">{o.pinCode ?? '—'}</span>
            </button>
          </li>
        ))}
      </ul>
    </FlowCard>
  );
}

/** CSV / file button: downloads a FileResult loader with a busy state. */
export function FileButton({load, children, fallbackName}: {load: () => Promise<FileResult>; children: ReactNode; fallbackName: string}) {
  const [busy, setBusy] = useState(false);
  return (
    <InvBtn
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          saveFile(await load(), fallbackName);
        } catch (e) {
          toast.error('Download failed', errorMessage(e));
        } finally {
          setBusy(false);
        }
      }}>
      {busy ? 'Preparing…' : children}
    </InvBtn>
  );
}

/** Label / value grid used in drawers. */
export function Facts({rows, className}: {rows: [string, ReactNode][]; className?: string}) {
  return (
    <dl className={cn('grid grid-cols-2 gap-x-4 gap-y-2.5 text-[0.82rem]', className)}>
      {rows.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-[0.7rem] text-ink-3">{k}</dt>
          <dd className="truncate font-semibold">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

const RANGE_LABEL: Record<RangeId, string> = {today: 'Today', week: 'This week', month: 'This month', 'last-month': 'Last month'};
/** The shared dashboard date range (persisted scope), shown in a page header. */
export function RangeSelect({className}: {className?: string}) {
  const range = useScope(s => s.range);
  const setRange = useScope(s => s.setRange);
  return <MiniSelect label="Date range" value={RANGE_LABEL[range]} options={RANGE_IDS.map(r => RANGE_LABEL[r])} onChange={v => setRange(RANGE_IDS.find(r => RANGE_LABEL[r] === v) ?? 'today')} className={cn('w-[120px]', className)} />;
}

/**
 * Keys the backend checks GLOBALLY (fulfilment.reallocate, compliance.review). /me folds global
 * grants into every warehouse's list and has no global flag (backend gap), so the closest proxy is:
 * held at every warehouse the user can see, and the user can see all warehouses. The server still
 * answers 403 for a scoped-only grant; this just keeps the button from showing.
 */
export function useCanGlobal() {
  const me = useMe();
  return (key: string) => !!me && me.canSeeAll && me.warehouses.length > 0 && me.warehouses.every(w => w.permissions.includes(key));
}
