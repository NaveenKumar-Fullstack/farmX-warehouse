'use client';
import Link from 'next/link';
import {ArrowLeftRight, Bell, Boxes, PieChart, ShoppingBag, Snowflake, Thermometer} from 'lucide-react';
import {GroupedBars, Donut} from '@/components/charts';
import {DashHero, DashTabs, HeroBadge} from '@/components/dashboard/Hero';
import {KpiCard} from '@/components/dashboard/KpiCard';
import {OpsTile} from '@/components/dashboard/OpsTile';
import {Badge, Card, CardHeader, ErrorState, LinkAction, PageSkeleton, Progress, TONE_BG, TONE_HEX} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {useAuth, useScope} from '@/store';
import {NoActivity} from '@/components/dashboard/NoActivity';
import {Dropdown} from '@/components/ui/Dropdown';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import {dashboardRepository} from '@/repositories/dashboard.repository';
import {useState} from 'react';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
};

export default function OverviewPage() {
  const res = useResource(warehouseRepository.overview);
  const {warehouse, range} = useScope();
  const active = useResource(() => dashboardRepository.hasActivity(warehouse, range), [warehouse, range]);
  const [flowRange, setFlowRange] = useState<'7d' | '14d' | '30d'>('7d');
  const user = useAuth(s => s.user);
  const d = res.data;
  const total = d?.orderStatus.reduce((s, x) => s + x.value, 0) ?? 0;

  if (active.data === false) return <NoActivity warehouseName={MOCK_WAREHOUSES.find(w => w.id === warehouse)?.short ?? 'this warehouse'} />;

  return (
    <>
      <DashHero badge={<HeroBadge greeting>{`${greeting()}, ${user?.name ?? 'Aisha'}`}</HeroBadge>} title="Warehouse Command Center" onRefresh={res.retry} />
      <DashTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
            {d.kpis.map(k => (
              <KpiCard key={k.id} k={k} />
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr_1fr]">
            <Card>
              <CardHeader title="Stock by Warehouse" icon={<Boxes size={18} />} action={<LinkAction href="/dashboard/stock">View Details</LinkAction>} />
              <div className="space-y-4">
                {d.stockByWarehouse.map((w, i) => (
                  <div key={w.name}>
                    <div className="flex items-center justify-between text-[0.88rem]">
                      <span>{w.name}</span>
                      <span className="font-semibold">
                        {fmt(w.units)} <span className="font-normal text-ink-3">({w.share}%)</span>
                      </span>
                    </div>
                    <Progress value={(w.share / 40) * 100} color={`color-mix(in srgb, var(--green-d, #0b7a55) ${100 - i * 14}%, #7fe0b8)`} className="mt-2 h-2" />
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <CardHeader
                title={
                  <>
                    Inbound vs Outbound <span className="text-[0.8rem] font-normal text-ink-3">(Units)</span>
                  </>
                }
                icon={<ArrowLeftRight size={18} />}
                action={
                  <Dropdown value={flowRange} onChange={setFlowRange} align="right" ariaLabel="Inbound vs outbound range" className="h-8 rounded-lg px-2.5 text-[0.78rem] text-ink-2 shadow-none" options={[{id: '7d', label: 'Last 7 Days'}, {id: '14d', label: 'Last 14 Days'}, {id: '30d', label: 'Last 30 Days'}]} />
                }
              />
              <div className="mb-2 flex flex-wrap gap-4 text-[0.76rem] text-ink-2">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-green" /> Inbound (Receiving / Transfers In)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-orange" /> Outbound (Dispatch / Transfers Out)
                </span>
              </div>
              <GroupedBars data={flowRange === '7d' ? d.flow : d.flow.map(p => ({...p, a: +(p.a * (flowRange === '14d' ? 0.96 : 0.92)).toFixed(2), b: +((p.b ?? 0) * (flowRange === '14d' ? 0.97 : 0.9)).toFixed(2)}))} yTicks={[0, 0.5, 1, 1.5, 2, 2.5]} format={v => (v === 0 ? '0' : v < 1 ? `${v * 100}K` : `${v}L`)} labelLast />
            </Card>

            <Card>
              <CardHeader title="Order Status Summary" icon={<ShoppingBag size={18} />} />
              <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col">
                <Donut slices={d.orderStatus} center={fmt(total)} sub="Total Orders" size={158} thickness={26} />
                <ul className="w-full space-y-2.5">
                  {d.orderStatus.map(s => (
                    <li key={s.label} className="flex items-center gap-2.5 text-[0.88rem]">
                      <span className={cn('size-2.5 rounded-full', TONE_BG[s.tone])} />
                      <span className="flex-1">{s.label}</span>
                      <span className="font-semibold">{s.value}</span>
                      <span className="w-14 text-right text-ink-3">({((s.value / total) * 100).toFixed(1)}%)</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          </div>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {d.tiles.map(t => (
              <OpsTile key={t.id} t={t} />
            ))}
            <Card>
              <CardHeader title="Live Alerts" icon={<span className="grid size-8 place-items-center rounded-lg bg-orange-soft text-orange"><Bell size={16} /></span>} action={<LinkAction href="/alerts">View All</LinkAction>} className="mb-3" />
              <ul className="space-y-3">
                {d.liveAlerts.map(a => (
                  <li key={a.text} className="flex items-center gap-2.5 text-[0.86rem]">
                    <span className="size-2 rounded-full" style={{background: TONE_HEX[a.tone]}} />
                    <span className="flex-1 truncate">{a.text}</span>
                    <span className="text-[0.76rem] text-ink-3">{a.time}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
            <Card>
              <CardHeader title={<span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-brand" />Dispatch readiness</span>} subtitle="Orders staged for vehicle scan-out" action={<LinkAction href="/dispatch">View</LinkAction>} />
              <div className="grid gap-3 sm:grid-cols-3">
                {d.dispatch.map(s => (
                  <Link key={s.id} href="/dispatch" className="rounded-2xl border border-line bg-surface-2 p-4 transition hover:border-line-strong">
                    <p className="font-semibold">{s.id}</p>
                    <p className="text-[0.84rem] text-ink-3">{s.to}</p>
                    <Badge tone={s.tone} dot className="mt-4">
                      {s.status}
                    </Badge>
                  </Link>
                ))}
              </div>
            </Card>
            <div className="brand-gradient relative overflow-hidden rounded-2xl card-pad text-white shadow-pop">
              <Snowflake aria-hidden size={180} className="absolute -bottom-10 -right-8 opacity-10" />
              <div className="relative flex items-center justify-between">
                <p className="text-[0.76rem] font-semibold tracking-[0.14em] uppercase opacity-90">Cold items out</p>
                <Link href="/quarantine" className="text-[0.78rem] font-semibold hover:underline">
                  View Details →
                </Link>
              </div>
              <div className="relative mt-4 flex items-center gap-4">
                <span className="grid size-14 place-items-center rounded-2xl bg-white text-brand">
                  <Thermometer size={26} />
                </span>
                <span className="text-[2.6rem] leading-none font-extrabold">{String(d.cold.count).padStart(2, '0')}</span>
                <span className="text-[0.78rem] leading-tight opacity-90">
                  ({d.cold.range})
                  <br />
                  <b>Cold Shipments</b>
                </span>
              </div>
              <p className="relative mt-4 text-[0.9rem] opacity-90">{d.cold.note}</p>
              <Link href="/quarantine" className="relative mt-5 flex h-11 items-center justify-center gap-2 rounded-xl bg-white text-[0.9rem] font-semibold text-[#111318] hover:bg-white/90">
                <PieChart size={16} /> Open cold chain →
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
