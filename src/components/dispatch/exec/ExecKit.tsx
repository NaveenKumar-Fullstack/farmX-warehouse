'use client';
/** Shared pieces of the dispatch execution screens: pickers, cards, dates, tones and file buttons. */
import Link from 'next/link';
import {useEffect, useState, type ReactNode} from 'react';
import {ArrowRight, Loader2, Truck} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage, isApiError} from '@/api/errors';
import type {FileResult} from '@/api/types';
import {useDashScope} from '@/components/dashboard/useDash';
import {CountTabs, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {PTag} from '@/components/pickpack/PickKit';
import {cn} from '@/lib/hooks';
import {dispatchDocsRepository, type BoardTab} from '@/repositories/dispatch-docs.repository';
import {dispatchExecRepository, type TripStatus} from '@/repositories/dispatch-exec.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

// ── text ──
export const words = (code: string | null | undefined) => (code ? code.replaceAll('_', ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase()) : '—');
export const dt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '—');
export const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'}) : '—');
export const clock = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'}) : '—');
export const num = (n: number | null | undefined, unit = '') => (n === null || n === undefined ? '—' : `${n.toLocaleString('en-IN', {maximumFractionDigits: 1})}${unit}`);
export const kg = (n: number | null | undefined) => num(n, ' kg');
/** Rupees from a decimal string / number. */
export const rupees = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) return '—';
  return `₹${Number(v).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;
};
/** "2 h 15 min" between now and a time; null when it is past. */
export const until = (iso: string | null | undefined) => {
  if (!iso) return null;
  const m = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
  if (m < 0) return null;
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};

export const TRIP_TONE: Record<string, StatusTone> = {PLANNED: 'blue', LOADING: 'amber', DEPARTED: 'orange', COMPLETED: 'green', CANCELLED: 'grey'};
export const SHIP_TONE: Record<string, StatusTone> = {DISPATCHED: 'orange', OUT_FOR_DELIVERY: 'amber', DELIVERED: 'green', FULFILLED: 'green', DELIVERY_FAILED: 'red', CANCELLED: 'grey', RETURNED_TO_WAREHOUSE: 'grey'};

/**
 * useWrite `onError` for business refusals: a 409 / 423 / 410 of these routes explains what is
 * missing (not a concurrent edit), so its own message is shown and the screen re-reads.
 */
export const refusal = (title: string, reload?: () => void) => (e: unknown) => {
  if (!isApiError(e) || ![409, 410, 412, 423].includes(e.status)) return false;
  toast.error(title, errorMessage(e));
  reload?.();
  return true;
};
export const reasonOf = (e: unknown) => (isApiError(e) ? ((e.details as {reason?: string} | undefined)?.reason ?? null) : null);

// ── layout ──
export const ECard = ({children, className}: {children: ReactNode; className?: string}) => <section className={cn('min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5', className)}>{children}</section>;

export function ETitle({icon, children, note, action}: {icon?: ReactNode; children: ReactNode; note?: ReactNode; action?: ReactNode}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {icon ? <span className="shrink-0 text-brand">{icon}</span> : null}
      <h2 className="min-w-0 flex-1 text-[1rem] leading-snug font-bold">
        {children} {note ? <span className="text-[0.84rem] font-normal text-ink-2">{note}</span> : null}
      </h2>
      {action}
    </div>
  );
}

/** Label / value row that keeps long values inside the card. */
export const EKV = ({k, v}: {k: ReactNode; v: ReactNode}) => (
  <div className="flex items-start justify-between gap-4 py-1.5 text-[0.84rem]">
    <span className="shrink-0 text-ink-2">{k}</span>
    <span className="min-w-0 text-right font-semibold break-words">{v ?? '—'}</span>
  </div>
);

export const Notice = ({tone = 'orange', children}: {tone?: 'orange' | 'red' | 'green' | 'grey'; children: ReactNode}) => (
  <div className={cn('rounded-xl border px-3.5 py-3 text-[0.84rem]', tone === 'orange' && 'border-brand/25 bg-orange-soft text-ink', tone === 'red' && 'border-red/25 bg-red-soft text-red', tone === 'green' && 'border-green/30 bg-green-soft text-[#128a5c]', tone === 'grey' && 'border-line bg-muted/50 text-ink-2')}>{children}</div>
);

/** Downloads a file loader with a busy state; the backend message is shown when it refuses. */
export function DocButton({load, name, children, className, disabled, title}: {load: () => Promise<FileResult>; name: string; children: ReactNode; className?: string; disabled?: boolean; title?: string}) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      title={title}
      disabled={busy || disabled}
      className={className}
      onClick={async () => {
        setBusy(true);
        try {
          saveFile(await load(), name);
        } catch (e) {
          toast.error('Document not available', errorMessage(e));
        } finally {
          setBusy(false);
        }
      }}>
      {busy ? <Loader2 size={15} className="animate-spin" /> : children}
    </button>
  );
}

/** Re-renders the caller every `ms` by changing the returned number (polling dependency); pauses in a hidden tab. */
export function usePoll(ms: number, on = true) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => {
      if (!document.hidden) setN(x => x + 1);
    }, ms);
    return () => clearInterval(t);
  }, [ms, on]);
  return n;
}

// ── pickers ──
const TRIP_TABS: {key: TripStatus; label: string}[] = [
  {key: 'PLANNED', label: 'Planned'},
  {key: 'LOADING', label: 'Loading'},
  {key: 'DEPARTED', label: 'On the road'},
  {key: 'COMPLETED', label: 'Completed'},
];
const th = 'px-3 py-3 text-left font-semibold whitespace-nowrap';

/** Real trips of the selected warehouse; a row opens `href(trip id)`. */
export function TripPicker({href, start = 'PLANNED', title = 'Choose a trip', sub}: {href: (id: string) => string; start?: TripStatus; title?: string; sub?: string}) {
  const {warehouseId} = useDashScope();
  const [tab, setTab] = useState<TripStatus>(start);
  const [q, setQ] = useState('');
  const list = useList((p, sig) => dispatchExecRepository.trips({warehouseId, status: tab, q}, p, sig), [warehouseId, tab, q]);
  return (
    <ECard>
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">
          <Truck size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.05rem] font-bold">{title}</h2>
          <p className="text-[0.84rem] text-ink-2">{sub ?? 'Open a trip to continue.'}</p>
        </div>
        <SearchBox value={q} onChange={v => setQ(v.slice(0, 20))} placeholder="Trip number" className="w-full sm:w-[220px]" />
      </div>
      <div className="mt-4">
        <CountTabs tabs={TRIP_TABS} value={tab} onChange={setTab} />
      </div>
      <div className="mt-4 overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[820px] text-[0.84rem]">
          <thead className="bg-muted/50 text-[0.7rem] tracking-wide text-ink-2 uppercase">
            <tr>
              {['Trip', 'Vehicle', 'Driver', 'Route', 'Shipments', 'Planned departure', 'Status', ''].map(h => (
                <th key={h} className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Rows s={list} cols={8} empty="No trips in this stage.">
              {rows =>
                rows.map(t => (
                  <tr key={t.id} className="border-t border-line">
                    <td className="px-3 py-3 font-bold whitespace-nowrap">{t.tripNo}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{t.vehicle?.regNo ?? '—'}</td>
                    <td className="max-w-[160px] truncate px-3 py-3" title={t.driver?.name}>
                      {t.driver?.name ?? '—'}
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-3" title={t.route?.name ?? t.to ?? undefined}>
                      {t.route?.name ?? t.to ?? '—'}
                    </td>
                    <td className="px-3 py-3">{num(t.shipments)}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-ink-2">{dt(t.plannedDepartAt)}</td>
                    <td className="px-3 py-3">
                      <PTag tone={TRIP_TONE[t.status] ?? 'grey'}>{t.status === 'DEPARTED' ? 'On the road' : words(t.status)}</PTag>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Link href={href(t.id)} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                        Open <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))
              }
            </Rows>
          </tbody>
        </table>
      </div>
      {list.pager}
    </ECard>
  );
}

const BOARD_TABS: {key: BoardTab; label: string}[] = [
  {key: 'ready', label: 'Ready to dispatch'},
  {key: 'assigned', label: 'Assigned'},
  {key: 'in_transit', label: 'In transit'},
  {key: 'completed', label: 'Delivered'},
];

/** Real shipments of the dispatch board; a row opens `href(shipment id)`. */
export function ShipmentPicker({href, start = 'ready', title = 'Choose a shipment', sub}: {href: (id: string) => string; start?: BoardTab; title?: string; sub?: string}) {
  const {warehouseId} = useDashScope();
  const [tab, setTab] = useState<BoardTab>(start);
  const [q, setQ] = useState('');
  const list = useList((p, sig) => dispatchDocsRepository.board({tab, warehouseId, q}, p, sig), [tab, warehouseId, q]);
  return (
    <ECard>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.05rem] font-bold">{title}</h2>
          <p className="text-[0.84rem] text-ink-2">{sub ?? 'Open a shipment to continue.'}</p>
        </div>
        <SearchBox value={q} onChange={v => setQ(v.slice(0, 60))} placeholder="Shipment, order or customer" className="w-full sm:w-[260px]" />
      </div>
      <div className="mt-4">
        <CountTabs tabs={BOARD_TABS} value={tab} onChange={setTab} />
      </div>
      <div className="mt-4 overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[860px] text-[0.84rem]">
          <thead className="bg-muted/50 text-[0.7rem] tracking-wide text-ink-2 uppercase">
            <tr>
              {['Shipment', 'Order', 'Customer', 'Destination', 'Invoice', 'E-way bill', 'Trip', 'Status', ''].map(h => (
                <th key={h} className={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Rows s={list} cols={9} empty="No shipments in this stage.">
              {rows =>
                rows.map(r => (
                  <tr key={`${r.shipmentId}${r.trip?.id ?? ''}`} className="border-t border-line">
                    <td className="px-3 py-3 font-bold whitespace-nowrap">{r.shipmentNo}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{r.orderNo ?? '—'}</td>
                    <td className="max-w-[160px] truncate px-3 py-3" title={r.customer ?? undefined}>
                      {r.customer ?? '—'}
                    </td>
                    <td className="max-w-[150px] truncate px-3 py-3 text-ink-2">{[r.destination?.district, r.destination?.pinCode].filter(Boolean).join(' · ') || '—'}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{r.invoiceNo ?? '—'}</td>
                    <td className="px-3 py-3">{!r.ewayBill ? '—' : !r.ewayBill.required ? <span className="text-ink-3">Not needed</span> : <PTag tone={r.ewayBill.entered ? 'green' : 'red'}>{r.ewayBill.entered ? 'Entered' : 'Missing'}</PTag>}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{r.trip?.tripNo ?? '—'}</td>
                    <td className="px-3 py-3">
                      <PTag tone={SHIP_TONE[r.status] ?? 'blue'}>{words(r.status)}</PTag>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Link href={href(r.shipmentId)} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                        Open <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))
              }
            </Rows>
          </tbody>
        </table>
      </div>
      {list.pager}
    </ECard>
  );
}
