'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {Archive, ChevronDown, CircleAlert, Download, Expand, Filter, Gauge, Layers, MapPin, Radio, RefreshCw, Scale, Search, Truck} from 'lucide-react';
import {Box, OpsHead, Pager, Tag, downloadCsv, usePaged} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Row = OpsDb['bulk']['rows'][number];
type Tab = 'bulk' | 'direct' | 'plan';
const STATUS: Record<string, 'grey' | 'orange' | 'blue' | 'red'> = {Dispatched: 'grey', 'In Transit': 'orange', 'Pending Loading': 'blue', 'Allocating Vehicle': 'red'};

/** Stylised city corridor map (no external tiles). */
function CorridorMap({rows, big}: {rows: Row[]; big?: boolean}) {
  const moving = rows.filter(r => r.status === 'In Transit').slice(0, 3);
  return (
    <div className={cn('relative overflow-hidden rounded-xl bg-[#eef2f0] dark:bg-[#1a2420]', big ? 'h-[70vh]' : 'h-56')}>
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
        {Array.from({length: 12}, (_, i) => (
          <path key={i} d={`M${i * 9} 0 Q ${i * 9 + 6} 30 ${i * 9 - 4} 60`} stroke="#fff" strokeWidth="0.7" fill="none" opacity="0.8" />
        ))}
        {Array.from({length: 7}, (_, i) => (
          <path key={`h${i}`} d={`M0 ${i * 9} Q 50 ${i * 9 + 5} 100 ${i * 9 - 2}`} stroke="#fff" strokeWidth="0.6" fill="none" opacity="0.8" />
        ))}
        <ellipse cx="22" cy="40" rx="9" ry="5" fill="#bfe3c4" />
        <ellipse cx="80" cy="16" rx="7" ry="4" fill="#bfe3c4" />
        <path d="M2 50 Q 30 44 48 30 T 98 12" stroke="#f04e23" strokeWidth="1" strokeDasharray="2 1.4" fill="none" className="route-dash" />
      </svg>
      <span className="absolute top-[42%] left-[44%] text-[clamp(1rem,2.4vw,1.6rem)] font-bold text-ink/80">Hyderabad</span>
      {moving.map((r, i) => (
        <span key={r.id} className="absolute grid size-6 place-items-center rounded-full bg-brand text-white ring-4 ring-brand/25" style={{left: `${30 + i * 22}%`, top: `${48 - i * 12}%`}} title={`${r.id} · ${r.vehicle}`}>
          <Truck size={12} />
        </span>
      ))}
    </div>
  );
}

export default function BulkOrdersPage() {
  const {data: d, update, status, error, retry} = useOps('bulk');
  const [tab, setTab] = useState<Tab>('bulk');
  const [q, setQ] = useState('');
  const [stat, setStat] = useState('all');
  const [sel, setSel] = useState<string[]>([]);
  const [track, setTrack] = useState<Row | null>(null);
  const [alloc, setAlloc] = useState<Row | null>(null);
  const [carrier, setCarrier] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [create, setCreate] = useState(false);
  const [form, setForm] = useState({farm: '', place: '', product: 'Maize Grain', tons: 20, slot: '15:00'});
  const [mapBig, setMapBig] = useState(false);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.rows ?? []).filter(r => r.kind === tab && (stat === 'all' || r.status === stat) && (!n || `${r.id} ${r.farm} ${r.carrier} ${r.vehicle}`.toLowerCase().includes(n)));
  }, [d, tab, q, stat]);
  const pg = usePaged(rows, 5, `${tab}${q}${stat}`);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const k = d.kpis;
  const count = (t: Tab) => d.rows.filter(r => r.kind === t).length;
  const tons = rows.reduce((t, r) => t + r.tons, 0);
  const pendingTons = d.rows.filter(r => r.status === 'Allocating Vehicle').reduce((t, r) => t + r.tons, 0);

  const assign = () => {
    if (!alloc) return;
    if (!carrier) return toast.error('Pick a carrier');
    if (!/^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{3,4}$/i.test(vehicle.trim())) return toast.error('Enter a valid truck number', 'e.g. TS 07 UA 4410');
    update(x => ({...x, rows: x.rows.map(r => (r.id === alloc.id ? {...r, carrier, vehicle: vehicle.toUpperCase().trim(), status: 'Pending Loading', gate: r.gate === 'Unscheduled' ? 'Heavy Bay 02' : r.gate, loading: 'Bay 02 Conveyor', loadingNote: 'Tare pending • Loading 0%'} : r))}));
    toast.success('Carrier allocated', `${alloc.id} → ${carrier} (${vehicle.toUpperCase()})`);
    setAlloc(null);
    setCarrier('');
    setVehicle('');
  };
  const createOrder = () => {
    if (form.farm.trim().length < 3) return toast.error('Enter the recipient farm');
    if (!(form.tons > 0 && form.tons <= 60)) return toast.error('Payload must be 1–60 tons');
    const id = `BLK-${2501012 + d.rows.length}`;
    update(x => ({...x, rows: [{id, slot: form.slot, gate: 'Unscheduled', farm: form.farm.trim(), place: form.place.trim() || 'Telangana', product: form.product, grade: 'Bulk', tons: form.tons, trucks: `1 Multi-axle (${form.tons}T)`, vehicle: '', carrier: '', loading: 'Awaiting Vehicle Entry', loadingNote: 'Tare unrecorded', status: 'Allocating Vehicle', kind: tab}, ...x.rows]}));
    setCreate(false);
    toast.success('Bulk order created', `${id} · ${form.tons} T`);
  };

  return (
    <div className="rise space-y-5">
      <OpsHead
        crumbs={['Core Operations', 'Order Fulfilment', 'Bulk & Direct-to-Farm']}
        title="Bulk & Direct-to-Farm Orders"
        badge={<Tag tone="grey">● Heavy Bay Terminal</Tag>}
        subtitle="Plan vehicle-load dispatch for high-tonnage raw grains, concentrated feeds."
        actions={
          <>
            <button onClick={() => (downloadCsv('farmx-bulk-manifest.csv', ['Consignment', 'Slot', 'Farm', 'Product', 'Tons', 'Vehicle', 'Carrier', 'Status'], rows.map(r => [r.id, r.slot, r.farm, r.product, r.tons, r.vehicle, r.carrier, r.status])), toast.success('Manifest exported'))} className="inline-flex h-10 items-center gap-2 rounded-lg bg-surface px-3 text-[0.88rem] font-semibold shadow-card">
              <Download size={16} /> Export Manifest
            </button>
            <Link href="/gate/weighment" className="inline-flex h-10 items-center gap-2 rounded-lg bg-surface px-3 text-[0.88rem] font-semibold shadow-card">
              <Scale size={16} /> Weighbridge Live
            </Link>
            <Button onClick={() => setCreate(true)}>
              <Truck size={16} /> + Create Bulk Order
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {(
          [
            ['Active bulk orders', fmt(k.active), 'Consignments', Archive, <span key="a" className="flex justify-between"><span>↗ {k.activeNote}</span><b className="text-[#c2410c]">{k.slot}</b></span>, 100, '#c2410c'],
            ['Total gross payload', k.gross.toFixed(2), 'Ton', Scale, <span key="g" className="flex justify-between"><span>{k.trucks}</span><b>Target: {k.target} T</b></span>, (k.gross / k.target) * 100, 'var(--blue)'],
            ['Dispatched today', k.dispatched.toFixed(2), 'Ton', Truck, <span key="d" className="flex justify-between"><span><b className="rounded bg-muted px-1">{k.fulfilledPct}%</b> Fulfilled</span><span>{k.trips}</span></span>, k.fulfilledPct, '#c2410c'],
            ['Pending allocation', pendingTons.toFixed(2), 'Ton', CircleAlert, <span key="p" className="flex justify-between"><span>{d.rows.filter(r => r.status === 'Allocating Vehicle').length} Truckloads Unassigned</span><b className="text-[#c2410c]">⚠ Action Req.</b></span>, 60, '#c2410c'],
          ] as const
        ).map(([l, v, u, I, foot, bar, tone], i) => (
          <Box key={l} className="relative overflow-hidden p-4 pb-5">
            <p className="flex justify-between text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
              {l}
              <span className="grid size-10 place-items-center rounded-xl bg-orange-soft text-[#c2410c]">
                <I size={18} />
              </span>
            </p>
            <p className="-mt-2">
              <b className={cn('text-[1.9rem]', i === 3 && 'text-[#c2410c]')}>{v}</b> <span className="font-semibold text-[#c2410c]">{u}</span>
            </p>
            <div className="mt-2 text-[0.8rem] text-ink-2">{foot}</div>
            <span className="absolute inset-x-0 bottom-0 h-1 bg-muted">
              <span className="block h-full" style={{width: `${Math.min(bar, 100)}%`, background: tone}} />
            </span>
          </Box>
        ))}
      </div>

      <Box className="flex flex-wrap items-center gap-2 p-3">
        <div className="flex gap-1 rounded-xl bg-blue-soft/50 p-1">
          {(
            [
              ['bulk', 'Bulk Orders'],
              ['direct', 'Direct-to-Farm'],
              ['plan', 'Dispatch Plan & Vehicles'],
            ] as const
          ).map(([id, l]) => (
            <button key={id} onClick={() => setTab(id)} className={cn('inline-flex h-10 items-center gap-2 rounded-lg px-3 text-[0.86rem] font-semibold', tab === id ? 'bg-[#b23a0b] text-white' : 'text-ink-2')}>
              {l} <span className={cn('rounded-full px-1.5 text-[0.72rem]', tab === id ? 'bg-white/25' : 'bg-surface')}>{count(id)}</span>
            </button>
          ))}
        </div>
        <label className="flex h-11 min-w-0 flex-[1_1_240px] items-center gap-2 rounded-xl bg-blue-soft/50 px-3">
          <Search size={16} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search Consignment, Farm, Transporter, Truck No..." className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
        </label>
        <span className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-soft/50 px-3 text-[0.86rem] font-semibold text-[#c2410c]">
          <Filter size={15} /> CW01 Heavy Bay <ChevronDown size={14} />
        </span>
        <label className="relative flex h-10 items-center rounded-xl bg-blue-soft/50">
          <select value={stat} onChange={e => setStat(e.target.value)} className="h-full appearance-none bg-transparent pr-8 pl-3 text-[0.86rem] font-semibold outline-none">
            <option value="all">All Statuses</option>
            {Object.keys(STATUS).map(s => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-2.5" />
        </label>
        <button onClick={() => (retry(), toast.info('Refreshed'))} aria-label="Refresh" className="grid size-10 place-items-center rounded-xl bg-blue-soft/50">
          <RefreshCw size={16} />
        </button>
      </Box>

      <Box className="overflow-hidden">
        {pg.shown.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-[0.86rem]">
              <thead className="bg-table-head text-[0.72rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                <tr>
                  <th className="w-10 px-4 py-3.5">
                    <input type="checkbox" checked={pg.shown.every(r => sel.includes(r.id))} onChange={e => setSel(e.target.checked ? [...new Set([...sel, ...pg.shown.map(r => r.id)])] : sel.filter(id => !pg.shown.some(r => r.id === id)))} aria-label="Select page" className="size-4 accent-[var(--brand)]" />
                  </th>
                  <th className="px-3 py-3.5">Consignment / Order</th>
                  <th className="px-3 py-3.5">Recipient Farm / Facility</th>
                  <th className="px-3 py-3.5">Product &amp; Grade</th>
                  <th className="px-3 py-3.5 text-right">Payload (Ton)</th>
                  <th className="px-3 py-3.5">Assigned Fleet &amp; Carrier</th>
                  <th className="px-3 py-3.5">Loading &amp; Scale Sync</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pg.shown.map(r => (
                  <tr key={r.id} className="hover:bg-surface-2">
                    <td className="px-4 py-4">
                      <input type="checkbox" checked={sel.includes(r.id)} onChange={() => setSel(s => (s.includes(r.id) ? s.filter(x => x !== r.id) : [...s, r.id]))} aria-label={`Select ${r.id}`} className="size-4 accent-[var(--brand)]" />
                    </td>
                    <td className="px-3 py-4">
                      <b className="block text-[#b23a0b]">{r.id}</b>
                      <span className="text-ink-2">
                        Slot {r.slot} • {r.gate}
                      </span>
                    </td>
                    <td className="max-w-[200px] px-3 py-4">
                      <b className="block">{r.farm}</b>
                      <span className="flex items-center gap-1 text-[0.8rem] text-ink-2">
                        <MapPin size={12} /> {r.place}
                      </span>
                    </td>
                    <td className="max-w-[160px] px-3 py-4">
                      <b className="block">{r.product}</b>
                      <span className="text-[0.8rem] text-ink-2">{r.grade}</span>
                    </td>
                    <td className="px-3 py-4 text-right">
                      <b className="block text-[1rem]">{r.tons.toFixed(2)}</b>
                      <span className="text-[0.78rem] text-ink-2">{r.trucks}</span>
                    </td>
                    <td className="max-w-[170px] px-3 py-4">
                      {r.vehicle ? (
                        <>
                          <b className="flex items-center gap-1.5">
                            <Truck size={14} className="text-ink-2" /> {r.vehicle}
                          </b>
                          <span className={cn('text-[0.8rem]', r.carrier.includes('Awaiting') || r.carrier.includes('FarmX') ? 'font-semibold text-[#c2410c]' : 'text-ink-2')}>{r.carrier}</span>
                        </>
                      ) : (
                        <span className="font-semibold text-[#c2410c]">! Unassigned Freight</span>
                      )}
                    </td>
                    <td className="max-w-[150px] px-3 py-4">
                      <b className="block text-[0.84rem]">{r.loading}</b>
                      <span className="text-[0.78rem] text-ink-2">{r.loadingNote}</span>
                    </td>
                    <td className="px-3 py-4">
                      <Tag tone={STATUS[r.status] ?? 'grey'}>● {r.status}</Tag>
                    </td>
                    <td className="px-4 py-4 text-center">
                      {r.status === 'Allocating Vehicle' ? (
                        <button onClick={() => setAlloc(r)} className="rounded-lg bg-[#b23a0b] px-3 py-1.5 text-[0.8rem] font-semibold text-white">
                          Allocate Carrier
                        </button>
                      ) : r.status === 'Pending Loading' ? (
                        <Link href={`/gate/weighment?vehicle=${encodeURIComponent(r.vehicle.replace(/\s+/g, '-'))}`} className="rounded-lg bg-surface-2 px-3 py-1.5 text-[0.8rem] font-semibold">
                          Weighbridge Slip
                        </Link>
                      ) : (
                        <button onClick={() => setTrack(r)} className="rounded-lg bg-surface-2 px-3 py-1.5 text-[0.8rem] font-semibold text-[#b23a0b]">
                          {r.status === 'In Transit' ? 'Track Live' : 'Track Vehicle'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No consignments match" />
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-[0.86rem]">
          <span className="flex-1 text-ink-2">
            Showing <b className="text-ink">{pg.from} - {pg.to}</b> of <b className="text-ink">{rows.length}</b> bulk orders • {tons.toFixed(2)} Total Metric Tons{sel.length ? ` • ${sel.length} selected` : ''}
          </span>
          <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} />
        </div>
      </Box>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.6fr]">
        <Box className="p-5">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="text-[1.1rem] font-semibold">Heavy Vehicle Bay Utilization</p>
              <p className="text-[0.84rem] text-ink-2">Live sensors across CW01 automated weight docks</p>
            </div>
            <span className="rounded-lg bg-blue-soft px-2 py-1 text-[0.78rem] font-semibold">{d.bays.filter(b => b.pct > 0).length} Active Docks</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {d.bays.map(b => (
              <div key={b.name} className="rounded-xl bg-surface-2 p-3">
                <p className="flex justify-between gap-2 text-[0.86rem] font-semibold">
                  {b.name} <span className={b.state === 'Free' ? 'text-ink-2' : b.state ? 'text-blue' : 'text-[#c2410c]'}>{b.state || `${b.pct}%`}</span>
                </p>
                <div className="mt-2 h-1.5 rounded-full bg-muted">
                  <div className="h-full rounded-full" style={{width: `${b.pct}%`, background: b.state ? 'var(--blue)' : '#b23a0b'}} />
                </div>
                <p className="mt-2 text-[0.8rem] text-ink-2">{b.note}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2 text-[0.82rem] text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <Gauge size={15} className="text-[#c2410c]" /> Average turnaround: 28 min / vehicle
            </span>
            <b className="text-ink">Next Truck Queue: {d.rows.filter(r => r.status === 'Pending Loading').length} Vehicles</b>
          </p>
        </Box>
        <Box className="p-5">
          <div className="mb-3 flex items-start gap-3">
            <div className="flex-1">
              <p className="flex items-center gap-2 text-[1.1rem] font-semibold">
                Direct-to-Farm Corridor Route Map <Tag tone="red">● Live RFID</Tag>
              </p>
              <p className="text-[0.84rem] text-ink-2">Express transit tracking: CW01 Mother Warehouse directly to farm clusters</p>
            </div>
            <button onClick={() => toast.info('Layers', 'Traffic and toll layers are on.')} aria-label="Layers" className="grid size-9 place-items-center rounded-lg bg-surface-2">
              <Layers size={16} />
            </button>
            <button onClick={() => setMapBig(true)} aria-label="Expand map" className="grid size-9 place-items-center rounded-lg bg-surface-2">
              <Expand size={16} />
            </button>
          </div>
          <div className="relative">
            <CorridorMap rows={d.rows} />
            <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-surface/90 px-2 py-1 text-[0.8rem] font-semibold shadow-card">
              <span className="size-2 rounded-full bg-red" /> {d.rows.filter(r => r.status === 'In Transit').length} Active Convoys in Transit
            </span>
            <div className="absolute bottom-3 left-3 flex gap-4 rounded-lg bg-[#1f2937]/90 px-3 py-2 text-white">
              <span>
                <span className="block text-[0.66rem] tracking-wider uppercase opacity-70">Fast corridor</span>
                <b className="text-[0.86rem]">{d.corridor.name}</b>
              </span>
              <span>
                <span className="block text-[0.66rem] tracking-wider uppercase opacity-70">ETA variance</span>
                <b className="text-[0.86rem] text-[#fb923c]">{d.corridor.eta}</b>
              </span>
            </div>
          </div>
          <p className="mt-3 flex flex-wrap gap-x-3 text-[0.84rem]">
            <b>{d.corridor.total}</b> • <span className="text-ink-2">Zero Depot Intermediaries</span> • <b className="text-[#c2410c]">Fastag Auto-Toll Enabled</b>
          </p>
          <button onClick={() => setMapBig(true)} className="mt-1 text-[0.86rem] font-semibold text-[#c2410c]">
            View All Fleet Corridors →
          </button>
        </Box>
      </div>

      <Modal open={!!track} onClose={() => setTrack(null)} label="Track vehicle" className="max-w-lg p-6">
        {track ? (
          <>
            <p className="flex items-center gap-2 text-[1.15rem] font-semibold">
              <Radio size={18} className="text-red" /> {track.vehicle} · {track.id}
            </p>
            <p className="text-[0.86rem] text-ink-2">
              {track.carrier} → {track.farm}
            </p>
            <div className="mt-4">
              <CorridorMap rows={[{...track, status: 'In Transit'}]} />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[0.84rem]">
              <div className="rounded-lg bg-surface-2 p-2">
                <p className="text-ink-2">Payload</p>
                <b>{track.tons} T</b>
              </div>
              <div className="rounded-lg bg-surface-2 p-2">
                <p className="text-ink-2">Status</p>
                <b>{track.status}</b>
              </div>
              <div className="rounded-lg bg-surface-2 p-2">
                <p className="text-ink-2">Scale</p>
                <b>{track.loadingNote.split('•')[0]}</b>
              </div>
            </div>
            {track.status === 'In Transit' ? (
              <Button className="mt-4 w-full" onClick={() => (update(x => ({...x, rows: x.rows.map(r => (r.id === track.id ? {...r, status: 'Dispatched', loadingNote: 'Delivered • POD captured'} : r))})), setTrack(null), toast.success('Marked delivered', track.id))}>
                Mark delivered
              </Button>
            ) : null}
          </>
        ) : null}
      </Modal>
      <Modal open={!!alloc} onClose={() => setAlloc(null)} label="Allocate carrier" className="max-w-md p-6">
        {alloc ? (
          <>
            <p className="text-[1.15rem] font-semibold">Allocate carrier · {alloc.id}</p>
            <p className="text-[0.86rem] text-ink-2">
              {alloc.tons} T {alloc.product} → {alloc.farm}
            </p>
            <div className="mt-4 space-y-2">
              {d.carriers.map(c => (
                <label key={c} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border p-3', carrier === c ? 'border-brand bg-brand-soft' : 'border-line')}>
                  <input type="radio" name="carrier" checked={carrier === c} onChange={() => setCarrier(c)} className="accent-[var(--brand)]" /> {c}
                </label>
              ))}
            </div>
            <input value={vehicle} onChange={e => setVehicle(e.target.value.toUpperCase())} placeholder="Truck number, e.g. TS 07 UA 4410" className="mt-3 h-11 w-full rounded-xl border border-line bg-surface-2 px-3 outline-none focus:border-brand" />
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setAlloc(null)}>
                Cancel
              </Button>
              <Button onClick={assign}>Allocate</Button>
            </div>
          </>
        ) : null}
      </Modal>
      <Modal open={create} onClose={() => setCreate(false)} label="Create bulk order" className="max-w-md p-6">
        <p className="text-[1.15rem] font-semibold">Create bulk order</p>
        <div className="mt-4 space-y-3">
          <input value={form.farm} onChange={e => setForm({...form, farm: e.target.value})} placeholder="Recipient farm / facility *" className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3 outline-none focus:border-brand" />
          <input value={form.place} onChange={e => setForm({...form, place: e.target.value})} placeholder="Location (district, state)" className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3 outline-none focus:border-brand" />
          <select value={form.product} onChange={e => setForm({...form, product: e.target.value})} className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3">
            {['Maize Grain', 'Cattle Feed Mash', 'Soy Meal Extraction', 'Rice Bran', 'Fish Meal Powder'].map(p => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="mb-1 block text-[0.82rem] font-semibold">Payload (Ton)</span>
              <input type="number" min={1} max={60} value={form.tons} onChange={e => setForm({...form, tons: Number(e.target.value)})} className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3" />
            </label>
            <label>
              <span className="mb-1 block text-[0.82rem] font-semibold">Slot</span>
              <input type="time" value={form.slot} onChange={e => setForm({...form, slot: e.target.value})} className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3" />
            </label>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => setCreate(false)}>
            Cancel
          </Button>
          <Button onClick={createOrder}>Create</Button>
        </div>
      </Modal>
      <Modal open={mapBig} onClose={() => setMapBig(false)} label="Fleet corridors" className="max-w-5xl p-4">
        <CorridorMap rows={d.rows} big />
      </Modal>
    </div>
  );
}
