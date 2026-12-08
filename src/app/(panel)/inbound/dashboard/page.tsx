'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {ArrowRight, ArrowUp, BarChart3, Box, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Download, Eye, Flower2, Layers, Leaf, MoreHorizontal, Package, ShieldCheck, Sprout, Truck, Users, Warehouse, Wheat} from 'lucide-react';
import {ColorDonut} from '@/components/charts';
import {TopNav} from '@/components/dashboard/TopNav';
import {AssetImage} from '@/components/ui/AssetImage';
import {Dropdown} from '@/components/ui/Dropdown';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import {cn, fmt, useHydrated, useResource} from '@/lib/hooks';
import type {DayId} from '@/mocks/dashboards.mock';
import type {IncomingShipment, InboundStatus} from '@/mocks/inboundDashboard.mock';
import {inboundDashboardRepository} from '@/repositories/inboundDashboard.repository';
import {useScope} from '@/store';

const card = 'rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5';
const PILL: Record<InboundStatus, string> = {
  'In Progress': 'bg-orange-soft text-brand',
  Receiving: 'bg-orange-soft text-brand',
  Scheduled: 'bg-blue-soft text-blue',
  Pending: 'bg-red-soft text-red',
  'In Transit': 'bg-purple-soft text-purple',
  'At Dock': 'bg-amber-soft text-amber',
  Received: 'bg-green-soft text-green',
};
const KPI_ICON = {cube: Box, calendar: CalendarDays, download: Download, check: CheckCircle2, shield: ShieldCheck, layers: Layers};
const SUP_ICON = {
  sprout: [Sprout, 'bg-green-soft text-green'],
  leaf: [Leaf, 'bg-green-soft text-[#16a34a]'],
  flower: [Flower2, 'bg-amber-soft text-amber'],
  wheat: [Wheat, 'bg-green-soft text-green'],
  more: [MoreHorizontal, 'bg-surface-2 text-ink-2'],
} as const;
const TABS = [
  {id: 'all', label: 'All'},
  {id: 'In Transit', label: 'In Transit'},
  {id: 'At Dock', label: 'At Dock'},
  {id: 'Receiving', label: 'Receiving'},
  {id: 'Received', label: 'Received'},
] as const;
type Tab = (typeof TABS)[number]['id'];
const PAGE = 4;
const pad2 = (n: number) => String(n).padStart(2, '0');

const Pill = ({s, className}: {s: InboundStatus; className?: string}) => <span className={cn('inline-flex h-7 items-center rounded-lg px-2.5 text-[0.8rem] font-medium whitespace-nowrap', PILL[s], className)}>{s}</span>;
const CardTitle = ({icon, title, href, label = 'View All'}: {icon: React.ReactNode; title: string; href?: string; label?: string}) => (
  <div className="mb-4 flex items-center gap-2.5">
    <span className="text-ink">{icon}</span>
    <h2 className="min-w-0 flex-1 truncate text-[1.15rem] font-semibold tracking-tight">{title}</h2>
    {href ? (
      <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-[0.82rem] font-medium text-brand hover:underline">
        {label} <ArrowRight size={13} />
      </Link>
    ) : null}
  </div>
);

/** Figma "Receiving & Inbound Management" (Inbound pill of the warehouse top nav). */
export default function InboundDashboardPage() {
  const {warehouse, setWarehouse} = useScope();
  const hydrated = useHydrated();
  const [day, setDay] = useState<DayId>('today');
  const [tab, setTab] = useState<Tab>('all');
  const [page, setPage] = useState(0);
  const [view, setView] = useState<IncomingShipment | null>(null);
  const res = useResource(() => inboundDashboardRepository.get(warehouse, day), [warehouse, day]);
  const d = res.data;

  const today = useMemo(() => new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}), []);
  const dayOptions = [
    {id: 'today' as const, label: `Today, ${today}`},
    {id: 'yesterday' as const, label: 'Yesterday'},
    {id: 'week' as const, label: 'Last 7 days'},
  ];
  const whOptions = [{id: 'all', label: 'Main Warehouse', hint: 'All nodes'}, ...MOCK_WAREHOUSES.map(w => ({id: w.id, label: w.short, hint: w.location}))];

  const counts = useMemo(() => {
    const c: Record<string, number> = {all: d?.shipments.length ?? 0};
    d?.shipments.forEach(s => (c[s.status] = (c[s.status] ?? 0) + 1));
    return c;
  }, [d]);
  const rows = (d?.shipments ?? []).filter(s => tab === 'all' || s.status === tab);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice(page * PAGE, page * PAGE + PAGE);
  const total = d ? d.progress.reduce((s, p) => s + p.value, 0) : 0;
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);
  const max = d ? Math.max(40, ...d.trend.map(t => t.value)) : 40;
  const peak = d ? Math.max(...d.trend.map(t => t.value)) : 0;

  return (
    <>
      <TopNav dark />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[0.95rem] text-ink-2">Inbound Operations</p>
          <h1 className="mt-0.5 text-[clamp(1.6rem,2.8vw,2.15rem)] leading-tight font-bold tracking-tight">Receiving &amp; Inbound Management</h1>
          <p className="mt-1 text-[1rem] text-ink-2">Manage incoming shipments, receiving schedules, dock operations and put-away.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Dropdown value={hydrated ? warehouse : 'all'} options={whOptions} onChange={setWarehouse} icon={<Warehouse size={18} />} ariaLabel="Warehouse" className="h-11 min-w-52 justify-between" />
          <Dropdown
            value={day}
            options={dayOptions}
            onChange={v => {
              setDay(v);
              setPage(0);
            }}
            align="right"
            icon={<CalendarDays size={18} />}
            ariaLabel="Day"
            className="h-11 min-w-56 justify-between"
          />
        </div>
      </div>

      {res.status === 'error' && !d ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : (
        <div className={cn('rise space-y-4 transition-opacity', res.status === 'loading' && 'opacity-60')}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6 [&>*]:min-w-0">
            {d.kpis.map(k => {
              const Ic = KPI_ICON[k.icon];
              return (
                <div key={k.id} className="flex items-center gap-2.5 rounded-[18px] border border-line bg-surface p-3 shadow-card">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">
                    <Ic size={24} strokeWidth={1.6} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[0.84rem] tracking-[-0.01em]" title={k.label}>{k.label}</p>
                    <p className="mt-0.5 flex items-baseline gap-1.5">
                      <b className="text-[1.65rem] leading-none font-bold tracking-tight">{pad2(k.value)}</b>
                      {k.delta ? (
                        <span className="inline-flex items-center text-[0.8rem] font-semibold text-green">
                          <ArrowUp size={13} />+{k.delta}%
                        </span>
                      ) : null}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)] [&>*]:min-w-0">
            <div className="overflow-hidden rounded-[18px] shadow-card">
              <AssetImage name="inboundHero" priority sizes="(max-width: 1280px) 100vw, 760px" className="h-full min-h-[200px] w-full object-cover object-left" />
            </div>
            <section className={card}>
              <CardTitle icon={<CalendarDays size={22} />} title="Receiving Schedule" href="/gate/dock" />
              <ul className="space-y-2">
                {d.schedule.slice(0, 4).map(s => (
                  <li key={s.po} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.92rem] font-medium">{s.po}</p>
                      <p className="truncate text-[0.78rem] text-ink-2">{s.supplier}</p>
                    </div>
                    <span className="shrink-0 text-[0.9rem]">{s.time}</span>
                    <Pill s={s.status} className="w-[92px] justify-center" />
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1.05fr)_minmax(0,0.85fr)] [&>*]:min-w-0">
            <section className={card}>
              <CardTitle icon={<Truck size={22} />} title="Dock Appointments" href="/gate/dock" />
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {d.docks.map((k, i) => (
                  <Link
                    key={k.dock}
                    href="/gate/dock"
                    className={cn('min-w-0 rounded-xl border p-2.5 transition hover:-translate-y-0.5', i === 0 ? 'border-transparent brand-gradient text-white shadow-[0_10px_22px_-12px_var(--brand)]' : 'border-line bg-surface hover:border-brand')}>
                    <p className="text-[1.25rem] font-bold">{k.dock}</p>
                    <span className={cn('mt-2 inline-flex rounded-md px-2 py-0.5 text-[0.76rem] font-medium', i === 0 ? 'bg-white/25 text-white' : PILL[k.status])}>{k.status}</span>
                    <p className="mt-3 truncate text-[0.78rem] font-medium">{k.po}</p>
                    <p className={cn('mt-1 text-[0.66rem] leading-tight whitespace-nowrap', i === 0 ? 'text-white/85' : 'text-ink-2')}>{k.window}</p>
                  </Link>
                ))}
              </div>
            </section>
            <section className={card}>
              <CardTitle icon={<Package size={22} />} title="Receiving Progress" />
              <div className="flex flex-wrap items-center gap-4">
                <ColorDonut parts={d.progress.map(p => ({label: p.label, value: pct(p.value), color: p.color}))} center={`${pct(d.progress[0]!.value)}%`} sub="Received" size={130} thickness={16} />
                <ul className="min-w-0 flex-1 space-y-2.5 text-[0.86rem]">
                  {d.progress.map(p => (
                    <li key={p.label} className="flex items-center gap-2">
                      <i className="size-2.5 shrink-0 rounded-full" style={{background: p.color}} />
                      <span className="min-w-0 flex-1 truncate">{p.label}</span>
                      <b className="font-semibold">
                        {pad2(p.value)} ({pct(p.value)}%)
                      </b>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
            <section className={cn(card, 'lg:col-span-2 xl:col-span-1')}>
              <CardTitle icon={<BarChart3 size={22} />} title="Inbound Trend (Last 7 Days)" />
              <div className="flex h-[132px] gap-2">
                <div className="flex flex-col justify-between pb-5 text-right text-[0.68rem] text-ink-3">
                  {[40, 30, 20, 10, 0].map(t => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <div className="flex flex-1 items-end justify-between gap-1.5">
                  {d.trend.map(t => (
                    <div key={t.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                      {t.value === peak ? <span className="rounded-md bg-brand px-1.5 py-0.5 text-[0.68rem] font-bold text-white">{t.value}</span> : null}
                      <div title={`${t.day}: ${t.value} shipments`} className="w-full max-w-7 rounded-t-md bg-gradient-to-t from-orange-soft to-[#fb923c]" style={{height: `${(t.value / max) * 100}%`}} />
                      <span className="text-[0.68rem] text-ink-2">{t.day}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] [&>*]:min-w-0">
            <section className={card}>
              <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <Package size={22} />
                <h2 className="flex-1 text-[1.15rem] font-semibold tracking-tight">Incoming Shipments</h2>
                <Link href="/gate" className="inline-flex items-center gap-1 text-[0.82rem] font-medium text-brand hover:underline">
                  View All <ArrowRight size={13} />
                </Link>
              </div>
              <div role="tablist" aria-label="Shipment status" className="no-scrollbar mb-3 flex justify-end gap-1.5 overflow-x-auto">
                {TABS.map(t => (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => {
                      setTab(t.id);
                      setPage(0);
                    }}
                    className={cn('h-7 shrink-0 rounded-lg px-2.5 text-[0.8rem] transition', tab === t.id ? 'bg-brand text-white' : 'border border-line hover:border-brand')}>
                    {t.label} ({counts[t.id] ?? 0})
                  </button>
                ))}
              </div>
              {shown.length ? (
                <div className="thin-scroll overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-[0.86rem]">
                    <thead className="text-[0.8rem] text-ink-2">
                      <tr className="border-b border-line">
                        <th className="px-2 py-2 font-medium">ASN / PO No.</th>
                        <th className="px-2 py-2 font-medium">Supplier</th>
                        <th className="px-2 py-2 font-medium">Items</th>
                        <th className="px-2 py-2 font-medium">Qty</th>
                        <th className="px-2 py-2 font-medium">ETA</th>
                        <th className="px-2 py-2 font-medium">Status</th>
                        <th className="px-2 py-2 font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map(s => (
                        <tr key={s.asn} className="odd:bg-surface-2/70">
                          <td className="rounded-l-lg px-2 py-2 font-semibold">{s.asn}</td>
                          <td className="px-2 py-2">{s.supplier}</td>
                          <td className="px-2 py-2">{pad2(s.items)}</td>
                          <td className="px-2 py-2">{fmt(s.qty)} Units</td>
                          <td className="px-2 py-2">{s.eta}</td>
                          <td className="px-2 py-2">
                            <Pill s={s.status} />
                          </td>
                          <td className="rounded-r-lg px-2 py-2">
                            <button onClick={() => setView(s)} aria-label={`View ${s.asn}`} className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-muted hover:text-brand">
                              <Eye size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="No shipments in this status" />
              )}
              {pages > 1 ? (
                <div className="mt-3 flex items-center justify-end gap-2 text-[0.8rem] text-ink-2">
                  <span>
                    {page * PAGE + 1}–{Math.min(rows.length, page * PAGE + PAGE)} of {rows.length}
                  </span>
                  <button onClick={() => setPage(p => p - 1)} disabled={page === 0} aria-label="Previous page" className="grid size-7 place-items-center rounded-md border border-line disabled:opacity-40">
                    <ChevronLeft size={14} />
                  </button>
                  <button onClick={() => setPage(p => p + 1)} disabled={page >= pages - 1} aria-label="Next page" className="grid size-7 place-items-center rounded-md border border-line disabled:opacity-40">
                    <ChevronRight size={14} />
                  </button>
                </div>
              ) : null}
            </section>
            <section className={card}>
              <CardTitle icon={<Users size={22} />} title="Top Suppliers (Inbound)" href="/receiving/scorecard" />
              <ul className="space-y-2">
                {d.suppliers.map(s => {
                  const [Ic, tone] = SUP_ICON[s.icon];
                  return (
                    <li key={s.name} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 text-[0.86rem]">
                      <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', tone)}>
                        <Ic size={16} />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{s.name}</span>
                      <span className="hidden h-2 w-16 shrink-0 overflow-hidden rounded-full bg-surface-2 sm:block">
                        <span className="block h-full rounded-full bg-[#fb923c]" style={{width: `${Math.min(100, s.share * 2.5)}%`}} />
                      </span>
                      <b className="w-10 shrink-0 text-right">{s.share}%</b>
                      <span className="w-[88px] shrink-0 text-right text-ink-2">{fmt(s.units)} Units</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      )}

      <Modal open={!!view} onClose={() => setView(null)} label="Shipment details" className="max-w-[560px]">
        {view ? (
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-[1.4rem] font-semibold tracking-tight">{view.asn}</h2>
                <p className="text-[0.9rem] text-ink-2">
                  {view.po} · {view.supplier}
                </p>
              </div>
              <ModalClose onClick={() => setView(null)} />
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-[0.92rem]">
              {[
                ['Items', pad2(view.items)],
                ['Quantity', `${fmt(view.qty)} Units`],
                ['ETA', view.eta],
                ['Dock', view.dock],
                ['Vehicle', view.vehicle],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[0.78rem] text-ink-2">{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
              <div>
                <dt className="text-[0.78rem] text-ink-2">Status</dt>
                <dd>
                  <Pill s={view.status} />
                </dd>
              </div>
            </dl>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Button variant="outline" onClick={() => setView(null)}>
                Close
              </Button>
              <Button href={view.status === 'Received' ? '/receiving' : view.status === 'In Transit' || view.status === 'Pending' || view.status === 'Scheduled' ? '/gate/asn' : '/receiving'}>
                {view.status === 'In Transit' || view.status === 'Pending' || view.status === 'Scheduled' ? 'Open vendor ASN' : 'Open receiving'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
