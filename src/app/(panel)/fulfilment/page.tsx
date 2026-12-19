'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {AlertTriangle, ArrowRight, Box, CalendarDays, ChevronRight, ClipboardList, Clock, CreditCard, Database, Filter, Gauge, Package, PieChart, RefreshCw, TrendingUp, Truck, User, Warehouse, Zap} from 'lucide-react';
import {ASSETS} from '@/constants/assets';
import {useLoad} from '@/api/useOp';
import {Block, DeltaText, label, minutesText, money, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {flowHref, shipmentHref, StageTag} from '@/components/fulfilment/FlowKit';
import {CountTabs, RangeSelect, useList} from '@/components/fulfilment/FlowScreens';
import {MiniSelect, orangeBtn} from '@/components/refill/RefillKit';
import {ColorDonut} from '@/components/charts';
import {CardLink, rowLink} from '@/components/ui/CardLink';
import {ComingSoon} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import {CHANNELS} from '@/repositories/fulfilment-flow.types';
import {useMe} from '@/store/shell';

const DONUT: Record<string, string> = {FULFILLED: '#22c55e', PROCESSING: '#ff5a14', ALLOCATED: '#3b82f6', DISPATCHED: '#a855f7', OTHERS: '#94a3b8'};
const FUNNEL = ['#ff5a14', '#ff6b2c', '#ff8a4d', '#ffa66e', '#ffc093', '#ffd9b8', '#ffe6cf', '#fff1e4'];
const OPS_TABS = [
  {key: 'priority', label: 'Priority'},
  {key: 'high_value', label: 'High value'},
  {key: 'delayed', label: 'SLA risk'},
  {key: 'all', label: 'All'},
] as const;
type OpsTab = (typeof OPS_TABS)[number]['key'];
const COUNT_KEY = {priority: 'priority', high_value: 'highValue', delayed: 'delayed', all: 'all'} as const;
/** Where each stage of the order funnel is worked on. */
const STAGE_PAGE: Record<string, string> = {NEW: '/fulfilment/new', ALLOCATED: '/fulfilment/tasks', PICKING: '/pick-pack/queue', PACKING: '/pick-pack/packing', READY: '/dispatch/ready', DISPATCHED: '/fulfilment/dispatched', DELIVERED: '/fulfilment/delivered', FULFILLED: '/fulfilment/delivered'};
const small = 'text-[0.68rem]';

function Card({title, note, icon, action, children, className}: {title: string; note?: string; icon: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card', className)}>
      <div className="mb-3 flex items-center gap-2">
        <span className="text-ink">{icon}</span>
        <h2 className="flex-1 truncate text-[0.98rem] font-bold">
          {title} {note ? <span className="text-[0.82rem] font-normal text-ink-2">{note}</span> : null}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const ViewAll = ({href, children = 'View All'}: {href: string; children?: ReactNode}) => (
  <Link href={href} className="inline-flex items-center gap-1 text-[0.8rem] font-semibold whitespace-nowrap text-brand">
    {children} <ArrowRight size={13} />
  </Link>
);

const Th = ({cols}: {cols: string[]}) => (
  <thead className="text-[0.64rem] font-semibold tracking-wider text-ink-3 uppercase">
    <tr>
      {cols.map(h => (
        <th key={h} className="py-2 pr-2">
          {h}
        </th>
      ))}
    </tr>
  </thead>
);

export default function FulfilmentOperationsPage() {
  const router = useRouter();
  const me = useMe();
  const {warehouseId, period} = useDashScope();
  const [channel, setChannel] = useState('All Channels');
  const [tick, setTick] = useState(0);
  const [opsTab, setOpsTab] = useState<OpsTab>('priority');
  const [picked, setPicked] = useState<string | null>(null);
  const ch = channel === 'All Channels' ? undefined : channel;
  const wh = {warehouseId};
  const range = {warehouseId, from: period.from, to: period.to};

  const strip = useLoad(sig => repo.statusStrip({...wh, channel: ch, fresh: tick > 0}, sig), [warehouseId, ch, tick]);
  const kpis = useLoad(sig => repo.kpis(wh, sig), [warehouseId, tick]);
  const nav = useLoad(sig => repo.navCounts(wh, sig), [warehouseId, tick]);
  const control = useLoad(sig => repo.controlSummary(range, sig), [warehouseId, period.from, period.to, tick]);
  const mix = useLoad(sig => repo.statusMix({...range, channel: ch}, sig), [warehouseId, period.from, period.to, ch, tick]);
  const rate = useLoad(sig => repo.rate(range, sig), [warehouseId, period.from, period.to, tick]);
  const trend = useLoad(sig => repo.trend(range, sig), [warehouseId, period.from, period.to, tick]);
  const recent = useLoad(sig => repo.recentOrders({...wh, channel: ch, limit: 8}, sig), [warehouseId, ch, tick]);
  const ops = useLoad(sig => repo.opsStatus(wh, sig), [warehouseId, tick]);
  const perf = useLoad(sig => repo.warehousePerformance({from: period.from, to: period.to}, sig), [period.from, period.to, tick]);
  const priority = useList((p, sig) => repo.opsOrders({...wh, tab: opsTab}, p.cursor, sig), [warehouseId, opsTab, tick], 'cursor');

  const focus = picked ?? priority.rows?.[0]?.orderId ?? null;
  const customer = useLoad(sig => (focus ? repo.orderCustomer(focus, sig) : Promise.resolve(null)), [focus]);
  const detail = useLoad(sig => (focus ? repo.order(focus, sig) : Promise.resolve(null)), [focus]);
  const focusRow = priority.rows?.find(r => r.orderId === focus);

  const flow = [
    {title: 'New orders', sub: nav.data ? `${nf(nav.data.newOrders)} to release` : '—', href: flowHref('new'), icon: Database},
    {title: 'Compliance', sub: nav.data ? `${nf(nav.data.compliancePending)} pending` : '—', href: flowHref('compliance'), icon: CreditCard},
    {title: 'Allocation', sub: control.data ? `${nf(control.data.kpis.autoAllocated)} auto-allocated` : '—', href: flowHref('allocation'), icon: Package},
    {title: 'Assign tasks', sub: control.data ? `${nf(control.data.kpis.readyToPick)} ready to pick` : '—', href: flowHref('tasks'), icon: User},
  ];

  return (
    <div className="rise space-y-4">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[20px] border border-line bg-surface p-5 shadow-card">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[42%] [mask-image:linear-gradient(90deg,transparent,#000_45%)] md:block">
          <Image src={ASSETS.warehouse.src} alt="" fill sizes="520px" priority className="object-contain object-right-bottom" />
        </div>
        <div className="relative space-y-3">
          <div className="flex flex-wrap gap-2.5 text-[0.82rem]">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-medium">Hello{me?.user.fullName ? `, ${me.user.fullName.split(' ')[0]}` : ''} 👋</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-ink-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-green">
                <span className="size-2 rounded-full bg-green" /> Live
              </span>
              · Updated {strip.data ? timeText(strip.data.asOf) : '—'}
              <button type="button" aria-label="Refresh" onClick={() => setTick(t => t + 1)} className="hover:text-brand">
                <RefreshCw size={13} />
              </button>
            </span>
          </div>
          <h1 className="text-[clamp(1.6rem,2.6vw,2rem)] leading-tight font-bold tracking-tight">Fulfilment Operations</h1>
          <p className="text-[0.92rem] text-ink-2">Process, allocate and fulfil prepaid orders across your warehouses.</p>
          <div className="flex flex-wrap gap-2.5">
            <MiniSelect label="Channel" value={channel} options={['All Channels', ...CHANNELS]} onChange={setChannel} className="w-[136px]" />
            <RangeSelect />
          </div>
        </div>
      </section>

      {/* Client flow */}
      <section className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line bg-surface p-3 shadow-card">
        <div className="px-2">
          <p className="text-[0.86rem] font-semibold">Client Flow</p>
          <p className="text-[0.76rem] text-ink-2">(Order to Fulfilment)</p>
        </div>
        {flow.map((f, i) => (
          <div key={f.title} className="contents">
            {i ? <ChevronRight size={14} className="text-brand" /> : null}
            <Link href={f.href} className="flex min-w-[150px] flex-1 items-center gap-2.5 rounded-xl border border-line px-2.5 py-2.5 hover:border-brand">
              <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                <f.icon size={17} />
              </span>
              <span>
                <span className="block text-[0.84rem] font-semibold">{f.title}</span>
                <span className="block text-[0.74rem] text-ink-2">{f.sub}</span>
              </span>
            </Link>
          </div>
        ))}
      </section>

      {/* KPIs */}
      <Block s={kpis} h="h-24">
        {k => (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            {[
              {label: 'Orders received', value: nf(k.ordersReceived.today), hint: <DeltaText pct={k.ordersReceived.change} className={small} />, icon: Box, href: flowHref('new')},
              {label: 'Dispatched', value: nf(k.dispatched.today), hint: <DeltaText pct={k.dispatched.change} className={small} />, icon: Truck, href: flowHref('dispatched')},
              {label: 'On-time dispatch', value: pctText(k.onTimeDispatchPct.today), hint: <DeltaText pct={k.onTimeDispatchPct.change} className={small} />, icon: Clock, href: flowHref('processing')},
              {label: 'Avg cycle (7 days)', value: minutesText(k.avgCycleMinutes.last7Days), hint: <DeltaText pct={k.avgCycleMinutes.change} vs="previous 7 days" className={small} />, icon: Gauge, href: flowHref('processing')},
              {label: 'Open exceptions', value: nf(k.openExceptions.now), hint: `${nf(k.openExceptions.openedToday)} opened today`, icon: AlertTriangle, href: flowHref('exceptions')},
              {label: 'On hold', value: nf(strip.data?.onHold), hint: 'Held shipments', icon: ClipboardList, href: flowHref('holds')},
              {label: 'Active pick tasks', value: nf(strip.data?.activePickTasks), hint: 'In progress', icon: Package, href: '/pick-pack/queue'},
            ].map(t => (
              <CardLink key={t.label} href={t.href} className="flex min-w-0 gap-2.5 rounded-[16px] border border-line bg-surface p-3.5 shadow-card">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">
                  <t.icon size={15} />
                </span>
                <div className="min-w-0">
                  <p className="text-[0.76rem] leading-tight text-ink-2">{t.label}</p>
                  <p className="text-[1.35rem] leading-tight font-bold">{t.value}</p>
                  <div className="text-[0.68rem] text-ink-3">{t.hint}</div>
                </div>
              </CardLink>
            ))}
          </div>
        )}
      </Block>

      {/* Charts row */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Card title="Order Funnel" note="(shipments now)" icon={<Filter size={16} />}>
          <Block s={strip}>
            {d => (
              <ul className="space-y-1.5">
                {d.buckets
                  .filter(b => b.key !== 'EXCEPTIONS')
                  .map((b, i) => (
                    <li key={b.key}>
                      <Link href={STAGE_PAGE[b.key] ?? '/fulfilment/processing'} className={cn(rowLink, 'flex items-center gap-3')}>
                      <span className="flex w-[118px] shrink-0 justify-center">
                        <span className="block truncate rounded-sm py-1.5 text-center text-[0.68rem] font-semibold" style={{width: `${100 - i * 8}%`, background: FUNNEL[i], color: i < 3 ? '#fff' : 'var(--ink)'}}>
                          {b.label}
                        </span>
                      </span>
                      <span className="text-[0.84rem] font-semibold">{nf(b.count)}</span>
                      <span className="text-[0.66rem] text-ink-3">({pctText(b.pct)})</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            )}
          </Block>
        </Card>
        <Card title="Order Status" icon={<PieChart size={16} />}>
          <Block s={mix}>
            {d => (
              <div className="flex items-center gap-3">
                <ColorDonut parts={d.buckets.map(b => ({label: b.label, value: b.count, color: DONUT[b.key] ?? '#94a3b8'}))} center={nf(d.total)} sub="Orders" size={128} thickness={14} />
                <ul className="min-w-0 flex-1 space-y-2 text-[0.78rem]">
                  {d.buckets.map(b => (
                    <li key={b.key} className="flex items-center gap-1.5">
                      <span className="size-2 shrink-0 rounded-full" style={{background: DONUT[b.key]}} />
                      <span className="flex-1 truncate">{b.label}</span>
                      <b>{pctText(b.pct)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Block>
        </Card>
        <Card title="Fulfilment Rate" note="(due in range)" icon={<Clock size={16} />}>
          <Block s={rate}>
            {d => (
              <div className="space-y-3">
                <p className="text-[1.6rem] leading-none font-bold">
                  {pctText(d.ratePct)}{' '}
                  <span className="text-[0.78rem] font-normal text-ink-2">
                    on time · {nf(d.onTime)} of {nf(d.due)}
                  </span>
                </p>
                <div className="grid grid-cols-2 gap-2 text-[0.74rem]">
                  {(
                    [
                      [`Within ${d.windowHours} h`, d.segments.withinWindow, 'text-green'],
                      [`Buffer (+${d.graceHours} h)`, d.segments.bufferPickDelay, 'text-[#b4570d]'],
                      ['Critical', d.segments.critical, 'text-brand'],
                      ['Late', d.segments.late, 'text-red'],
                    ] as const
                  ).map(([k, v, c]) => (
                    <div key={k} className="rounded-lg bg-muted/60 px-2 py-1.5">
                      <p className="text-ink-3">{k}</p>
                      <p className={cn('font-bold', c)}>{nf(v)}</p>
                    </div>
                  ))}
                </div>
                {trend.data ? (
                  <p className="text-[0.72rem] text-ink-2">
                    {nf(trend.data.totals.orders)} orders · {nf(trend.data.totals.fulfilled)} dispatched <DeltaText pct={trend.data.changePct} vs="previous period" className={small} />
                  </p>
                ) : null}
              </div>
            )}
          </Block>
        </Card>
        <Card title="SLA / Order Ageing Trend" icon={<TrendingUp size={16} />}>
          <div className="grid h-32 place-items-center">
            <ComingSoon />
          </div>
        </Card>
      </div>

      {/* Tables row */}
      <div className="grid gap-3 xl:grid-cols-[1.15fr_0.85fr_1.1fr]">
        <Card title="Priority Orders" note="(High Value / SLA Risk)" icon={<Zap size={16} className="fill-[#fbbf24] text-[#fbbf24]" />} action={<ViewAll href={flowHref('new')} />}>
          <CountTabs
            tabs={OPS_TABS.map(t => ({...t, count: priority.meta?.counts?.[COUNT_KEY[t.key]]}))}
            value={opsTab}
            onChange={k => {
              setOpsTab(k);
              setPicked(null);
            }}
          />
          <div className="thin-scroll mt-2 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-[0.8rem]">
              <Th cols={['Order', 'Customer', 'Value', 'SLA / Due']} />
              <tbody>
                {priority.status === 'error' && !priority.rows ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-ink-2">
                      Could not load.{' '}
                      <button type="button" className="font-semibold text-brand" onClick={priority.retry}>
                        Try again
                      </button>
                    </td>
                  </tr>
                ) : null}
                {priority.rows?.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-ink-3">
                      No orders in this tab.
                    </td>
                  </tr>
                ) : null}
                {priority.rows?.map(p => (
                  <tr key={p.shipmentId} className={cn('cursor-pointer hover:bg-muted/50', p.orderId === focus && 'bg-orange-soft/40')} onClick={() => setPicked(p.orderId)}>
                    <td className="py-2.5 pr-2 font-semibold">
                      {p.orderNo}
                      <span className="block text-[0.66rem] font-normal text-ink-3">{p.shipmentNo}</span>
                    </td>
                    <td className="pr-2">{p.customerName ?? '—'}</td>
                    <td className="pr-2 font-semibold">{money(p.value)}</td>
                    <td className={cn('text-[0.7rem] whitespace-nowrap', p.delayed ? 'text-red' : 'text-ink-2')}>
                      {p.delayed ? <AlertTriangle size={11} className="mr-0.5 inline fill-[#fbbf24] text-[#a16207]" /> : null}
                      {timeText(p.slaDueAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {priority.pager}
          </div>
        </Card>
        <Card title="Recent Orders" icon={<CalendarDays size={16} />} action={<ViewAll href={flowHref('processing')} />}>
          <Block s={recent}>
            {d => (
              <>
                <p className="mb-2 text-[0.74rem] text-ink-2">{nf(d.activeCount)} active shipments</p>
                <table className="w-full text-left text-[0.8rem]">
                  <Th cols={['Order', 'Node', 'ETA', 'Status']} />
                  <tbody>
                    {d.items.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-ink-3">
                          No active orders.
                        </td>
                      </tr>
                    ) : null}
                    {d.items.map(r => (
                      <tr key={r.shipmentId} className="cursor-pointer hover:bg-muted/50" onClick={() => setPicked(r.orderId)}>
                        <td className="py-2.5 pr-2 font-semibold">{r.orderNo}</td>
                        <td className="pr-2">{r.warehouse ?? '—'}</td>
                        <td className="pr-2 whitespace-nowrap">{timeText(r.eta)}</td>
                        <td>
                          <StageTag stage={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </Block>
        </Card>
        <Card title="Customer / Order Detail" icon={<User size={16} />} action={focus ? <ViewAll href={flowHref('allocation', focus)}>Open</ViewAll> : null}>
          {!focus ? (
            <p className="py-8 text-center text-[0.84rem] text-ink-3">Pick an order to see its customer.</p>
          ) : (
            <Block s={detail}>
              {o =>
                o ? (
                  <>
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 place-items-center rounded-full bg-green-soft text-green">
                        <User size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{customer.data?.farm.name ?? customer.data?.name ?? '—'}</p>
                        <p className="truncate text-[0.74rem] text-ink-2">{customer.data?.address.formatted ?? customer.data?.address.district ?? '—'}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[0.66rem] text-ink-3">Order</p>
                        <p className="text-[0.8rem] font-semibold">{o.orderNo}</p>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-4 gap-2 text-[0.7rem]">
                      {[
                        ['Channel', o.channel ?? '—'],
                        ['Order value', money(o.totals.grandTotal)],
                        ['Placed', timeText(o.placedAt)],
                        ['Due', timeText(o.dueAt)],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <p className="text-ink-3">{k}</p>
                          <p className="mt-0.5 text-[0.8rem] font-semibold">{v}</p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 space-y-1.5">
                      {o.shipments.map(s => (
                        <div key={s.id} className="flex items-center gap-2 rounded-xl border border-line px-2.5 py-2 text-[0.78rem]">
                          <Warehouse size={14} className="text-ink-3" />
                          <span className="flex-1 truncate">
                            {s.shipmentNo} · {s.warehouse.code ?? '—'} · {nf(s.allocated)}/{nf(s.units)} allocated
                          </span>
                          <StageTag stage={s.status} />
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <button type="button" onClick={() => router.push(flowHref('allocation', o.orderId))} className={cn(orangeBtn, 'h-auto px-2 py-2 text-[0.74rem] leading-tight')}>
                        <Package size={13} /> Allocation
                      </button>
                      <button type="button" disabled={!o.shipments[0]} onClick={() => o.shipments[0] && router.push(shipmentHref('tasks', o.shipments[0].id))} className="flex items-center justify-center gap-1 rounded-xl border border-brand px-2 py-2 text-[0.74rem] leading-tight font-semibold text-brand hover:bg-orange-soft disabled:opacity-50">
                        <User size={13} /> Send to Picker
                      </button>
                      <button type="button" onClick={() => router.push(flowHref('holds', o.orderId))} className="flex items-center justify-center gap-1 rounded-xl border border-line px-2 py-2 text-[0.74rem] leading-tight font-semibold hover:border-brand">
                        <Clock size={13} /> Hold / amend
                      </button>
                    </div>
                    {focusRow ? (
                      <p className="mt-2 text-[0.68rem] text-ink-3">
                        {focusRow.highValue ? 'High value · ' : ''}
                        {label(focusRow.priority)} priority · {nf(focusRow.units)} units
                      </p>
                    ) : null}
                  </>
                ) : (
                  <span />
                )
              }
            </Block>
          )}
        </Card>
      </div>

      {/* Needs action, docks and warehouse performance */}
      <div className="grid gap-3 xl:grid-cols-[1fr_0.6fr_1.2fr]">
        <Card title="Needs Action" icon={<AlertTriangle size={16} />} action={<ViewAll href={flowHref('allocation')} />}>
          <Block s={control}>
            {d =>
              d.needsAction.length ? (
                <ul className="divide-y divide-line text-[0.8rem]">
                  {d.needsAction.map(n => (
                    <li key={n.shipmentId}>
                      <Link
                        href={n.reason.code === 'ASSIGN' ? shipmentHref('tasks', n.shipmentId) : n.reason.code === 'ALLOCATE' || n.reason.code === 'SHORTAGE' ? shipmentHref('fefo', n.shipmentId) : flowHref(n.reason.code === 'ON_HOLD' ? 'holds' : n.reason.code === 'COMPLIANCE' ? 'compliance' : 'allocation', n.orderId)}
                        className="flex items-center gap-2 py-2 hover:text-brand">
                        <span className="font-semibold">{n.orderNo}</span>
                        <span className="flex-1 truncate text-ink-2">{n.customerName ?? '—'}</span>
                        <span className="rounded-full bg-orange-soft px-2 py-0.5 text-[0.66rem] font-semibold text-brand">{n.reason.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-[0.84rem] text-ink-3">Nothing waiting.</p>
              )
            }
          </Block>
        </Card>
        <Card title="Docks & Fleet" icon={<Truck size={16} />}>
          <Block s={ops}>
            {d => (
              <dl className="grid grid-cols-2 gap-3 text-[0.8rem]">
                <div>
                  <dt className="text-ink-3">Active docks</dt>
                  <dd className="text-[1.2rem] font-bold">
                    {nf(d.activeDocks)}/{nf(d.dockDoors)}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-3">Trucks in transit</dt>
                  <dd className="text-[1.2rem] font-bold">{nf(d.trucksInTransit)}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-ink-3">Vehicle checks pending</dt>
                  <dd className="mt-1">
                    <ComingSoon />
                  </dd>
                </div>
              </dl>
            )}
          </Block>
        </Card>
        <Card title="Warehouse Performance" note="(your warehouses)" icon={<Warehouse size={16} />}>
          <Block s={perf}>
            {d => (
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-[0.78rem]">
                  <Th cols={['Warehouse', 'Received', 'Dispatched', 'On time', 'OTIF', 'Open', 'Exceptions']} />
                  <tbody>
                    {d.items.map(w => (
                      <tr key={w.warehouseId}>
                        <td className="py-2 pr-2 font-semibold">{w.code ?? w.name ?? '—'}</td>
                        <td className="pr-2">{nf(w.received)}</td>
                        <td className="pr-2">{nf(w.dispatched)}</td>
                        <td className="pr-2">{pctText(w.onTimePct)}</td>
                        <td className="pr-2">{pctText(w.otifPct)}</td>
                        <td className="pr-2">{nf(w.open)}</td>
                        <td>{nf(w.openExceptions)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Block>
        </Card>
      </div>
    </div>
  );
}
