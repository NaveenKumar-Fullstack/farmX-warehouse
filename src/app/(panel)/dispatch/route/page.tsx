'use client';
import {useRouter} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, Box, Calendar, ChevronRight, Clock, Expand, Home, IndianRupee, MapPin, Minus, Package, Plus, RefreshCw, Scale, Shrink, Snowflake, Ticket, TriangleAlert, Truck} from 'lucide-react';
import {BatchCard, DHeader, DR} from '@/components/dispatch/DispatchKit';
import {PCard, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {ROUTE_BASE, ROUTE_CLOCK_START, ROUTE_CLUSTERS, ROUTE_ORIGIN, ROUTE_STANDALONE, type RouteState, type RouteStop} from '@/mocks/dispatch-plan.mock';
import {dispatchPlanRepository as repo, type RouteData} from '@/repositories/dispatch-plan.repository';

export default function RouteOptimizationPage() {
  const {status, data, error, retry} = useResource(repo.route);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <RoutePlan data={data} />;
}

/** Each stop out of its optimized position (different predecessor) costs a detour. */
const DETOUR = {min: 9, km: 6.3, cost: 240};
const TRAFFIC_SAVE = 4; // minutes saved per extra recalculation
const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`);
const durShort = (m: number) => `${Math.floor(m / 60)} hr ${m % 60}m`;
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

function plan(stops: RouteStop[], order: string[], recalculated: number) {
  const byId = new Map(stops.map(s => [s.id, s]));
  const prevOf = new Map(stops.map((s, i) => [s.id, i ? stops[i - 1].id : 'WH']));
  let t = ROUTE_CLOCK_START;
  let detours = 0;
  const seq = order.map((id, i) => {
    const s = byId.get(id)!;
    const off = (i ? order[i - 1] : 'WH') !== prevOf.get(id);
    if (off) detours++;
    const leg = s.leg + (off ? DETOUR.min : 0);
    t += leg;
    return {...s, leg, eta: clock(t), off};
  });
  const save = recalculated * TRAFFIC_SAVE;
  return {
    seq,
    detours,
    minutes: ROUTE_BASE.minutes + detours * DETOUR.min - save,
    distance: +(ROUTE_BASE.distance + detours * DETOUR.km).toFixed(1),
    cost: ROUTE_BASE.cost + detours * DETOUR.cost - recalculated * 60,
    delay: Math.max(0, ROUTE_BASE.trafficDelay - save),
  };
}

function RoutePlan({data}: {data: RouteData}) {
  const router = useRouter();
  const [st, setSt] = useState<RouteState>(data.state);
  const [view, setView] = useState<'route' | 'clusters'>('route');
  const [zoom, setZoom] = useState(1);
  const [big, setBig] = useState(false);
  const [reorder, setReorder] = useState(false);
  const [metric, setMetric] = useState<'cost' | 'time'>('cost');
  const [focus, setFocus] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const cur = plan(data.stops, st.order, st.recalculated);
  const best = plan(data.stops, data.stops.map(s => s.id), st.recalculated);

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= st.order.length) return;
    const order = [...st.order];
    [order[i], order[j]] = [order[j], order[i]];
    setSt(s => ({...s, order}));
    repo.saveRouteOrder(order).catch((e: Error) => toast.error('Could not save order', e.message));
  };
  const recalc = async () => {
    setBusy(true);
    const wasOff = cur.detours > 0;
    try {
      const next = await repo.recalculateRoute();
      setSt(next);
      setReorder(false);
      const p = plan(data.stops, next.order, next.recalculated);
      toast.success('Route recalculated', wasOff ? `Optimized stop order restored · ${durShort(p.minutes)}, ${p.distance} km.` : p.delay < cur.delay ? `Traffic reroute saved ${cur.delay - p.delay} min · ETA ${durShort(p.minutes)}.` : 'Route is already optimal.');
    } catch (e) {
      toast.error('Could not recalculate', (e as Error).message);
    }
    setBusy(false);
  };
  const z = (d: number) => setZoom(v => Math.min(2.2, Math.max(0.6, +(v + d).toFixed(2))));

  return (
    <div className="space-y-4">
      <DHeader crumbs={[{label: '07 Dispatch & Delivery', href: DR.dashboard}, {label: '07.10 Route Optimization'}]} icon={<MapPin size={26} />} title="Route Optimization" subtitle="Build the best delivery route for today's dispatch to minimize time, cost, and risk while maintaining cold-chain compliance." />

      <BatchCard
        line="Route Planning for 6 Locations  •  1 Vehicle (MH-201)"
        stats={[
          {label: 'Target Delivery', value: '29 Nov 2026', icon: <Calendar size={16} />},
          {label: 'Total Packages', value: '1,245 bags', icon: <Package size={16} />},
          {label: 'Total Weight', value: '56.20 MT', icon: <Scale size={16} />},
          {label: 'Locations', value: 6, icon: <MapPin size={16} />},
          {label: 'Cold-Chain', value: 'Yes (2 stops)', icon: <Snowflake size={16} />},
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,330px)]">
        <div className="min-w-0 space-y-4">
          {/* Map */}
          <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <div className="flex rounded-xl bg-muted/60 p-1" role="tablist" aria-label="Map view">
                {(
                  [
                    ['route', 'Optimized Route'],
                    ['clusters', 'Stop Clusters'],
                  ] as const
                ).map(([k, l]) => (
                  <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)} className={cn('h-8 rounded-lg px-3.5 text-[0.84rem] font-semibold transition', view === k ? 'border border-brand bg-surface text-brand shadow-card' : 'text-ink-2 hover:text-ink')}>
                    {l}
                  </button>
                ))}
              </div>
              <span className="ml-auto flex items-center gap-2 text-[0.76rem] text-ink-2">
                {view === 'route' ? (
                  <>
                    <span className="h-0.5 w-4 bg-brand" /> Primary Route
                  </>
                ) : (
                  <>
                    <span className="size-2.5 rounded-full bg-[#f4d35e]" /> C1 <span className="size-2.5 rounded-full bg-[#ffb27a]" /> C2 <span className="size-2.5 rounded-full bg-ink-3" /> Standalone
                  </>
                )}
              </span>
              <button type="button" aria-label={big ? 'Collapse map' : 'Expand map'} onClick={() => setBig(b => !b)} className="grid size-8 place-items-center rounded-lg border border-line text-ink-2 hover:text-brand">
                {big ? <Shrink size={14} /> : <Expand size={14} />}
              </button>
            </div>
            <RouteMap seq={cur.seq} view={view} zoom={zoom} big={big} focus={focus} onZoom={z} />
          </section>

          {/* Primary route */}
          <section className="rounded-[18px] border-2 border-brand bg-surface p-4 shadow-card">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 grid size-4 place-items-center rounded-full border-2 border-brand">
                <span className="size-1.5 rounded-full bg-brand" />
              </span>
              <div className="flex-1">
                <h2 className="text-[0.9rem] font-bold">Primary Route</h2>
                <p className="mt-1 text-[0.76rem] text-ink-2">{cur.detours ? `Manual stop order – ${cur.detours} stop${cur.detours > 1 ? 's' : ''} off the optimized sequence.` : 'Optimized for lowest total time with cold-chain safety.'}</p>
              </div>
              <span className={cn('rounded-full border px-2 py-0.5 text-[0.68rem] font-semibold', cur.detours ? 'border-line bg-muted text-ink-2' : 'border-[#f6c56b] bg-[#fff6e0] text-[#b4570d]')}>{cur.detours ? 'manual' : 'fastest'}</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-y-5 border-t border-line pt-4 text-center">
              <Metric icon={<Truck size={13} className="text-[#3c8d5a]" />} v={`${cur.distance} km`} k="Distance" />
              <Metric icon={<Clock size={13} />} v={durShort(cur.minutes)} k="Travel Time" />
              <Metric icon={<IndianRupee size={13} className="text-[#b4880d]" />} v={inr(cur.cost)} k="Total Cost" />
              <Metric icon={<Ticket size={13} className="text-[#b4880d]" />} v={inr(ROUTE_BASE.tolls)} k="Tolls" />
              <Metric icon={<Snowflake size={13} className="text-sky" />} v={ROUTE_BASE.coldStops} k="Cold-Chain Stops" />
              <Metric icon={<TriangleAlert size={13} className="text-[#e0a100]" />} v={cur.delay ? ROUTE_BASE.trafficAlerts : 0} k="Traffic Alert" />
            </div>
          </section>
        </div>

        {/* Delivery sequence */}
        <section className="min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-[0.96rem] font-bold">Delivery Sequence {cur.detours ? '(Manual)' : '(Optimized)'}</h2>
            <button type="button" aria-pressed={reorder} onClick={() => setReorder(r => !r)} className="inline-flex items-center gap-1 text-[0.82rem] font-semibold text-brand hover:underline">
              <ArrowUpDown size={14} /> {reorder ? 'Done' : 'Reorder'}
            </button>
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 rounded-lg border border-line px-2.5 py-1.5 text-[0.72rem] text-ink-2">
            <span>
              🚚 <b className="text-ink">6 Stops</b>
            </span>
            <span>
              Est. Time: <b className="text-ink">{dur(cur.minutes)}</b>
            </span>
            <span className="border-l border-line pl-2">
              Distance: <b className="text-ink">{cur.distance} km</b>
            </span>
          </p>
          <ol className="mt-2">
            <li className="flex items-center gap-3 border-b border-line py-4">
              <span className="grid size-7 place-items-center rounded-full bg-brand text-white">
                <Home size={13} />
              </span>
              <div className="flex-1">
                <p className="text-[0.82rem] font-bold">{ROUTE_ORIGIN.name}</p>
                <p className="text-[0.72rem] text-ink-2">Departure {ROUTE_ORIGIN.departure}</p>
              </div>
              <span className="h-px w-3 bg-ink-3" />
            </li>
            {cur.seq.map((s, i) => (
              <li key={s.id} className={cn('flex items-center gap-3 border-b border-line py-4 last:border-0', focus.includes(s.id) && 'bg-orange-soft/40')}>
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-[0.76rem] font-bold text-white">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.82rem] font-bold">{s.name}</p>
                  <p className="text-[0.72rem] text-ink-2">{s.cluster ? `Cluster ${s.cluster} • Open` : 'Open'}</p>
                </div>
                {reorder ? (
                  <span className="flex flex-col gap-1">
                    <button type="button" aria-label={`Move ${s.name} up`} disabled={!i} onClick={() => move(i, -1)} className="grid size-6 place-items-center rounded-md border border-line hover:border-brand hover:text-brand disabled:opacity-30">
                      <ArrowUp size={12} />
                    </button>
                    <button type="button" aria-label={`Move ${s.name} down`} disabled={i === cur.seq.length - 1} onClick={() => move(i, 1)} className="grid size-6 place-items-center rounded-md border border-line hover:border-brand hover:text-brand disabled:opacity-30">
                      <ArrowDown size={12} />
                    </button>
                  </span>
                ) : null}
                <div className="text-right">
                  <p className="text-[0.78rem] font-bold">ETA {s.eta}</p>
                  <p className={cn('text-[0.68rem]', s.off ? 'text-red' : 'text-ink-2')}>({dur(s.leg)})</p>
                </div>
                <ChevronRight size={12} className="text-ink-3" />
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <PCard
          className="p-4"
          title={<span className="block max-w-[140px] leading-tight">Cost &amp; Time Comparison</span>}
          action={
            <div className="flex rounded-lg bg-muted/60 p-0.5 text-[0.72rem]" role="tablist">
              {(
                [
                  ['cost', 'Total Cost'],
                  ['time', 'Travel Time'],
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={metric === k} onClick={() => setMetric(k)} className={cn('rounded-md px-2 py-1 font-semibold', metric === k ? 'bg-brand text-white' : 'text-ink-2')}>
                  {l}
                </button>
              ))}
            </div>
          }>
          <div className="space-y-3">
            {[
              {label: 'Primary Route', v: metric === 'cost' ? cur.cost : cur.minutes},
              ...(cur.detours ? [{label: 'Optimized', v: metric === 'cost' ? best.cost : best.minutes}] : []),
            ].map((r, _i, all) => {
              const max = Math.max(...all.map(x => x.v)) * 1.25;
              return (
                <div key={r.label} className="flex items-center gap-3 text-[0.78rem]">
                  <span className="w-[92px] shrink-0 font-semibold">{r.label}</span>
                  <span className="h-5 flex-1 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff8a3d,#ff5a14)] transition-all" style={{width: `${(r.v / max) * 100}%`}} />
                  </span>
                  <b className="w-[64px] text-right">{metric === 'cost' ? inr(r.v) : durShort(r.v)}</b>
                </div>
              );
            })}
          </div>
        </PCard>

        <PCard className="p-4" title="Route Insights & Alerts">
          <div className="space-y-2.5">
            <Alert icon={<TriangleAlert size={14} className="fill-[#ff5a14] text-white" />} title={`Traffic Alerts (${cur.delay ? 1 : 0})`} on={focus.join() === 'S3'} onClick={() => setFocus(f => (f.join() === 'S3' ? [] : ['S3']))}>
              {cur.delay ? `Slow traffic on NH-16 (~8.4 km) near Tadepalli. Expected delay: ~${cur.delay} min.` : 'Traffic reroute applied – no expected delay on NH-16.'}
            </Alert>
            <Alert icon={<Snowflake size={14} className="text-sky" />} title="Cold-Chain Alerts (2)" on={focus.join() === 'S3,S4'} onClick={() => setFocus(f => (f.join() === 'S3,S4' ? [] : ['S3', 'S4']))}>
              Stop {st.order.indexOf('S3') + 1} (Vamsi Poultry Farms): Maintain ≤8°C. Stop {st.order.indexOf('S4') + 1} (Sree Sai Traders): Door dwell ≤ 15 min
            </Alert>
          </div>
        </PCard>

        <PCard className="p-4" title="Stop Clusters" icon={<MapPin size={15} className="fill-brand text-white" />}>
          <div className="space-y-2.5">
            {ROUTE_CLUSTERS.map(c => {
              const ids = data.stops.filter(s => s.cluster === c.id).map(s => s.id);
              const on = focus.join() === ids.join();
              return (
                <button key={c.id} type="button" onClick={() => (setView('clusters'), setFocus(on ? [] : ids))} className={cn('flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[0.76rem] transition', on ? 'border-brand bg-orange-soft/40' : 'border-line bg-muted/30 hover:border-brand/50')}>
                  <span className="rounded-md bg-orange-soft px-2 py-0.5 font-bold text-brand">{c.id}</span>
                  <span className="flex-1">{c.label}</span>
                  <b>{c.km}</b>
                  <span className="w-[66px] text-right text-ink-2">{c.time}</span>
                </button>
              );
            })}
            {(() => {
              const ids = data.stops.filter(s => !s.cluster).map(s => s.id);
              const on = focus.join() === ids.join();
              return (
                <button type="button" onClick={() => (setView('clusters'), setFocus(on ? [] : ids))} className={cn('flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[0.76rem] transition', on ? 'border-brand bg-orange-soft/40' : 'border-line bg-muted/30 hover:border-brand/50')}>
                  <Box size={15} className="text-[#a0662a]" />
                  <span className="flex-1">
                    <b className="block">{ROUTE_STANDALONE.label}</b>
                    <span className="text-ink-2">{ROUTE_STANDALONE.sub}</span>
                  </span>
                  <b>{ROUTE_STANDALONE.km}</b>
                  <span className="w-[66px] text-right text-ink-2">{ROUTE_STANDALONE.time}</span>
                </button>
              );
            })()}
          </div>
        </PCard>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => router.push(DR.schedule)} className={pbtn('white', 'text-[0.86rem]')}>
          <ArrowLeft size={15} /> Back to Scheduling
        </button>
        <span className="flex-1" />
        <button type="button" disabled={busy} onClick={recalc} className={pbtn('white', 'text-[0.86rem]')}>
          <RefreshCw size={14} className={busy ? 'animate-spin' : undefined} /> {busy ? 'Recalculating…' : 'Recalculate Route'}
        </button>
        <button type="button" onClick={() => router.push(DR.tracking)} className={pbtn('orange', 'text-[0.86rem]')}>
          Open Route Details <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}

const Metric = ({icon, v, k}: {icon: ReactNode; v: ReactNode; k: string}) => (
  <div className="flex flex-col items-center gap-0.5">
    <span className="text-ink-2">{icon}</span>
    <b className="text-[0.9rem]">{v}</b>
    <span className="max-w-[80px] text-[0.7rem] text-ink-2">{k}</span>
  </div>
);

function Alert({icon, title, children, on, onClick}: {icon: ReactNode; title: string; children: ReactNode; on: boolean; onClick: () => void}) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn('flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition', on ? 'border-brand bg-orange-soft' : 'border-[#f6c56b]/70 bg-[#fff8ee] hover:border-brand dark:bg-amber-soft')}>
      <span className="mt-0.5">{icon}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-[0.8rem]">{title}</b>
        <span className="text-[0.72rem] text-ink-2">{children}</span>
      </span>
      <ChevronRight size={12} className="mt-1 text-brand" />
    </button>
  );
}

type SeqStop = RouteStop & {eta: string; off: boolean};
const CLUSTER_FILL: Record<string, string> = {C1: '#f4d35e', C2: '#ffb27a'};

function RouteMap({seq, view, zoom, big, focus, onZoom}: {seq: SeqStop[]; view: 'route' | 'clusters'; zoom: number; big: boolean; focus: string[]; onZoom: (d: number) => void}) {
  const pts = [{x: ROUTE_ORIGIN.x, y: ROUTE_ORIGIN.y}, ...seq];
  // smooth path through points
  const path = pts.reduce((d, p, i) => {
    if (!i) return `M${p.x} ${p.y}`;
    const q = pts[i - 1];
    const mx = (q.x + p.x) / 2;
    return `${d} Q${mx} ${Math.min(q.y, p.y) - 14} ${p.x} ${p.y}`;
  }, '');
  const clusters = (['C1', 'C2'] as const).map(id => {
    const ss = seq.filter(s => s.cluster === id);
    const cx = ss.reduce((a, s) => a + s.x, 0) / ss.length;
    const cy = ss.reduce((a, s) => a + s.y, 0) / ss.length;
    const r = Math.max(...ss.map(s => Math.hypot(s.x - cx, s.y - cy))) + 24;
    return {id, cx, cy, r};
  });
  const last = seq[seq.length - 1];
  const clustersView = view === 'clusters';
  return (
    <div className={cn('relative overflow-hidden rounded-xl border border-line bg-[#e9eee6] transition-[height] dark:bg-muted', big ? 'h-[440px]' : 'h-[268px]')}>
      <svg viewBox="0 0 600 270" preserveAspectRatio="xMidYMid meet" className="size-full" role="img" aria-label={clustersView ? 'Stop clusters map' : 'Optimized route map'}>
        <g style={{transform: `scale(${zoom})`, transformOrigin: '300px 135px', transition: 'transform .25s'}}>
          {/* terrain */}
          <path d="M0 40 C120 20 220 60 330 30 S520 10 600 30 V0 H0Z" fill="#dfe7da" />
          <path d="M0 230 C140 250 260 210 380 240 S540 270 600 250 V270 H0Z" fill="#dfe7da" />
          <path d="M20 270 C120 200 300 190 420 150 S560 60 600 50" fill="none" stroke="#fff" strokeWidth="5" opacity=".7" />
          <path d="M60 0 C90 80 140 120 260 140 S420 230 520 270" fill="none" stroke="#fff" strokeWidth="3" opacity=".6" />
          {/* alternate route */}
          <path d={`M${ROUTE_ORIGIN.x} ${ROUTE_ORIGIN.y} C220 230 340 190 460 170 S500 110 ${last.x} ${last.y}`} fill="none" stroke="#8a94a0" strokeWidth="1.4" strokeDasharray="5 4" opacity={clustersView ? 0.25 : 0.9} />
          {/* clusters */}
          {clusters.map(c => (
            <g key={c.id}>
              <circle cx={c.cx} cy={c.cy} r={c.r} fill={CLUSTER_FILL[c.id]} fillOpacity={clustersView ? 0.45 : 0.28} stroke="#d39b2a" strokeWidth="1.2" strokeDasharray="4 3" />
              <text x={c.cx} y={c.cy - c.r + 13} textAnchor="middle" fontSize="10" fontWeight="700" fill="#3b3f46">
                {c.id}
              </text>
            </g>
          ))}
          {/* route */}
          {clustersView ? null : (
            <>
              <path d={path} fill="none" stroke="#ff9a52" strokeWidth="1.4" strokeDasharray="4 3" transform="translate(0 -8)" />
              <path d={path} fill="none" stroke="#ff5a14" strokeWidth="2.6" strokeLinecap="round" />
            </>
          )}
          {/* stops */}
          {seq.map((s, i) => {
            const hl = focus.includes(s.id);
            const fill = clustersView ? (s.cluster ? (s.cluster === 'C1' ? '#e0a100' : '#ff7a2f') : '#6b7480') : '#ff5a14';
            return (
              <g key={s.id}>
                {hl ? <circle cx={s.x} cy={s.y} r="15" fill="none" stroke="#ff5a14" strokeWidth="2" opacity=".7" /> : null}
                <circle cx={s.x} cy={s.y} r="8" fill={fill} stroke="#fff" strokeWidth="2" />
                <text x={s.x} y={s.y + 3.2} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">
                  {i + 1}
                </text>
              </g>
            );
          })}
          {/* finish flag */}
          <g transform={`translate(${last.x + 8} ${last.y - 16})`}>
            <line x1="0" y1="0" x2="0" y2="14" stroke="#1d2129" strokeWidth="1.4" />
            <rect x="0" y="0" width="9" height="6" fill="#1d2129" />
            <rect x="0" y="0" width="3" height="3" fill="#fff" />
            <rect x="6" y="0" width="3" height="3" fill="#fff" />
            <rect x="3" y="3" width="3" height="3" fill="#fff" />
          </g>
          {/* origin */}
          <circle cx={ROUTE_ORIGIN.x} cy={ROUTE_ORIGIN.y} r="10" fill="#ff5a14" stroke="#fff" strokeWidth="2.5" />
          <path d={`M${ROUTE_ORIGIN.x - 4} ${ROUTE_ORIGIN.y + 1} L${ROUTE_ORIGIN.x} ${ROUTE_ORIGIN.y - 4} L${ROUTE_ORIGIN.x + 4} ${ROUTE_ORIGIN.y + 1} V${ROUTE_ORIGIN.y + 4} H${ROUTE_ORIGIN.x - 4}Z`} fill="#fff" />
          <rect x={ROUTE_ORIGIN.x + 14} y={ROUTE_ORIGIN.y - 10} width="62" height="28" rx="5" fill="#fff" />
          <text x={ROUTE_ORIGIN.x + 20} y={ROUTE_ORIGIN.y + 1} fontSize="8.5" fontWeight="700" fill="#1d2129">
            Mother WH
          </text>
          <text x={ROUTE_ORIGIN.x + 20} y={ROUTE_ORIGIN.y + 12} fontSize="7.5" fill="#6b7480">
            Eluru
          </text>
        </g>
      </svg>
      <div className="absolute right-3 bottom-3 flex flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card">
        <button type="button" aria-label="Zoom in" onClick={() => onZoom(0.2)} className="grid size-8 place-items-center hover:text-brand">
          <Plus size={14} />
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => onZoom(-0.2)} className="grid size-8 place-items-center border-t border-line hover:text-brand">
          <Minus size={14} />
        </button>
      </div>
    </div>
  );
}
