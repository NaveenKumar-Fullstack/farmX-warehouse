'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, ChevronDown, MapPin} from 'lucide-react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {inventoryBatchRepository, type GridCell, type Pallet, type StorageGridView, type ZoneKind} from '@/repositories/inventory-batch.repository';
import {toast} from '@/store';

const PILLS: ('All Zones' | ZoneKind)[] = ['All Zones', 'Ambient', 'Cold Room', 'Rx Cage', 'Quarantine'];
const SNAPSHOTS = ['Today', 'Yesterday', 'Last 7 days'];
const COLS = [1, 2, 3, 4, 5, 6, 7, 8];
const ZONE_LABELS = [
  {label: 'Zone A', col: 1},
  {label: 'Zone B', col: 3},
  {label: 'Zone C', col: 5},
  {label: 'Zone D', col: 8},
];
const shortCode = (code: string) => code.replace(/^B0/, 'B');

function MiniSelect({label, value, options, onChange}: {label: string; value: string; options: string[]; onChange: (v: string) => void}) {
  return (
    <label className="relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[0.84rem]">
      <span className="text-ink-2">{label}</span>
      <b>{value}</b>
      <ChevronDown size={14} className="text-ink-3" />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

function GridScreen({data}: {data: StorageGridView}) {
  const [warehouse, setWarehouse] = useState(data.warehouses[0]);
  const [zoneId, setZoneId] = useState('Z1');
  const [pill, setPill] = useState<(typeof PILLS)[number]>('Cold Room');
  const [selected, setSelected] = useState('B01-01-05');
  const [q, setQ] = useState('');
  const [snapshot, setSnapshot] = useState('Today');
  const [excOpen, setExcOpen] = useState(false);
  const [excType, setExcType] = useState(data.exceptionTypes[0]);
  const [excNote, setExcNote] = useState('');
  const [excSeq, setExcSeq] = useState(48);
  const [pallet, setPallet] = useState<Pallet | null>(null);

  const zone = data.zones.find(z => z.id === zoneId) ?? data.zones[0];
  /** WH-B is laid out mirror-image to WH-A. */
  const colOf = (c: GridCell) => (warehouse === data.warehouses[0] ? c.col : 9 - c.col);
  const cellAt = (row: number, col: number) => zone.cells.find(c => c.row === row && colOf(c) === col)!;
  const bin = zone.cells.find(c => c.code === selected) ?? zone.cells[0];
  const pct = Math.round((bin.used / bin.capacity) * 100);

  const pickZone = (id: string) => {
    const z = data.zones.find(x => x.id === id);
    if (!z) return;
    setZoneId(id);
    if (pill !== 'All Zones') setPill(z.kind);
    if (!z.cells.some(c => c.code === selected)) setSelected(z.cells.find(c => c.used > 0)?.code ?? z.cells[0].code);
  };
  const choosePill = (p: (typeof PILLS)[number]) => {
    setPill(p);
    if (p === 'All Zones') return toast.info('All zones', 'Use the Zone selector to switch between storage zones.');
    const z = data.zones.find(x => x.kind === p);
    if (z) {
      setZoneId(z.id);
      setSelected(z.cells.find(c => c.used > 0)?.code ?? z.cells[0].code);
    }
  };

  const search = () => {
    const s = q.trim().toLowerCase();
    if (!s) return toast.info('Search', 'Type a SKU, product, batch, pallet, rack or bin code.');
    const pool = pill === 'All Zones' ? data.zones : data.zones.filter(z => z.kind === pill);
    for (const z of [...pool, ...data.zones]) {
      const hit = z.cells.find(c => c.code.toLowerCase().includes(s) || shortCode(c.code).toLowerCase().includes(s) || c.pallets.some(p => `${p.pallet} ${p.product} ${p.batch}`.toLowerCase().includes(s)));
      if (hit) {
        setZoneId(z.id);
        if (pill !== 'All Zones') setPill(z.kind);
        setSelected(hit.code);
        return toast.success('Location found', `${hit.code} · ${z.kind} (${z.id})`);
      }
    }
    toast.error('No match', `Nothing found for “${q.trim()}”.`);
  };

  const raise = () => {
    const id = `EXC-${String(excSeq).padStart(4, '0')}`;
    setExcSeq(n => n + 1);
    setExcOpen(false);
    toast.success('Exception raised', `${id} · ${excType} on ${bin.code}${excNote.trim() ? ` — ${excNote.trim()}` : ''}`);
    setExcNote('');
  };

  const crumbs = ['FarmX', 'Warehouse Manager'];
  return (
    <div className="rise space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-[0.78rem] text-ink-3">
          {crumbs.map(c => (
            <span key={c}>{c} /</span>
          ))}
          <Link href="/in-stock" className="font-semibold text-brand hover:underline">
            Inventory Management
          </Link>
          <span>/ Storage Locations</span>
          <span className="flex-1" />
          <span>W8.06-W8.08</span>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Warehouse Storage Grid</h1>
            <p className="mt-1 text-[0.88rem] text-ink-2">Click any square to view its exact location, capacity, class and temperature.</p>
          </div>
          <Link href="/put-away" className="inline-flex h-11 items-center rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-5 text-[0.9rem] font-semibold text-white shadow-[0_10px_20px_-12px_#ff5a14] hover:brightness-105">
            Start put-away
          </Link>
          <label className="relative inline-flex h-11 min-w-[115px] items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 text-[0.9rem] shadow-card">
            {snapshot}
            <ChevronDown size={15} className="text-ink-3" />
            <select
              aria-label="Snapshot"
              value={snapshot}
              onChange={e => {
                setSnapshot(e.target.value);
                toast.info('Occupancy snapshot', `Showing bin occupancy for ${e.target.value.toLowerCase()}.`);
              }}
              className="absolute inset-0 cursor-pointer opacity-0">
              {SNAPSHOTS.map(s => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <section className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line bg-surface-2/60 p-4 shadow-card">
        <form
          onSubmit={e => {
            e.preventDefault();
            search();
          }}
          className="flex flex-1 flex-wrap items-center gap-2">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find SKU, location, rack or bin" className="h-11 w-full max-w-[255px] rounded-xl border border-line bg-surface px-3 text-[0.86rem] outline-none placeholder:text-ink-3 focus:border-brand" />
          <button type="submit" className="h-9 rounded-lg border border-line bg-surface px-3 text-[0.78rem] font-semibold shadow-card hover:border-brand">
            Search
          </button>
        </form>
        <div className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1">
          {PILLS.map(p => (
            <button key={p} type="button" onClick={() => choosePill(p)} className={cn('shrink-0 rounded-lg px-4 py-2 text-[0.78rem] font-semibold transition', pill === p ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink-2 hover:bg-muted')}>
              {p}
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
            <h2 className="flex-1 text-[1.05rem] font-semibold">
              Rack Map – {warehouse} &gt; {zone.id}
            </h2>
            <MiniSelect label="Warehouse" value={warehouse} options={data.warehouses} onChange={setWarehouse} />
            <MiniSelect label="Zone" value={zone.id} options={data.zones.map(z => z.id)} onChange={pickZone} />
          </div>
          <div className="mt-2 flex flex-wrap justify-end gap-x-4 gap-y-1 text-[0.76rem] text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3.5 rounded-sm bg-brand" /> Selected (Source)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3.5 rounded-sm border border-brand" /> Selected (Destination)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3.5 rounded-sm bg-[#ffe7d3] dark:bg-[#4a2c18]" /> Occupied
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3.5 rounded-sm bg-surface-2 ring-1 ring-line" /> Empty
            </span>
          </div>
          <div className="thin-scroll overflow-x-auto">
            <div className="mt-4 grid min-w-[520px] grid-cols-[36px_repeat(8,minmax(0,1fr))] gap-2">
              <span />
              {COLS.map(c => (
                <span key={c} className="pb-1 text-center text-[0.76rem] text-ink-2">
                  B0{c}
                </span>
              ))}
              {[1, 2, 3, 4, 5, 6, 7, 8].map(r => (
                <div key={r} className="contents">
                  <span className="self-center text-[0.76rem] text-ink-2">R{r}</span>
                  {COLS.map(c => {
                    const cell = cellAt(r, c);
                    const on = cell.code === selected;
                    return (
                      <button
                        key={c}
                        type="button"
                        title={`${cell.code} · ${cell.used}/${cell.capacity} units`}
                        aria-pressed={on}
                        onClick={() => setSelected(cell.code)}
                        className={cn(
                          'flex h-8 items-center justify-center gap-1 rounded-md text-[0.74rem] font-semibold transition hover:ring-2 hover:ring-brand/40',
                          on ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_8px_16px_-10px_#ff5a14]' : cell.used > 0 ? 'bg-[#ffe7d3] dark:bg-[#4a2c18]' : 'bg-surface-2 ring-1 ring-line',
                        )}>
                        {on ? (
                          <>
                            <MapPin size={12} /> B0{c}
                          </>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ))}
              <span />
              {COLS.map(c => (
                <span key={c} className="pt-1 text-center text-[0.76rem] text-ink-2">
                  {ZONE_LABELS.find(z => z.col === c)?.label ?? ''}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <p className="text-[0.92rem] font-semibold">Selected bin · {shortCode(bin.code)}</p>
          <span className="mt-2 inline-flex rounded-md bg-orange-soft px-2 py-1 text-[0.72rem] font-semibold text-[#c2410c] dark:text-orange">Location selected</span>
          <p className="mt-4 text-[1.6rem] font-bold tracking-tight">{bin.code}</p>
          <p className="mt-2 text-[1.2rem] font-bold">
            <span className="text-brand">{fmt(bin.used)}</span> / {fmt(bin.capacity)} units
          </p>
          <div className="mt-3 h-1.5 rounded-full bg-track">
            <div className="h-full rounded-full bg-[linear-gradient(90deg,#ff7a2f,#ff5a14)] transition-all" style={{width: `${pct}%`}} />
          </div>
          <div className="mt-3 divide-y divide-line text-[0.84rem]">
            {[
              ['Warehouse', warehouse === data.warehouses[0] ? data.warehouseName : 'Satellite WH – Vijayawada'],
              ['Zone', zone.kind],
              ['Capacity', `${fmt(bin.capacity)} units`],
              ['Occupied', `${fmt(bin.used)} units`],
              ['Available', `${fmt(bin.capacity - bin.used)} units`],
              ['Temperature', bin.temperature],
              ['Product class', bin.used ? bin.productClass : '—'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <span className="text-[0.78rem] text-ink-3">{k}</span>
                <span className="font-semibold">{v}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Link href={`/in-stock/transfer?from=${encodeURIComponent(bin.code)}`} className="inline-flex h-10 items-center rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-4 text-[0.88rem] font-semibold text-white hover:brightness-105">
              Bin Transfer
            </Link>
            <button type="button" onClick={() => setExcOpen(true)} className="h-10 rounded-xl border border-line bg-surface px-5 text-[0.88rem] font-semibold shadow-card hover:border-brand hover:text-brand">
              Raise exception
            </button>
          </div>
        </section>
      </div>

      <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
        <h2 className="px-1 text-[1.05rem] font-semibold">Bin &amp; Pallet Inventory</h2>
        <div className="thin-scroll mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-y-1.5 text-left text-[0.82rem]">
            <thead className="text-[0.74rem] text-ink-2">
              <tr className="bg-surface-2">
                {['Pallet', 'Product / Batch', 'Qty', 'Condition', 'Action'].map(h => (
                  <th key={h} className="px-3 py-2.5 font-medium first:rounded-l-lg last:rounded-r-lg">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bin.pallets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-ink-3">
                    {bin.code} is empty — no pallets stored.
                  </td>
                </tr>
              ) : (
                bin.pallets.map((p, i) => (
                  <tr key={p.pallet} className={cn('[&>td]:border-y [&>td]:border-line', i % 2 ? 'bg-surface-2' : 'bg-surface')}>
                    <td className="rounded-l-lg border-l px-3 py-3 font-semibold">{p.pallet}</td>
                    <td className="px-3 py-3 text-ink-2">
                      {p.product} · {p.batch}
                    </td>
                    <td className="px-3 py-3 text-ink-2">{p.qty}</td>
                    <td className="px-3 py-3 text-ink-2">{p.condition}</td>
                    <td className="rounded-r-lg border-r px-3 py-3">
                      <button type="button" onClick={() => setPallet(p)} className="inline-flex items-center gap-1 text-ink-2 hover:text-brand">
                        {p.condition === 'QC hold' ? 'Investigate' : 'Details'} <ArrowRight size={12} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <FieldModal open={excOpen} title="Raise exception" sub={`Log an issue against bin ${bin.code} (${zone.kind}).`} primary="Raise exception" onPrimary={raise} onClose={() => setExcOpen(false)}>
        <FlowField label="Bin">{bin.code}</FlowField>
        <FlowField label="Exception type" required>
          <select value={excType} onChange={e => setExcType(e.target.value)} className={fieldCls}>
            {data.exceptionTypes.map(t => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Note">
          <textarea value={excNote} onChange={e => setExcNote(e.target.value)} rows={3} placeholder="Describe what you found" className={cn(fieldCls, 'py-3')} />
        </FlowField>
      </FieldModal>

      <Modal open={!!pallet} onClose={() => setPallet(null)} label="Pallet details" className="max-w-[520px]">
        {pallet ? (
          <div className="p-6">
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <p className="text-[0.8rem] text-ink-3">{pallet.condition === 'QC hold' ? 'Investigate pallet' : 'Pallet details'}</p>
                <h2 className="text-[1.35rem] font-semibold">{pallet.pallet}</h2>
              </div>
              <ModalClose onClick={() => setPallet(null)} />
            </div>
            <div className="mt-4 rounded-xl border border-line">
              {[
                ['Product', pallet.product],
                ['Batch', pallet.batch],
                ['Quantity', `${pallet.qty} units`],
                ['Condition', pallet.condition],
                ['Bin', `${bin.code} · ${zone.kind}`],
                ['Temperature', bin.temperature],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line px-4 py-2.5 text-[0.86rem] last:border-0">
                  <span className="text-ink-2">{k}</span>
                  <span className="font-semibold">{v}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2.5">
              <Link href={`/in-stock/batch/${pallet.batch}`} className="inline-flex h-10 items-center rounded-xl border border-line px-4 text-[0.88rem] font-semibold hover:border-brand">
                Batch traceability
              </Link>
              {pallet.condition === 'QC hold' ? (
                <button
                  type="button"
                  onClick={() => {
                    setPallet(null);
                    setExcType('Quantity mismatch');
                    setExcNote(`${pallet.pallet} on QC hold — ${pallet.product} ${pallet.batch}`);
                    setExcOpen(true);
                  }}
                  className="h-10 rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-4 text-[0.88rem] font-semibold text-white">
                  Raise exception
                </button>
              ) : (
                <Link href={`/storage/bin/${encodeURIComponent(bin.code)}`} className="inline-flex h-10 items-center rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-4 text-[0.88rem] font-semibold text-white">
                  Open bin
                </Link>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export default function StorageLocationsPage() {
  const res = useResource(inventoryBatchRepository.storageGrid);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return <GridScreen data={d} />;
}
