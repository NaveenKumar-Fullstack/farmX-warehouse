'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useState, type ReactNode} from 'react';
import {AlertTriangle, ArrowRight, BarChart3, Check, Clock, Info, Link2, MapPin, Package, Phone, Scale, Settings, Truck, User} from 'lucide-react';
import {DHeader, DR} from '@/components/dispatch/DispatchKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {dispatchExecRepository as repo, type TrackingData} from '@/repositories/dispatch-exec.repository';

export default function TrackingPage() {
  const {status, data, error, retry} = useResource(repo.tracking);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Tracking data={data} />;
}

function Tracking({data}: {data: TrackingData}) {
  const router = useRouter();
  const {info} = data;
  const [all, setAll] = useState(false);
  const [bar, setBar] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setBar(info.eta.progress), 80);
    return () => clearTimeout(t);
  }, [info.eta.progress]);
  const active = data.alerts.filter(a => a.active);
  const shown = all ? data.alerts : active;
  const done = data.stops.filter(s => s === 'Completed').length;

  const share = async () => {
    const link = `${window.location.origin}${DR.tracking}?batch=${encodeURIComponent(info.batch)}`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Tracking link copied', link);
    } catch {
      toast.error('Copy failed', 'Clipboard access is blocked in this browser.');
    }
  };

  return (
    <div className="space-y-5">
      <DHeader crumbs={[{label: '07 Dispatch & Delivery', href: DR.dashboard}, {label: '07.14 Live Delivery Tracking'}]} icon={<Truck size={26} fill="currentColor" />} title="Live Delivery Tracking" subtitle="Real-time tracking, delivery progress, and live operations for dispatched vehicles." />

      {/* Trip header */}
      <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">
            <Truck size={20} fill="currentColor" />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-orange-soft px-2 py-0.5 text-[0.76rem] font-bold text-brand">{info.batch}</span>
              <span className="inline-flex items-center gap-1 rounded-md bg-red-soft px-2 py-0.5 text-[0.76rem] font-semibold text-red">
                <span className="size-1.5 animate-pulse rounded-full bg-red" /> Live
              </span>
            </p>
            <h2 className="mt-1 text-[1.05rem] font-bold">{info.title}</h2>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-7 gap-y-3">
          <HeadStat icon={<Truck size={14} />} k="Vehicle" v={info.vehicle} />
          <HeadStat icon={<User size={14} />} k="Driver" v={info.driver} />
          <HeadStat icon={<Package size={14} />} k="Total Packages" v={info.packages} />
          <HeadStat icon={<Scale size={14} />} k="Total Weight" v={info.weight} />
          <HeadStat icon={<MapPin size={14} />} k="Stops" v={info.stops} />
          <HeadStat icon={<Clock size={14} />} k="Final ETA" v={info.finalEta} />
        </div>
      </section>

      {/* Row 1 */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_minmax(0,0.82fr)]">
        <Card>
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-ink-2" />
            <h2 className="text-[1rem] font-bold">ETA Monitor</h2>
            <Info size={13} className="text-ink-3" aria-label="Estimated time of arrival for the final stop" />
          </div>
          <div className="mt-1 flex items-end justify-between gap-3">
            <div>
              <p className="text-[0.74rem] text-ink-3">Final ETA (Stop {info.stops})</p>
              <p className="mt-1 text-[1.3rem] font-bold">{info.eta.final}</p>
            </div>
            <span className="mb-2 rounded-full border border-brand/50 bg-orange-soft px-2.5 py-1 text-[0.74rem] font-semibold text-brand">{info.eta.status}</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-track" role="progressbar" aria-valuenow={info.eta.progress} aria-valuemin={0} aria-valuemax={100} aria-label="Trip progress">
            <div className="h-full rounded-full bg-brand transition-[width] duration-1000 ease-out" style={{width: `${bar}%`}} />
          </div>
          <div className="mt-6 flex items-end justify-between gap-3 text-[0.8rem]">
            <div>
              <p className="text-[0.7rem] text-ink-3">
                Next Stop ETA ({info.eta.nextStop})
              </p>
              <p className="font-semibold">
                {info.eta.nextEta} <span className="font-normal text-ink-2">(In {info.eta.nextIn})</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[0.7rem] text-ink-3">Time Remaining</p>
              <p className="font-semibold">{info.eta.remaining}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2">
            <MapPin size={16} className="fill-red text-red" />
            <h2 className="text-[1rem] font-bold">
              Current Stop <span className="text-[0.86rem] font-normal text-ink-2">(Stop {info.current.stop} of {info.stops})</span>
            </h2>
          </div>
          <div className="mt-4 flex items-start justify-between gap-3 border-b border-line pb-4">
            <div>
              <p className="text-[0.95rem] font-bold">{info.current.name}</p>
              <p className="text-[0.82rem] text-ink-2">{info.current.place}</p>
            </div>
            <span className="rounded-full border border-brand/50 bg-orange-soft px-2.5 py-1 text-[0.74rem] font-semibold whitespace-nowrap text-brand">At Delivery</span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 text-[0.8rem]">
            <Mini k="Planned Window" v={info.current.window} />
            <Mini
              k="On-site Since"
              v={
                <>
                  {info.current.since} <span className="font-normal text-ink-3">({info.current.sinceFor})</span>
                </>
              }
            />
            <Mini k="Expected Complete" v={info.current.expected} />
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2">
            <Settings size={16} className="text-ink-2" />
            <h2 className="text-[1rem] font-bold">Delivery Actions</h2>
          </div>
          <div className="mt-3 space-y-2.5">
            <a href={`tel:${info.driverPhone}`} className="flex h-9 items-center justify-center gap-2 rounded-lg border border-line text-[0.84rem] font-semibold hover:border-brand">
              <Phone size={14} fill="currentColor" /> Call Driver
            </a>
            <button type="button" onClick={share} className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-line text-[0.84rem] font-semibold hover:border-brand">
              <Link2 size={14} /> Share Tracking
            </button>
            <button type="button" onClick={() => router.push(DR.pod)} className="relative flex h-10 w-full items-center justify-center rounded-lg bg-brand text-[0.86rem] font-semibold text-white hover:bg-brand-deep">
              Proceed to POD <ArrowRight size={16} className="absolute right-4" />
            </button>
          </div>
        </Card>
      </div>

      {/* Row 2 */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.75fr)]">
        <Card>
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-ink-2" />
            <h2 className="text-[1rem] font-bold">Dispatch Status Timeline</h2>
          </div>
          <ol className="mt-3 space-y-1">
            {data.timeline.map(t => (
              <li key={t.label} className={cn('flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-[0.8rem]', t.state === 'current' && 'border border-brand/20 bg-orange-soft px-2 font-semibold text-brand', t.state === 'next' && 'text-ink-3')}>
                <span className={cn('grid size-4 shrink-0 place-items-center rounded-full', t.state === 'done' ? 'bg-brand text-white' : t.state === 'current' ? 'border-[3px] border-brand bg-surface' : 'border border-line-strong')}>{t.state === 'done' ? <Check size={10} strokeWidth={3.5} /> : null}</span>
                <span className="min-w-0 flex-1">{t.label}</span>
                <span className="shrink-0">{t.time}</span>
              </li>
            ))}
          </ol>
        </Card>

        <div className="min-w-0 space-y-5">
          <Card>
            <div className="flex flex-wrap items-center gap-2">
              <Package size={16} className="text-[#b4570d]" />
              <h2 className="flex-1 text-[1rem] font-bold">Proof of Delivery Progress</h2>
              <span className="text-[0.82rem] font-semibold text-brand">
                {done} of {data.stops.length} Completed ({Math.round((done / data.stops.length) * 100)}%)
              </span>
            </div>
            <ol className="mt-4 flex items-start">
              {data.stops.map((s, i) => (
                <li key={i} className="relative flex flex-1 flex-col items-center text-center">
                  {i ? <span className={cn('absolute top-2.5 right-1/2 h-0.5 w-full', s !== 'Pending' ? 'bg-brand' : 'bg-line-strong')} /> : null}
                  <span className={cn('relative grid size-5 place-items-center rounded-full', s === 'Completed' ? 'bg-brand text-white' : s === 'In Progress' ? 'border-2 border-brand bg-surface' : 'border border-line-strong bg-surface')}>
                    {s === 'Completed' ? <Check size={11} strokeWidth={3} /> : s === 'In Progress' ? <span className="size-2 rounded-full bg-brand" /> : null}
                  </span>
                  <span className={cn('mt-1.5 text-[0.78rem] font-bold', s === 'In Progress' && 'text-brand')}>S{i + 1}</span>
                  <span className={cn('text-[0.66rem]', s === 'In Progress' ? 'font-semibold text-brand' : 'text-ink-3')}>{s}</span>
                </li>
              ))}
            </ol>
          </Card>

          <Card>
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="fill-brand text-white" />
              <h2 className="flex-1 text-[1rem] font-bold">
                Exception Alerts <span className="ml-1 text-brand">({active.length})</span>
              </h2>
              <button type="button" onClick={() => setAll(v => !v)} aria-expanded={all} className="inline-flex items-center gap-1 text-[0.82rem] font-semibold text-brand hover:underline">
                {all ? 'Show Active' : 'View All'} <ArrowRight size={13} className={cn('transition', all && 'rotate-90')} />
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {shown.map(a => (
                <div key={a.title} className={cn('flex items-start gap-3 rounded-xl border border-line bg-muted/40 p-3', !a.active && 'opacity-75')}>
                  <span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full', !a.active ? 'bg-green-soft text-green' : a.kind === 'delay' ? 'bg-orange-soft text-brand' : 'text-amber')}>
                    {!a.active ? <Check size={12} strokeWidth={3} /> : a.kind === 'delay' ? <span className="text-[0.8rem] font-bold">!</span> : <AlertTriangle size={17} className="fill-amber text-white" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.84rem] font-bold">{a.title}</p>
                    <p className="text-[0.76rem] text-ink-2">{a.body}</p>
                  </div>
                  <span className={cn('shrink-0 rounded-md border px-2 py-0.5 text-[0.7rem] font-semibold', a.tag === 'Attention' ? 'border-brand/20 bg-orange-soft text-brand' : a.tag === 'Monitor' ? 'border-amber/40 bg-amber-soft text-[#b4570d]' : 'border-green/30 bg-green-soft text-[#128a5c]')}>{a.tag}</span>
                  <span className="shrink-0 text-[0.74rem] text-ink-3">{a.time}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card>
          <div className="flex items-center gap-2">
            <BarChart3 size={16} className="text-blue" />
            <h2 className="text-[0.98rem] font-bold">Delivery Insights (This Trip)</h2>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
            <Tile v={`${info.insights.routePct}%`} k="Route Completed" accent />
            <Tile v={info.insights.distance} k="Distance Covered" />
            <Tile v={info.insights.finalStop} k="Final Stop" />
          </div>
          <div className="mt-4 flex items-start gap-2">
            <p className="flex-1 text-[0.82rem] font-bold">Speed Trend (Last 2 Hours)</p>
            <span className="rounded-md border border-brand/30 bg-orange-soft px-2 py-1 text-[0.68rem] leading-tight font-semibold text-brand">
              {info.insights.speed} km/h
              <br />
              (Current)
            </span>
          </div>
          <SpeedChart data={data.speed} />
        </Card>
      </div>
    </div>
  );
}

const Card = ({children, className}: {children: ReactNode; className?: string}) => <section className={cn('min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card', className)}>{children}</section>;

const HeadStat = ({icon, k, v}: {icon: ReactNode; k: string; v: ReactNode}) => (
  <div className="flex items-center gap-2.5">
    <span className="grid size-7 place-items-center rounded-full bg-muted text-ink-2">{icon}</span>
    <div>
      <p className="text-[0.7rem] text-ink-3">{k}</p>
      <p className="text-[0.86rem] font-bold">{v}</p>
    </div>
  </div>
);

const Mini = ({k, v}: {k: string; v: ReactNode}) => (
  <div>
    <p className="text-[0.7rem] text-ink-3">{k}</p>
    <p className="font-semibold">{v}</p>
  </div>
);

const Tile = ({k, v, accent}: {k: string; v: string; accent?: boolean}) => (
  <div className="rounded-lg border border-line px-1 py-2">
    <p className={cn('text-[0.82rem] font-bold whitespace-nowrap', accent && 'text-brand')}>{v}</p>
    <p className="text-[0.64rem] leading-tight text-ink-3">{k}</p>
  </div>
);

/** Smoothed area chart of the last 2 hours' speed (16:30 → 18:30). */
function SpeedChart({data}: {data: number[]}) {
  const W = 200;
  const H = 80;
  const L = 12;
  const max = 80;
  const x = (i: number) => L + (i / (data.length - 1)) * (W - L - 4);
  const y = (v: number) => 4 + (1 - v / max) * (H - 8);
  const pts = data.map((v, i) => [x(i), y(v)] as const);
  const line = pts.reduce((d, [px, py], i) => {
    if (!i) return `M${px},${py}`;
    const [qx, qy] = pts[i - 1];
    const cx = (qx + px) / 2;
    return `${d} C${cx},${qy} ${cx},${py} ${px},${py}`;
  }, '');
  const area = `${line} L${x(data.length - 1)},${H - 4} L${L},${H - 4} Z`;
  const [ex, ey] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H + 12}`} className="mt-3 w-full" role="img" aria-label={`Speed trend, current ${data[data.length - 1]} km/h`}>
      <defs>
        <linearGradient id="spd" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ff5a14" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ff5a14" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 20, 40, 60, 80].map(v => (
        <g key={v}>
          <line x1={L} x2={W - 4} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth="0.5" />
          <text x={L - 3} y={y(v) + 2} textAnchor="end" fontSize="5" fill="var(--ink-3)">
            {v}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#spd)" />
      <path d={line} fill="none" stroke="#ff5a14" strokeWidth="1.4" />
      <circle cx={ex} cy={ey} r="2.2" fill="#ff5a14" stroke="#fff" strokeWidth="0.8" />
      {['16:30', '17:00', '17:30', '18:00', '18:30'].map((t, i) => (
        <text key={t} x={L + (i / 4) * (W - L - 4)} y={H + 6} textAnchor="middle" fontSize="5" fill="var(--ink-3)">
          {t}
        </text>
      ))}
    </svg>
  );
}
