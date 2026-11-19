'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState} from 'react';
import {ArrowRight, Check, CircleCheck, Clock3, Info, Map as MapIcon, Minus, Navigation, Plus, Snowflake, Split, Truck, Warehouse} from 'lucide-react';
import {OrderSummaryCard, totalQty} from '@/components/orders/OrderParts';
import {Icon} from '@/components/ui/Icon';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {AllocationCandidate, SalesOrder} from '@/types';

/** Region map: delivery PIN, eligible warehouses, dashed routes. */
function RegionMap({o, candidates, assigned}: {o: SalesOrder; candidates: AllocationCandidate[]; assigned?: string}) {
  const [zoom, setZoom] = useState(1);
  const best = candidates[0]!;
  const pin = {x: best.x - 4, y: best.y + 12};
  const regionName = o.state === 'Madhya Pradesh' ? 'MADHYA PRADESH' : 'UTTAR PRADESH';
  return (
    <div className="relative h-80 overflow-hidden rounded-xl bg-blue-soft/60">
      <div className="absolute inset-0 transition-transform duration-300" style={{transform: `scale(${zoom})`, transformOrigin: `${pin.x}% ${pin.y}%`}}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          <path d="M8 22 Q20 6 46 10 Q70 4 92 18 L96 62 Q88 92 58 94 Q30 98 14 84 Q2 60 8 22 Z" fill="var(--blue-soft)" stroke="#bcd0ef" strokeWidth="0.4" />
          {candidates.map(c => (
            <line key={c.code} x1={pin.x} y1={pin.y} x2={c.x} y2={c.y} stroke={assigned?.includes(c.code) ? 'var(--brand)' : '#64748b'} strokeWidth={assigned?.includes(c.code) ? 0.7 : 0.35} strokeDasharray="1.4 1.2" />
          ))}
        </svg>
        <p className="absolute top-[12%] left-1/2 -translate-x-1/2 text-center text-[1.35rem] leading-tight font-bold tracking-[0.12em] text-ink-3/50">{regionName}</p>
        {candidates.map(c => {
          const on = assigned?.includes(c.code);
          return (
            <div key={c.code} className="absolute -translate-x-1/2 -translate-y-1/2" style={{left: `${c.x}%`, top: `${c.y}%`}}>
              <span className={cn('absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 rounded-md px-2 py-0.5 text-[0.7rem] font-semibold whitespace-nowrap shadow-card', on ? 'bg-brand text-white' : 'bg-surface text-ink')}>
                {c.name} ({c.distanceKm} km)
              </span>
              <span className={cn('grid size-6 place-items-center rounded-full ring-2 ring-white', on ? 'bg-brand text-white' : 'bg-ink-2 text-white')}>
                <Warehouse size={12} />
              </span>
            </div>
          );
        })}
        <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{left: `${pin.x}%`, top: `${pin.y}%`}}>
          <span className="grid size-7 place-items-center rounded-full bg-red text-white ring-4 ring-red/25">
            <Navigation size={13} />
          </span>
          <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-md bg-surface px-2 py-0.5 text-[0.7rem] font-semibold whitespace-nowrap shadow-card">
            Delivery PIN: {o.pin} ({o.place})
          </span>
        </div>
      </div>
      <div className="absolute right-3 bottom-3 flex flex-col overflow-hidden rounded-lg bg-surface shadow-card">
        <button onClick={() => setZoom(z => Math.min(z + 0.25, 2))} aria-label="Zoom in" className="grid size-8 place-items-center hover:bg-muted">
          <Plus size={15} />
        </button>
        <button onClick={() => setZoom(z => Math.max(z - 0.25, 1))} aria-label="Zoom out" className="grid size-8 place-items-center border-t border-line hover:bg-muted">
          <Minus size={15} />
        </button>
      </div>
    </div>
  );
}

export default function AllocatePage() {
  const {id} = useParams<{id: string}>();
  const res = useResource(() => warehouseRepository.sales.allocation(id), [id]);
  const [busy, setBusy] = useState('');
  const [details, setDetails] = useState(false);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const o = d.order;
  const assignedCode = d.candidates.find(c => o.warehouse?.includes(`(${c.code})`))?.code;
  const served = d.candidates.find(c => c.code === assignedCode) ?? d.candidates[0]!;

  const assign = async (c: AllocationCandidate) => {
    setBusy(c.code);
    try {
      await warehouseRepository.sales.assignWarehouse(o.id, c.code);
      toast.success('Warehouse assigned', `${o.id} → ${c.name} (${c.code})`);
      res.retry();
    } catch (e) {
      toast.error('Cannot assign', (e as Error).message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <Link href="/orders" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
            ← Back to orders
          </Link>
          <h1 className="mt-2 flex flex-wrap items-center gap-3 text-[clamp(1.6rem,2.8vw,2.1rem)] font-bold tracking-tight">
            Warehouse Allocations
            <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold tracking-normal', o.payment === 'Paid' ? 'bg-green-soft text-green' : 'bg-amber-soft text-[#b45309]')}>{o.payment === 'Paid' ? 'Payment Confirm' : 'Payment Pending'}</span>
          </h1>
          <p className="mt-1 text-ink-2">Operational alerts, assignments and completed handoffs.</p>
        </div>
        {assignedCode ? (
          <Button href={`/orders/${o.id}/task`} size="lg">
            {o.task ? 'View fulfilment task' : 'Create fulfilment task'} <ArrowRight size={16} />
          </Button>
        ) : null}
      </div>

      <OrderSummaryCard
        o={o}
        action={
          <button onClick={() => setDetails(true)} className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-soft px-3.5 text-[0.88rem] font-semibold hover:brightness-95">
            View Order Details
          </button>
        }
      />

      <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <Warehouse size={20} className="text-brand" />
          <h2 className="text-[1.2rem] font-semibold">Eligible Warehouses</h2>
          <span className="text-[0.86rem] text-ink-2">(Ranked by best fit)</span>
          <span title="Full stock first, then shortest distance" className="text-ink-3">
            <Info size={15} />
          </span>
        </div>
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-[0.9rem]">
            <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
              <tr>
                <th className="px-3 py-4">Rank</th>
                <th className="px-3 py-4">Warehouse</th>
                <th className="px-3 py-4">Available Stock</th>
                <th className="px-3 py-4">Distance</th>
                <th className="px-3 py-4">Est. Delivery</th>
                <th className="px-3 py-4">Delivery Area</th>
                <th className="px-3 py-4">Cold Storage</th>
                <th className="px-3 py-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {d.candidates.map((c, i) => {
                const on = c.code === assignedCode;
                const full = c.stock === 'All items available';
                return (
                  <tr key={c.code} className={cn(on && 'bg-surface-2')}>
                    <td className="px-3 py-5">
                      {on ? (
                        <span className="grid size-7 place-items-center rounded-full bg-green text-white">
                          <Check size={15} strokeWidth={3} />
                        </span>
                      ) : (
                        <span className="grid size-7 place-items-center rounded-full bg-blue-soft text-[0.82rem] font-semibold">{i + 1}</span>
                      )}
                    </td>
                    <td className="px-3 py-5">
                      <span className="block font-semibold">
                        {c.name} ({c.code})
                      </span>
                      <span className="text-[0.8rem] text-ink-2">{c.type}</span>
                    </td>
                    <td className="px-3 py-5">
                      <span className={cn('inline-flex items-center gap-1.5 font-semibold', full ? 'text-green' : 'text-amber')}>
                        <CircleCheck size={16} /> {c.stock}
                      </span>
                    </td>
                    <td className="px-3 py-5">
                      <span className="inline-flex items-center gap-1.5">
                        <Navigation size={14} className="rotate-45" /> {c.distanceKm} km
                      </span>
                    </td>
                    <td className="px-3 py-5">
                      <span className={cn('inline-flex items-center gap-1.5 font-semibold', c.sameDay && 'text-ink')}>
                        {c.sameDay ? <Truck size={15} className="text-red" /> : <Clock3 size={15} />} {c.eta}
                      </span>
                      <span className="block text-[0.8rem] text-ink-2">{c.etaHint}</span>
                    </td>
                    <td className="max-w-[160px] px-3 py-5 text-ink-2">{c.area}</td>
                    <td className="px-3 py-5">
                      <span className={cn('inline-flex items-center gap-1 font-semibold', c.cold ? 'text-blue' : 'text-ink-3')}>
                        <Snowflake size={15} /> {c.cold ? 'Yes' : 'No'}
                      </span>
                    </td>
                    <td className="px-3 py-5 text-center">
                      {on ? (
                        <span className="brand-gradient inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[0.88rem] font-semibold text-white">
                          <Check size={15} /> Assigned
                        </span>
                      ) : (
                        <Button size="sm" variant="soft" className="!bg-blue-soft !text-ink" loading={busy === c.code} disabled={!!busy || !!o.task} onClick={() => assign(c)}>
                          {assignedCode ? 'Reassign' : 'Assign'}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-[1.15rem] font-semibold">Order Items</h2>
              <span className="text-[0.86rem] text-ink-2">{assignedCode ? `${o.items.length} SKUs allocated` : `${o.items.length} SKUs pending allocation`}</span>
            </div>
            <table className="w-full text-left text-[0.9rem]">
              <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                <tr>
                  <th className="px-3 py-3">#</th>
                  <th className="px-3 py-3">Product (SKU)</th>
                  <th className="px-3 py-3 text-right">Qty</th>
                  <th className="px-3 py-3">Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {o.items.map((it, i) => (
                  <tr key={it.sku}>
                    <td className="px-3 py-3 text-ink-3">{i + 1}</td>
                    <td className="px-3 py-3">
                      <span className="flex items-center gap-2.5">
                        <span className="grid size-8 place-items-center rounded-lg bg-blue-soft text-brand">
                          <Icon name={it.icon} size={16} />
                        </span>
                        <b>{it.name}</b> <span className="font-mono text-[0.78rem] text-ink-3">({it.sku})</span>
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-bold">{fmt(it.qty)}</td>
                    <td className="px-3 py-3">{it.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
            <div className="flex items-center gap-2">
              <Split size={19} className="text-brand" />
              <h2 className="text-[1.15rem] font-semibold">Fallback Policy</h2>
              <span className="text-[0.86rem] text-ink-2">(Auto-triggers)</span>
            </div>
            <p className="mt-2 text-[0.88rem] text-ink-2">If preferred warehouse is not available or stock is exhausted at time of confirmation:</p>
            <ul className="mt-3 space-y-2.5">
              {d.fallback.map(f => (
                <li key={f} className="flex items-start gap-2.5 text-[0.9rem]">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-green-soft text-green">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  {f}
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
          <div className="mb-3 flex items-start gap-2">
            <MapIcon size={19} className="mt-0.5 text-brand" />
            <h2 className="flex-1 text-[1.15rem] font-semibold">Delivery Area &amp; Warehouse Map</h2>
            <span className="font-mono text-[0.74rem] text-ink-3">{o.state} Hub</span>
          </div>
          <RegionMap o={o} candidates={d.candidates} assigned={o.warehouse} />
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-surface-2 p-3">
            <span className="grid size-8 place-items-center rounded-full bg-red-soft text-red">
              <Navigation size={15} />
            </span>
            <span className="flex-1">
              <span className="block text-[0.72rem] font-semibold tracking-wider text-ink-2 uppercase">Service area</span>
              <span className="font-semibold">{served.area}</span>
            </span>
            <span className="rounded-md bg-green-soft px-2 py-1 text-[0.8rem] font-semibold text-green">✓ In Service Area</span>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <Split size={19} className="text-brand" />
          <h2 className="text-[1.15rem] font-semibold">Allocation Rules</h2>
          <span className="text-[0.86rem] text-ink-2">(How it works)</span>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {d.rules.map((r, i) => {
            const last = i === d.rules.length - 1;
            return (
              <li key={r.title} className={cn('flex flex-col items-center rounded-xl p-5 text-center', last ? 'bg-orange-soft' : 'bg-blue-soft/60')}>
                <span className={cn('grid size-10 place-items-center rounded-full', last ? 'bg-brand text-white' : 'bg-surface text-brand shadow-card')}>
                  <Icon name={r.icon} size={18} />
                </span>
                <p className={cn('mt-2 font-semibold', last && 'text-brand')}>{r.title}</p>
                <p className="text-[0.82rem] text-ink-2">{r.title === 'Match PIN' ? `Find warehouses serving ${o.pin}` : r.body}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <Modal open={details} onClose={() => setDetails(false)} label="Order details" className="max-w-md p-6">
        <p className="text-[1.15rem] font-semibold">{o.id}</p>
        <dl className="mt-4 space-y-2.5 text-[0.9rem]">
          {(
            [
              ['Customer', `${o.customer}, ${o.place}`],
              ['Delivery PIN', o.pin],
              ['Payment', o.payment],
              ['Delivery type', o.deliveryType],
              ['Warehouse', o.warehouse ?? 'Not assigned'],
              ['Total quantity', `${fmt(totalQty(o))} units`],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-line pb-2">
              <dt className="text-ink-2">{k}</dt>
              <dd className="text-right font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <Button className="mt-5 w-full" onClick={() => setDetails(false)}>
          Close
        </Button>
      </Modal>
    </div>
  );
}
