'use client';
/** Pieces shared by the dispatch planning screens (dashboard, ready, assign, logistics, schedule, route, failed). */
import {useState, type ReactNode} from 'react';
import {Search, Smartphone, Snowflake, ThumbsDown, ThumbsUp, TriangleAlert} from 'lucide-react';
import {isApiError} from '@/api/errors';
import {label, nf} from '@/components/dashboard/useDash';
import {PTag} from '@/components/pickpack/PickKit';
import {cn} from '@/lib/hooks';
import type {TripRow, TripStatus} from '@/repositories/dispatch-ops.repository';
import {toast, useScope} from '@/store';
import type {StatusTone} from '@/types';

/** Selected warehouse; undefined = All warehouses. */
export function useWh(): string | undefined {
  const w = useScope(s => s.warehouse);
  return w && w !== 'all' ? w : undefined;
}

// ── Dates (IST) ──
const IST = 'Asia/Kolkata';
export const dt = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-IN', {timeZone: IST, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—');
export const windowText = (from: string | null | undefined, to: string | null | undefined) => {
  if (!from) return '—';
  if (!to) return dt(from);
  const day = (s: string) => new Date(s).toLocaleDateString('en-CA', {timeZone: IST});
  return `${dt(from)} – ${day(from) === day(to) ? new Date(to).toLocaleTimeString('en-IN', {timeZone: IST, hour: '2-digit', minute: '2-digit'}) : dt(to)}`;
};
/** `datetime-local` value ↔ ISO, both read as IST. */
export const fromLocal = (v: string) => (v ? `${v.slice(0, 16)}:00+05:30` : undefined);
export const toLocal = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('sv-SE', {timeZone: IST}).slice(0, 16).replace(' ', 'T') : '');
export const kg = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${nf(n, 1)} kg`);

/** 409 / 422 of a dispatch write: the backend's own words (driver busy, over capacity …), not a generic conflict. */
export const refused = (title: string, reload?: () => void) => (e: unknown) => {
  if (!isApiError(e) || e.outcomeUnknown || (e.status !== 409 && e.status !== 422)) return false;
  const issues = e.issues.map(i => i.message).filter(Boolean);
  toast.error(title, issues.length ? issues.join(' · ') : e.message);
  if (e.status === 409) reload?.();
  return true;
};

// ── Tags ──
const TRIP_TONE: Record<TripStatus, StatusTone> = {PLANNED: 'orange', LOADING: 'amber', DEPARTED: 'blue', COMPLETED: 'green', CANCELLED: 'grey'};
export const TripTag = ({status}: {status: TripStatus}) => <PTag tone={TRIP_TONE[status]}>{status === 'DEPARTED' ? 'In transit' : label(status)}</PTag>;

const SHIP_TONE: Record<string, StatusTone> = {DELIVERY_FAILED: 'red', CANCELLED: 'red', DELIVERED: 'green', FULFILLED: 'green', READY_TO_DISPATCH: 'green', RETURNED_TO_WAREHOUSE: 'amber', DISPATCHED: 'blue', OUT_FOR_DELIVERY: 'blue'};
export const ShipTag = ({status}: {status: string}) => <PTag tone={SHIP_TONE[status] ?? 'grey'}>{label(status)}</PTag>;
export const ColdTag = () => (
  <PTag tone="sky">
    <Snowflake size={11} /> Cold
  </PTag>
);

/** The driver's accept / decline from the driver app. `app` false = this driver has no app login. */
export function DriverAnswer({trip, app, detail}: {trip: Pick<TripRow, 'driver' | 'driverResponse' | 'driverResponseAt' | 'driverResponseReason' | 'status'>; app?: boolean; detail?: boolean}) {
  if (!trip.driver) return detail ? <PTag>No driver yet</PTag> : null;
  if (trip.driverResponse) {
    const yes = trip.driverResponse === 'ACCEPTED';
    return (
      <span className="block min-w-0">
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <PTag tone={yes ? 'green' : 'red'}>
            {yes ? <ThumbsUp size={11} /> : <ThumbsDown size={11} />} {yes ? 'Accepted' : 'Declined'}
          </PTag>
          {detail ? <span className="text-[0.74rem] text-ink-2">{dt(trip.driverResponseAt)}</span> : null}
        </span>
        {!yes && trip.driverResponseReason ? (
          <span className={cn('mt-1 text-[0.76rem] break-words text-red', detail ? 'block' : 'line-clamp-2')} title={trip.driverResponseReason}>
            {trip.driverResponseReason}
          </span>
        ) : null}
      </span>
    );
  }
  if (trip.status === 'COMPLETED' || trip.status === 'CANCELLED') return <PTag>No answer recorded</PTag>;
  if (app === false) return <PTag>No driver app</PTag>;
  return (
    <PTag tone="amber">
      <Smartphone size={11} /> Awaiting answer
    </PTag>
  );
}

// ── Form pieces ──
export const ctl = 'h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-[0.88rem] outline-none transition focus:border-brand disabled:opacity-60';
export function Field({label: text, required, hint, error, children, className}: {label: string; required?: boolean; hint?: ReactNode; error?: string; children: ReactNode; className?: string}) {
  return (
    <label className={cn('block min-w-0', className)}>
      <span className="mb-1.5 block text-[0.82rem] font-semibold">
        {text}
        {required ? <span className="text-red"> *</span> : null}
      </span>
      {children}
      {error ? <span className="mt-1 block text-[0.74rem] text-red">{error}</span> : hint ? <span className="mt-1 block text-[0.74rem] text-ink-3">{hint}</span> : null}
    </label>
  );
}
/** Server search: sent on Enter, on blur or when cleared. */
export function SearchBox({value, onChange, placeholder, className, max = 60}: {value: string; onChange: (v: string) => void; placeholder: string; className?: string; max?: number}) {
  const [text, setText] = useState(value);
  const send = (v: string) => v.trim() !== value && onChange(v.trim());
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        send(text);
      }}
      className={cn('relative min-w-0', className)}>
      <Search size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" />
      <input
        type="search"
        aria-label={placeholder}
        value={text}
        maxLength={max}
        placeholder={placeholder}
        onChange={e => {
          setText(e.target.value);
          if (!e.target.value) send('');
        }}
        onBlur={() => send(text)}
        className="h-11 w-full rounded-xl border border-line bg-surface pr-3 pl-10 text-[0.86rem] shadow-card outline-none focus:border-brand"
      />
    </form>
  );
}
/** Segmented tabs (board tabs, trip status, failed / returned). */
export function Segments<K extends string>({tabs, value, onChange, name}: {tabs: readonly {id: K; label: string; icon?: ReactNode}[]; value: K; onChange: (k: K) => void; name: string}) {
  return (
    <div role="tablist" aria-label={name} className="no-scrollbar flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
      {tabs.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={t.id === value} onClick={() => onChange(t.id)} className={cn('inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-[0.86rem] transition', t.id === value ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] font-semibold text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink-2 hover:text-ink')}>
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Donut({segments, size = 108, stroke = 12, children}: {segments: {value: number; color: string}[]; size?: number; stroke?: number; children?: ReactNode}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const before = (i: number) => segments.slice(0, i).reduce((s, x) => s + x.value, 0);
  return (
    <div className="relative shrink-0" style={{width: size, height: size}}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        {segments.map((s, i) => (s.value > 0 ? <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke} strokeDasharray={`${(s.value / total) * c} ${c}`} strokeDashoffset={-(before(i) / total) * c} /> : null))}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
/** A share of 100 %; null draws an empty ring. */
export const Ring = ({pct, color = '#ff6b1a', size, children}: {pct: number | null; color?: string; size?: number; children: ReactNode}) => {
  const p = Math.max(0, Math.min(100, pct ?? 0));
  return (
    <Donut
      size={size}
      segments={[
        {value: p, color},
        {value: 100 - p, color: 'transparent'},
      ]}>
      {children}
    </Donut>
  );
};

export function Issues({items, className}: {items: {code: string; message: string}[]; className?: string}) {
  return (
    <ul className={cn('space-y-1.5', className)}>
      {items.map(i => (
        <li key={i.code + i.message} className="flex items-start gap-2 rounded-lg bg-red-soft px-3 py-2 text-[0.8rem] text-red">
          <TriangleAlert size={14} className="mt-0.5 shrink-0" />
          <span className="min-w-0 break-words">{i.message}</span>
        </li>
      ))}
    </ul>
  );
}
