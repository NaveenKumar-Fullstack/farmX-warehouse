'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {AlertTriangle, ArrowLeftRight, Gauge, PackagePlus, RefreshCw, Search, SlidersHorizontal, UserPlus, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, PickWarehouse, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {FieldModal, FlowField} from '@/components/gate/FieldModal';
import {ExceptionModal, STATE_CLS, STATE_DOT, StorageHeader, TransferModal, outlineBtn, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {ComingSoon, Pager} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {Badge} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {putawayRepository as P} from '@/repositories/putaway.repository';
import {BIN_STATES, gridBins, storageRepository as S, type BinException, type GridBin} from '@/repositories/storage.repository';
import {useCan} from '@/store/shell';


/** W8.06 "Warehouse Storage Grid" on GET storage/grid (02.88): zones → racks → bins. */
export default function StoragePage() {
  const router = useRouter();
  const can = useCan();
  const {warehouseId} = useDashScope();
  const [zoneId, setZoneId] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [tick, setTick] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [exc, setExc] = useState(false);
  const [ticket, setTicket] = useState<BinException | null>(null);
  const [queue, setQueue] = useState(false);
  const [transfer, setTransfer] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const res = useLoad(sig => (warehouseId ? S.grid({warehouseId, ...(query ? {q: query} : {}), ...(tick ? {fresh: true} : {})}, {signal: sig}) : Promise.resolve(null)), [warehouseId, query, tick]);
  const g = res.data;
  const zones = g?.zones ?? [];
  const shown = zoneId ? zones.filter(z => z.id === zoneId) : zones;
  const all = g ? gridBins(g) : [];
  const bin = all.find(b => b.id === sel) ?? null;
  const counts = Object.fromEntries(BIN_STATES.map(s => [s, shown.reduce((t, z) => t + z.racks.reduce((u, r) => u + r.bins.filter(b => b.state === s).length, 0), 0)]));
  const reload = () => setTick(t => t + 1);

  return (
    <div className="space-y-5">
      <StorageHeader
        page="Warehouse Storage Grid"
        title="Warehouse Storage Grid"
        sub="Inspect racks, shelves, bin occupancy and storage classes."
        code="W8.06"
        action={
          <button onClick={() => setQueue(true)} className={primaryBtn}>
            <PackagePlus size={16} /> Start put-away
          </button>
        }
      />
      {!warehouseId ? (
        <PickWarehouse what="The storage grid" />
      ) : (
        <Block s={res} h="h-96">
          {grid =>
            grid ? (
              <div className="rise space-y-5">
                <section className={cn(storageCard, 'flex flex-wrap gap-3')} role="group" aria-label="Zone">
                  {[{id: '', name: 'All zones', chip: ''}, ...grid.zones].map(z => (
                    <button key={z.id || 'all'} onClick={() => setZoneId(z.id)} aria-pressed={zoneId === z.id} className={cn('h-11 rounded-lg border px-4 text-[0.92rem] font-semibold transition', zoneId === z.id ? 'brand-gradient border-transparent text-white' : 'border-line bg-surface hover:border-brand')}>
                      {z.name}
                      {z.chip ? <span className="ml-2 text-[0.72rem] opacity-80">{label(z.chip)}</span> : null}
                    </button>
                  ))}
                </section>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(
                    [
                      ['Locations', grid.summary.locations],
                      ['Occupied', grid.summary.occupied],
                      ['Available', grid.summary.available],
                      ['Blocked / frozen', grid.summary.blocked + grid.summary.frozen],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className={storageCard}>
                      <p className="text-[1.5rem] leading-none font-semibold">{nf(v)}</p>
                      <p className="mt-1 text-[0.84rem] text-ink-2">{k}</p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px] [&>*]:min-w-0">
                  <section className={storageCard}>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-[1.15rem] font-semibold">Rack map</h2>
                      <span className="flex-1" />
                      <label className="flex h-10 min-w-0 flex-[1_1_220px] items-center gap-2 rounded-lg border border-line px-3 sm:max-w-xs">
                        <Search size={16} className="text-ink-3" />
                        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Bin code, SKU or batch…" aria-label="Search bins" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
                      </label>
                      <button onClick={reload} aria-label="Refresh" className="grid size-10 place-items-center rounded-lg border border-line hover:border-brand">
                        <RefreshCw size={15} />
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.84rem] text-ink-2">
                      {BIN_STATES.map(s => (
                        <span key={s} className="inline-flex items-center gap-2">
                          <i className={cn('size-3 rounded-sm', STATE_DOT[s])} /> {label(s)} <b className="text-ink">{counts[s]}</b>
                        </span>
                      ))}
                      <span className="ml-auto text-[0.76rem]">As of {timeText(grid.asOf)}</span>
                    </div>
                    <div className="mt-4 space-y-4">
                      {shown.flatMap(z =>
                        z.racks.map(r => (
                          <div key={r.id} className="rounded-xl border border-line p-3 sm:p-4">
                            <div className="mb-3 flex flex-wrap items-center gap-2">
                              <b className="text-[0.98rem]">Rack {r.code}</b>
                              <Badge tone="grey">{z.name}</Badge>
                              <span className="text-[0.76rem] text-ink-3">{label(z.temperatureClass)}</span>
                            </div>
                            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-10">
                              {r.bins.map(b => (
                                <button key={b.id} onClick={() => setSel(b.id)} aria-pressed={sel === b.id} aria-label={`${b.code} ${label(b.state)}`} title={`${b.code} · ${label(b.state)} · ${nf(b.usedUnits)}/${nf(b.maxUnits)}`} className={cn('relative min-w-0 rounded-lg border px-1.5 py-2 text-center text-[0.72rem] font-semibold transition hover:-translate-y-px', STATE_CLS[b.state], sel === b.id && 'ring-2 ring-brand ring-offset-2 ring-offset-surface')}>
                                  <span className="block truncate">{b.code}</span>
                                  <span className="block truncate font-normal opacity-80">{b.fillPct === null ? label(b.state) : `${Math.round(b.fillPct)}%`}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )),
                      )}
                      {!shown.some(z => z.racks.length) ? <p className="py-10 text-center text-ink-3">{query ? 'No bins match the search.' : 'No racks in this zone.'}</p> : null}
                    </div>
                    <p className="mt-4 flex items-center gap-2 text-[0.8rem] text-ink-3">
                      Isometric warehouse map <ComingSoon />
                    </p>
                  </section>
                  <section className={storageCard}>
                    <p className="text-[0.8rem] font-semibold tracking-[0.04em] text-ink-2 uppercase">Selected bin</p>
                    {bin ? (
                      <SelectedBin bin={bin} onDetails={() => router.push(`/storage/bin/${bin.id}`)} onRaise={can('inventory.exception_raise') ? () => setExc(true) : undefined} />
                    ) : (
                      <p className="mt-3 text-[0.9rem] text-ink-3">Pick a bin on the map.</p>
                    )}
                  </section>
                </div>

                <section className={storageCard}>
                  <h2 className="mb-4 text-[1.15rem] font-semibold">Storage operations</h2>
                  <div className="flex flex-wrap gap-3">
                    <Link href="/put-away" className={primaryBtn}>
                      <UserPlus size={16} /> Put-away tasks
                    </Link>
                    <Link href={`/storage/capacity${bin ? `?bin=${bin.id}` : ''}`} className={outlineBtn}>
                      <Gauge size={16} /> Capacity
                    </Link>
                    <Link href="/storage/rules" className={outlineBtn}>
                      <SlidersHorizontal size={16} /> Strategy rules
                    </Link>
                    <Link href="/storage/replenishment" className={outlineBtn}>
                      <RefreshCw size={16} /> Replenishment
                    </Link>
                    {can('floor.move') ? (
                      <button onClick={() => setTransfer(true)} className={outlineBtn}>
                        <ArrowLeftRight size={16} /> New bin transfer
                      </button>
                    ) : null}
                    <Link href="/storage/transfer" className={outlineBtn}>
                      <ArrowLeftRight size={16} /> Transfer log
                    </Link>
                  </div>
                </section>
                {transfer ? <TransferModal grid={grid} initialBinId={bin?.id} onClose={() => setTransfer(false)} onDone={reload} /> : null}
              </div>
            ) : null
          }
        </Block>
      )}
      {exc && bin ? <ExceptionModal binId={bin.id} code={bin.code} onClose={() => setExc(false)} onDone={t => (setExc(false), setTicket(t), reload())} /> : null}
      <FieldModal open={!!ticket} title="Exception raised" sub="The bin is blocked for new stock until the exception is resolved." primary="Back to grid" onPrimary={() => setTicket(null)} onClose={() => setTicket(null)}>
        <FlowField label="Ticket">{ticket?.exNo ?? ''}</FlowField>
        <FlowField label="Bin">{ticket?.binCode ?? ''}</FlowField>
        <FlowField label="Severity">{label(ticket?.severity)}</FlowField>
      </FieldModal>
      {queue ? <QueueModal warehouseId={warehouseId} onClose={() => setQueue(false)} /> : null}
    </div>
  );
}

function SelectedBin({bin, onDetails, onRaise}: {bin: GridBin & {zone: {name: string; temperatureClass: string}}; onDetails: () => void; onRaise?: () => void}) {
  const pct = bin.fillPct === null ? null : Math.min(100, Math.round(bin.fillPct));
  return (
    <div className="mt-2">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-[1.4rem] font-semibold tracking-tight">{bin.code}</p>
        <span className={cn('rounded-md border px-2 py-0.5 text-[0.74rem] font-semibold', STATE_CLS[bin.state])}>{label(bin.state)}</span>
      </div>
      <p className="mt-3 text-[1.5rem] font-semibold text-brand">
        {nf(bin.usedUnits)} / {nf(bin.maxUnits)} units
      </p>
      {pct !== null ? (
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Bin fill">
          <div className="h-full rounded-full bg-brand" style={{width: `${pct}%`}} />
        </div>
      ) : null}
      <dl className="mt-4 space-y-2.5 text-[0.92rem]">
        {(
          [
            ['Zone', bin.zone.name],
            ['Temperature class', label(bin.zone.temperatureClass)],
            ['Bin type', label(bin.binType)],
            ['Free', bin.maxUnits === null ? 'No unit limit' : `${nf(Math.max(0, bin.maxUnits - bin.usedUnits))} units`],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="text-ink-2">{k}</dt>
            <dd className="min-w-0 truncate">{v}</dd>
          </div>
        ))}
      </dl>
      {bin.state === 'BLOCKED' ? (
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-red-soft px-3 py-2 text-[0.82rem] text-red">
          <AlertTriangle size={14} /> Blocked for new stock (open exception or inactive bin)
        </p>
      ) : null}
      <div className="mt-4 grid gap-2">
        <button onClick={onDetails} className={primaryBtn}>
          Bin details
        </button>
        {onRaise ? (
          <button onClick={onRaise} className={outlineBtn}>
            Raise exception
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** "Start put-away": the open put-away queue over the grid. */
function QueueModal({warehouseId, onClose}: {warehouseId?: string; onClose: () => void}) {
  const [page, setPage] = useState(1);
  const res = useLoad(sig => P.tasks({warehouseId, status: 'OPEN_ALL'}, page, 10, {signal: sig}), [warehouseId, page]);
  return (
    <Modal open onClose={onClose} label="Put-away queue" className="max-w-[900px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.5rem] font-semibold tracking-tight">Put-away Queue</h2>
            <p className="text-[0.92rem] text-ink-2">Received stock waiting for a compatible bin.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 hover:bg-muted">
            <X size={18} />
          </button>
        </div>
        <Block s={res} h="h-60" className="mt-4">
          {d => (
            <>
              <div className="thin-scroll overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[640px] text-left text-[0.88rem]">
                  <thead className="bg-surface-2 font-semibold">
                    <tr>
                      {['Task', 'CN', 'Product', 'Qty', 'Class', 'Step', ''].map(h => (
                        <th key={h} className="px-3 py-3">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {d.items.map(t => (
                      <tr key={t.id}>
                        <td className="px-3 py-3 font-mono text-[0.82rem]">{t.taskNo}</td>
                        <td className="px-3 py-3 font-mono text-[0.82rem]">{t.cnNo ?? '—'}</td>
                        <td className="px-3 py-3">{t.product.name ?? '—'}</td>
                        <td className="px-3 py-3">{nf(t.qty)}</td>
                        <td className="px-3 py-3">{t.storageClass}</td>
                        <td className="px-3 py-3">{t.stepLabel}</td>
                        <td className="px-3 py-3">
                          <Link href={`/put-away?task=${t.id}`} className="font-semibold text-brand hover:underline">
                            Open
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {!d.items.length ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-10 text-center text-ink-3">
                          Nothing waiting for put-away.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              <Pager meta={d.meta} page={page} limit={10} onPage={setPage} rowsShown={d.items.length} />
            </>
          )}
        </Block>
      </div>
    </Modal>
  );
}
