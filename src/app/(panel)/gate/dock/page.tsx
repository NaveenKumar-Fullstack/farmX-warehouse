'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {ArrowRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, CircleStop, Filter, Truck, Warehouse} from 'lucide-react';
import {Chip} from '@/components/dashboard/DashKit';
import {FlowHead, gateCrumbs} from '@/components/inbound/GateKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {DockState} from '@/mocks/gateflow.mock';
import {gateflowRepository} from '@/repositories/gateflow.repository';
import {toast} from '@/store';

const KPI_ICON = {calendar: CalendarDays, truck: Truck, hold: CircleStop, warehouse: Warehouse} as const;
const KPI_TONE = {
  orange: 'bg-orange-soft/50 border-[#f6dccb] [&_.ic]:text-[#c2410c]',
  green: 'bg-green-soft/50 border-green/15 [&_.ic]:text-[#0f6b4f]',
  red: 'bg-red-soft/50 border-[#f3cfc8] [&_.ic]:text-[#d33a2c]',
  blue: 'bg-blue-soft/50 border-blue/15 [&_.ic]:text-blue',
} as const;
const DOCK_TONE: Record<DockState, 'blue' | 'orange' | 'green'> = {Receiving: 'blue', Scheduled: 'orange', Available: 'green'};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const sel = 'h-10 w-full rounded-md border border-line bg-surface px-3 text-[0.88rem] outline-none focus:border-brand';

/** Figma "Dock Scheduling Board". */
export default function DockBoardPage() {
  const router = useRouter();
  const res = useResource(gateflowRepository.dock);
  const [month, setMonth] = useState({y: 2025, m: 0});
  const [day, setDay] = useState(14);
  const [dock, setDock] = useState('A1');
  const [assigned, setAssigned] = useState<string | null>(null);
  const [vendor, setVendor] = useState('all');
  const [status, setStatus] = useState('all');

  const list = useMemo(() => (res.data?.list ?? []).filter(r => (vendor === 'all' || r.vendor === vendor) && (status === 'all' || r.status === status)), [res.data, vendor, status]);
  const head = <FlowHead crumbs={gateCrumbs('Dock Scheduling Board')} icon={<Warehouse size={24} />} title="Dock Scheduling Board" subtitle="Plan and manage vehicle docking, unloading and receiving." />;
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <div className="space-y-5">{head}<PageSkeleton /></div>;

  const docks = d.docks.map(k => (k.id === assigned ? {...k, state: 'Scheduled' as DockState} : k));
  const current = docks.find(k => k.id === dock);
  const first = new Date(month.y, month.m, 1).getDay();
  const len = new Date(month.y, month.m + 1, 0).getDate();
  const prevLen = new Date(month.y, month.m, 0).getDate();
  const cells = Array.from({length: 35 > first + len ? 35 : 42}, (_, i) => {
    const n = i - first + 1;
    return n < 1 ? {n: prevLen + n, out: true} : n > len ? {n: n - len, out: true} : {n, out: false};
  });
  const shift = (by: number) => setMonth(({y, m}) => ({y: y + Math.floor((m + by) / 12), m: (m + by + 12) % 12}));
  const assignedLabel = assigned ? `Dock ${assigned}` : (d.vehicle.rows.find(r => r[0] === 'Assigned Dock')?.[1] ?? '—');

  return (
    <div className="space-y-5">
      {head}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {d.kpis.map(k => {
          const I = KPI_ICON[k.icon];
          return (
            <div key={k.title} className={cn('rise flex items-center gap-3 rounded-[18px] border p-4', KPI_TONE[k.tone])}>
              <span className="ic grid size-11 shrink-0 place-items-center rounded-xl bg-surface shadow-card">
                <I size={19} />
              </span>
              <div className="min-w-0">
                <p className="text-[1.5rem] leading-none font-semibold">{k.value}</p>
                <p className="mt-1 font-semibold">{k.title}</p>
                <p className="truncate text-[0.78rem] font-medium tracking-wide text-ink-2">{k.hint}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[1.6fr_1fr_1.1fr]">
        <div className="grid grid-cols-2 gap-3" role="listbox" aria-label="Docks">
          {docks.map(k => (
            <button
              key={k.id}
              role="option"
              aria-selected={dock === k.id}
              onClick={() => setDock(k.id)}
              className={cn('rise min-h-[110px] rounded-[18px] border p-4 text-left shadow-card transition', dock === k.id ? 'border-[#f5a46a] bg-orange-soft/40' : 'border-line bg-surface hover:border-line-strong')}>
              <div className="flex items-center gap-3">
                <span className="text-[1.2rem] font-bold">{k.id}</span>
                <Chip tone={DOCK_TONE[k.state]} className="!text-[0.74rem]">
                  {k.state}
                </Chip>
              </div>
              <p className="mt-4 text-[0.86rem] text-ink-2">{k.slot}</p>
            </button>
          ))}
        </div>

        <div className="space-y-4">
          <section className="rise rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <h2 className="flex items-center gap-2 text-[1.1rem] font-semibold">
              <CalendarDays size={17} className="text-brand" /> Dock Calendar
            </h2>
            <div className="mt-3 flex items-center justify-between">
              <button aria-label="Previous month" onClick={() => shift(-1)} className="grid size-8 place-items-center rounded-md hover:bg-muted">
                <ChevronLeft size={16} />
              </button>
              <p className="font-semibold">
                {MONTHS[month.m]} {month.y}
              </p>
              <button aria-label="Next month" onClick={() => shift(1)} className="grid size-8 place-items-center rounded-md hover:bg-muted">
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-7 gap-y-1 text-center text-[0.8rem]">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(w => (
                <span key={w} className="py-1 font-medium text-ink-2">
                  {w}
                </span>
              ))}
              {cells.map((c, i) => (
                <button key={i} disabled={c.out} onClick={() => setDay(c.n)} aria-pressed={!c.out && c.n === day} className={cn('mx-auto grid size-8 place-items-center rounded-full', c.out ? 'text-ink-3' : c.n === day ? 'bg-[#b5470f] font-semibold text-white' : 'hover:bg-muted')}>
                  {c.n}
                </button>
              ))}
            </div>
          </section>
          <section className="rise rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <h2 className="flex items-center gap-2 text-[1.1rem] font-semibold">
              <Filter size={16} className="text-brand" /> Filters
            </h2>
            <label className="mt-3 block text-[0.84rem] font-medium">
              Warehouse
              <select className={cn(sel, 'mt-1')} defaultValue="Mother WH – Eluru">
                <option>Mother WH – Eluru</option>
                <option>Tanuku C&amp;F</option>
              </select>
            </label>
            <label className="mt-3 block text-[0.84rem] font-medium">
              Vendor
              <select className={cn(sel, 'mt-1')} value={vendor} onChange={e => setVendor(e.target.value)}>
                <option value="all">All Vendors</option>
                {d.list.map(r => (
                  <option key={r.vendor}>{r.vendor}</option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-[0.84rem] font-medium">
              Status
              <select className={cn(sel, 'mt-1')} value={status} onChange={e => setStatus(e.target.value)}>
                <option value="all">All Status</option>
                {[...new Set(d.list.map(r => r.status))].map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </section>
        </div>

        <section className="rise rounded-[18px] border border-line bg-surface p-4 shadow-card">
          <div className="flex items-start gap-2">
            <Truck size={18} className="mt-1 text-[#c2410c]" />
            <div className="min-w-0 flex-1">
              <p className="text-[1.1rem] font-semibold">{d.vehicle.vehicle}</p>
              <p className="text-[0.76rem] font-semibold tracking-wide text-ink-2">
                ASN: {d.vehicle.asn} · PO: {d.vehicle.po}
              </p>
            </div>
            <span className="rounded-full bg-blue-soft px-2.5 py-1 text-[0.74rem] font-semibold text-blue">In Progress</span>
          </div>
          <dl className="mt-3 border-t border-line pt-2">
            {d.vehicle.rows.map(([k, val]) => (
              <div key={k} className="flex justify-between gap-3 py-1.5 text-[0.88rem]">
                <dt className="text-ink-2">{k}</dt>
                <dd className="text-right font-semibold">{k === 'Assigned Dock' ? assignedLabel : val}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 py-1.5 text-[0.88rem]">
              <dt className="text-ink-2">Priority</dt>
              <dd>
                <Chip tone="red" className="!text-[0.74rem]">
                  High
                </Chip>
              </dd>
            </div>
          </dl>
          {current?.state === 'Available' ? (
            <button
              onClick={() => (setAssigned(current.id), toast.success('Dock assigned', `${d.vehicle.vehicle} → Dock ${current.id} · ${current.slot} on ${day} ${MONTHS[month.m]}`))}
              className="mt-3 h-10 w-full rounded-lg border border-[#e2451a] font-semibold text-[#b5470f] hover:bg-orange-soft/40 dark:text-orange">
              Assign to Dock {current.id}
            </button>
          ) : null}
          <div className="mt-3 rounded-xl border border-[#f6dccb] bg-orange-soft/40 p-3">
            <p className="text-[0.8rem] text-ink-2">Next Step</p>
            <p className="font-semibold">Send to Receiving</p>
            <p className="mt-1 text-[0.84rem] text-ink-2">Move unloaded items to the receiving &amp; QC area.</p>
          </div>
          <button onClick={() => (toast.success('Sent to receiving', `${d.vehicle.vehicle} · ${assignedLabel}`), router.push('/receiving'))} className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 bg-[#b5470f] font-semibold text-white hover:brightness-110">
            <ArrowRight size={16} /> Send to Receiving
          </button>
          <p className="mt-3 rounded-lg border border-line py-2.5 text-center text-[0.88rem]">
            Destination: <b className="text-[#b5470f] dark:text-orange">Receiving &amp; QC</b>
          </p>
        </section>
      </div>

      <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[1.1rem] font-semibold">Dock allocation</h2>
          <button onClick={() => router.push('/receiving')} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-4 text-[0.9rem] font-semibold text-white shadow-[0_8px_18px_-10px_#ff5a14] hover:brightness-105">
            Go to Receiving <ArrowRight size={15} />
          </button>
        </div>
        <div className="thin-scroll mt-3 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="bg-surface-2 text-[0.74rem] font-semibold text-ink-2">
                {['ASN / PO', 'Vendor / Product', 'Quantity', 'Arrival', 'Dock', 'Status', 'Action'].map(h => (
                  <th key={h} className="px-3 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map(r => (
                <tr key={r.asn} className="border-b border-line text-[0.86rem] last:border-0">
                  <td className="px-3 py-3.5 font-semibold">{r.asn}</td>
                  <td className="px-3 py-3.5">
                    <p>{r.vendor}</p>
                    <p className="text-[0.78rem] text-ink-3">{r.product}</p>
                  </td>
                  <td className="px-3 py-3.5">{r.qty}</td>
                  <td className="px-3 py-3.5">{r.arrival}</td>
                  <td className="px-3 py-3.5">{r.dock}</td>
                  <td className="px-3 py-3.5">
                    <Chip tone={r.tone} className="!text-[0.76rem]">
                      {r.status}
                    </Chip>
                  </td>
                  <td className="px-3 py-3.5">
                    <button onClick={() => router.push('/receiving')} aria-label={`Verify ${r.asn} at receiving`} className="inline-flex h-8 items-center rounded-md border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-brand hover:text-brand">
                      Verify <ArrowUpRight size={12} className="ml-0.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {list.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-ink-2">
                    No dock allocations match the filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
