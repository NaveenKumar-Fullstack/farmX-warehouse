'use client';
import {useSearchParams} from 'next/navigation';
import {Suspense, useRef, useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, Calendar, Check, ClipboardCheck, FileText, MapPin, Package, Scale, Scan, Truck, User, X} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {newIdempotencyKey} from '@/api/idempotency';
import {useLoad} from '@/api/useOp';
import {Block} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {BatchCard, DHeader, DotChip, DR, type Stat} from '@/components/dispatch/DispatchKit';
import {CustodyCard} from '@/components/dispatch/exec/CustodyCard';
import {dt, kg, Notice, num, refusal, TripPicker, usePoll, words} from '@/components/dispatch/exec/ExecKit';
import {PBtn, PKV, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';
import {DEPART_BLOCKERS, dispatchExecRepository as repo, type ScanOut, type TripDetail} from '@/repositories/dispatch-exec.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const HEAD = {
  crumbs: [{label: '07 Dispatch & Delivery', href: DR.dashboard}, {label: '07.12 Scan-out & Vehicle Handover'}],
  icon: <Truck size={26} />,
  title: '07.12 Scan-out & Vehicle Handover',
  subtitle: 'Scan all loaded packages, hand the vehicle over to the driver and confirm the departure.',
};

export default function ScanOutPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Screen />
    </Suspense>
  );
}

function Screen() {
  const id = useSearchParams().get('trip');
  if (id) return <ScanOutTrip key={id} id={id} />;
  return (
    <div className="space-y-5">
      <DHeader {...HEAD} />
      <TripPicker href={t => `${DR.scanOut}?trip=${t}`} start="PLANNED" sub="Open the trip that is being loaded." />
    </div>
  );
}

function ScanOutTrip({id}: {id: string}) {
  const trip = useLoad(sig => repo.trip(id, sig), [id]);
  if (trip.status === 'error' && !trip.data) return <ApiErrorState error={trip.error} onRetry={trip.retry} />;
  if (!trip.data) return <PageSkeleton />;
  return <Loaded trip={trip.data} reloadTrip={trip.retry} />;
}

function Loaded({trip, reloadTrip}: {trip: TripDetail; reloadTrip: () => void}) {
  const can = useCan();
  const mayWrite = can('logistics.dispatch_assign');
  const editable = trip.status === 'PLANNED' || trip.status === 'LOADING';
  const tick = usePoll(20_000, editable);
  const scan = useLoad(sig => repo.scanOut(trip.id, sig), [trip.id, trip.version, tick]);
  const list = useLoad(sig => repo.checklist(trip.id, sig), [trip.id, trip.version]);
  const w = useWrite();

  const [code, setCode] = useState('');
  const [pending, setPending] = useState(0);
  const [last, setLast] = useState<{ok: boolean; text: string} | null>(null);
  const [signer, setSigner] = useState('');
  const [review, setReview] = useState(false);
  const [eta, setEta] = useState('');
  const [note, setNote] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const reload = () => {
    reloadTrip();
    scan.retry();
    list.retry();
  };

  /** Scans run one after the other, so a fast hand scanner never loses a label. */
  const submitScan = (raw: string) => {
    const value = raw.trim();
    if (value.length < 3) return;
    setCode('');
    setPending(n => n + 1);
    const key = newIdempotencyKey();
    queue.current = queue.current.then(async () => {
      try {
        const r = await repo.scan(trip.id, value, key);
        setLast({ok: true, text: `${r.shipmentNo}, box ${r.boxNo} loaded (${r.loaded} of ${r.total}).`});
        if (r.complete) {
          toast.success('All packages are on the truck');
          reloadTrip();
        }
      } catch (e) {
        setLast({ok: false, text: `${value}: ${errorMessage(e)}`});
      } finally {
        setPending(n => n - 1);
        scan.retry();
        input.current?.focus();
      }
    });
  };

  const depart = async () => {
    const r = await w.run(k => repo.depart(trip.id, {etaAt: eta ? new Date(eta).toISOString() : undefined, note: note.trim() || undefined}, k), {success: `${trip.tripNo} has departed`, reload, onError: refusal('The trip cannot leave yet', reload)});
    if (!r) return;
    setReview(false);
    reload();
  };

  const left = trip.status === 'DEPARTED' || trip.status === 'COMPLETED';
  const weight = trip.plannedKg ?? trip.shipments.reduce((n, s) => n + (s.shipment?.weightKg ?? 0), 0);
  const stats: Stat[] = [
    {label: 'Vehicle', value: trip.vehicle?.regNo ?? '—', sub: trip.vehicle?.vehicleClass ? words(trip.vehicle.vehicleClass) : undefined, icon: <Truck size={16} />},
    {label: 'Driver', value: trip.driver?.name ?? '—', sub: trip.carrier?.name, icon: <User size={16} />},
    {label: 'Destination', value: trip.route?.name ?? trip.to ?? '—', sub: `${num(trip.shipments.length)} shipment${trip.shipments.length === 1 ? '' : 's'}`, icon: <MapPin size={16} />},
    {label: 'Planned departure', value: dt(trip.plannedDepartAt), icon: <Calendar size={16} />},
    {label: 'Total packages', value: scan.data ? num(scan.data.total) : num(trip.packages), icon: <Package size={16} />},
    {label: 'Total weight', value: kg(weight), icon: <Scale size={16} />},
  ];

  return (
    <div className="space-y-5">
      <DHeader {...HEAD} right={<PBtn href={DR.scanOut}>Change trip</PBtn>} />

      <BatchCard
        id={trip.tripNo}
        title={trip.route?.name || [trip.from, trip.to].filter(Boolean).join(' to ') || trip.tripNo}
        stats={stats}
        tileCls="bg-surface"
        chip={trip.status === 'CANCELLED' ? <DotChip tone="red">Trip cancelled</DotChip> : left ? <DotChip tone="green">{trip.status === 'COMPLETED' ? 'Trip completed' : `Departed ${dt(trip.departedAt)}`}</DotChip> : scan.data?.ready ? <DotChip tone="green">Load handed over</DotChip> : <DotChip>Scan-out pending</DotChip>}
      />

      {trip.steps ? (
        <ol className="flex gap-2 overflow-x-auto rounded-[18px] border border-line bg-surface p-3 shadow-card">
          {trip.steps.map((s, i) => (
            <li key={s.key} className={cn('flex min-w-[130px] flex-1 items-center gap-2 rounded-xl px-3 py-2 text-[0.8rem] font-semibold', s.done ? 'bg-green-soft text-[#128a5c]' : 'bg-muted/60 text-ink-2')}>
              <span className={cn('grid size-5 shrink-0 place-items-center rounded-full text-[0.68rem]', s.done ? 'bg-green text-white' : 'border border-line-strong')}>{s.done ? <Check size={11} strokeWidth={3} /> : i + 1}</span>
              <span className="min-w-0">{s.label}</span>
            </li>
          ))}
        </ol>
      ) : null}

      <div className="grid items-stretch gap-5 lg:grid-cols-2">
        {/* 1 · Load Verification */}
        <Section n={1} title="Load Verification" sub="Check the trip, vehicle and shipments, then confirm the dispatch checklist.">
          <div className="space-y-2.5">
            <Field label="Trip" ok>
              {trip.tripNo}
            </Field>
            <Field label="Vehicle" ok={!!trip.vehicle}>
              {trip.vehicle ? `${trip.vehicle.regNo} · ${kg(trip.vehicle.capacityKg)} capacity` : 'Not assigned'}
            </Field>
            <Field label="Driver" ok={!!trip.driver && trip.driverResponse !== 'DECLINED'}>
              {trip.driver?.name ?? 'Not assigned'}
              {trip.driverResponse ? <span className="font-normal text-ink-2"> · {trip.driverResponse === 'ACCEPTED' ? 'accepted the trip' : `declined${trip.driverResponseReason ? `: ${trip.driverResponseReason}` : ''}`}</span> : null}
            </Field>
            <Field label="Shipments">
              <span className="flex flex-wrap gap-1.5">
                {trip.shipments.length ? trip.shipments.map(s => <PTag key={s.shipmentId} tone={s.shipment?.holdActive ? 'red' : 'grey'}>{s.shipment?.shipmentNo ?? 'Shipment'}{s.shipment?.holdActive ? ' · on hold' : ''}</PTag>) : 'No shipments on this trip'}
              </span>
            </Field>
          </div>
          <div className="mt-3 rounded-2xl border border-brand/15 bg-orange-soft/50 p-4">
            <p className="flex items-center gap-2 text-[0.88rem] font-bold">
              <ClipboardCheck size={16} className="text-brand" /> Dispatch Checklist
            </p>
            <Block s={list} className="mt-3">
              {c => (
                <>
                  <ul className="mt-3 space-y-3">
                    {c.items.map(i => (
                      <li key={i.key} className="flex items-start gap-3 text-[0.84rem]">
                        <span className={cn('mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-[5px]', i.ok ? 'bg-brand text-white' : i.blocking ? 'border border-red text-red' : 'border border-line-strong')}>{i.ok ? <Check size={12} strokeWidth={3} /> : i.blocking ? <X size={12} strokeWidth={3} /> : null}</span>
                        <span className="min-w-0 flex-1">
                          {i.label}
                          {!i.ok && i.failing.length ? <span className="block text-[0.76rem] break-words text-red">{i.failing.map(f => (f.startsWith('SHP') ? f : words(f))).join(', ')}</span> : null}
                        </span>
                        <PTag tone={i.ok ? 'green' : i.blocking ? 'red' : 'amber'}>{words(i.state)}</PTag>
                      </li>
                    ))}
                  </ul>
                  {c.confirmation?.current ? (
                    <p className="mt-4 text-[0.8rem] font-semibold text-[#128a5c]">Checklist confirmed {dt(c.confirmation.at)}</p>
                  ) : c.confirmation ? (
                    <p className="mt-4 text-[0.8rem] text-ink-2">The assignment changed after the last confirmation. Confirm it again.</p>
                  ) : null}
                  {mayWrite && editable && !c.confirmation?.current && c.flowVersion >= 1 ? (
                    <button
                      type="button"
                      disabled={w.busy || !c.canConfirm}
                      title={c.canConfirm ? undefined : 'A blocking item is not met yet'}
                      onClick={async () => {
                        const r = await w.run(k => repo.confirmChecklist(trip.id, c.assignmentVersion, k), {success: 'Checklist confirmed', reload, onError: refusal('Could not confirm the checklist', reload)});
                        if (r) reload();
                      }}
                      className={pbtn('orange', 'mt-4 h-10 w-full text-[0.84rem]')}>
                      <Check size={15} strokeWidth={3} /> Confirm checklist
                    </button>
                  ) : null}
                </>
              )}
            </Block>
          </div>
        </Section>

        {/* 2 · Scan Packages */}
        <Section n={2} title={scan.data?.mode === 'APP_CUSTODY' ? 'Driver Pickup' : 'Scan Packages'} sub={scan.data?.mode === 'APP_CUSTODY' ? 'This driver uses the FarmX app: the driver scans the boxes in the app and you confirm the pickup here.' : 'Scan every package label as it goes onto the truck.'}>
          <Block s={scan} h="h-64">
            {s =>
              s.mode === 'APP_CUSTODY' ? (
                <CustodyCard tripId={trip.id} warehouseId={trip.warehouseId} accepted={s.custodyStatus === 'ACCEPTED'} onDone={reload} />
              ) : (
                <>
                  {mayWrite && editable && !s.complete ? (
                    <>
                      <div className={cn('grid h-[138px] place-items-center rounded-2xl bg-[linear-gradient(180deg,#fde3d2,#fff1e8)] text-center dark:bg-orange-soft', pending > 0 && 'animate-pulse')}>
                        <div>
                          <ScanFrame />
                          <p className="mt-2 text-[0.88rem] font-bold text-maroon-ink">{pending > 0 ? 'Saving the scan…' : 'Scan Barcode / QR Code'}</p>
                        </div>
                      </div>
                      <button type="button" onClick={() => input.current?.focus()} className={pbtn('outline-orange', 'mt-3 h-10 w-full')}>
                        <Scan size={16} /> Start scanning
                      </button>
                      <form
                        className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-muted/40 py-1 pr-1 pl-3 focus-within:border-brand"
                        onSubmit={e => {
                          e.preventDefault();
                          submitScan(code);
                        }}>
                        <input ref={input} value={code} onChange={e => setCode(e.target.value)} maxLength={60} autoComplete="off" placeholder="Scan or type the package code" aria-label="Package code" className="h-8 min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
                        <button type="submit" aria-label="Add package code" className="grid size-8 place-items-center rounded-full bg-brand text-white hover:bg-brand-deep">
                          <ArrowRight size={15} />
                        </button>
                      </form>
                    </>
                  ) : null}
                  {last ? <p role="status" className={cn('mt-3 rounded-xl px-3 py-2 text-[0.82rem] font-medium break-words', last.ok ? 'bg-green-soft text-[#128a5c]' : 'bg-red-soft text-red')}>{last.text}</p> : null}
                  <PackageTable s={s} />
                </>
              )
            }
          </Block>
        </Section>
      </div>

      {/* 3 · Seal & Handover */}
      <section className="min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-start gap-5">
          <div className="min-w-[220px] flex-1">
            <Title n={3}>Seal &amp; Handover</Title>
            <p className="mt-3 text-[0.8rem] text-ink-2">{scan.data?.mode === 'APP_CUSTODY' ? 'The confirmed pickup is the driver handover.' : 'After the last package is scanned the driver signs for the load.'}</p>
          </div>
          <div className="w-full min-w-0 rounded-2xl border border-line p-3 sm:w-[482px]">
            <p className="text-[0.74rem] font-semibold text-ink-2">Box seal numbers</p>
            <p className="mt-1 max-h-20 overflow-y-auto text-[0.86rem] font-semibold break-words">{scan.data ? scan.data.packages.map(p => p.sealNo).filter(Boolean).join(', ') || '—' : '—'}</p>
          </div>
        </div>
        {scan.data?.driverAck ? (
          <div className="mt-4">
            <Notice tone="green">
              {scan.data.driverAck.name ?? trip.driver?.name ?? 'The driver'} accepted the load on {dt(scan.data.driverAck.at)}.
            </Notice>
          </div>
        ) : scan.data?.mode === 'STAFF_SCAN' && editable && mayWrite ? (
          <div className="mt-4 flex flex-wrap items-end gap-3 rounded-2xl border border-brand/15 bg-orange-soft/50 p-4">
            <label className="min-w-0 flex-1 basis-56 text-[0.8rem] font-semibold">
              Driver name
              <input value={signer} onChange={e => setSigner(e.target.value)} maxLength={120} placeholder={trip.driver?.name ?? 'Name of the driver'} className="mt-1.5 h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.88rem] font-normal outline-none focus:border-brand" />
            </label>
            <button
              type="button"
              disabled={w.busy || !scan.data.complete || !trip.driver || signer.trim().length === 1}
              title={scan.data.complete ? undefined : 'Scan every package first'}
              onClick={async () => {
                const r = await w.run(k => repo.acknowledge(trip.id, signer.trim(), k), {success: 'Load handed over to the driver', reload, onError: refusal('Could not record the handover', reload)});
                if (r) reload();
              }}
              className={pbtn('orange', 'h-10 w-full text-[0.84rem] sm:w-auto')}>
              <Check size={15} strokeWidth={3} /> Driver accepts the load
            </button>
          </div>
        ) : null}
      </section>

      {editable && trip.blockers.length ? (
        <Notice>
          <p className="font-semibold">Before the trip can leave</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {trip.blockers.map(b => (
              <li key={b}>{DEPART_BLOCKERS[b] ?? words(b)}</li>
            ))}
          </ul>
        </Notice>
      ) : null}

      {/* Footer actions */}
      <section className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
        <PBtn href={`${DR.route}?trip=${trip.id}`} className="h-10 text-[0.84rem]">
          <ArrowLeft size={15} /> Back to route
        </PBtn>
        <span className="hidden flex-1 sm:block" />
        <PBtn href={`${DR.gatePass}?trip=${trip.id}`} className="h-10 text-[0.84rem]">
          <FileText size={15} /> Outward gate pass
        </PBtn>
        {left ? (
          <PBtn href={`${DR.tracking}?trip=${trip.id}`} variant="orange" className="h-10 text-[0.84rem]">
            Live tracking <ArrowRight size={15} />
          </PBtn>
        ) : mayWrite && editable ? (
          <button type="button" onClick={() => setReview(true)} disabled={w.busy} className={pbtn('orange', 'h-10 text-[0.84rem]')}>
            <Truck size={15} /> Review and depart
          </button>
        ) : null}
      </section>

      <Modal open={review} onClose={() => !w.busy && setReview(false)} label="Confirm departure" className="max-w-[540px]" dismissable={!w.busy}>
        <div className="max-h-[94vh] overflow-y-auto p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.1rem] font-bold">Review and depart</h2>
              <p className="text-[0.84rem] text-ink-2">The invoices are finalised and the stock leaves the warehouse when the trip departs.</p>
            </div>
            <button type="button" onClick={() => setReview(false)} aria-label="Close" className="rounded-lg p-1 text-ink-2 hover:bg-muted">
              <X size={18} />
            </button>
          </div>
          <div className="mt-4 divide-y divide-line rounded-xl border border-line px-4">
            <PKV k="Trip" v={trip.tripNo} />
            <PKV k="Vehicle" v={trip.vehicle?.regNo ?? '—'} />
            <PKV k="Driver" v={trip.driver?.name ?? '—'} />
            {scan.data ? scan.data.mode === 'APP_CUSTODY' ? <PKV k="Driver pickup" v={scan.data.custodyStatus === 'ACCEPTED' ? 'Confirmed' : 'Not confirmed'} /> : <PKV k="Packages scanned" v={`${num(scan.data.loaded)} of ${num(scan.data.total)}`} /> : null}
            <PKV k="Total weight" v={kg(weight)} />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-[0.8rem] font-semibold">
              Expected arrival (optional)
              <input type="datetime-local" value={eta} onChange={e => setEta(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.86rem] font-normal outline-none focus:border-brand" />
            </label>
            <label className="text-[0.8rem] font-semibold">
              Note (optional)
              <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} className="mt-1.5 h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.86rem] font-normal outline-none focus:border-brand" />
            </label>
          </div>
          {trip.blockers.length ? (
            <ul className="mt-4 space-y-1.5 rounded-xl border border-red/25 bg-red-soft p-3 text-[0.82rem] text-red">
              {trip.blockers.map(b => (
                <li key={b}>{DEPART_BLOCKERS[b] ?? words(b)}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-green/30 bg-green-soft p-3 text-[0.82rem] font-semibold text-[#128a5c]">
              <Check size={15} strokeWidth={3} /> Everything is ready for departure.
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setReview(false)} disabled={w.busy} className={pbtn('white', 'h-10')}>
              Close
            </button>
            <button type="button" disabled={w.busy || trip.blockers.length > 0} onClick={() => void depart()} className={pbtn('orange', 'h-10')}>
              <Truck size={15} /> {w.busy ? 'Departing…' : 'Confirm departure'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function PackageTable({s}: {s: ScanOut}) {
  const no = new Map(s.shipments.map(x => [x.shipmentId, x.shipmentNo]));
  const pct = s.total ? Math.round((s.loaded / s.total) * 100) : 0;
  return (
    <>
      <div className="mt-4 flex items-center justify-between gap-2">
        <p className="text-[0.86rem] font-bold">
          Packages ({num(s.loaded)} of {num(s.total)})
        </p>
        {s.complete ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#12a46b] px-2.5 py-1 text-[0.72rem] leading-none font-bold text-white">
            <Check size={11} strokeWidth={3} /> All loaded
          </span>
        ) : (
          <PTag tone="amber">{pct}%</PTag>
        )}
      </div>
      <div className="mt-2 max-h-[300px] overflow-auto rounded-xl border border-line">
        <table className="w-full min-w-[440px] text-left text-[0.8rem]">
          <thead className="sticky top-0 bg-surface text-[0.74rem] tracking-wide text-ink-2 uppercase">
            <tr className="border-b border-line">
              <th className="py-3 pr-2 pl-3 font-semibold">Package code</th>
              <th className="py-3 pr-2 font-semibold">Shipment</th>
              <th className="py-3 pr-2 font-semibold">Seal</th>
              <th className="py-3 pr-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {s.packages.length ? (
              s.packages.map(p => (
                <tr key={p.id} className="border-b border-line last:border-0">
                  <td className="py-3 pr-2 pl-3 font-semibold whitespace-nowrap">{p.code}</td>
                  <td className="py-3 pr-2 whitespace-nowrap">{no.get(p.shipmentId) || '—'}</td>
                  <td className="py-3 pr-2">{p.sealNo ?? '—'}</td>
                  <td className="py-3 pr-3">{p.loaded ? <PTag tone="green" check>Loaded</PTag> : p.loadedElsewhere ? <PTag tone="blue">On another truck</PTag> : <PTag>To scan</PTag>}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="py-6 text-center text-ink-3">
                  No packed boxes on this trip yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

const Title = ({n, children}: {n: number; children: ReactNode}) => (
  <h2 className="flex items-center gap-2.5 text-[1.02rem] font-bold">
    <span className="grid size-[22px] place-items-center rounded-full bg-brand text-[0.74rem] font-bold text-white">{n}</span>
    {children}
  </h2>
);

function Section({n, title, sub, children}: {n: number; title: string; sub: string; children: ReactNode}) {
  return (
    <section className="min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
      <Title n={n}>{title}</Title>
      <p className="mt-3 mb-3 text-[0.8rem] text-ink-2">{sub}</p>
      {children}
    </section>
  );
}

const Field = ({label, ok, children}: {label: string; ok?: boolean; children: ReactNode}) => (
  <div className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
    <div className="min-w-0 flex-1">
      <p className="text-[0.72rem] text-ink-3">{label}</p>
      <div className="mt-0.5 text-[0.86rem] font-semibold break-words">{children}</div>
    </div>
    {ok ? (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-green text-white">
        <Check size={11} strokeWidth={3} />
      </span>
    ) : null}
  </div>
);

/** Corner-bracket scanner frame with a QR glyph. */
const ScanFrame = () => (
  <svg width="74" height="74" viewBox="0 0 74 74" fill="none" className="mx-auto text-maroon-ink" aria-hidden>
    <g stroke="#ff5a14" strokeWidth="2.5" strokeLinecap="round">
      <path d="M2 16V2h14M58 2h14v14M72 58v14H58M16 72H2V58" />
    </g>
    <g fill="currentColor">
      <path d="M18 18h14v14H18zM42 18h14v14H42zM18 42h14v14H18z" fillRule="evenodd" />
      <path d="M22 22h6v6h-6zM46 22h6v6h-6zM22 46h6v6h-6z" fill="#fde3d2" />
      <path d="M42 42h5v5h-5zM50 42h6v4h-6zM42 50h4v6h-4zM49 49h7v7h-7z" />
    </g>
  </svg>
);
