'use client';
import {useMemo, useState} from 'react';
import {Box as BoxIcon, CalendarClock, CalendarDays, CheckCircle2, CirclePlus, Clock3, Hourglass, Info, Lock, LockOpen, Map as MapIcon, MessageSquareText, ReceiptText, RefreshCw, Route, Split, Trash2, Truck, Warehouse} from 'lucide-react';
import {Box, OpsHead, Tag} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Leg = OpsDb['split']['legs'][number];
const STRATEGIES = ['Least Cost Multi-Hub', 'Fastest Delivery', 'Fewest Shipments'];
const LEG_COLOR = ['#c2410c', '#2563eb', '#7c3aed', '#0f766e'];

export default function SplitBackorderPage() {
  const {data: d, update, status, error, retry} = useOps('split');
  const [tab, setTab] = useState<'split' | 'partial' | 'backorder'>('split');
  const [cancel, setCancel] = useState(false);
  const total = useMemo(() => (d?.legs ?? []).reduce((t, l) => t + (l.qty || 0), 0), [d]);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const o = d.order;
  const node = (code: string) => d.nodes.find(n => n.code === code)!;
  const remainder = o.qty - total;
  const over = d.legs.find(l => l.qty > node(l.node).onHand);
  const resolvedPct = Math.min(100, Math.round((total / o.qty) * 100));
  const primary = d.nodes[0]!;
  const deficit = Math.max(o.qty - primary.onHand, 0);
  const locked = d.executed;

  const setLeg = (id: string, patch: Partial<Leg>) => update(x => ({...x, legs: x.legs.map(l => (l.id === id ? {...l, ...patch} : l))}));
  const addLeg = () => {
    const free = d.nodes.find(n => !d.legs.some(l => l.node === n.code));
    if (!free) return toast.info('Every node already has a leg');
    update(x => ({...x, legs: [...x.legs, {id: `L${Date.now()}`, node: free.code, qty: Math.max(Math.min(remainder, free.onHand), 0), window: 'Backorder / Next Slot', dispatch: '22 Jan 2025 • 09:00 AM Slot', slotNote: 'ETA +36h', fleet: 'Regional Logistics Partner (3PL)', dock: 'Vehicle auto-dispatch on confirmation', state: 'Route Proposed', locked: false}]}));
  };
  const applyStrategy = (s: string) => {
    // Re-balance: fastest = nearest-first; least cost & fewest = primary first, then the next largest stock.
    const order = s === 'Fastest Delivery' ? [...d.nodes].sort((a, b) => a.km - b.km) : s === 'Fewest Shipments' ? [...d.nodes].sort((a, b) => b.onHand - a.onHand) : d.nodes;
    let left = o.qty;
    const qty = new Map(order.map(n => {
      const q = Math.min(n.onHand, left);
      left -= q;
      return [n.code, q];
    }));
    update(x => ({...x, strategy: s, legs: x.legs.map(l => (l.locked ? l : {...l, qty: qty.get(l.node) ?? 0}))}));
    toast.info('Strategy applied', s);
  };
  const execute = () => {
    if (over) return toast.error('Over allocation', `${node(over.node).name} only has ${node(over.node).onHand} bags`);
    if (remainder !== 0) return toast.error(remainder > 0 ? `${remainder} bags unallocated` : `${-remainder} bags over the order`, 'Legs must add up to the ordered quantity.');
    if (d.checklist.some(c => !c.done)) return toast.error('Complete the SOP checklist first');
    update(x => ({...x, executed: true, legs: x.legs.filter(l => l.qty > 0).map(l => ({...l, state: 'Released to Pick'}))}));
    toast.success('Split fulfilment executed', `${d.legs.filter(l => l.qty > 0).length} shipments released · customer notified`);
  };
  const notice = `"Dear ${o.customer}, Order #${o.id} will arrive in ${d.legs.filter(l => l.qty).length} consignment${d.legs.filter(l => l.qty).length > 1 ? 's' : ''}: ${d.legs
    .filter(l => l.qty)
    .map(l => `${l.qty} Bags on ${l.dispatch.split(' •')[0]}`)
    .join(' and ')}. No extra delivery charge."`;

  return (
    <div className="rise space-y-5">
      <OpsHead
        crumbs={['Core Operations', 'Order Fulfilment', 'Split, Partial & Backorder']}
        title="Split, Partial & Backorder Configuration"
        badge={<span className="rounded-md bg-amber-soft px-2 py-0.5 text-[0.74rem] font-bold text-[#9a3412]">W3.14 FLOW</span>}
        subtitle="Intelligently split order shipments across multiple warehouse nodes or dispatch dates when single-node stock is insufficient."
        actions={
          <>
            <span className="inline-flex items-center gap-2 rounded-xl bg-blue-soft px-3 py-2 text-[0.86rem] font-semibold text-blue">
              <Split size={16} /> Routing Engine: FEFO Auto
            </span>
            <button onClick={() => (retry(), toast.info('Stock refreshed'))} aria-label="Refresh" className="grid size-10 place-items-center rounded-xl bg-surface-2">
              <RefreshCw size={16} />
            </button>
          </>
        }
      />

      <Box className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <span className="brand-gradient grid size-12 place-items-center rounded-xl text-white">
            <Split size={22} />
          </span>
          <div>
            <p className="flex items-baseline gap-2 text-[1.15rem] font-bold">
              {o.id} <span className="text-[0.74rem] font-normal text-ink-2">{o.po}</span>
            </p>
            <p className="text-[0.88rem]">{o.customer}</p>
            <p className="text-[0.78rem] text-ink-3">{o.place}</p>
          </div>
          <div className="flex flex-1 flex-wrap gap-6 rounded-xl bg-blue-soft/50 px-4 py-3">
            <div>
              <p className="text-[0.7rem] font-semibold tracking-wider text-ink-2 uppercase">Ordered SKU</p>
              <p className="font-semibold">{o.sku}</p>
              <p className="font-mono text-[0.74rem] text-ink-2">{o.skuCode}</p>
            </div>
            <div>
              <p className="text-[0.7rem] font-semibold tracking-wider text-ink-2 uppercase">Ordered payload</p>
              <p>
                <b className="text-[1.6rem]">{o.qty}</b> Bags ({(o.qty * 0.05).toFixed(1)} Metric Tons)
              </p>
            </div>
            <div>
              <p className="text-[0.7rem] font-semibold tracking-wider text-ink-2 uppercase">Requested SLA</p>
              <p className="flex items-center gap-1.5 font-semibold">
                <Clock3 size={15} className="text-blue" /> {o.sla}
              </p>
            </div>
          </div>
          <div className="min-w-56 rounded-xl bg-surface-2 p-3">
            <p className="flex justify-between text-[0.72rem] font-semibold tracking-wider uppercase">
              Allocation fit <span className={remainder === 0 ? 'text-brand' : 'text-red'}>{resolvedPct}% Resolved</span>
            </p>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted">
              {d.legs.map((l, i) => (
                <span key={l.id} style={{width: `${(l.qty / o.qty) * 100}%`, background: LEG_COLOR[i % 4]}} />
              ))}
            </div>
            <p className="mt-1.5 flex flex-wrap gap-x-3 text-[0.76rem] text-ink-2">
              {d.legs.map((l, i) => (
                <span key={l.id} className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full" style={{background: LEG_COLOR[i % 4]}} /> {l.node}: {l.qty} Bags
                </span>
              ))}
            </p>
          </div>
        </div>
        {deficit > 0 ? (
          <p className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-blue-soft/60 px-4 py-3 text-[0.9rem]">
            <BoxIcon size={20} className="text-red" />
            <span className="flex-1">
              <b className="text-red">Node Shortage Detected:</b> Central Warehouse (CW01) has only <b>{primary.onHand} Bags available</b> in primary picking bays. Remaining <b>{deficit} Bags</b> must be fulfilled from an alternative node or scheduled on backorder to guarantee customer SLA.
            </span>
            <span className="rounded-lg bg-surface px-3 py-1.5 font-semibold shadow-card">Deficit: {deficit} Bags</span>
          </p>
        ) : null}
      </Box>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-blue-soft/50 p-1.5">
        {(
          [
            ['split', 'Split Order Allocation', Split, locked ? 'DONE' : 'ACTIVE'],
            ['partial', 'Partial Fulfilment', Hourglass, d.partial.length],
            ['backorder', 'Backorder Queue', CalendarDays, d.backorder.length],
          ] as const
        ).map(([id, l, I, n]) => (
          <button key={id} onClick={() => setTab(id)} className={cn('inline-flex h-10 items-center gap-2 rounded-lg px-4 text-[0.9rem] font-semibold', tab === id ? 'bg-[#b23a0b] text-white' : 'text-ink-2')}>
            <I size={16} /> {l} <span className={cn('rounded-md px-1.5 text-[0.7rem]', tab === id ? 'bg-white/25' : 'bg-surface')}>{n}</span>
          </button>
        ))}
      </div>

      {tab === 'split' ? (
        <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
          <div className="space-y-4">
            <label className="flex items-center gap-2 text-[0.88rem] text-ink-2">
              Split Optimization Strategy:
              <select value={d.strategy} disabled={locked} onChange={e => applyStrategy(e.target.value)} className="h-9 rounded-lg border border-line bg-surface px-2 font-semibold text-ink">
                {STRATEGIES.map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            {d.legs.map((l, i) => {
              const n = node(l.node);
              const overN = l.qty > n.onHand;
              return (
                <Box key={l.id} className="overflow-hidden">
                  <div className="flex flex-wrap items-center gap-3 bg-blue-soft/40 px-4 py-3">
                    <span className="grid size-8 place-items-center rounded-lg font-bold text-white" style={{background: LEG_COLOR[i % 4]}}>
                      {i + 1}
                    </span>
                    <p className="flex-1 text-[1.05rem] font-semibold">
                      Shipment Leg {i + 1} (Split {String.fromCharCode(65 + i)}) <span className="text-[0.82rem] font-normal text-ink-2">{i === 0 ? 'Origin Node: Central Hub' : 'Secondary Inter-Hub Fulfilment'}</span>
                    </p>
                    <span className={cn('inline-flex items-center gap-1 text-[0.82rem] font-semibold', l.state === 'Route Proposed' ? 'text-blue' : 'text-[#c2410c]')}>
                      {l.state === 'Route Proposed' ? <Route size={14} /> : '●'} {l.state}
                    </span>
                    {i > 0 && !locked ? (
                      <button onClick={() => update(x => ({...x, legs: x.legs.filter(y => y.id !== l.id)}))} aria-label={`Remove leg ${i + 1}`} className="text-ink-3 hover:text-red">
                        <Trash2 size={16} />
                      </button>
                    ) : null}
                  </div>
                  <div className="grid gap-4 p-4 sm:grid-cols-2">
                    <div>
                      <p className="mb-1.5 flex justify-between text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                        {i ? 'Alternative warehouse node' : 'Warehouse node'} {i ? <span className="text-brand normal-case">{n.distance}</span> : null}
                      </p>
                      <label className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
                        <Warehouse size={18} className="text-brand" />
                        <span className="min-w-0 flex-1">
                          <select value={l.node} disabled={locked || l.locked} onChange={e => setLeg(l.id, {node: e.target.value})} className="w-full bg-transparent font-semibold outline-none">
                            {d.nodes.map(x => (
                              <option key={x.code} value={x.code} disabled={x.code !== l.node && d.legs.some(y => y.node === x.code)}>
                                {x.name} (Stock: {x.onHand})
                              </option>
                            ))}
                          </select>
                          <span className="text-[0.8rem] text-ink-2">Current Node On-Hand: {n.onHand} Bags Available</span>
                        </span>
                      </label>
                    </div>
                    <div>
                      <p className="mb-1.5 flex justify-between text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                        Allocated quantity <span className={cn('normal-case', overN ? 'text-red' : 'text-brand')}>{i ? `Remaining Shortage (${Math.max(o.qty - d.legs.slice(0, i).reduce((t, y) => t + y.qty, 0), 0)})` : `Max Available (${n.onHand})`}</span>
                      </p>
                      <div className="flex items-center gap-2">
                        <label className={cn('flex flex-1 items-center gap-2 rounded-xl border bg-surface-2 px-3', overN ? 'border-red' : 'border-transparent')}>
                          <input type="number" min={0} value={l.qty} disabled={locked || l.locked} onChange={e => setLeg(l.id, {qty: Math.max(0, Math.floor(Number(e.target.value) || 0))})} aria-label={`Leg ${i + 1} quantity`} className="h-11 w-20 bg-transparent text-[1.1rem] font-bold outline-none" />
                          <span className="ml-auto text-[0.86rem] text-ink-2">Bags ({fmt(l.qty * 50)} kg)</span>
                        </label>
                        <button disabled={locked} onClick={() => setLeg(l.id, {locked: !l.locked})} aria-label={l.locked ? 'Unlock quantity' : 'Lock quantity'} className={cn('grid size-11 place-items-center rounded-xl', l.locked ? 'bg-brand-soft text-brand' : 'bg-surface-2 text-ink-2')}>
                          {l.locked ? <Lock size={16} /> : <LockOpen size={16} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <p className="mb-1.5 text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">Dispatch window</p>
                      <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
                        {i ? <CalendarClock size={18} className="text-ink-2" /> : <CalendarDays size={18} className="text-red" />}
                        <span className="flex-1">
                          <b className="block text-[0.9rem]">{l.window}</b>
                          <span className="text-[0.8rem] text-ink-2">Dispatch: {l.dispatch}</span>
                        </span>
                        <span className={cn('text-[0.76rem] font-semibold', i ? 'text-ink-2' : 'rounded-md bg-blue-soft px-2 py-0.5')}>{l.slotNote}</span>
                      </div>
                    </div>
                    <div>
                      <p className="mb-1.5 text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">Assigned fleet &amp; dock</p>
                      <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
                        <Truck size={18} className="text-blue" />
                        <span className="flex-1">
                          <b className="block text-[0.9rem]">{l.fleet}</b>
                          <span className="text-[0.8rem] text-ink-2">{l.dock}</span>
                        </span>
                        {i ? <Tag tone="grey">TBD</Tag> : <Info size={16} className="text-ink-3" />}
                      </div>
                    </div>
                  </div>
                </Box>
              );
            })}
            {!locked ? (
              <button onClick={addLeg} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-blue-soft/60 font-semibold text-[#c2410c] hover:bg-blue-soft">
                <CirclePlus size={18} /> Add Another Split Line / Backorder Leg
              </button>
            ) : null}
            <Box className="p-5">
              <p className="mb-3 flex items-center gap-2 text-[1.1rem] font-semibold">
                <MapIcon size={18} className="text-brand" /> <span className="flex-1">Multi-Nodal Dispatch Corridors</span> <span className="text-[0.8rem] font-normal text-ink-2">Live Traffic &amp; SLA Estimated</span>
              </p>
              <div className="relative h-56 overflow-hidden rounded-xl bg-blue-soft/50">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
                  {d.legs.map((l, i) => {
                    const p = [
                      [20, 75],
                      [62, 85],
                      [40, 30],
                    ][d.nodes.findIndex(n => n.code === l.node)] ?? [20, 75];
                    return <path key={l.id} d={`M${p[0]} ${p[1]} Q ${(p[0]! + 62) / 2} ${Math.min(p[1]!, 35) - 10} 62 38`} stroke={LEG_COLOR[i % 4]} strokeWidth="0.8" strokeDasharray="2 1.5" fill="none" className="route-dash" />;
                  })}
                </svg>
                {d.nodes.map((n, i) => {
                  const pos = [
                    [20, 75],
                    [62, 85],
                    [40, 30],
                  ][i]!;
                  const leg = d.legs.find(l => l.node === n.code);
                  return (
                    <div key={n.code} className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{left: `${pos[0]}%`, top: `${pos[1]}%`}}>
                      <span className={cn('mx-auto grid size-9 place-items-center rounded-full text-white ring-4', leg ? 'ring-white/80' : 'opacity-40 ring-transparent')} style={{background: leg ? LEG_COLOR[d.legs.indexOf(leg) % 4] : '#94a3b8'}}>
                        <Warehouse size={15} />
                      </span>
                      <span className="mt-1 block rounded bg-surface px-1.5 text-[0.7rem] font-semibold whitespace-nowrap shadow-card">
                        {n.code} ({leg?.qty ?? 0} Bags)
                      </span>
                    </div>
                  );
                })}
                <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{left: '62%', top: '38%'}}>
                  <span className="mx-auto grid size-10 place-items-center rounded-full bg-red text-white ring-4 ring-red/25">
                    <MapIcon size={16} />
                  </span>
                  <span className="mt-1 block rounded bg-surface px-1.5 text-[0.7rem] font-semibold whitespace-nowrap shadow-card">{o.customer.split(' ')[0]} Poultry (Destination)</span>
                </div>
              </div>
            </Box>
          </div>

          <div className="space-y-5">
            <Box className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-[1.15rem] font-semibold">Order Split Summary</p>
                <span className={cn('text-[0.8rem] font-semibold', remainder === 0 ? 'text-[#c2410c]' : 'text-red')}>{remainder === 0 ? '100% Balanced' : 'Unbalanced'}</span>
              </div>
              <dl className="mt-4 space-y-2 text-[0.9rem]">
                <div className="flex justify-between">
                  <dt className="text-ink-2">Total Required Quantity</dt>
                  <dd className="text-[1.05rem] font-semibold">{o.qty} Bags</dd>
                </div>
                {d.legs.map((l, i) => (
                  <div key={l.id} className="flex justify-between">
                    <dt className="flex items-center gap-2 text-ink-2">
                      <span className="size-2.5 rounded-full" style={{background: LEG_COLOR[i % 4]}} /> Leg {i + 1} ({l.node})
                    </dt>
                    <dd className="font-semibold">{l.qty} Bags</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 flex justify-between border-t border-line pt-3 font-semibold">
                Allocated Across Splits <span className="text-[1.1rem] text-[#c2410c]">{total} / {o.qty} Bags</span>
              </p>
              <p className={cn('mt-2 flex justify-between rounded-lg px-3 py-2 text-[0.84rem]', remainder === 0 ? 'bg-blue-soft/60' : 'bg-red-soft text-red')}>
                Unallocated Remainder <b className={remainder === 0 ? 'text-[#c2410c]' : ''}>{remainder} Bags {remainder === 0 ? '(Zero Loss)' : ''}</b>
              </p>
              <div className="mt-4 rounded-xl bg-surface-2 p-3 text-[0.84rem]">
                <p className="flex items-center gap-1.5 font-bold text-[#c2410c]">
                  <ReceiptText size={15} /> FREIGHT VARIANCE POLICY
                </p>
                <p className="mt-1 text-ink-2">Single unified invoice billed to customer. FarmX Internal Inter-Node Subsidies absorb multi-dispatch logistics overhead:</p>
                <p className="mt-2 flex justify-between font-semibold">
                  Customer Surcharge: <span className="text-[#c2410c]">₹0.00 (Zero Cost)</span>
                </p>
              </div>
              <div className="mt-3 rounded-xl bg-surface-2 p-3 text-[0.84rem]">
                <p className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquareText size={15} className="text-blue" /> CUSTOMER NOTICE PREVIEW
                  </span>
                  <span className="font-normal text-ink-2">Auto-SMS &amp; WhatsApp</span>
                </p>
                <p className="mt-2 text-ink-2 italic">{notice}</p>
              </div>
              {locked ? (
                <p className="mt-4 flex items-center gap-2 rounded-xl bg-green-soft px-3 py-3 font-semibold text-green">
                  <CheckCircle2 size={18} /> Split executed · shipments released to pick
                </p>
              ) : (
                <Button size="lg" className="mt-4 w-full" onClick={execute}>
                  <CheckCircle2 size={17} /> Save &amp; Execute Split Fulfilment
                </Button>
              )}
              <button onClick={() => setCancel(true)} className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl font-semibold hover:bg-muted">
                <RefreshCw size={15} /> Cancel &amp; Re-route Entire Order
              </button>
            </Box>
            <Box className="p-5">
              <p className="text-[0.78rem] font-bold tracking-wider text-ink-2 uppercase">Split Fulfilment SOP Checklist</p>
              <ul className="mt-3 space-y-2">
                {d.checklist.map((c, i) => (
                  <li key={c.label}>
                    <label className="flex cursor-pointer items-start gap-2.5 text-[0.88rem]">
                      <input type="checkbox" checked={c.done} disabled={locked} onChange={() => update(x => ({...x, checklist: x.checklist.map((y, j) => (j === i ? {...y, done: !y.done} : y))}))} className="mt-0.5 size-4 accent-[#c2410c]" />
                      {c.label}
                    </label>
                  </li>
                ))}
              </ul>
            </Box>
          </div>
        </div>
      ) : null}

      {tab !== 'split' ? (
        <Box className="overflow-hidden">
          <table className="w-full text-left text-[0.9rem]">
            <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
              {tab === 'partial' ? (
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Shipped / Ordered</th>
                  <th className="px-3 py-3">State</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              ) : (
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">SKU</th>
                  <th className="px-3 py-3 text-right">Qty</th>
                  <th className="px-3 py-3">Expected stock</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-line">
              {tab === 'partial'
                ? d.partial.map(p => (
                    <tr key={p.id}>
                      <td className="px-5 py-3.5 font-semibold">{p.id}</td>
                      <td className="px-3 py-3.5">{p.customer}</td>
                      <td className="px-3 py-3.5">
                        <b>{p.shipped}</b> / {p.ordered}
                        <div className="mt-1 h-1.5 w-32 rounded-full bg-muted">
                          <div className="h-full rounded-full bg-brand" style={{width: `${(p.shipped / p.ordered) * 100}%`}} />
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <Tag tone={p.status === 'Ready to split' ? 'green' : p.status === 'Backordered' ? 'blue' : 'amber'}>{p.status}</Tag>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={p.status === 'Backordered'}
                          onClick={() => {
                            update(x => ({...x, partial: x.partial.map(y => (y.id === p.id ? {...y, status: 'Backordered'} : y)), backorder: [{id: p.id, customer: p.customer, sku: 'FEED-001', qty: p.ordered - p.shipped, eta: '24 Jan 2025'}, ...x.backorder]}));
                            toast.success('Balance backordered', `${p.ordered - p.shipped} units of ${p.id}`);
                          }}>
                          Backorder balance
                        </Button>
                      </td>
                    </tr>
                  ))
                : d.backorder.map(b => (
                    <tr key={`${b.id}${b.sku}`}>
                      <td className="px-5 py-3.5 font-semibold">{b.id}</td>
                      <td className="px-3 py-3.5">{b.customer}</td>
                      <td className="px-3 py-3.5 font-mono text-[0.84rem]">{b.sku}</td>
                      <td className="px-3 py-3.5 text-right font-semibold">{b.qty}</td>
                      <td className="px-3 py-3.5">{b.eta}</td>
                      <td className="px-5 py-3.5 text-right">
                        <Button size="sm" onClick={() => (update(x => ({...x, backorder: x.backorder.filter(y => !(y.id === b.id && y.sku === b.sku))})), toast.success('Released to pick', `${b.id} · ${b.qty} units`))}>
                          Release
                        </Button>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </Box>
      ) : null}

      <Modal open={cancel} onClose={() => setCancel(false)} label="Re-route" className="max-w-md p-6">
        <p className="text-[1.15rem] font-semibold">Cancel split &amp; re-route {o.id}?</p>
        <p className="mt-2 text-[0.9rem] text-ink-2">All legs are cleared and the whole order goes back to the routing engine as one shipment.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => setCancel(false)}>
            Keep split
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              update(x => ({...x, executed: false, legs: [{...x.legs[0]!, qty: x.order.qty, locked: false, state: 'Ready to Pick'}]}));
              setCancel(false);
              toast.info('Order re-routed as a single shipment', 'CW01 will be short until stock arrives.');
            }}>
            Re-route
          </Button>
        </div>
      </Modal>
    </div>
  );
}
