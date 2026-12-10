'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useMemo, useState, type ReactNode} from 'react';
import {ArrowDown, ArrowRight, ArrowUp, BarChart3, Box, CalendarDays, CircleCheck, Clock, Filter, History, MapPin, Package, PieChart, Search, Truck} from 'lucide-react';
import {PCheck, PickSelect, PTag, Thumb} from '@/components/pickpack/PickKit';
import {DHeader, DR} from '@/components/dispatch/DispatchKit';
import {OrderDetailsModal} from '@/components/dispatch/OrderDetailsModal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {ASSETS} from '@/constants/assets';
import {cn, useResource} from '@/lib/hooks';
import {dispatchOpsRepository as repo, type ReadyData} from '@/repositories/dispatch-ops.repository';
import type {Priority, ReadyKpi, ReadyOrder} from '@/mocks/dispatch-ops.mock';

export default function ReadyForDispatchPage() {
  const {status, data, error, retry} = useResource(repo.ready);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <ReadyList data={data} />;
}

const KPI_ICON: Record<ReadyKpi['icon'], ReactNode> = {
  box: <Box size={18} />,
  pack: <Package size={18} />,
  truck: <Truck size={18} />,
  clock: <Clock size={18} />,
  check: <CircleCheck size={18} />,
};
const PRIORITY_TONE: Record<Priority, 'red' | 'amber' | 'green'> = {High: 'red', Medium: 'amber', Low: 'green'};
type Chip = 'all' | 'high' | 'urgent';

function Donut({segments, size, stroke, children}: {segments: {value: number; color: string}[]; size: number; stroke: number; children: ReactNode}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="relative shrink-0" style={{width: size, height: size}}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        {segments.map((s, i) => {
          const len = (s.value / 100) * c;
          const el = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke} strokeDasharray={`${Math.max(len - 1, 0)} ${c - len + 1}`} strokeDashoffset={-acc} />;
          acc += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

const inVehicleBand = (band: string, pallets: number) => (band.startsWith('Up to') ? pallets <= 5 : band.startsWith('6') ? pallets >= 6 && pallets <= 8 : band.startsWith('9') ? pallets >= 9 : true);

function ReadyList({data}: {data: ReadyData}) {
  const f = data.filters;
  const [date, setDate] = useState(f.dates[0]);
  const [q, setQ] = useState('');
  const [zone, setZone] = useState(f.zones[0]);
  const [prio, setPrio] = useState(f.priorities[0]);
  const [veh, setVeh] = useState(f.vehicle[0]);
  const [chip, setChip] = useState<Chip>('all');
  const [sel, setSel] = useState<string[]>(data.orders.length ? [data.orders[0].id] : []);
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.orders.filter(
      o =>
        (!term || o.id.toLowerCase().includes(term) || o.customer.toLowerCase().includes(term) || o.items.some(i => i.name.toLowerCase().includes(term))) &&
        (zone === f.zones[0] || o.zone === zone) &&
        (prio === f.priorities[0] || o.priority === prio) &&
        (veh === f.vehicle[0] || inVehicleBand(veh, o.pallets)) &&
        (chip === 'all' || (chip === 'high' ? o.priority === 'High' : o.urgent)),
    );
  }, [data.orders, q, zone, prio, veh, chip, f]);
  const allOn = rows.length > 0 && rows.every(r => sel.includes(r.id));
  const toggle = (id: string, on: boolean) => setSel(s => (on ? [...s, id] : s.filter(x => x !== id)));

  const tabs = [
    {label: `Ready for Dispatch (${data.counts.ready})`, icon: <Truck size={16} />, href: null},
    {label: 'Dispatch Batches', icon: <Package size={16} />, href: DR.logistics},
    {label: 'Live Deliveries', icon: <MapPin size={16} />, href: DR.tracking},
    {label: 'Delivery History', icon: <History size={16} />, href: DR.pod},
  ];
  const chips: {id: Chip; label: string; cls: string; on: string}[] = [
    {id: 'all', label: `All Orders (${data.counts.ready})`, cls: 'border-brand/40 bg-orange-soft text-brand', on: 'ring-2 ring-brand/40'},
    {id: 'high', label: `High (${data.counts.high})`, cls: 'border-red/30 bg-red-soft text-red', on: 'ring-2 ring-red/40'},
    {id: 'urgent', label: `Urgent (${data.counts.urgent})`, cls: 'border-[#f6c56b] bg-[#fff6e0] text-[#b4570d]', on: 'ring-2 ring-[#f6c56b]'},
  ];

  return (
    <div className="space-y-5">
      <DHeader
        home={false}
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Ready for Dispatch'}]}
        title="07.02 Ready for Dispatch – Orders List"
        subtitle="Orders that are packed, verified, and ready to be loaded for delivery."
        right={
          <span className="relative inline-flex items-center">
            <CalendarDays size={16} className="pointer-events-none absolute left-4 z-10 text-ink-2" />
            <PickSelect label="Dispatch date" value={date} options={f.dates} onChange={setDate} className="w-[218px] [&_select]:h-12 [&_select]:rounded-2xl [&_select]:pl-11 [&_select]:text-[0.92rem]" />
          </span>
        }
      />

      <nav aria-label="Dispatch views" className="no-scrollbar flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
        {tabs.map(t =>
          t.href ? (
            <Link key={t.label} href={t.href} className="inline-flex shrink-0 items-center gap-2 rounded-xl px-5 py-2.5 text-[0.88rem] text-ink-2 hover:text-ink">
              {t.icon} {t.label}
            </Link>
          ) : (
            <span key={t.label} aria-current="page" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-5 py-2.5 text-[0.88rem] font-semibold text-white shadow-[0_8px_18px_-10px_#ff5a14]">
              {t.icon} {t.label}
            </span>
          ),
        )}
      </nav>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {data.kpis.map(k => (
          <section key={k.label} className="flex min-w-0 items-center gap-3 rounded-[18px] border border-line bg-surface px-4 py-4 shadow-card">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-ink-2">{KPI_ICON[k.icon]}</span>
            <div className="min-w-0">
              <p className="truncate text-[0.76rem] text-ink-2">{k.label}</p>
              <p className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[1.5rem] leading-none font-bold">{k.value}</span>
                <span className={cn('inline-flex items-center text-[0.72rem] font-semibold', k.good ? 'text-green' : 'text-red')}>
                  {k.up ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                  {k.delta}
                </span>
              </p>
            </div>
          </section>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.25fr_0.82fr]">
        <section className="min-w-0 rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[0.98rem] font-bold">
            <PieChart size={16} /> Dispatch Mix by Channel
          </h2>
          <div className="mt-4 flex items-center gap-4">
            <Donut segments={data.channels.map(c => ({value: c.pct, color: c.color}))} size={116} stroke={20}>
              <span>
                <b className="block text-[1.4rem] leading-none">{data.counts.ready}</b>
                <span className="text-[0.72rem] text-ink-2">Orders</span>
              </span>
            </Donut>
            <ul className="min-w-0 flex-1 space-y-2 text-[0.78rem]">
              {data.channels.map(c => (
                <li key={c.label} className="flex items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full" style={{background: c.color}} />
                  <span className="min-w-0 flex-1 truncate">{c.label}</span>
                  <b>{c.pct}%</b>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="min-w-0 rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[0.98rem] font-bold">
            <BarChart3 size={16} /> Orders by Zone
          </h2>
          <ul className="mt-4 space-y-2.5 text-[0.78rem]">
            {data.zones.map(z => (
              <li key={z.label} className="flex items-center gap-3">
                <span className="w-[104px] shrink-0">{z.label}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full" style={{width: `${(z.pct / 40) * 100}%`, background: z.color}} />
                </span>
                <b className="w-9 text-right">{z.pct}%</b>
              </li>
            ))}
          </ul>
        </section>

        <section className="relative hidden min-h-[180px] overflow-hidden rounded-[20px] border border-[#fde3cf] bg-[#fdf3ea] p-2 shadow-card lg:block">
          <div className="relative h-full min-h-[120px] overflow-hidden rounded-xl">
            <Image src={ASSETS.truckPhoto.src} alt={ASSETS.truckPhoto.alt} fill sizes="260px" className="object-cover" />
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative min-w-[200px] flex-1 basis-[220px]">
          <span className="sr-only">Search orders</span>
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search orders, customers or items..." className="h-10 w-full rounded-full border border-line bg-surface pr-4 pl-10 text-[0.8rem] shadow-card outline-none focus:border-brand" />
        </label>
        <span className="relative inline-flex items-center">
          <Filter size={13} className="pointer-events-none absolute left-3.5 z-10 text-ink-2" />
          <PickSelect label="Zone" value={zone} options={f.zones} onChange={setZone} className="w-[122px] [&_select]:h-10 [&_select]:rounded-full [&_select]:pl-9 [&_select]:text-[0.8rem]" />
        </span>
        <PickSelect label="Priority" value={prio} options={f.priorities} onChange={setPrio} className="w-[124px] [&_select]:h-10 [&_select]:rounded-full [&_select]:text-[0.8rem]" />
        <PickSelect label="Vehicle need" value={veh} options={f.vehicle} onChange={setVeh} className="w-[124px] [&_select]:h-10 [&_select]:rounded-full [&_select]:text-[0.8rem]" />
        {chips.map(c => (
          <button key={c.id} type="button" aria-pressed={chip === c.id} onClick={() => setChip(c.id)} className={cn('h-9 rounded-full border px-3.5 text-[0.8rem] font-semibold', c.cls, chip === c.id && c.on)}>
            {c.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-separate border-spacing-0 text-left text-[0.8rem]">
          <thead>
            <tr className="text-[0.7rem] tracking-wide text-ink-2 uppercase">
              <th className="w-10 px-3 py-3">
                <PCheck checked={allOn} onChange={on => setSel(on ? rows.map(r => r.id) : [])} className="[&>span:first-of-type]:mt-0">
                  <span className="sr-only">Select all</span>
                </PCheck>
              </th>
              {['Order ID', 'Customer', 'Items', 'Route Zone', 'Packed Status', 'Priority', 'Vehicle Need', 'Dispatch ETA'].map(h => (
                <th key={h} className="px-3 py-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(o => (
              <Row key={o.id} o={o} on={sel.includes(o.id)} assigned={data.assigned.includes(o.id)} onToggle={v => toggle(o.id, v)} onOpen={() => setOpen(o.id)} />
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-ink-2">
                  No orders match these filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {sel.length ? (
        <div className="flex flex-wrap items-center justify-end gap-3 text-[0.82rem] text-ink-2">
          {sel.length} order{sel.length > 1 ? 's' : ''} selected
          <Link href={`${DR.assign}?order=${encodeURIComponent(sel[0])}`} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
            Assign Delivery Partner <ArrowRight size={13} />
          </Link>
        </div>
      ) : null}

      <OrderDetailsModal orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function Row({o, on, assigned, onToggle, onOpen}: {o: ReadyOrder; on: boolean; assigned: boolean; onToggle: (v: boolean) => void; onOpen: () => void}) {
  const td = 'px-3 py-3 border-y-2 border-transparent';
  return (
    <tr
      onClick={onOpen}
      tabIndex={0}
      onKeyDown={e => (e.key === 'Enter' ? onOpen() : undefined)}
      aria-label={`Open ${o.id}`}
      className={cn(
        'cursor-pointer outline-none hover:[&>td]:bg-muted/50 focus-visible:[&>td]:bg-muted/60',
        on ? '[&>td]:border-brand [&>td]:bg-orange-soft/40 [&>td:first-child]:rounded-l-xl [&>td:first-child]:border-l-2 [&>td:last-child]:rounded-r-xl [&>td:last-child]:border-r-2' : '[&>td]:border-b-line',
      )}>
      <td className={cn(td, 'border-l-2 border-l-transparent')} onClick={e => e.stopPropagation()}>
        <PCheck checked={on} onChange={onToggle} className="[&>span:first-of-type]:mt-0">
          <span className="sr-only">Select {o.id}</span>
        </PCheck>
      </td>
      <td className={cn(td, 'font-bold whitespace-nowrap')}>{o.id}</td>
      <td className={cn(td, 'whitespace-nowrap')}>
        <span className="inline-flex items-center gap-2">
          <span className={cn('size-2 rounded-full', o.dot === 'green' ? 'bg-green' : 'bg-brand')} />
          {o.customer}
        </span>
      </td>
      <td className={td}>
        <span className="inline-flex items-center gap-1">
          {o.items.slice(0, 2).map(i => (
            <Thumb key={i.name} emoji={i.emoji} size="sm" />
          ))}
          {o.items.length > 2 ? <span className="ml-1 rounded-full bg-muted px-1.5 py-0.5 text-[0.68rem] text-ink-2">+{o.items.length - 2}</span> : null}
        </span>
      </td>
      <td className={td}>{o.zone}</td>
      <td className={cn(td, 'whitespace-nowrap')}>
        <span className="inline-flex items-center gap-1.5 text-green">
          <span className="size-1.5 rounded-full bg-green" /> Packed
        </span>
        {assigned ? <PTag tone="blue" className="ml-1.5 px-1.5 py-0.5 text-[0.64rem]">Assigned</PTag> : null}
      </td>
      <td className={td}>
        <PTag tone={PRIORITY_TONE[o.priority]} className="rounded-md border-0 px-1.5 py-1 text-[0.72rem]">
          {o.priority}
        </PTag>
      </td>
      <td className={cn(td, 'whitespace-nowrap')}>{o.pallets} Pallets</td>
      <td className={cn(td, 'border-r-2 border-r-transparent whitespace-nowrap')}>{o.eta}</td>
    </tr>
  );
}
