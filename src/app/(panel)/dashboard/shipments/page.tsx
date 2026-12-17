'use client';
import Link from 'next/link';
import {useRef, useState} from 'react';
import {ArrowLeftRight, Box, Calendar, ChevronLeft, ChevronRight, Layers, MapPin, MessageSquareText, MoreHorizontal, Route, Truck as TruckIcon} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {ColorDonut} from '@/components/charts';
import {DashboardHeading, TopNav} from '@/components/dashboard/TopNav';
import {Block, PickWarehouse, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {ComingSoon} from '@/components/ui/ApiStates';
import {AssetImage} from '@/components/ui/AssetImage';
import {useClickAway} from '@/components/ui/Dropdown';
import {Icon} from '@/components/ui/Icon';
import {cn} from '@/lib/hooks';
import type {DayId} from '@/lib/dateRange';
import {dashboardRepository as R, type GateShipmentRow} from '@/repositories/dashboard.repository';
import {toast} from '@/store';

const card = 'rounded-[18px] border border-line bg-surface/90 shadow-[0_14px_36px_-18px_rgba(16,24,40,.38)] backdrop-blur-md';
const BRAND_COLORS = ['#ff5a14', '#ffa564', '#2563eb', '#16a34a', '#a3a3a3'];

/** Figma "Warehouse Dashboard" (shipment hero, vehicle card, load balance, active trucks) on gate/shipments. */
export default function ShipmentDashboardPage() {
  const {warehouseId} = useDashScope();
  const [day, setDay] = useState<DayId>('today');
  const [selected, setSelected] = useState<string | null>(null);
  const [rows, setRows] = useState<GateShipmentRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const list = useLoad(
    async sig => {
      if (!warehouseId) return null;
      const p = await R.gateShipments({warehouseId, tab: 'all'}, undefined, {signal: sig});
      setRows(p.items);
      setCursor(p.meta.nextCursor ?? null);
      return p;
    },
    [warehouseId],
  );
  const counts = useLoad(sig => (warehouseId ? R.gateShipmentCounts(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const activity = useLoad(sig => R.todayActivity({warehouseId}, {signal: sig}), [warehouseId]);
  const brands = useLoad(sig => R.byCategory({warehouseId, groupBy: 'brand', top: 4}, {signal: sig}), [warehouseId]);
  const t = rows.find(x => x.id === selected) ?? rows[0];
  const loadMore = async () => {
    if (!cursor || !warehouseId) return;
    try {
      const p = await R.gateShipments({warehouseId, tab: 'all'}, cursor);
      setRows(r => [...r, ...p.items]);
      setCursor(p.meta.nextCursor ?? null);
    } catch (e) {
      toast.error('Could not load more', errorMessage(e));
    }
  };

  return (
    <>
      <TopNav wordmark dark menuAlways />
      <DashboardHeading subtitle="Inbound vehicles, docks and stock at a glance." day={day} onDay={setDay} />
      {!warehouseId ? (
        <PickWarehouse what="Shipments" />
      ) : (
        <div className="rise space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:relative xl:mt-6 xl:block xl:h-[520px]">
            <div className="md:col-span-2 xl:absolute xl:top-[2%] xl:left-[16%] xl:w-[52%]">
              <AssetImage name="warehouse" priority sizes="(max-width: 1280px) 100vw, 680px" className="mx-auto h-auto w-full max-w-[680px] xl:max-w-none" />
            </div>
            <div className="xl:absolute xl:top-[3%] xl:left-[1.5%] xl:z-10 xl:w-[222px]">
              <Block s={list} h="h-80">
                {() => (t ? <CurrentShipment t={t} /> : <section className={cn(card, 'p-5 text-center text-ink-3')}>No shipments today.</section>)}
              </Block>
            </div>
            <div className="xl:absolute xl:top-0 xl:right-0 xl:z-10 xl:w-[29%]">{t ? <ShipmentInfo t={t} /> : null}</div>
            <div className="xl:absolute xl:right-[23.6%] xl:bottom-0 xl:z-10 xl:w-[23.4%]">
              <Block s={activity} h="h-40">
                {a => <LoadBalance inbound={a.receipts} outbound={a.dispatches} />}
              </Block>
            </div>
            <div className="xl:absolute xl:right-0 xl:bottom-[18px] xl:z-20 xl:w-[24%]">
              <Block s={brands} h="h-40">
                {b => {
                  const parts = [...b.segments.map(s => ({label: s.name, value: Math.round(s.sharePct ?? 0)})), ...(b.others ? [{label: 'Others', value: Math.round(b.others.sharePct ?? 0)}] : [])].map((p, i) => ({...p, color: BRAND_COLORS[i % BRAND_COLORS.length]!}));
                  return <StockByBrand brands={parts} total={nf(b.total)} />;
                }}
              </Block>
            </div>
          </div>

          <div className="grid items-center gap-4 xl:grid-cols-[1.12fr_1fr]">
            <section className={cn(card, 'flex h-[120px] items-center gap-3 px-5')}>
              <TruckIcon size={22} />
              <div className="flex-1">
                <h2 className="text-[1.02rem] font-semibold">Route Optimization</h2>
                <p className="text-[0.84rem] text-ink-2">Outbound route planning lives in Dispatch.</p>
              </div>
              <ComingSoon />
            </section>
            <Block s={counts} h="h-[120px]">
              {c => (
                <div className="grid gap-4 sm:grid-cols-3">
                  {[
                    {id: 'expected', label: 'Expected', value: c?.expected, icon: 'calendar'},
                    {id: 'inProgress', label: 'At gate / in progress', value: (c?.arrived ?? 0) + (c?.inProgress ?? 0), icon: 'truck'},
                    {id: 'blocked', label: 'Blocked', value: c?.blocked, icon: 'warning'},
                  ].map(k => (
                    <div key={k.id} className={cn(card, 'flex items-center gap-3.5 px-4 py-3.5')}>
                      <Icon name={k.icon} size={28} strokeWidth={1.6} className="shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.84rem] text-ink-2">{k.label}</p>
                        <p className={cn('mt-0.5 text-[1.5rem] font-semibold', k.id === 'blocked' && !!k.value && 'text-red')}>{nf(k.value ?? null)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Block>
          </div>

          {rows.length ? <TruckStrip trucks={rows} selected={t?.id ?? ''} onSelect={setSelected} onMore={cursor ? loadMore : undefined} /> : null}
        </div>
      )}
    </>
  );
}

function LoadBalance({inbound, outbound}: {inbound: number; outbound: number}) {
  const total = inbound + outbound;
  const inPct = total ? Math.round((inbound / total) * 100) : 0;
  return (
    <section className={cn(card, 'p-5')}>
      <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
        <ArrowLeftRight size={19} /> Load Balance (today)
      </h2>
      <div className="mt-2 flex justify-between">
        <div>
          <p className="text-[1.6rem] leading-none font-semibold">{total ? `${inPct}%` : '—'}</p>
          <p className="mt-1 text-[0.9rem] text-ink-2">Inbound</p>
        </div>
        <div className="text-right">
          <p className="text-[1.6rem] leading-none font-semibold">{total ? `${100 - inPct}%` : '—'}</p>
          <p className="mt-1 text-[0.9rem] text-ink-2">Outbound</p>
        </div>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-track">
        <div className="brand-gradient h-full rounded-full transition-[width] duration-700" style={{width: `${inPct}%`}} />
      </div>
      <div className="mt-3 flex justify-between gap-2 text-[0.84rem]">
        <div>
          <p className="text-ink-2">Receipts</p>
          <p className="mt-0.5 text-[1.02rem] font-semibold">{nf(inbound)}</p>
        </div>
        <div className="text-right">
          <p className="text-ink-2">Dispatches</p>
          <p className="mt-0.5 text-[1.02rem] font-semibold">{nf(outbound)}</p>
        </div>
      </div>
    </section>
  );
}

function StockByBrand({brands, total}: {brands: {label: string; value: number; color: string}[]; total: string}) {
  return (
    <section className={cn(card, 'p-4')}>
      <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
        <Layers size={19} /> Stock by Brand
      </h2>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <ColorDonut parts={brands} center={total} sub="Units" size={122} thickness={18} />
        <ul className="min-w-[8rem] flex-1 space-y-1.5">
          {brands.map(b => (
            <li key={b.label} className="flex items-center gap-2.5 text-[0.84rem]">
              <span className="size-2.5 rounded-full" style={{background: b.color}} />
              <span className="flex-1 truncate">{b.label}</span>
              <span className="font-semibold">{b.value}%</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function CurrentShipment({t}: {t: GateShipmentRow}) {
  const [menu, setMenu] = useState(false);
  const ref = useClickAway<HTMLDivElement>(menu, () => setMenu(false));
  const rows = [
    {icon: <Box size={14} />, label: 'Load', value: t.payloadLabel},
    {icon: <Layers size={14} />, label: 'Stage', value: <span className={cn('font-medium', t.delayed ? 'text-red' : 'text-orange')}>• {t.stageLabel}</span>},
    {icon: <MapPin size={14} />, label: 'Bay', value: t.bay.code ?? '—'},
    {icon: <Calendar size={14} />, label: 'ETA', value: timeText(t.etaAt)},
  ];
  return (
    <section className={cn(card, 'p-3.5')}>
      <div ref={ref} className="relative flex items-center gap-2">
        <Box size={19} />
        <h2 className="flex-1 text-[1.02rem] font-semibold">Current Shipment</h2>
        <button onClick={() => setMenu(m => !m)} aria-label="Shipment actions" aria-expanded={menu} className="grid size-7 place-items-center rounded-lg bg-surface-2 hover:bg-muted">
          <MoreHorizontal size={16} />
        </button>
        {menu ? (
          <div className="rise absolute right-0 top-9 z-20 w-48 rounded-xl border border-line bg-surface p-1.5 shadow-pop">
            <Link href={`/gate/shipments/${t.id}`} className="block rounded-lg px-3 py-2 text-[0.84rem] hover:bg-muted">
              Open shipment
            </Link>
            <Link href="/gate" className="block rounded-lg px-3 py-2 text-[0.84rem] hover:bg-muted">
              Open gate entries
            </Link>
            <button onClick={() => (navigator.clipboard?.writeText(t.shipmentNo), toast.success('Shipment number copied', t.shipmentNo), setMenu(false))} className="block w-full rounded-lg px-3 py-2 text-left text-[0.84rem] hover:bg-muted">
              Copy shipment number
            </button>
          </div>
        ) : null}
      </div>
      <p className="mt-3 text-[0.72rem] text-ink-3">Shipment</p>
      <p className="text-[1.05rem] font-semibold">{t.shipmentNo}</p>
      <AssetImage name="truck" sizes="220px" className="mx-auto my-2 h-auto w-full max-w-[200px]" />
      <ul className="space-y-1.5">
        {rows.map(r => (
          <li key={r.label} className="flex items-center gap-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[0.76rem]">
            <span className="text-ink-3">{r.icon}</span>
            <span className="flex-1 text-ink-2">{r.label}</span>
            <span className="text-ink">{r.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ShipmentInfo({t}: {t: GateShipmentRow}) {
  return (
    <section className={cn(card, 'p-5')}>
      <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
        <TruckIcon size={19} /> Shipment Information
      </h2>
      <div className="mt-3 flex items-center gap-3 border-b border-line pb-4">
        <div className="min-w-0 flex-1">
          <p className="text-[0.78rem] text-ink-3">Vendor</p>
          <p className="truncate text-[1.1rem] font-semibold">{t.vendor.name ?? '—'}</p>
        </div>
        <span title="Driver messaging is not available yet" className="grid size-10 place-items-center rounded-xl border border-line bg-surface text-ink-3">
          <MessageSquareText size={17} />
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-2 border-b border-line py-4">
        {[
          ['Vehicle', t.vehicleDisplay ?? t.vehicleRegNo ?? '—'],
          ['Bay', t.bay.code ?? '—'],
          ['PO', t.poRef ?? '—'],
        ].map(([l, v]) => (
          <div key={l}>
            <dt className="text-[0.76rem] text-ink-3">{l}</dt>
            <dd className="truncate text-[1.08rem] font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-[0.84rem] text-ink-2">
        {nf(t.totalUnits)} units · ETA {timeText(t.etaAt)}
        {t.delayed ? <span className="ml-2 font-semibold text-red">Delayed</span> : null}
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Link href="/gate/dock" className="brand-gradient inline-flex h-11 items-center justify-center gap-2 rounded-xl text-[0.9rem] font-semibold text-white shadow-[0_10px_22px_-10px_var(--brand)]">
          <ArrowLeftRight size={16} /> Change Dock
        </Link>
        <Link href={`/gate/shipments/${t.id}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface text-[0.9rem] font-semibold shadow-card hover:border-brand hover:text-brand">
          <Route size={16} /> Track Shipment
        </Link>
      </div>
    </section>
  );
}

function TruckStrip({trucks, selected, onSelect, onMore}: {trucks: GateShipmentRow[]; selected: string; onSelect: (id: string) => void; onMore?: () => void}) {
  const row = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => row.current?.scrollBy({left: dir * 260, behavior: 'smooth'});
  return (
    <section className={cn(card, 'flex flex-col gap-3 p-3 md:flex-row md:items-center')}>
      <h2 className="flex shrink-0 items-center gap-2.5 px-2 text-[1.02rem] font-semibold md:w-52">
        <TruckIcon size={19} /> Active Trucks &amp; Shipments
      </h2>
      <div ref={row} className="no-scrollbar flex min-w-0 flex-1 gap-3 overflow-x-auto scroll-smooth">
        {trucks.map(t => (
          <button key={t.id} onClick={() => onSelect(t.id)} aria-pressed={t.id === selected} className={cn('flex w-[230px] shrink-0 items-center gap-3 rounded-2xl border bg-surface p-2.5 text-left transition', t.id === selected ? 'border-brand shadow-card' : 'border-line hover:border-line-strong')}>
            <AssetImage name="truck" sizes="80px" className="h-auto w-[72px] shrink-0" />
            <span className="min-w-0">
              <span className="block text-[0.92rem] font-semibold">{t.shipmentNo}</span>
              <span className="block truncate text-[0.74rem] text-ink-3">
                {t.bay.code ?? t.stageLabel} · ETA {timeText(t.etaAt)}
              </span>
            </span>
          </button>
        ))}
        {onMore ? (
          <button onClick={onMore} className="w-[120px] shrink-0 rounded-2xl border border-dashed border-line text-[0.86rem] font-semibold text-ink-2 hover:border-brand">
            Load more
          </button>
        ) : null}
      </div>
      <div className="flex shrink-0 justify-end gap-2">
        <button onClick={() => scroll(-1)} aria-label="Previous trucks" className="grid size-9 place-items-center rounded-full border border-line bg-surface shadow-card hover:border-brand">
          <ChevronLeft size={16} />
        </button>
        <button onClick={() => scroll(1)} aria-label="Next trucks" className="grid size-9 place-items-center rounded-full border border-line bg-surface shadow-card hover:border-brand">
          <ChevronRight size={16} />
        </button>
      </div>
    </section>
  );
}
