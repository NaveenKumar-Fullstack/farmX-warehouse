'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {AlertTriangle, ArrowLeftRight, Filter, Gauge, PackagePlus, RefreshCw, Search, SlidersHorizontal, UserPlus} from 'lucide-react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {StatTile} from '@/components/inbound/InboundParts';
import {StorageHeader, outlineBtn, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {Modal} from '@/components/ui/Modal';
import {Stepper} from '@/components/ui/Stepper';
import {Badge, Button, EmptyState, ErrorState, PageSkeleton, Skeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {MOCK_PUTAWAY_STEPS} from '@/mocks/inbound.mock';
import type {GridBin, StorageZone} from '@/mocks/storage.mock';
import {inboundRepository} from '@/repositories/inbound.repository';
import {binFree, binProduct, binState, storageRepository, type BinState, type ExceptionTicket} from '@/repositories/storage.repository';
import {X} from 'lucide-react';

const STATE_CLS: Record<BinState, string> = {
  Available: 'border-green/40 bg-green-soft text-green',
  Occupied: 'border-amber/40 bg-amber-soft text-amber',
  Full: 'border-red/40 bg-red-soft text-red',
  Reserved: 'border-blue/40 bg-blue-soft text-blue',
};
const STATE_DOT: Record<BinState, string> = {Available: 'bg-green', Occupied: 'bg-amber', Full: 'bg-red', Reserved: 'bg-blue'};
type ZoneFilter = 'All zones' | StorageZone;

export default function StoragePage() {
  const router = useRouter();
  const res = useResource(() => storageRepository.grid(), []);
  const d = res.data;
  const [zone, setZone] = useState<ZoneFilter>('Cold room');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>('C1-R02-S3-B04');
  const [exc, setExc] = useState<{type: string; note: string; busy: boolean; err: string} | null>(null);
  const [ticket, setTicket] = useState<ExceptionTicket | null>(null);
  const [queue, setQueue] = useState(false);

  const inZone = (b: GridBin) => zone === 'All zones' || b.zone === zone;
  const bin = d?.bins.find(b => b.code === sel && inZone(b)) ?? d?.bins.find(b => inZone(b) && b.used > 0) ?? null;
  const term = q.trim().toLowerCase();
  const hit = (b: GridBin) => !term || [b.code, ...b.batches.flatMap(x => [x.product, x.batch]), b.storageClass].some(s => s.toLowerCase().includes(term));
  const racks = useMemo(() => (d ? d.racks.filter(r => zone === 'All zones' || r.zone === zone) : []), [d, zone]);
  const counts = useMemo(() => {
    const c: Record<BinState, number> = {Available: 0, Occupied: 0, Full: 0, Reserved: 0};
    d?.bins.forEach(b => {
      if (zone === 'All zones' || b.zone === zone) c[binState(b)]++;
    });
    return c;
  }, [d, zone]);
  const matches = d ? d.bins.filter(b => inZone(b) && hit(b)).length : 0;

  const submitExc = async () => {
    if (!exc || !bin) return;
    setExc({...exc, busy: true, err: ''});
    try {
      const t = await storageRepository.raiseException(bin.code, exc.type, exc.note);
      setExc(null);
      setTicket(t);
      res.retry();
    } catch (e) {
      setExc(x => (x ? {...x, busy: false, err: (e as Error).message} : x));
    }
  };

  return (
    <div className="space-y-5">
      <StorageHeader
        page="Warehouse Storage Grid"
        title="Warehouse Storage Grid"
        sub="Inspect racks, shelves, bin occupancy and storage classes."
        code="W8.06"
        action={
          <button onClick={() => setQueue(true)} className={primaryBtn}>
            <PackagePlus size={16} /> Start put Away
          </button>
        }
      />

      {res.status === 'error' && !d ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : (
        <div className="rise space-y-5">
          <section className={cn(storageCard, 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5')} role="group" aria-label="Zone">
            {(['All zones', ...d.zones] as ZoneFilter[]).map(z => (
              <button
                key={z}
                onClick={() => setZone(z)}
                aria-pressed={zone === z}
                className={cn('h-11 rounded-lg border text-[0.92rem] font-semibold transition', zone === z ? 'border-transparent brand-gradient text-white' : 'border-line bg-surface hover:border-brand')}>
                {z}
              </button>
            ))}
          </section>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px] [&>*]:min-w-0">
            <section className={storageCard}>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-[1.15rem] font-semibold">{zone === 'All zones' ? 'All zones' : zone} · rack map</h2>
                <span className="flex-1" />
                <label className="flex h-10 min-w-0 flex-[1_1_220px] items-center gap-2 rounded-lg border border-line px-3 sm:max-w-xs">
                  <Search size={16} className="text-ink-3" />
                  <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search bin, product, batch…" aria-label="Search bins" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.84rem] text-ink-2">
                {(Object.keys(counts) as BinState[]).map(s => (
                  <span key={s} className="inline-flex items-center gap-2">
                    <i className={cn('size-3 rounded-sm', STATE_DOT[s])} /> {s} <b className="text-ink">{counts[s]}</b>
                  </span>
                ))}
                {term ? <span className="ml-auto">{matches} matching bins</span> : null}
              </div>
              <div className="mt-4 space-y-4">
                {racks.map(r => (
                  <div key={r.id} className="rounded-xl border border-line p-3 sm:p-4">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <b className="text-[0.98rem]">{r.label}</b>
                      <Badge tone="grey">Zone {r.zoneLetter}</Badge>
                    </div>
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-11">
                      {d.bins
                        .filter(b => b.rack === r.id)
                        .map(b => {
                          const s = binState(b);
                          const on = bin?.code === b.code;
                          return (
                            <button
                              key={b.code}
                              onClick={() => setSel(b.code)}
                              aria-pressed={on}
                              aria-label={`${b.code} ${s}`}
                              title={`${b.code} · ${s} · ${b.used}/${b.capacity}`}
                              className={cn(
                                'relative min-w-0 rounded-lg border px-1.5 py-2 text-center text-[0.72rem] font-semibold transition hover:-translate-y-px',
                                STATE_CLS[s],
                                on && 'ring-2 ring-brand ring-offset-2 ring-offset-surface',
                                !hit(b) && 'opacity-25',
                              )}>
                              <span className="block truncate">{b.code.slice(r.id.length + 1)}</span>
                              <span className="block truncate font-normal opacity-80">{s === 'Reserved' ? 'Res.' : `${Math.round((b.used / b.capacity) * 100)}%`}</span>
                              {b.exceptions.length ? <i className="absolute top-1 right-1 size-1.5 rounded-full bg-red" aria-hidden /> : null}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                ))}
                {!racks.length ? <EmptyState title="No racks in this zone" /> : null}
              </div>
            </section>

            <section className={storageCard}>
              <p className="text-[0.8rem] font-semibold tracking-[0.04em] text-ink-2 uppercase">Selected bin</p>
              {bin ? <SelectedBin bin={bin} onDetails={() => router.push(`/storage/bin/${encodeURIComponent(bin.code)}`)} onRaise={() => setExc({type: d?.exceptionTypes[0] ?? '', note: 'Inspect sensor before further allocation', busy: false, err: ''})} /> : <EmptyState title="Select a bin" />}
            </section>
          </div>

          <section className={storageCard}>
            <h2 className="mb-4 text-[1.15rem] font-semibold">Storage operations</h2>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => router.push('/put-away')} className={primaryBtn}>
                <UserPlus size={16} /> Assign put-away
              </button>
              <button onClick={() => router.push(`/storage/capacity${bin ? `?bin=${encodeURIComponent(bin.code)}` : ''}`)} className={outlineBtn}>
                <Gauge size={16} /> Capacity
              </button>
              <button onClick={() => router.push('/storage/rules')} className={outlineBtn}>
                <SlidersHorizontal size={16} /> Strategy rules
              </button>
              <button onClick={() => router.push('/storage/replenishment')} className={outlineBtn}>
                <RefreshCw size={16} /> Replenishment
              </button>
              <button onClick={() => router.push('/storage/transfer')} className={outlineBtn}>
                <ArrowLeftRight size={16} /> Bin transfer
              </button>
            </div>
          </section>
        </div>
      )}

      <FieldModal
        open={!!exc && !!bin}
        title="Raise bin exception"
        sub="Record a capacity, temperature or location exception."
        primary="Submit exception"
        onPrimary={submitExc}
        onClose={() => setExc(null)}
        busy={exc?.busy}
        error={exc?.err}
        disabled={!exc?.type || !exc?.note.trim()}>
        <FlowField label="Bin">{bin?.code ?? ''}</FlowField>
        <FlowField label="Exception type">
          <select value={exc?.type ?? ''} onChange={e => setExc(x => (x ? {...x, type: e.target.value, err: ''} : x))} className={fieldCls} aria-label="Exception type">
            <option value="">Select exception type</option>
            {d?.exceptionTypes.map(t => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Note">
          <input
            value={exc?.note ?? ''}
            onChange={e => setExc(x => (x ? {...x, note: e.target.value, err: ''} : x))}
            placeholder="What did you find?"
            aria-label="Note"
            className={fieldCls}
          />
        </FlowField>
      </FieldModal>

      <FieldModal open={!!ticket} title="Exception submitted" sub="A warehouse supervisor will review this bin." primary="Back to grid" onPrimary={() => setTicket(null)} onClose={() => setTicket(null)}>
        <FlowField label="Ticket">{ticket?.id ?? ''}</FlowField>
        <FlowField label="Bin">{ticket?.bin ?? ''}</FlowField>
        <FlowField label="Status">{ticket?.status ?? ''}</FlowField>
      </FieldModal>

      {queue ? <QueueModal onClose={() => setQueue(false)} /> : null}
    </div>
  );
}

function SelectedBin({bin, onDetails, onRaise}: {bin: GridBin; onDetails: () => void; onRaise: () => void}) {
  const s = binState(bin);
  const pct = Math.min(100, Math.round((bin.used / bin.capacity) * 100));
  return (
    <div className="mt-2">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-[1.4rem] font-semibold tracking-tight">{bin.code}</p>
        <span className={cn('rounded-md border px-2 py-0.5 text-[0.74rem] font-semibold', STATE_CLS[s])}>{s}</span>
      </div>
      <p className="mt-3 text-[1.5rem] font-semibold text-brand">
        {fmt(bin.used)} / {fmt(bin.capacity)} units
      </p>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Bin fill">
        <div className="h-full rounded-full bg-brand" style={{width: `${pct}%`}} />
      </div>
      <dl className="mt-4 space-y-2.5 text-[0.92rem]">
        {[
          ['Temperature', bin.temp],
          ['Class', bin.storageClass],
          ['Available', `${fmt(binFree(bin))} units`],
          ['Holding', bin.used ? `${binProduct(bin)} · ${bin.batches.length} batch${bin.batches.length > 1 ? 'es' : ''}` : 'Empty'],
        ].map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="text-ink-2">{k}</dt>
            <dd className="min-w-0 truncate">{v}</dd>
          </div>
        ))}
      </dl>
      {bin.exceptions.length ? (
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-red-soft px-3 py-2 text-[0.82rem] text-red">
          <AlertTriangle size={14} /> {bin.exceptions.length} open exception{bin.exceptions.length > 1 ? 's' : ''} · latest {bin.exceptions[0]!.id}
        </p>
      ) : null}
      <div className="mt-4 grid gap-2">
        <button onClick={onDetails} className={primaryBtn}>
          Bin details
        </button>
        <button onClick={onRaise} className={outlineBtn}>
          Raise exception
        </button>
      </div>
    </div>
  );
}

/** "Start put Away": the labelled-stock queue from the put-away module, opened over the grid. */
function QueueModal({onClose}: {onClose: () => void}) {
  const router = useRouter();
  const res = useResource(() => inboundRepository.putaway(), []);
  const d = res.data;
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState(false);
  const [cls, setCls] = useState('');
  const classes = d ? [...new Set(d.tasks.map(t => t.storageClass))] : [];
  const rows = (d?.tasks ?? []).filter(t => t.status !== 'Stored' && (!cls || t.storageClass === cls) && (!q.trim() || `${t.cn} ${t.product} ${t.batch}`.toLowerCase().includes(q.trim().toLowerCase())));
  const go = () => router.push('/put-away');
  const tone = (s: string) => (s === 'Ready' ? 'green' : s === 'Assigned' ? 'blue' : s === 'QC hold' ? 'amber' : s === 'On hold' ? 'red' : 'grey');
  return (
    <Modal open onClose={onClose} label="Put-away queue" className="max-w-[1000px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.5rem] font-semibold tracking-tight">Put-away Queue</h2>
            <p className="text-[0.92rem] text-ink-2">Labelled stock waiting for compatible storage.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 hover:bg-muted">
            <X size={18} />
          </button>
        </div>
        <div className="mt-4">
          <Stepper steps={MOCK_PUTAWAY_STEPS} step={0} compact />
        </div>
        {res.status === 'error' && !d ? (
          <ErrorState error={res.error} onRetry={res.retry} />
        ) : !d ? (
          <div className="mt-4 space-y-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-48" />
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatTile label="Awaiting put-away" value={d.kpis.awaiting} tone="red" upper={false} />
              <StatTile label="Assigned to operators" value={d.kpis.assigned} upper={false} />
              <StatTile label="Cold chain tasks" value={d.kpis.cold} upper={false} />
              <StatTile label="Ready to scan" value={d.kpis.ready} upper={false} />
            </div>
            <section className="mt-4 rounded-[18px] border border-line p-4">
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <h3 className="text-[1.1rem] font-semibold">Labelled stock</h3>
                <span className="flex-1" />
                <label className="flex h-10 min-w-0 flex-[1_1_200px] items-center gap-2 rounded-lg border border-line px-3 sm:max-w-xs">
                  <Search size={16} className="text-ink-3" />
                  <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search CN, batch, product…" aria-label="Search queue" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
                </label>
                <button onClick={() => setFilters(f => !f)} aria-expanded={filters} className={cn(outlineBtn, 'h-10', cls && 'text-brand')}>
                  <Filter size={15} /> More Filters
                </button>
                <Button disabled={!rows.length} onClick={go}>
                  Start scan
                </Button>
              </div>
              {filters ? (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <select value={cls} onChange={e => setCls(e.target.value)} aria-label="Storage class" className="h-10 rounded-lg border border-line bg-surface px-3 text-[0.88rem]">
                    <option value="">All storage classes</option>
                    {classes.map(c => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  {cls ? (
                    <button onClick={() => setCls('')} className="text-[0.86rem] font-semibold text-brand">
                      Clear
                    </button>
                  ) : null}
                </div>
              ) : null}
              {rows.length ? (
                <div className="thin-scroll overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-[0.88rem]">
                    <thead className="bg-surface-2 text-[0.8rem] font-semibold text-ink-2">
                      <tr>
                        <th className="rounded-l-lg px-3 py-3">Receipt CN</th>
                        <th className="px-3 py-3">Product / batch</th>
                        <th className="px-3 py-3">Quantity</th>
                        <th className="px-3 py-3">Storage class</th>
                        <th className="px-3 py-3">Operator</th>
                        <th className="rounded-r-lg px-3 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {rows.map(t => (
                        <tr key={t.id}>
                          <td className="px-3 py-3 font-mono text-[0.84rem]">{t.cn}</td>
                          <td className="px-3 py-3">
                            <b>{t.product}</b> · {t.batch}
                          </td>
                          <td className="px-3 py-3">
                            {fmt(t.qty)} {t.unit}
                          </td>
                          <td className="px-3 py-3">{t.storageClass}</td>
                          <td className="px-3 py-3">{t.operator}</td>
                          <td className="px-3 py-3">
                            <Badge tone={tone(t.status)}>{t.status}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title={q || cls ? 'No tasks match' : 'Nothing waiting for put-away'} />
              )}
            </section>
            <div className="mt-5 flex flex-wrap justify-between gap-3">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button disabled={!rows.length} onClick={go}>
                Start Put Away
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
