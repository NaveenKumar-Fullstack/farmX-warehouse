'use client';
import Link from 'next/link';
import {useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowLeftRight, ArrowRight, ArrowUp, Box, Calendar, ChevronLeft, ChevronRight, Layers, MapPin, MessageSquareText, Minus, MoreHorizontal, Phone, Plus, Route, Truck as TruckIcon, Warehouse} from 'lucide-react';
import {ColorDonut} from '@/components/charts';
import {DashboardHeading, TopNav} from '@/components/dashboard/TopNav';
import {RouteWideArt} from '@/components/illustrations/scenes';
import {AssetImage} from '@/components/ui/AssetImage';
import {useClickAway} from '@/components/ui/Dropdown';
import {Icon} from '@/components/ui/Icon';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {DayId, Truck} from '@/mocks/dashboards.mock';
import {dashboardRepository} from '@/repositories/dashboard.repository';
import {toast} from '@/store';

const card = 'rounded-[18px] border border-line bg-surface/90 shadow-[0_14px_36px_-18px_rgba(16,24,40,.38)] backdrop-blur-md';
// The Figma groups thousands in threes here (129,126).
const us = (n: number) => n.toLocaleString('en-US');

/** Figma "Warehouse Dashboard" (shipment hero, driver card, load balance, active trucks). */
export default function ShipmentDashboardPage() {
  const [day, setDay] = useState<DayId>('today');
  const res = useResource(dashboardRepository.shipments, [day]);
  const [selected, setSelected] = useState('FX-318');
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [dockOpen, setDockOpen] = useState(false);
  const [msgOpen, setMsgOpen] = useState(false);
  useEffect(() => {
    if (res.data) setTrucks(res.data.trucks);
  }, [res.data]);
  const d = res.data;
  const t = trucks.find(x => x.id === selected) ?? trucks[0];

  return (
    <>
      <TopNav wordmark dark menuAlways />
      <DashboardHeading subtitle="Real-time inventory, shipments and warehouse operations at a glance." day={day} onDay={setDay} />
      {res.status === 'error' ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d || !t ? (
        <PageSkeleton />
      ) : (
        <div className="rise space-y-4">
          {/* Figma composition at xl: cards float over the warehouse artwork. Below xl it stacks. */}
          <div className="grid gap-4 md:grid-cols-2 xl:relative xl:mt-6 xl:block xl:h-[520px]">
            <div className="md:col-span-2 xl:absolute xl:top-[2%] xl:left-[16%] xl:w-[52%]">
              <AssetImage name="warehouse" priority sizes="(max-width: 1280px) 100vw, 680px" className="mx-auto h-auto w-full max-w-[680px] xl:max-w-none" />
            </div>
            <div className="xl:absolute xl:top-[3%] xl:left-[1.5%] xl:z-10 xl:w-[222px]">
              <CurrentShipment t={t} />
            </div>
            <div className="xl:absolute xl:top-0 xl:right-0 xl:z-10 xl:w-[29%]">
              <ShipmentInfo t={t} onChangeDock={() => setDockOpen(true)} onMessage={() => setMsgOpen(true)} />
            </div>
            <div className="xl:absolute xl:right-[23.6%] xl:bottom-0 xl:z-10 xl:w-[23.4%]">
              <LoadBalance load={d.load} />
            </div>
            <div className="xl:absolute xl:right-0 xl:bottom-[18px] xl:z-20 xl:w-[24%]">
              <StockByBrand brands={d.brands} total={d.brandTotal} />
            </div>
          </div>

          <div className="grid items-center gap-4 xl:grid-cols-[1.12fr_1fr]">
            <RouteCard route={d.route} />
            <div className="grid gap-4 sm:grid-cols-3">
              {d.kpis.map(k => (
                <div key={k.id} className={cn(card, 'flex items-center gap-3.5 px-4 py-3.5')}>
                  <Icon name={k.icon} size={28} strokeWidth={1.6} className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.84rem] text-ink-2">{k.label}</p>
                    <p className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="text-[1.5rem] font-semibold">{k.value}</span>
                      <span className={cn('flex items-center text-[0.78rem] font-semibold', k.tone === 'green' ? 'text-green' : 'text-ink-3')}>
                        {k.tone === 'green' ? <ArrowUp size={12} /> : <ArrowRight size={12} />}
                        {k.delta}
                      </span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <TruckStrip trucks={trucks} selected={t.id} onSelect={setSelected} />
        </div>
      )}

      {t && d ? (
        <>
          <ChangeDock
            open={dockOpen}
            truck={t}
            docks={d.docks}
            taken={trucks.filter(x => x.id !== t.id).map(x => x.dock)}
            onClose={() => setDockOpen(false)}
            onSaved={u => setTrucks(list => list.map(x => (x.id === u.id ? u : x)))}
          />
          <MessageDriver open={msgOpen} truck={t} onClose={() => setMsgOpen(false)} />
        </>
      ) : null}
    </>
  );
}

function LoadBalance({load}: {load: {inbound: number; outbound: number}}) {
  const inPct = Math.round((load.inbound / (load.inbound + load.outbound)) * 100);
  return (
    <section className={cn(card, 'p-5')}>
      <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
        <ArrowLeftRight size={19} /> Load Balance
      </h2>
      <div className="mt-2 flex justify-between">
        <div>
          <p className="text-[1.6rem] leading-none font-semibold">{inPct}%</p>
          <p className="mt-1 text-[0.9rem] text-ink-2">Inbound</p>
        </div>
        <div className="text-right">
          <p className="text-[1.6rem] leading-none font-semibold">{100 - inPct}%</p>
          <p className="mt-1 text-[0.9rem] text-ink-2">Outbound</p>
        </div>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-track">
        <div className="brand-gradient h-full rounded-full transition-[width] duration-700" style={{width: `${inPct}%`}} />
      </div>
      <div className="mt-3 flex justify-between gap-2 text-[0.84rem]">
        <div>
          <p className="text-ink-2">Inbound</p>
          <p className="mt-0.5 text-[1.02rem] font-semibold">{us(load.inbound)} Units</p>
        </div>
        <div className="text-right">
          <p className="text-ink-2">Outbound</p>
          <p className="mt-0.5 text-[1.02rem] font-semibold">{us(load.outbound)} Units</p>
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
              <span className="flex-1">{b.label}</span>
              <span className="font-semibold">{b.value}%</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function CurrentShipment({t}: {t: Truck}) {
  const [menu, setMenu] = useState(false);
  const ref = useClickAway<HTMLDivElement>(menu, () => setMenu(false));
  const rows = [
    {icon: <Box size={14} />, label: 'Type', value: t.type},
    {icon: <Layers size={14} />, label: 'Status', value: <span className={cn('font-medium', t.status === 'Loaded' ? 'text-green' : 'text-orange')}>• {t.status}</span>},
    {icon: <MapPin size={14} />, label: 'Location', value: t.dock === 'Inbound' ? 'Inbound' : `Dock ${t.dock}`},
    {icon: <Calendar size={14} />, label: 'Scheduled', value: t.scheduled},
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
            <Link href="/gate" className="block rounded-lg px-3 py-2 text-[0.84rem] hover:bg-muted">Open gate entries</Link>
            <Link href="/dispatch" className="block rounded-lg px-3 py-2 text-[0.84rem] hover:bg-muted">Open dispatch</Link>
            <button onClick={() => (navigator.clipboard?.writeText(t.container), toast.success('Container ID copied', t.container), setMenu(false))} className="block w-full rounded-lg px-3 py-2 text-left text-[0.84rem] hover:bg-muted">
              Copy container ID
            </button>
          </div>
        ) : null}
      </div>
      <p className="mt-3 text-[0.72rem] text-ink-3">Container ID</p>
      <p className="text-[1.05rem] font-semibold">{t.container}</p>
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

function ShipmentInfo({t, onChangeDock, onMessage}: {t: Truck; onChangeDock: () => void; onMessage: () => void}) {
  const stops = t.route.stops;
  return (
    <section className={cn(card, 'p-5')}>
      <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
        <TruckIcon size={19} /> Shipment Information
      </h2>
      <div className="mt-3 flex items-center gap-3 border-b border-line pb-4">
        {/* Driver photo is not in public/: initials avatar until the asset is supplied. */}
        <span className="grid size-13 shrink-0 place-items-center rounded-full bg-[#111318] text-[1rem] font-bold text-white">{t.driver.initials}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.78rem] text-ink-3">Driver</p>
          <p className="truncate text-[1.1rem] font-semibold">{t.driver.name}</p>
        </div>
        <a href={`tel:${t.driver.phone.replace(/\s/g, '')}`} aria-label={`Call ${t.driver.name}`} className="grid size-10 place-items-center rounded-xl border border-line bg-surface shadow-card hover:border-brand hover:text-brand">
          <Phone size={17} />
        </a>
        <button onClick={onMessage} aria-label={`Message ${t.driver.name}`} className="grid size-10 place-items-center rounded-xl border border-line bg-surface shadow-card hover:border-brand hover:text-brand">
          <MessageSquareText size={17} />
        </button>
      </div>
      <dl className="grid grid-cols-3 gap-2 border-b border-line py-4">
        {[
          ['Truck ID', t.id],
          ['Dock', t.dock],
          ['ETA', t.eta],
        ].map(([l, v]) => (
          <div key={l}>
            <dt className="text-[0.76rem] text-ink-3">{l}</dt>
            <dd className="text-[1.08rem] font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-[0.76rem] text-ink-3">Route</p>
      <div className="mt-1.5 flex justify-between text-[0.82rem] font-medium">
        {stops.map(s => (
          <span key={s}>{s}</span>
        ))}
      </div>
      <div className="relative mt-3 h-1 rounded-full bg-track">
        <div className="absolute inset-y-0 left-0 rounded-full bg-brand" style={{width: `${t.route.progress}%`}} />
        {stops.map((s, i) => {
          const at = (i / (stops.length - 1)) * 100;
          return <span key={s} className={cn('absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface', at <= t.route.progress ? 'bg-brand' : 'bg-grey')} style={{left: `${at}%`}} />;
        })}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button onClick={onChangeDock} className="brand-gradient inline-flex h-11 items-center justify-center gap-2 rounded-xl text-[0.9rem] font-semibold text-white shadow-[0_10px_22px_-10px_var(--brand)]">
          <ArrowLeftRight size={16} /> Change Dock
        </button>
        <Link href="/orders/dispatched/ORD-25011847" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface text-[0.9rem] font-semibold shadow-card hover:border-brand hover:text-brand">
          <Route size={16} /> Track Shipment
        </Link>
      </div>
    </section>
  );
}

function RouteCard({route}: {route: {status: string; distance: string; duration: string; saving: string}}) {
  const [zoom, setZoom] = useState(1);
  return (
    <section className={cn(card, 'relative h-[120px] overflow-hidden')}>
      <div className="absolute inset-0 overflow-hidden">
        <div className="h-full w-full origin-center transition-transform duration-300" style={{transform: `scale(${zoom})`}}>
          <RouteWideArt className="h-full w-full" />
        </div>
      </div>
      <div className="relative my-2 ml-3 w-max max-w-[60%] rounded-2xl bg-surface/95 px-3.5 py-2 shadow-card">
        <h2 className="flex items-center gap-2 text-[1.02rem] font-semibold">
          <TruckIcon size={18} /> Route Optimization
        </h2>
        <p className="mt-1 inline-flex rounded-md bg-green-soft px-2 py-0.5 text-[0.78rem] font-medium text-green">• {route.status}</p>
        <p className="mt-1 text-[0.84rem]">
          {route.distance} · {route.duration}
        </p>
        <p className="mt-1 flex items-center gap-1 text-[0.76rem] text-green">
          <ArrowDown size={12} /> {route.saving}
        </p>
      </div>
      <div className="absolute top-1/2 right-3 flex -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card">
        <button onClick={() => setZoom(z => Math.min(2, +(z + 0.25).toFixed(2)))} aria-label="Zoom in" className="grid size-8 place-items-center hover:bg-muted">
          <Plus size={15} />
        </button>
        <span className="h-px bg-line" />
        <button onClick={() => setZoom(z => Math.max(1, +(z - 0.25).toFixed(2)))} aria-label="Zoom out" className="grid size-8 place-items-center hover:bg-muted">
          <Minus size={15} />
        </button>
      </div>
    </section>
  );
}

function TruckStrip({trucks, selected, onSelect}: {trucks: Truck[]; selected: string; onSelect: (id: string) => void}) {
  const row = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => row.current?.scrollBy({left: dir * 260, behavior: 'smooth'});
  return (
    <section className={cn(card, 'flex flex-col gap-3 p-3 md:flex-row md:items-center')}>
      <h2 className="flex shrink-0 items-center gap-2.5 px-2 text-[1.02rem] font-semibold md:w-52">
        <TruckIcon size={19} /> Active Trucks &amp; Shipments
      </h2>
      <div ref={row} className="no-scrollbar flex min-w-0 flex-1 gap-3 overflow-x-auto scroll-smooth">
        {trucks.map(t => (
          <button key={t.id} onClick={() => onSelect(t.id)} aria-pressed={t.id === selected} className={cn('flex w-[230px] shrink-0 items-center gap-3 rounded-2xl border bg-surface p-2.5 text-left transition', t.id === selected ? 'border-orange shadow-[0_0_0_1px_var(--orange)]' : 'border-line hover:border-line-strong')}>
            <AssetImage name="truck" sizes="80px" className="h-auto w-[72px] shrink-0" />
            <span className="min-w-0">
              <span className="block text-[0.92rem] font-semibold">{t.id}</span>
              <span className="block truncate text-[0.74rem] text-ink-3">
                {t.dock === 'Inbound' ? 'Inbound' : `Dock ${t.dock}`} · ETA {t.eta}
              </span>
            </span>
          </button>
        ))}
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

function ChangeDock({open, truck, docks, taken, onClose, onSaved}: {open: boolean; truck: Truck; docks: string[]; taken: string[]; onClose: () => void; onSaved: (t: Truck) => void}) {
  const [dock, setDock] = useState(truck.dock);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDock(truck.dock), [truck, open]);
  const save = async () => {
    setBusy(true);
    try {
      const u = await dashboardRepository.changeDock(truck.id, dock);
      onSaved(u);
      toast.success('Dock changed', `${truck.id} moved to Dock ${dock}`);
      onClose();
    } catch (e) {
      toast.error('Could not change dock', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} label="Change dock" className="max-w-md p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[1.2rem] font-bold">Change Dock</h2>
          <p className="text-[0.86rem] text-ink-2">
            {truck.id} · {truck.container} · currently {truck.dock === 'Inbound' ? 'inbound' : `Dock ${truck.dock}`}
          </p>
        </div>
        <ModalClose onClick={onClose} />
      </div>
      <div className="mt-5 grid grid-cols-4 gap-2">
        {docks.map(dk => {
          const busyDock = taken.includes(dk);
          return (
            <button key={dk} disabled={busyDock} onClick={() => setDock(dk)} className={cn('h-14 rounded-xl border text-[0.9rem] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40', dock === dk ? 'border-brand bg-brand-soft text-brand' : 'border-line hover:border-line-strong')}>
              <Warehouse size={14} className="mx-auto mb-0.5" />
              {dk}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[0.78rem] text-ink-3">Greyed docks are assigned to other trucks.</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} loading={busy} disabled={dock === truck.dock}>
          Confirm dock
        </Button>
      </div>
    </Modal>
  );
}

function MessageDriver({open, truck, onClose}: {open: boolean; truck: Truck; onClose: () => void}) {
  const [text, setText] = useState('');
  useEffect(() => setText(open ? `Please report to Dock ${truck.dock} by ${truck.eta}.` : ''), [open, truck]);
  return (
    <Modal open={open} onClose={onClose} label="Message driver" className="max-w-md p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[1.2rem] font-bold">Message {truck.driver.name}</h2>
          <p className="text-[0.86rem] text-ink-2">
            {truck.id} · {truck.driver.phone}
          </p>
        </div>
        <ModalClose onClick={onClose} />
      </div>
      <textarea value={text} onChange={e => setText(e.target.value)} rows={4} aria-label="Message" className="mt-4 w-full rounded-xl border border-line bg-surface-2 p-3 text-[0.9rem] outline-none focus:border-brand" />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          disabled={!text.trim()}
          onClick={() => {
            toast.success('Message queued', `SMS to ${truck.driver.name} (mock — not sent).`);
            onClose();
          }}>
          Send message
        </Button>
      </div>
    </Modal>
  );
}
