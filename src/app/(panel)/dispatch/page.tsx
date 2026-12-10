'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {AlertTriangle, ArrowRight, ArrowUpRight, Box, CalendarDays, CheckCircle2, Circle, FileText, Info, Map as MapIcon, MapPin, MoreHorizontal, Package, Plus, RefreshCw, Sun, Truck, Bell, LineChart, FileCheck2} from 'lucide-react';
import {PCard, PickSelect, PTag, Thumb, pbtn} from '@/components/pickpack/PickKit';
import {DR} from '@/components/dispatch/DispatchKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {ASSETS} from '@/constants/assets';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {dispatchOpsRepository as repo, type DispatchDashboard} from '@/repositories/dispatch-ops.repository';
import {DELIVERY_TONE, type DeliveryStatus, type QueueItem, type QueueStatus} from '@/mocks/dispatch-ops.mock';

export default function DispatchDashboardPage() {
  const {status, data, error, retry} = useResource(repo.dashboard);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Dashboard data={data} />;
}

/** SVG donut: segments drawn clockwise from 12 o'clock. */
function Donut({segments, size = 104, stroke = 13, children}: {segments: {value: number; color: string}[]; size?: number; stroke?: number; children?: ReactNode}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  let acc = 0;
  return (
    <div className="relative shrink-0" style={{width: size, height: size}}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        {segments.map((s, i) => {
          const len = (s.value / total) * c;
          const el = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} />;
          acc += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

const KPI_ICON = {
  ready: {icon: <Box size={18} />, cls: 'bg-orange-soft text-brand'},
  dispatched: {icon: <Truck size={18} />, cls: 'bg-blue-soft text-blue'},
  transit: {icon: <MapPin size={18} />, cls: 'bg-[#fff6e0] text-[#f5a524]'},
  delivered: {icon: <CheckCircle2 size={18} />, cls: 'bg-green-soft text-green'},
} as const;

const ORDER_CHIPS = ['All', 'Dispatched', 'In Transit', 'Delivered'] as const;

function Dashboard({data}: {data: DispatchDashboard}) {
  const router = useRouter();
  const [route, setRoute] = useState(data.hero.routes[0]);
  const [range, setRange] = useState(data.hero.ranges[0]);
  const [queue, setQueue] = useState(data.queue);
  const [menu, setMenu] = useState<string | null>(null);
  const [allAlerts, setAllAlerts] = useState(false);
  const [chip, setChip] = useState<(typeof ORDER_CHIPS)[number]>('All');
  const [allOrders, setAllOrders] = useState(false);
  const [zoom, setZoom] = useState(1);

  const moveQueue = async (q: QueueItem, s: QueueStatus) => {
    setMenu(null);
    try {
      const next = await repo.setQueueStatus(q.id, s);
      setQueue(list => list.map(x => (x.id === next.id ? next : x)));
      toast.success(`${q.id} moved to ${s}`, `${q.category} • ${q.weight}`);
    } catch (e) {
      toast.error('Could not update load', (e as Error).message);
    }
  };

  const rows = chip === 'All' ? (allOrders ? data.deliveries : data.deliveries.slice(0, 5)) : data.deliveries.filter(d => d.status === chip);
  const alerts = allAlerts ? data.alerts : data.alerts.slice(0, 4);
  const perf = data.performance;
  const X0 = 30,
    X1 = 262,
    Y0 = 12,
    Y1 = 92;
  const px = (i: number, n: number) => X0 + (i * (X1 - X0)) / (n - 1);
  const py = (v: number) => Y1 - ((v - 90) / 10) * (Y1 - Y0);
  const line = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${px(i, vals.length).toFixed(1)},${py(v).toFixed(1)}`).join(' ');

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[20px] border border-line bg-[linear-gradient(90deg,#eef3fb_0%,#f5f8fc_45%,#eef3fa_100%)] shadow-card dark:bg-surface">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[60%] md:block">
          <Image src={ASSETS.truckPhoto.src} alt={ASSETS.truckPhoto.alt} fill priority sizes="(min-width: 1024px) 600px, 60vw" className="-scale-x-100 object-cover object-[center_40%]" />
          <span className="absolute inset-0 bg-[linear-gradient(90deg,#f1f5fb_0%,rgba(241,245,251,0.85)_30%,rgba(241,245,251,0)_65%)] dark:bg-[linear-gradient(90deg,var(--surface)_0%,transparent_65%)]" />
        </div>
        <div className="relative p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[0.8rem] font-semibold shadow-card">
              <Sun size={13} /> {data.hero.greeting} 👋
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[0.76rem] text-ink-2 shadow-card">
              <span className="inline-flex items-center gap-1 font-semibold text-green">
                <span className="size-1.5 rounded-full bg-green" /> Live
              </span>
              Updated {data.hero.updated}
              <button type="button" aria-label="Refresh" onClick={() => toast.info('Dispatch data refreshed', 'All routes are up to date.')} className="text-ink-3 hover:text-brand">
                <RefreshCw size={12} />
              </button>
            </span>
          </div>
          <h1 className="mt-4 text-[clamp(1.5rem,2.4vw,1.75rem)] leading-tight font-bold tracking-tight">Dispatch &amp; Delivery</h1>
          <p className="mt-1 text-[0.84rem] text-ink-2">Plan dispatch, generate documents and track deliveries in real time.</p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <span className="relative inline-flex items-center">
              <MapIcon size={14} className="pointer-events-none absolute left-3 z-10 text-ink-2" />
              <PickSelect label="Route" value={route} options={data.hero.routes} onChange={setRoute} className="w-[222px] [&_select]:h-10 [&_select]:pl-9 [&_select]:text-[0.82rem]" />
            </span>
            <span className="relative inline-flex items-center">
              <CalendarDays size={14} className="pointer-events-none absolute left-3 z-10 text-ink-2" />
              <PickSelect label="Date range" value={range} options={data.hero.ranges} onChange={setRange} className="w-[124px] [&_select]:h-10 [&_select]:pl-9 [&_select]:text-[0.82rem]" />
            </span>
            <span className="flex-1" />
            <Link href={DR.ready} className={pbtn('orange', 'h-10 px-4 text-[0.82rem]')}>
              <Plus size={14} /> Create Dispatch
            </Link>
            <Link href={DR.tracking} className={pbtn('white', 'h-10 px-4 text-[0.82rem]')}>
              <MapPin size={14} /> Track Route
            </Link>
            <Link href={DR.invoice} className={pbtn('white', 'h-10 px-4 text-[0.82rem]')}>
              <FileText size={14} /> Generate Challan
            </Link>
          </div>
        </div>
      </section>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {data.kpis.map(k => {
          const ic = KPI_ICON[k.id];
          return (
            <section key={k.id} className="relative min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card">
              {k.id !== 'dispatched' ? (
                <p className="flex items-center gap-1.5 text-[0.8rem] font-semibold text-ink-2">
                  {k.id === 'ready' ? <Box size={13} /> : k.id === 'transit' ? <MapPin size={13} /> : <CheckCircle2 size={13} />} {k.label}
                </p>
              ) : null}
              <p className="mt-2 flex items-baseline gap-1.5">
                <span className="text-[1.55rem] leading-none font-bold">{k.value}</span>
                <span className="text-[0.78rem] text-ink-2">{k.unit}</span>
              </p>
              <p className="mt-2 flex items-center gap-2 text-[0.72rem] text-ink-3">
                {k.delta ? (
                  <span className="inline-flex items-center gap-0.5 font-semibold text-green">
                    <ArrowUpRight size={12} /> {k.delta}
                  </span>
                ) : null}
                {k.hint}
              </p>
              {k.id === 'dispatched' ? (
                <p className="mt-1.5 flex items-center gap-1.5 text-[0.8rem] font-semibold text-ink-2">
                  <Truck size={13} /> {k.label}
                </p>
              ) : null}
              <span className={cn('absolute top-1/2 right-4 grid size-10 -translate-y-1/2 place-items-center rounded-full', ic.cls)}>{ic.icon}</span>
            </section>
          );
        })}
      </div>

      {/* Operations + planning */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="grid min-w-0 overflow-hidden rounded-[18px] border border-line bg-surface shadow-card sm:grid-cols-2 lg:col-span-2">
          <div className="p-5">
            <span className="block h-1 w-8 rounded-full bg-brand" />
            <h2 className="mt-4 text-[1.15rem] font-bold tracking-tight">Today&apos;s Dispatch Operations</h2>
            <p className="mt-1 text-[0.82rem] text-ink-2">Keep deliveries moving, on time and in full.</p>
            <Link href={DR.ready} className={pbtn('orange', 'mt-4 h-10 px-4 text-[0.84rem]')}>
              <span className="grid size-4 place-items-center rounded-full bg-white/25">
                <Plus size={11} strokeWidth={3} />
              </span>
              Create Dispatch
            </Link>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={DR.route} className={pbtn('white', 'h-9 px-3 text-[0.8rem] font-medium')}>
                <MapIcon size={14} /> View Routes
              </Link>
              <Link href={DR.tracking} className={pbtn('white', 'h-9 px-3 text-[0.8rem] font-medium')}>
                <MapPin size={14} /> Track Shipment
              </Link>
            </div>
          </div>
          <div className="relative min-h-[180px]">
            <Image src={ASSETS.truckPhoto.src} alt={ASSETS.truckPhoto.alt} fill sizes="(min-width: 1024px) 330px, 50vw" className="-scale-x-100 object-cover" />
          </div>
        </section>

        <PCard title="Dispatch Planning Summary" icon={<CalendarDays size={16} className="text-ink" />}>
          <div className="flex items-center gap-4">
            <Donut segments={[{value: data.planning.coverage, color: '#ff6b1a'}]} size={104} stroke={11}>
              <span>
                <b className="block text-[1.25rem] leading-none">{data.planning.coverage}%</b>
                <span className="text-[0.62rem] text-ink-2">Plan Coverage</span>
              </span>
            </Donut>
            <ul className="min-w-0 flex-1 space-y-2 text-[0.78rem]">
              {data.planning.rows.map(r => (
                <li key={r.label} className="flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-ink-3" />
                  <span className="flex-1 text-ink-2">{r.label}</span>
                  <b>{r.value}</b>
                </li>
              ))}
              <li className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-ink-3" />
                <span className="flex-1 leading-tight text-ink-2">Remaining Capacity</span>
                <span className="rounded-lg bg-green-soft px-2 py-1 text-[0.74rem] leading-tight font-semibold text-[#128a5c]">{data.planning.remaining}</span>
              </li>
            </ul>
          </div>
        </PCard>
      </div>

      {/* Routes / queue / performance */}
      <div className="grid gap-4 lg:grid-cols-3">
        <PCard title="Delivery Routes" note="(Live)" icon={<Truck size={16} className="text-ink" />}>
          <div className="relative h-[176px] overflow-hidden rounded-xl border border-line bg-[#eef2f8] dark:bg-muted">
            <svg viewBox="0 0 290 176" className="size-full transition-transform" style={{transform: `scale(${zoom})`}} aria-label="Live route map">
              <g stroke="#fff" strokeWidth="5" fill="none">
                <path d="M0 40 L290 22" />
                <path d="M0 120 L290 138" />
                <path d="M70 0 L92 176" />
                <path d="M200 0 L186 176" />
                <path d="M0 78 L290 70" strokeWidth="3" />
              </g>
              <path d="M28 76 C 58 112, 108 108, 146 82 S 220 52, 250 52" fill="none" stroke="#ff6b1a" strokeWidth="2.5" />
              <circle cx="28" cy="76" r="7" fill="#ff6b1a" stroke="#fff" strokeWidth="2" />
              <circle cx="146" cy="82" r="7" fill="#ff6b1a" stroke="#fff" strokeWidth="2" />
              <circle cx="250" cy="52" r="7" fill="#16b67a" stroke="#fff" strokeWidth="2" />
            </svg>
            <div className="absolute right-2 bottom-2 flex flex-col overflow-hidden rounded-md border border-line bg-surface text-[0.8rem] shadow-card">
              <button type="button" aria-label="Zoom in" onClick={() => setZoom(z => Math.min(2, z + 0.25))} className="px-2 py-0.5 hover:bg-muted">
                +
              </button>
              <button type="button" aria-label="Zoom out" onClick={() => setZoom(z => Math.max(1, z - 0.25))} className="border-t border-line px-2 py-0.5 hover:bg-muted">
                −
              </button>
            </div>
          </div>
          <div className="mt-4 flex items-start gap-3 text-[0.74rem] text-ink-2">
            <p>
              <b className="text-ink">{data.routes.active}</b> Active
              <br />
              Routes
            </p>
            <p>
              <b className="text-ink">{data.routes.transit}</b> In
              <br />
              Transit
            </p>
            <p>
              <b className="text-ink">{data.routes.delivered}</b>
              <br />
              Delivered
            </p>
            <Link href={DR.route} className="ml-auto font-semibold text-brand hover:underline">
              View Routes
              <br />→
            </Link>
          </div>
        </PCard>

        <PCard title="Dispatch Readiness Queue" icon={<Package size={16} className="text-ink" />} action={<PTag tone="orange">{data.queueTotal} Loads</PTag>}>
          <ul className="divide-y divide-line">
            {queue.map(q => (
              <li key={q.id} className="relative flex items-center gap-3 py-2">
                <Thumb emoji={q.emoji} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-[0.82rem] font-bold">{q.id}</p>
                  <p className="text-[0.72rem] text-ink-2">
                    {q.category} • {q.weight}
                  </p>
                </div>
                <PTag tone={q.status === 'Ready' ? 'green' : q.status === 'Staging' ? 'orange' : 'grey'}>{q.status}</PTag>
                <button type="button" aria-label={`Actions for ${q.id}`} aria-expanded={menu === q.id} onClick={() => setMenu(m => (m === q.id ? null : q.id))} className="grid size-7 place-items-center rounded-md text-ink-3 hover:bg-muted hover:text-ink">
                  <MoreHorizontal size={16} />
                </button>
                {menu === q.id ? (
                  <>
                    <button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-10 cursor-default" onClick={() => setMenu(null)} />
                    <div role="menu" className="absolute top-10 right-0 z-20 w-44 rounded-xl border border-line bg-surface p-1 text-[0.8rem] shadow-pop">
                      {(['Ready', 'Staging', 'On Hold'] as const)
                        .filter(s => s !== q.status)
                        .map(s => (
                          <button key={s} role="menuitem" type="button" onClick={() => moveQueue(q, s)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">
                            {s === 'Ready' ? 'Mark as Ready' : s === 'Staging' ? 'Move to Staging' : 'Put On Hold'}
                          </button>
                        ))}
                      <button role="menuitem" type="button" onClick={() => router.push(DR.assign)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">
                        Assign Partner
                      </button>
                      <button role="menuitem" type="button" onClick={() => router.push(DR.documents)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">
                        View Documents
                      </button>
                    </div>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
          <Link href={DR.ready} className="mt-3 flex items-center justify-center gap-1 text-[0.82rem] font-semibold text-brand hover:underline">
            View Full Queue ({data.queueTotal}) <ArrowRight size={13} />
          </Link>
        </PCard>

        <PCard
          title="Delivery Performance"
          icon={<LineChart size={16} className="text-ink" />}
          action={
            <span className="flex items-center gap-2 text-[0.7rem] text-ink-2">
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-brand" /> On-time
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-[#f45d7a]" /> Overall
              </span>
            </span>
          }>
          <div className="relative">
            <span className="absolute top-0 right-1 rounded-lg border border-line bg-surface px-2 py-1 text-center shadow-card">
              <b className="block text-[0.8rem] leading-none">{perf.latest}</b>
              <span className="text-[0.6rem] text-ink-2">On-time</span>
            </span>
            <svg viewBox="0 0 270 118" className="mt-8 w-full" aria-label="Delivery performance trend">
              {[100, 98, 96, 94, 90].map(v => (
                <g key={v}>
                  <text x="0" y={py(v) + 3} fontSize="7" fill="var(--ink-3)">
                    {v}%
                  </text>
                  <line x1={X0 - 4} x2={X1} y1={py(v)} y2={py(v)} stroke="var(--line)" strokeDasharray="2 3" />
                </g>
              ))}
              <path d={line(perf.overall)} fill="none" stroke="#f45d7a" strokeWidth="1.4" />
              <path d={line(perf.onTime)} fill="none" stroke="#ff6b1a" strokeWidth="1.6" />
              {perf.onTime.map((v, i) => (i % 2 === 0 ? <circle key={i} cx={px(i, perf.onTime.length)} cy={py(v)} r="2.4" fill="#fff" stroke="#ff6b1a" strokeWidth="1.3" /> : null))}
              {perf.days.map((d, i) => (
                <text key={d} x={px(i, perf.days.length)} y="112" fontSize="7.5" textAnchor="middle" fill="var(--ink-2)">
                  {d}
                </text>
              ))}
            </svg>
          </div>
        </PCard>
      </div>

      {/* Status / POD / alerts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <PCard title="Delivery Status" icon={<FileText size={16} className="text-ink" />}>
          <div className="flex items-center gap-4">
            <Donut segments={data.status.rows.map(r => ({value: r.value, color: r.color}))} size={100} stroke={12}>
              <span>
                <b className="block text-[1.2rem] leading-none">{data.status.total}</b>
                <span className="text-[0.58rem] text-ink-2">Total Orders</span>
              </span>
            </Donut>
            <ul className="min-w-0 flex-1 space-y-2 text-[0.78rem]">
              {data.status.rows.map(r => (
                <li key={r.label} className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{background: r.color}} />
                  <span className="flex-1 text-ink-2">{r.label}</span>
                  <b>{r.value}</b>
                  <span className="w-10 text-right text-ink-3">{r.pct}</span>
                </li>
              ))}
            </ul>
          </div>
        </PCard>

        <PCard title="POD / Proof-of-Delivery" icon={<FileCheck2 size={16} className="text-ink" />}>
          <div className="flex items-center gap-4">
            <Donut segments={[{value: data.pod.pct, color: '#16b67a'}]} size={100} stroke={10}>
              <span>
                <b className="block text-[1.2rem] leading-none">{data.pod.pct}%</b>
                <span className="text-[0.6rem] text-ink-2">Collected</span>
              </span>
            </Donut>
            <ul className="min-w-0 flex-1 space-y-2.5 text-[0.8rem]">
              {data.pod.rows.map(r => (
                <li key={r.label} className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{background: r.color}} />
                  <span className="flex-1 text-ink-2">{r.label}</span>
                  <b>{r.value}</b>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-3 text-right text-[0.74rem] text-ink-2">
            Total Dispatches: <b className="text-ink">{data.pod.total}</b>
          </p>
        </PCard>

        <PCard
          title={
            <span className="inline-flex items-center gap-2">
              Delivery Alerts <span className="grid size-5 place-items-center rounded-full bg-orange-soft text-[0.7rem] text-brand">{data.alerts.length}</span>
            </span>
          }
          icon={<Bell size={16} className="text-ink" />}
          action={
            <button type="button" onClick={() => setAllAlerts(v => !v)} className="inline-flex items-center gap-1 text-[0.8rem] font-semibold text-brand hover:underline">
              {allAlerts ? 'Show Less' : 'View All'} <ArrowRight size={13} />
            </button>
          }>
          <ul className="divide-y divide-line">
            {alerts.map(a => (
              <li key={a.id} className="flex items-start gap-2 py-2.5 text-[0.78rem]">
                {a.level === 'critical' ? <AlertTriangle size={13} className="mt-0.5 shrink-0 fill-red text-red" /> : <Info size={13} className="mt-0.5 shrink-0 text-[#f5a524]" />}
                <span className="min-w-0 flex-1">{a.text}</span>
                <span className="shrink-0 text-[0.7rem] text-ink-3">{a.time}</span>
              </li>
            ))}
          </ul>
        </PCard>
      </div>

      {/* Orders */}
      <PCard
        title={
          <span className="flex flex-wrap items-center gap-2">
            Orders
            {ORDER_CHIPS.map(c => (
              <button key={c} type="button" aria-pressed={chip === c} onClick={() => setChip(c)} className={cn('rounded-full px-3 py-1 text-[0.72rem] font-medium', chip === c ? 'bg-brand text-white' : 'bg-muted text-ink-2 hover:text-ink')}>
                {c}
              </button>
            ))}
          </span>
        }
        icon={<Truck size={16} className="text-ink" />}
        action={
          <button type="button" onClick={() => (setChip('All'), setAllOrders(v => !v))} className="inline-flex items-center gap-1 text-[0.8rem] font-semibold text-brand hover:underline">
            {allOrders && chip === 'All' ? 'Show Latest' : 'View All Dispatches'} <ArrowRight size={13} />
          </button>
        }>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-center text-[0.82rem]">
            <thead>
              <tr className="border-b border-line text-[0.68rem] tracking-wide text-ink-3 uppercase">
                {['Delivery ID', 'Route', 'Driver', 'ETA', 'Status', 'Action'].map(h => (
                  <th key={h} className="px-3 py-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(d => (
                <tr key={d.id}>
                  <td className="px-3 py-3.5 font-bold">{d.id}</td>
                  <td className="px-3 py-3.5 text-ink-2">{d.route}</td>
                  <td className="px-3 py-3.5 text-ink-2">{d.driver}</td>
                  <td className="px-3 py-3.5 text-ink-2">{d.eta}</td>
                  <td className="px-3 py-3.5">
                    <StatusChip s={d.status} />
                  </td>
                  <td className="px-3 py-3.5">
                    <Link href={DR.tracking} className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-3 text-[0.78rem] font-semibold shadow-card hover:border-brand">
                      Track
                    </Link>
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-ink-2">
                    <Circle size={14} className="mr-1 inline" /> No {chip.toLowerCase()} deliveries right now.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </PCard>
    </div>
  );
}

const StatusChip = ({s}: {s: DeliveryStatus}) => <PTag tone={DELIVERY_TONE[s]} className="rounded-md border-0 px-2 py-1 text-[0.72rem]">{s}</PTag>;
