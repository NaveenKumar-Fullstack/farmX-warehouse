'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useEffect, useState} from 'react';
import {ArrowLeft, Building2, CalendarClock, CalendarDays, ClipboardCheck, Clock, Gauge, IdCard, LogIn, MapPin, Minus, Phone, PhoneCall, Plus, Route, Scale, Truck, User, UserRoundCog} from 'lucide-react';
import {Box, OpsHead, Tag} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

/** Corridor map: truck position follows remaining distance. */
function CorridorMap({progress, vehicle, corridor, zoom, onZoom}: {progress: number; vehicle: string; corridor: string; zoom: number; onZoom: (z: number) => void}) {
  const x = 12 + progress * 0.72;
  const y = 82 - progress * 0.5;
  return (
    <div className="relative h-64 overflow-hidden rounded-xl bg-blue-soft/50">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full transition-transform duration-300" style={{transform: `scale(${zoom})`, transformOrigin: `${x}% ${y}%`}} aria-hidden>
        <ellipse cx="62" cy="62" rx="22" ry="16" fill="#f4d9cf" opacity="0.8" />
        <path d="M2 92 L12 82 L48 64 L84 46 L100 34" stroke="#f04e23" strokeWidth="1.1" strokeDasharray="2 1.5" fill="none" className="route-dash" />
        <path d="M2 92 L12 82 L48 64" stroke="#2563eb" strokeWidth="0.9" strokeDasharray="1.5 1.5" fill="none" />
      </svg>
      <span className="absolute top-4 left-4 inline-flex items-center gap-2 rounded-lg bg-surface px-3 py-1.5 text-[0.88rem] font-semibold shadow-card">
        <Route size={15} className="text-brand" /> {corridor}
      </span>
      <span className="absolute rounded-md bg-surface px-2 py-0.5 text-[0.8rem] font-semibold shadow-card" style={{left: '4%', top: '70%'}}>
        Hyderabad WH
      </span>
      <span className="absolute grid size-7 place-items-center rounded-full bg-blue text-white shadow-card" style={{left: '78%', top: '36%'}}>
        <MapPin size={14} />
      </span>
      <span className="absolute rounded-md bg-surface px-2 py-0.5 text-[0.82rem] font-semibold shadow-card" style={{left: '80%', top: '48%'}}>
        Medchal Node
      </span>
      <div className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-1000" style={{left: `${x}%`, top: `${y}%`}}>
        <span className="grid size-10 place-items-center rounded-full bg-brand text-white ring-4 ring-brand/25">
          <Truck size={18} />
        </span>
        <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-md bg-[#1f2937] px-2 py-0.5 text-[0.78rem] font-semibold whitespace-nowrap text-white">
          {vehicle} <span className="text-red">●</span>
        </span>
      </div>
      <div className="absolute top-3 right-3 flex flex-col overflow-hidden rounded-lg bg-surface shadow-card">
        <button onClick={() => onZoom(Math.min(zoom + 0.25, 2))} aria-label="Zoom in" className="grid size-8 place-items-center hover:bg-muted">
          <Plus size={14} />
        </button>
        <button onClick={() => onZoom(Math.max(zoom - 0.25, 1))} aria-label="Zoom out" className="grid size-8 place-items-center border-t border-line hover:bg-muted">
          <Minus size={14} />
        </button>
      </div>
    </div>
  );
}

export default function DispatchedOrderPage() {
  const {id} = useParams<{id: string}>();
  const {data: d, update, status, error, retry} = useOps('dispatch');
  const [live, setLive] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [ping, setPing] = useState(12);
  const [reassign, setReassign] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);

  // Live tracking: every 3s the truck covers ~1 km.
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      setPing(0);
      update(x => {
        if (x.remainingKm <= 0) return x;
        const remainingKm = Math.max(x.remainingKm - 1, 0);
        const done = remainingKm === 0;
        return {...x, remainingKm, etaMins: Math.round(remainingKm * 2.5), speed: done ? 0 : 38 + Math.round(Math.random() * 10), milestoneMins: Math.max(x.milestoneMins - 1, 0), status: done ? 'Delivered' : x.status, routeIndex: done ? 2 : x.routeIndex};
      });
    }, 3000);
    return () => clearInterval(t);
  }, [live, update]);
  useEffect(() => {
    const t = setInterval(() => setPing(p => p + 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (d?.status === 'Delivered' && live) {
      setLive(false);
      toast.success('Delivered', `${d.id} reached ${d.destination}`);
    }
  }, [d?.status, d?.id, d?.destination, live]);

  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  if (id !== d.id) return <ErrorState error={new Error(`Dispatch ${id} was not found. Try ${d.id}.`)} />;
  const progress = ((d.totalKm - d.remainingKm) / d.totalKm) * 100;
  const delivered = d.status === 'Delivered';

  const updateTracking = () => {
    if (delivered) return toast.info('Already delivered');
    const next = Math.min(d.milestoneIndex + 1, d.milestones.length - 1);
    const remainingKm = next === d.milestones.length - 1 ? 0 : Math.max(d.remainingKm - 6, 1);
    update(x => ({...x, milestoneIndex: next, milestoneMins: 12, remainingKm, etaMins: Math.round(remainingKm * 2.5), routeIndex: remainingKm === 0 ? 2 : x.routeIndex, status: remainingKm === 0 ? 'Delivered' : x.status, log: [`${new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'})} · Passed ${x.milestones[x.milestoneIndex]}`, ...x.log]}));
    toast.success('Tracking updated', `Passed ${d.milestones[d.milestoneIndex]}`);
  };

  return (
    <div className="rise space-y-5">
      <Link href="/orders/processing" className="inline-flex items-center gap-1.5 text-[1rem] text-ink-2 hover:text-brand">
        <ArrowLeft size={17} /> All Dispatched Orders / <b className="text-ink">{d.id}</b>
      </Link>
      <OpsHead
        title="Dispatched Order Details"
        badge={<Tag tone={delivered ? 'blue' : 'green'}>{d.status}</Tag>}
        subtitle="Track picking, packing, quality checks and dispatch readiness across warehouse bays."
        actions={
          <Button size="lg" onClick={() => (setLive(v => !v), toast.info(live ? 'Live tracking paused' : 'Live tracking on', live ? undefined : 'GPS ping every 3 s'))} disabled={delivered}>
            {live ? 'Pause Tracking' : 'Track Shipment'}
          </Button>
        }
      />

      <Box className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-4">
        {(
          [
            [ClipboardCheck, 'Allocated & Picked', d.picked, 'bg-blue-soft text-blue', ''],
            [Scale, 'Gross Weighbridge', d.gross, 'bg-blue-soft text-blue', ''],
            [Truck, delivered ? 'Delivered' : 'Active Transit', delivered ? 'Proof of delivery pending' : `In Progress (ETA ${d.etaMins}m)`, 'bg-brand text-white', 'text-brand'],
            [MapPin, 'Delivery Destination', d.destination, 'bg-muted text-ink-3', 'text-ink-3'],
          ] as const
        ).map(([I, k, v, cls, tc]) => (
          <div key={k} className="flex items-center gap-3">
            <span className={cn('grid size-10 place-items-center rounded-full', cls)}>
              <I size={18} />
            </span>
            <span>
              <span className={cn('block text-[0.9rem] font-semibold tracking-[0.06em] uppercase', tc || 'text-ink-2')}>{k}</span>
              <span className="font-semibold">{v}</span>
            </span>
          </div>
        ))}
      </Box>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Box className="p-5">
            <div className="mb-4 flex items-start gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-orange-soft text-brand">
                <IdCard size={18} />
              </span>
              <div className="flex-1">
                <p className="text-[1.1rem] font-semibold">Partner &amp; Vehicle</p>
                <p className="text-[0.82rem] text-ink-2">Authorized logistics driver and carrier telemetry credentials</p>
              </div>
              <span className="rounded-full bg-blue-soft px-3 py-1 text-[0.9rem] font-semibold">Dedicated Fleet</span>
            </div>
            <div className="grid gap-4 rounded-xl bg-surface-2 p-4 sm:grid-cols-2">
              <Info label="Logistics partner" icon={<Building2 size={16} className="text-blue" />} value={d.partner} />
              <Info label="Driver name" icon={<User size={16} />} value={<>{d.driver} <Tag tone="blue">{d.kyc}</Tag></>} />
              <Info label="Contact no." icon={<Phone size={16} />} value={<a href={`tel:${d.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-2 hover:text-brand">{d.phone} <PhoneCall size={15} className="text-brand" /></a>} />
              <Info label="Vehicle registration" icon={<IdCard size={16} />} value={d.vehicle} />
              <div className="sm:col-span-2">
                <p className="text-[0.8rem] tracking-[0.06em] text-ink-2 uppercase">Vehicle configuration</p>
                <p className="mt-1 flex items-center gap-2 rounded-lg bg-surface px-3 py-2 font-semibold">
                  <Truck size={17} className="text-brand" /> <span className="flex-1">{d.config}</span> <Tag tone="blue">Sensors Live</Tag>
                </p>
              </div>
            </div>
          </Box>

          <Box className="p-5">
            <div className="mb-4 flex items-start gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-orange-soft text-brand">
                <Clock size={18} />
              </span>
              <div className="flex-1">
                <p className="text-[1.1rem] font-semibold">Dispatch Info</p>
                <p className="text-[0.82rem] text-ink-2">Gate out timestamps, consignment route, and progress metrics</p>
              </div>
              <span className="rounded-full bg-red-soft px-3 py-1 font-semibold">{delivered ? 'Arrived' : `ETA: ${d.etaMins} Mins`}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Cell label="Assignment time" icon={<ClipboardCheck size={15} />} value={<>{d.assigned} <span className="text-[0.8rem] font-normal text-ink-2">({d.assignedDate})</span></>} />
              <Cell label="Departure / Gate out" icon={<LogIn size={15} />} value={<>{d.gateOut} <Tag tone="blue">On Time</Tag></>} />
              <Cell label="Estimated delivery" icon={<CalendarDays size={15} className="text-red" />} value={d.eta} />
              <Cell label="Consignment status" icon={<span className={cn('size-2 rounded-full', delivered ? 'bg-green' : 'bg-red')} />} value={<><span className={delivered ? 'text-green' : 'text-red'}>{delivered ? 'Delivered' : 'In Transit'}</span> <span className="text-[0.86rem] font-normal text-ink-2">({d.remainingKm} km remaining)</span></>} />
            </div>
            <div className="mt-3 rounded-xl bg-surface-2 p-4">
              <p className="text-[0.8rem] tracking-[0.06em] text-ink-2 uppercase">Designated route path</p>
              <div className="mt-2 flex flex-wrap items-center gap-3 font-semibold">
                {d.route.map((r, i) => (
                  <span key={r} className="flex items-center gap-3">
                    <span className={cn('flex items-center gap-1.5', i === d.routeIndex ? 'text-brand' : i < d.routeIndex ? 'text-ink' : 'text-ink-2')}>
                      <span className={cn('size-2 rounded-full', i === d.routeIndex ? 'bg-brand' : i < d.routeIndex ? 'bg-blue' : 'bg-ink-3')} /> {r}
                    </span>
                    {i < d.route.length - 1 ? <span className="text-ink-3">→</span> : null}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button onClick={() => setReassign(true)} disabled={delivered} className="inline-flex h-10 items-center gap-2 rounded-lg bg-surface px-3 font-medium shadow-card disabled:opacity-50">
                <UserRoundCog size={16} /> Reassign
              </button>
              <span className="flex-1" />
              <button onClick={() => setRouteOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-soft px-4 font-medium">
                <Route size={16} /> View Route
              </button>
              <Button onClick={updateTracking} disabled={delivered}>
                <CalendarClock size={16} /> Update Tracking
              </Button>
            </div>
          </Box>
        </div>

        <Box className="h-fit p-5">
          <div className="mb-4 flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-orange-soft text-brand">
              <Gauge size={18} />
            </span>
            <div className="flex-1">
              <p className="text-[1.1rem] font-semibold">Live Vehicle Tracking</p>
              <p className="text-[0.82rem] text-ink-2">GPS Real-time ping updated {ping}s ago</p>
            </div>
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold', live ? 'bg-blue-soft text-blue' : 'bg-muted text-ink-2')}>
              <span className={cn('size-2 rounded-full', live ? 'pulse-dot bg-blue' : 'bg-ink-3')} /> {live ? 'Live 4G' : 'Idle'}
            </span>
          </div>
          <div className="mb-3 grid grid-cols-2 gap-3">
            <div className="flex items-center justify-between rounded-xl bg-surface-2 p-3">
              <span>
                <span className="block text-[0.82rem] tracking-[0.06em] text-ink-2 uppercase">Speed</span>
                <b className="text-[1.5rem]">{d.speed} km/h</b>
              </span>
              <Gauge size={20} className="text-blue" />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-surface-2 p-3">
              <span>
                <span className="block text-[0.82rem] tracking-[0.06em] text-ink-2 uppercase">Remaining</span>
                <b className="text-[1.5rem]">{d.remainingKm} km</b>
              </span>
              <MapPin size={20} className="text-brand" />
            </div>
          </div>
          <CorridorMap progress={progress} vehicle={d.vehicle} corridor={d.corridor} zoom={zoom} onZoom={setZoom} />
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-surface p-3 shadow-card">
            <span className="grid size-9 place-items-center rounded-lg bg-blue-soft text-blue">
              <MapPin size={16} />
            </span>
            <span className="flex-1">
              <span className="block text-[0.8rem] tracking-[0.06em] text-ink-2 uppercase">{delivered ? 'Arrived at' : 'Next milestone'}</span>
              <b>{delivered ? d.destination : d.milestones[d.milestoneIndex]}</b>
            </span>
            {!delivered ? <span className="rounded-md bg-red-soft px-2 py-1 text-[0.86rem] font-semibold text-red">In {d.milestoneMins} mins</span> : null}
          </div>
          {d.log.length ? (
            <ul className="mt-3 space-y-1 text-[0.82rem] text-ink-2">
              {d.log.slice(0, 4).map(l => (
                <li key={l}>• {l}</li>
              ))}
            </ul>
          ) : null}
        </Box>
      </div>

      <Modal open={reassign} onClose={() => setReassign(false)} label="Reassign driver" className="max-w-md p-6">
        <p className="text-[1.15rem] font-semibold">Reassign driver &amp; vehicle</p>
        <ul className="mt-4 space-y-2">
          {d.drivers.map(([name, phone, veh]) => (
            <li key={name}>
              <button
                onClick={() => {
                  update(x => ({...x, driver: name!, phone: phone!, vehicle: veh!, log: [`Reassigned to ${name} (${veh})`, ...x.log]}));
                  setReassign(false);
                  toast.success('Driver reassigned', `${name} · ${veh}`);
                }}
                className={cn('flex w-full items-center gap-3 rounded-xl border p-3 text-left', name === d.driver ? 'border-brand bg-brand-soft' : 'border-line hover:border-line-strong')}>
                <User size={18} />
                <span className="flex-1">
                  <b>{name}</b>
                  <span className="block text-[0.82rem] text-ink-2">
                    {veh} · {phone}
                  </span>
                </span>
                {name === d.driver ? <Tag tone="orange">Current</Tag> : null}
              </button>
            </li>
          ))}
        </ul>
      </Modal>
      <Modal open={routeOpen} onClose={() => setRouteOpen(false)} label="Route" className="max-w-2xl p-5">
        <p className="mb-3 text-[1.15rem] font-semibold">
          {d.route.join(' → ')} · {d.totalKm} km
        </p>
        <CorridorMap progress={progress} vehicle={d.vehicle} corridor={d.corridor} zoom={1} onZoom={() => undefined} />
      </Modal>
    </div>
  );
}

const Info = ({label, icon, value}: {label: string; icon: React.ReactNode; value: React.ReactNode}) => (
  <div>
    <p className="text-[0.8rem] tracking-[0.06em] text-ink-2 uppercase">{label}</p>
    <p className="mt-1 flex items-center gap-2 font-semibold">
      {icon} {value}
    </p>
  </div>
);
const Cell = ({label, icon, value}: {label: string; icon: React.ReactNode; value: React.ReactNode}) => (
  <div className="rounded-xl bg-surface-2 p-3.5">
    <p className="text-[0.8rem] tracking-[0.06em] text-ink-2 uppercase">{label}</p>
    <p className="mt-1 flex flex-wrap items-center gap-2 font-semibold">
      {icon} {value}
    </p>
  </div>
);
