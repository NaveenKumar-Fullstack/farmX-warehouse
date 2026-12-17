'use client';
/**
 * PROMPT 02A gate-entry pages: `?entry=<id>` handling, the "pick a current entry" list
 * (GET gate/entries/live), the entry step bar (from the entry's stepBar) and small formatters.
 */
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {Check, ChevronRight, Lock, Search} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {ApiErrorState, EmptyState, Pager} from '@/components/ui/ApiStates';
import {Skeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {gateEntriesRepository as repo, type LiveTab, type StepBar, type StepKey} from '@/repositories/gate-entries.repository';
import {useScope} from '@/store';

/** Warehouse in scope ('' = none / All warehouses: gate calls need one). */
export function useWh(): string {
  const w = useScope(s => s.warehouse);
  return w && w !== 'all' ? w : '';
}

/** `?entry=<id>` of the page (call inside a Suspense boundary). */
export function useEntryParam(): string | null {
  const p = useSearchParams();
  const id = p.get('entry');
  return id && id.trim() ? id.trim() : null;
}

export const entryHref = (path: string, id: string) => `${path}?entry=${encodeURIComponent(id)}`;

export const kgText = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${fmt(Math.round(n * 100) / 100)} kg`);
export const signedKg = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmt(Math.abs(Math.round(n * 100) / 100))} kg`);
export const dtText = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'});
};
export const human = (s: string | null | undefined) => (s ? s.charAt(0) + s.slice(1).toLowerCase().replaceAll('_', ' ') : '—');
/** First 422 message of a write (field path forms vary: body.x / x). */
export const firstError = (e: Record<string, string>) => Object.values(e)[0];

export function SelectWarehouse() {
  return (
    <section className="rounded-[22px] border border-line bg-surface p-5 shadow-card">
      <EmptyState title="Select a warehouse" body="Pick a warehouse in the switcher above to see its gate entries." />
    </section>
  );
}

const TAB_LABEL: Record<LiveTab, string> = {AT_GATE: 'At gate', WEIGHBRIDGE: 'Weighbridge', BLOCKED: 'Blocked / held', ON_HOLD: 'On hold', CLEARED: 'Cleared today'};

/** Current gate entries of a tab; rows link to `<path>?entry=<id>`. */
export function EntryPicker({path, tabs, title = 'Pick a vehicle', hint}: {path: string; tabs: readonly LiveTab[]; title?: string; hint?: ReactNode}) {
  const wh = useWh();
  const [tab, setTab] = useState<LiveTab>(tabs[0] ?? 'AT_GATE');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 20;
  const res = useLoad(sig => (wh ? repo.live({warehouseId: wh, tab, q: search || undefined, page, limit}, {signal: sig}) : Promise.resolve(null)), [wh, tab, search, page]);
  if (!wh) return <SelectWarehouse />;
  const d = res.data;
  return (
    <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-[1.15rem] font-semibold">{title}</h2>
        <form
          onSubmit={e => {
            e.preventDefault();
            setPage(1);
            setSearch(text.trim());
          }}
          className="flex h-10 items-center gap-2 rounded-lg border border-line bg-surface-2 px-3">
          <Search size={15} className="text-ink-3" />
          <input value={text} onChange={e => setText(e.target.value)} maxLength={60} placeholder="Vehicle, entry, vendor…" aria-label="Search entries" className="w-48 bg-transparent text-[0.88rem] outline-none" />
        </form>
      </div>
      {hint ? <p className="mt-1 text-[0.86rem] text-ink-2">{hint}</p> : null}
      {tabs.length > 1 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {tabs.map(t => (
            <button key={t} onClick={() => (setTab(t), setPage(1))} aria-pressed={t === tab} className={cn('h-9 rounded-lg px-3 text-[0.84rem] font-semibold', t === tab ? 'bg-brand text-white' : 'bg-surface-2 text-ink-2 hover:text-ink')}>
              {TAB_LABEL[t]}
              {d ? <span className="ml-1.5 opacity-80">{d.counts[t] ?? 0}</span> : null}
            </button>
          ))}
        </div>
      ) : null}
      <div className="mt-4">
        {res.status === 'error' && !d ? (
          <ApiErrorState error={res.error} onRetry={res.retry} />
        ) : !d ? (
          <div className="space-y-2">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : d.items.length === 0 ? (
          <EmptyState title="No vehicles here" body={search ? 'Nothing matches this search.' : 'Vehicles appear here as they check in at the gate.'} />
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {d.items.map(r => (
              <li key={r.entryId}>
                <Link href={entryHref(path, r.entryId)} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-surface-2">
                  <span className="min-w-[150px] font-mono font-semibold">{r.vehicleDisplay}</span>
                  <span className="min-w-0 flex-1 text-[0.84rem] text-ink-2">
                    {r.entryNo} · {r.shipmentNo ?? '—'} · {r.vendorName ?? '—'} · Bay {r.bay ?? '—'}
                  </span>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[0.76rem] font-semibold">{r.statusLabel}</span>
                  <span className="w-20 text-right text-[0.8rem] text-ink-3">{r.waitMins} min</span>
                  <ChevronRight size={16} className="text-ink-3" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {d ? <Pager meta={{page: d.page, limit: d.limit, total: d.total, totalIsEstimate: d.total >= 10_000, nextCursor: null}} page={page} limit={limit} onPage={setPage} loading={res.status === 'loading'} rowsShown={d.items.length} /> : null}
      </div>
    </section>
  );
}

const STEP_PATH: Record<StepKey, string> = {
  SHIPMENT: '/gate/entry',
  ARRIVAL: '/gate/entry',
  GROSS_WEIGHT: '/gate/weighbridge',
  DOCUMENTS: '/gate/documents',
  GATE_PASS: '/gate/pass',
  RECEIVING: '/gate/pass',
  EXIT_TARE: '/gate/weighbridge',
  OUTWARD_PASS: '/gate/pass',
};

/** 01 Shipment … 08 Outward pass from the entry's stepBar; done / current steps link with ?entry. */
export function EntryStepBar({bar, entryId}: {bar: StepBar; entryId: string}) {
  return (
    <div className="space-y-2">
      <ol aria-label="Gate entry steps" className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
        {bar.steps.map(s => {
          const cls = cn(
            'flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-[0.8rem] font-semibold whitespace-nowrap transition',
            s.state === 'DONE' ? 'bg-green-soft text-green hover:brightness-95' : s.state === 'CURRENT' ? 'bg-brand text-white shadow-[0_8px_18px_-10px_var(--brand)]' : s.state === 'SKIPPED' ? 'bg-surface-2 text-ink-3 line-through' : 'border border-line bg-surface text-ink',
          );
          const label = (
            <>
              <span className="opacity-80">{String(s.no).padStart(2, '0')}</span> {s.label}
              {s.state === 'DONE' ? <Check size={12} strokeWidth={3} /> : null}
            </>
          );
          return (
            <li key={s.key}>
              {s.state === 'DONE' || s.state === 'CURRENT' ? (
                <Link href={entryHref(STEP_PATH[s.key], entryId)} aria-current={s.state === 'CURRENT' ? 'step' : undefined} className={cls}>
                  {label}
                </Link>
              ) : (
                <span className={cls}>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
      {bar.pause ? (
        <p className="flex items-center gap-2 rounded-lg bg-red-soft px-3 py-2 text-[0.84rem] font-semibold text-red">
          <Lock size={14} /> {bar.pause.kind === 'BLOCKED' ? 'Blocked' : 'On hold'}: {human(bar.pause.reason)} · since {dtText(bar.pause.since)}
        </p>
      ) : null}
    </div>
  );
}

/** "Change vehicle" link back to the page's picker. */
export const ChangeVehicle = ({path}: {path: string}) => (
  <Link href={path} className="text-[0.84rem] font-semibold text-ink-2 underline-offset-2 hover:text-brand hover:underline">
    Change vehicle
  </Link>
);
