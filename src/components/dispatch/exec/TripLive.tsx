'use client';
/** Parts of the live tracking screen: actions, stops, alerts, timeline and the speed chart. */
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {AlertTriangle, ArrowRight, Check, Copy, Link2, MapPin, Phone, Send, Settings, X} from 'lucide-react';
import {Block} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {DR} from '@/components/dispatch/DispatchKit';
import {ReasonDialog} from '@/components/fulfilment/FlowScreens';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {PTag} from '@/components/pickpack/PickKit';
import {cn} from '@/lib/hooks';
import {dispatchExecRepository as repo, type Closure, type TripDetail, type TripException, type TripRoute} from '@/repositories/dispatch-exec.repository';
import {toast} from '@/store';
import {clock, dt, refusal, SHIP_TONE, words} from './ExecKit';

export const TCard = ({children, className}: {children: ReactNode; className?: string}) => <section className={cn('min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card', className)}>{children}</section>;

/** The backend may return a path only (no public base URL set): make it absolute before copying. */
const fullUrl = (url: string) => (url.startsWith('http') || typeof window === 'undefined' ? url : `${window.location.origin}${url}`);

export function TripActions({trip, phone, podFor, mayWrite, position, reload}: {trip: TripDetail; phone: string | null; podFor: string | undefined; mayWrite: boolean; position: {lat: number; lng: number} | null; reload: () => void}) {
  const w = useWrite();
  const [linkOpen, setLinkOpen] = useState(false);
  const [to, setTo] = useState('');
  const [made, setMade] = useState<{url: string; expiresAt: string} | null>(null);
  const [closing, setClosing] = useState<Closure | null>(null);
  const open = trip.status === 'PLANNED' || trip.status === 'LOADING' || trip.status === 'DEPARTED';
  const digits = to.replace(/[\s-]/g, '');
  const row = 'flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-line px-3 text-[0.84rem] font-semibold hover:border-brand disabled:opacity-50';

  return (
    <TCard className="lg:col-span-2 xl:col-span-1">
      <div className="flex items-center gap-2">
        <Settings size={16} className="text-ink-2" />
        <h2 className="text-[1rem] font-bold">Delivery Actions</h2>
      </div>
      <div className="mt-3 space-y-2.5">
        {phone ? (
          <a href={`tel:${phone}`} className={row}>
            <Phone size={14} fill="currentColor" /> Call driver
          </a>
        ) : (
          <p className="rounded-lg bg-muted px-3 py-2.5 text-center text-[0.8rem] text-ink-3">No driver phone number</p>
        )}
        {position ? (
          <a href={`https://www.google.com/maps?q=${position.lat},${position.lng}`} target="_blank" rel="noopener noreferrer" className={row}>
            <MapPin size={14} /> Open position on map
          </a>
        ) : null}
        {mayWrite && open ? (
          <button
            type="button"
            onClick={() => {
              setMade(null);
              setTo(phone ?? '');
              setLinkOpen(true);
            }}
            className={row}>
            <Link2 size={14} /> Driver web link
          </button>
        ) : null}
        {mayWrite && trip.status === 'DEPARTED' ? (
          <button
            type="button"
            disabled={w.busy}
            onClick={async () => {
              const c = await w.run(() => repo.closure(trip.id));
              if (c) setClosing(c);
            }}
            className={row}>
            <Check size={14} strokeWidth={3} /> Close trip
          </button>
        ) : null}
        {podFor ? (
          <Link href={`${DR.pod}?shipment=${podFor}`} className="relative flex h-10 w-full items-center justify-center rounded-lg bg-brand text-[0.86rem] font-semibold text-white hover:bg-brand-deep">
            Proceed to POD <ArrowRight size={16} className="absolute right-4" />
          </Link>
        ) : null}
      </div>

      <FieldModal
        open={linkOpen}
        title="Driver web link"
        sub="For drivers without the FarmX app. The link works for 48 hours; a new link replaces the old one."
        primary={made ? 'Create a new link' : 'Create link'}
        busy={w.busy}
        disabled={!/^\+?\d{10,15}$/.test(digits)}
        error={Object.values(w.fieldErrors)[0]}
        onClose={() => setLinkOpen(false)}
        onPrimary={async () => {
          const r = await w.run(k => repo.createDriverLink(trip.id, digits, k), {success: 'Link created', onError: refusal('Could not create the link')});
          if (r) setMade({url: fullUrl(r.url), expiresAt: r.expiresAt});
        }}>
        <FlowField label="Driver phone" required>
          <input value={to} onChange={e => setTo(e.target.value)} inputMode="tel" maxLength={18} aria-label="Driver phone" className={fieldCls} />
        </FlowField>
        {made ? (
          <div className="rounded-xl border border-green/30 bg-green-soft p-3 text-[0.84rem]">
            <p className="font-semibold">Copy it now. It is shown only once and is not sent by SMS.</p>
            <p className="mt-2 rounded-lg bg-surface p-2 font-mono text-[0.76rem] break-all">{made.url}</p>
            <button type="button" onClick={() => void navigator.clipboard?.writeText(made.url).then(() => toast.success('Link copied'))} className="mt-2 inline-flex items-center gap-1.5 font-semibold text-brand">
              <Copy size={14} /> Copy link
            </button>
            <p className="mt-1 text-[0.76rem] text-ink-2">Valid until {dt(made.expiresAt)}</p>
          </div>
        ) : null}
        <button
          type="button"
          disabled={w.busy}
          onClick={async () => {
            const r = await w.run(async k => (await repo.revokeDriverLink(trip.id, k), true), {success: 'Driver links are switched off', onError: refusal('Could not switch the link off')});
            if (r) {
              setMade(null);
              setLinkOpen(false);
            }
          }}
          className="inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-red hover:underline">
          <X size={14} /> Switch off the current link
        </button>
      </FieldModal>

      <ReasonDialog
        open={closing !== null}
        title="Close the trip"
        sub="Every loaded box has to be delivered or back at the warehouse. Explain any difference."
        primary="Close trip"
        busy={w.busy}
        required={closing?.needsNote ?? false}
        fieldErrors={w.fieldErrors}
        placeholder="Why the numbers differ"
        onClose={() => setClosing(null)}
        onSubmit={async note => {
          const r = await w.run(k => repo.complete(trip.id, note || undefined, k), {success: `${trip.tripNo} is closed`, reload, onError: refusal('Could not close the trip', reload)});
          if (r) {
            setClosing(null);
            reload();
          }
        }}>
        {closing ? (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[440px] text-[0.84rem]">
              <thead className="bg-muted/50 text-left text-[0.72rem] text-ink-2">
                <tr>
                  {['', 'Loaded', 'Delivered', 'Failed', 'Returned', 'Difference'].map(h => (
                    <th key={h} className="px-3 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['Boxes', closing.packages],
                    ['Shipments', closing.shipments],
                  ] as const
                ).map(([k, c]) => (
                  <tr key={k} className="border-t border-line">
                    <td className="px-3 py-2 font-semibold">{k}</td>
                    <td className="px-3 py-2">{c.loaded}</td>
                    <td className="px-3 py-2">{c.delivered}</td>
                    <td className="px-3 py-2">{c.failed}</td>
                    <td className="px-3 py-2">{c.returned}</td>
                    <td className={cn('px-3 py-2 font-semibold', c.difference !== 0 && 'text-red')}>{c.difference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </ReasonDialog>
    </TCard>
  );
}

/** One shipment of the trip: state, customer message and the POD link. */
export function ShipmentStop({n, s, mayWrite, onRoad}: {n: number; s: TripDetail['shipments'][number]; mayWrite: boolean; onRoad: boolean}) {
  const w = useWrite();
  const st = s.shipment?.status;
  const delivered = st === 'DELIVERED' || st === 'FULFILLED';
  const moving = st === 'DISPATCHED' || st === 'OUT_FOR_DELIVERY';
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-[0.72rem] font-bold', delivered ? 'bg-brand text-white' : st === 'DELIVERY_FAILED' ? 'bg-red text-white' : 'border border-line-strong')}>{delivered ? <Check size={12} strokeWidth={3} /> : n}</span>
      <div className="min-w-0 flex-1 basis-40">
        <p className="truncate text-[0.84rem] font-bold">{s.shipment?.shipmentNo ?? 'Shipment'}</p>
        <p className="truncate text-[0.76rem] text-ink-2">
          {s.shipment?.customer.farmName ?? s.shipment?.customer.name ?? '—'}
          {s.shipment?.deliveredAt ? ` · delivered ${dt(s.shipment.deliveredAt)}` : ''}
        </p>
      </div>
      {st ? <PTag tone={SHIP_TONE[st] ?? 'grey'}>{words(st)}</PTag> : null}
      {mayWrite && onRoad && moving ? (
        <button
          type="button"
          disabled={w.busy}
          title="Sends the customer a push message with the order update"
          onClick={() => void w.run(async k => (await repo.notifyCustomer(s.shipmentId, {template: 'shipment.dispatched', channel: 'PUSH'}, k), true), {success: 'Update sent to the customer', onError: refusal('Could not send the message')})}
          className="inline-flex items-center gap-1 text-[0.78rem] font-semibold text-brand hover:underline disabled:opacity-50">
          <Send size={12} /> Share tracking
        </button>
      ) : null}
      <Link href={`${DR.pod}?shipment=${s.shipmentId}`} className="text-[0.78rem] font-semibold text-brand hover:underline">
        POD
      </Link>
    </li>
  );
}

export function TripAlerts({s}: {s: {status: string; data?: TripException[] | null; error?: unknown; retry: () => void}}) {
  const [all, setAll] = useState(false);
  const [pick, setPick] = useState<TripException | null>(null);
  const w = useWrite();
  const open = (s.data ?? []).filter(a => a.status !== 'RESOLVED');
  return (
    <TCard>
      <div className="flex items-center gap-2">
        <AlertTriangle size={16} className="fill-brand text-white" />
        <h2 className="min-w-0 flex-1 text-[1rem] font-bold">
          Exception Alerts <span className="ml-1 text-brand">({open.length})</span>
        </h2>
        <button type="button" onClick={() => setAll(v => !v)} aria-expanded={all} className="text-[0.82rem] font-semibold text-brand hover:underline">
          {all ? 'Open only' : 'View all'}
        </button>
      </div>
      <Block s={s} h="h-20" className="mt-3">
        {rows => {
          const shown = all ? (rows ?? []) : open;
          if (!shown.length) return <p className="mt-3 text-[0.84rem] text-ink-3">{all ? 'No alerts on this trip.' : 'No open alerts on this trip.'}</p>;
          return (
            <ul className="mt-3 space-y-3">
              {shown.map(a => (
                <li key={a.exceptionId} className={cn('flex flex-wrap items-start gap-3 rounded-xl border border-line bg-muted/40 p-3', a.status === 'RESOLVED' && 'opacity-75')}>
                  <span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full', a.status === 'RESOLVED' ? 'bg-green-soft text-green' : 'bg-orange-soft text-brand')}>{a.status === 'RESOLVED' ? <Check size={12} strokeWidth={3} /> : <AlertTriangle size={13} />}</span>
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="text-[0.84rem] font-bold break-words">{a.title}</p>
                    <p className="text-[0.76rem] break-words text-ink-2">
                      {words(a.type)} · {dt(a.raisedAt)}
                      {a.resolution ? ` · ${a.resolution}` : ''}
                    </p>
                  </div>
                  <PTag tone={a.status === 'RESOLVED' ? 'green' : a.severity === 'CRITICAL' || a.severity === 'HIGH' ? 'red' : 'amber'}>{a.status === 'RESOLVED' ? 'Resolved' : words(a.severity)}</PTag>
                  {a.status !== 'RESOLVED' ? (
                    <button type="button" onClick={() => setPick(a)} className="text-[0.78rem] font-semibold text-brand hover:underline">
                      Resolve
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          );
        }}
      </Block>
      <ReasonDialog
        open={pick !== null}
        title="Resolve the alert"
        sub={pick?.title}
        primary="Resolve"
        placeholder="What was done"
        busy={w.busy}
        fieldErrors={w.fieldErrors}
        onClose={() => setPick(null)}
        onSubmit={async resolution => {
          if (!pick) return;
          const r = await w.run(async k => (await repo.resolveException(pick.exceptionId, {resolution, expectedVersion: pick.version}, k), true), {success: 'Alert resolved', reload: s.retry, onError: refusal('Could not resolve the alert', s.retry)});
          if (r) {
            setPick(null);
            s.retry();
          }
        }}
      />
    </TCard>
  );
}

export function TripTimeline({trip}: {trip: TripDetail}) {
  const rows: {label: string; at: string | null; done: boolean}[] = [
    {label: 'Departure planned', at: trip.plannedDepartAt, done: trip.plannedDepartAt !== null},
    ...(trip.driverResponse ? [{label: trip.driverResponse === 'ACCEPTED' ? 'Driver accepted the trip' : 'Driver declined the trip', at: trip.driverResponseAt, done: true}] : []),
    {label: 'Left the warehouse', at: trip.departedAt, done: trip.departedAt !== null},
    ...trip.shipments
      .filter(s => s.shipment?.deliveredAt)
      .sort((a, b) => (a.shipment?.deliveredAt ?? '').localeCompare(b.shipment?.deliveredAt ?? ''))
      .map(s => ({label: `${s.shipment?.shipmentNo ?? 'Shipment'} delivered`, at: s.shipment?.deliveredAt ?? null, done: true})),
    {label: 'Trip closed', at: trip.completedAt, done: trip.completedAt !== null},
  ];
  const now = rows.findIndex(r => !r.done);
  return (
    <ol className="mt-3 space-y-1">
      {rows.map((t, i) => (
        <li key={`${t.label}${i}`} className={cn('flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-[0.8rem]', i === now && 'border border-brand/20 bg-orange-soft px-2 font-semibold text-brand', !t.done && i !== now && 'text-ink-3')}>
          <span className={cn('grid size-4 shrink-0 place-items-center rounded-full', t.done ? 'bg-brand text-white' : i === now ? 'border-[3px] border-brand bg-surface' : 'border border-line-strong')}>{t.done ? <Check size={10} strokeWidth={3.5} /> : null}</span>
          <span className="min-w-0 flex-1 break-words">{t.label}</span>
          <span className="shrink-0 text-[0.74rem]">{t.at ? new Date(t.at).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—'}</span>
        </li>
      ))}
    </ol>
  );
}

/** Speed over time from the trip's own position pings. */
export function SpeedChart({crumbs}: {crumbs: TripRoute['breadcrumb']}) {
  const data = crumbs.flatMap(c => (c.speedKmh === null ? [] : [{at: c.at, v: c.speedKmh}]));
  if (data.length < 2) return <p className="mt-2 rounded-xl bg-muted px-3 py-5 text-center text-[0.8rem] text-ink-3">Not enough positions with a speed yet.</p>;
  const W = 200;
  const H = 80;
  const L = 14;
  const max = Math.max(80, Math.ceil(Math.max(...data.map(d => d.v)) / 20) * 20);
  const end = data[data.length - 1];
  const t0 = new Date(data[0].at).getTime();
  const span = Math.max(1, new Date(end.at).getTime() - t0);
  const x = (at: string) => L + ((new Date(at).getTime() - t0) / span) * (W - L - 4);
  const y = (v: number) => 4 + (1 - v / max) * (H - 8);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(d.at).toFixed(1)},${y(d.v).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H + 12}`} className="mt-2 w-full" role="img" aria-label={`Speed trend, last value ${Math.round(end.v)} km/h`}>
      <defs>
        <linearGradient id="spd" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ff5a14" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ff5a14" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 0.25, 0.5, 0.75, 1].map(f => (
        <g key={f}>
          <line x1={L} x2={W - 4} y1={y(max * f)} y2={y(max * f)} stroke="var(--line)" strokeWidth="0.5" />
          <text x={L - 3} y={y(max * f) + 2} textAnchor="end" fontSize="5" fill="var(--ink-3)">
            {max * f}
          </text>
        </g>
      ))}
      <path d={`${line} L${x(end.at)},${H - 4} L${L},${H - 4} Z`} fill="url(#spd)" />
      <path d={line} fill="none" stroke="#ff5a14" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx={x(end.at)} cy={y(end.v)} r="2.2" fill="#ff5a14" stroke="#fff" strokeWidth="0.8" />
      <text x={L} y={H + 6} fontSize="5" fill="var(--ink-3)">
        {clock(data[0].at)}
      </text>
      <text x={W - 4} y={H + 6} textAnchor="end" fontSize="5" fill="var(--ink-3)">
        {clock(end.at)}
      </text>
    </svg>
  );
}
