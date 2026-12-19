'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, History, PackageX, RotateCcw, TriangleAlert, Undo2} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, money, nf, pctText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {DHeader, DR} from '@/components/dispatch/DispatchKit';
import {ctl, dt, Field, fromLocal, kg, refused, SearchBox, Segments, ShipTag, toLocal, useWh, windowText} from '@/components/dispatch/plan/PlanKit';
import {PCard, PKV, pbtn, PTag} from '@/components/pickpack/PickKit';
import {ApiErrorState, EmptyState, PageSkeleton, Pager, Skeleton} from '@/components/ui/ApiStates';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';
import {dispatchOpsRepository as ops} from '@/repositories/dispatch-ops.repository';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import type {ExceptionDetail} from '@/repositories/fulfilment-flow.types';
import {useCan} from '@/store/shell';

const TABS = [
  {id: 'DELIVERY_FAILED', label: 'Failed'},
  {id: 'RETURNED_TO_WAREHOUSE', label: 'Returned to warehouse'},
] as const;

export default function FailedDeliveriesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Failed />
    </Suspense>
  );
}

function Failed() {
  const id = useSearchParams().get('shipment');
  const warehouseId = useWh();
  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Failed Deliveries', href: DR.failed}, ...(id ? [{label: 'Decision'}] : [])]}
        title="Failed Deliveries"
        subtitle={id ? 'See what happened and decide: deliver again or bring it back.' : 'Deliver again in a new time slot, or bring the goods back.'}
        right={
          id ? (
            <Link href={DR.failed} className={pbtn('white')}>
              <ArrowLeft size={16} /> All failed deliveries
            </Link>
          ) : null
        }
      />
      {id ? <Case key={id} id={id} /> : <List key={warehouseId ?? 'all'} warehouseId={warehouseId} />}
    </div>
  );
}

function List({warehouseId}: {warehouseId?: string}) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('DELIVERY_FAILED');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const kpis = useLoad(s => flow.deliveredKpis({warehouseId}, s), [warehouseId]);
  const board = useLoad(s => ops.kpis({warehouseId}, s), [warehouseId]);
  const s = useLoad(sig => flow.delivered({warehouseId, status: tab, q}, {page, limit}, sig), [warehouseId, tab, q, page, limit]);
  const go = (f: () => void) => {
    f();
    setPage(1);
  };
  return (
    <>
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        <Block s={board} h="h-24">
          {b => (
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Tile t="Open failed deliveries" v={nf(b.failedDeliveries)} sub="Not delivered or returned yet" cls="bg-red-soft text-red" icon={<TriangleAlert size={18} />} />
              <Tile t="Re-deliveries scheduled" v={nf(b.redelivery)} sub="New slot chosen, waiting for a trip" cls="bg-blue-soft text-blue" icon={<CalendarClock size={18} />} />
            </div>
          )}
        </Block>
        <Block s={kpis} h="h-24">
          {k => (
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Tile t="Returned" v={nf(k.returned)} sub={`${dayText(k.from)} – ${dayText(k.to)}`} cls="bg-orange-soft text-brand" icon={<Undo2 size={18} />} />
              <Tile t="On-time delivery" v={pctText(k.onTimeDeliveryPct)} sub={`${k.delivered} delivered in this period`} cls="bg-green-soft text-green" icon={<CheckCircle2 size={18} />} />
            </div>
          )}
        </Block>
      </div>
      <PCard>
        <div className="flex flex-wrap items-center gap-3">
          <Segments name="Failed deliveries" tabs={TABS} value={tab} onChange={t => go(() => setTab(t))} />
          <SearchBox value={q} onChange={v => go(() => setQ(v))} placeholder="Order or shipment number" className="w-full sm:ml-auto sm:w-72" />
        </div>
        {s.status === 'error' ? (
          <ApiErrorState error={s.error} onRetry={s.retry} className="mt-4 shadow-none" />
        ) : !s.data ? (
          <Skeleton className="mt-4 h-64" />
        ) : s.data.items.length === 0 ? (
          <EmptyState title={q ? 'Nothing found' : tab === 'DELIVERY_FAILED' ? 'No failed deliveries' : 'No returned shipments'} body={q ? `Nothing matches “${q}”.` : 'Deliveries a driver could not complete appear here.'} />
        ) : (
          <>
            <div className={cn('mt-4 overflow-x-auto', s.status === 'loading' && 'opacity-60')}>
              <table className="w-full min-w-[860px] text-left text-[0.84rem]">
                <thead className="border-b border-line text-[0.72rem] tracking-wide text-ink-3 uppercase">
                  <tr>
                    {['Shipment', 'Customer', 'Reason', 'Attempts', 'Dispatched', 'Value', 'Status', ''].map((h, i) => (
                      <th key={i} className="px-3 py-3 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {s.data.items.map(r => (
                    <tr key={r.shipmentId} className="align-top hover:bg-muted/40">
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <Link href={`${DR.failed}?shipment=${r.shipmentId}`} className="font-bold hover:text-brand">
                          {r.shipmentNo}
                        </Link>
                        <p className="text-[0.74rem] text-ink-3">{r.orderNo}</p>
                      </td>
                      <td className="max-w-[180px] px-3 py-3.5">
                        <p className="truncate font-medium" title={r.customer ?? undefined}>
                          {r.customer ?? '—'}
                        </p>
                        <p className="text-[0.74rem] text-ink-3">{r.district ?? '—'}</p>
                      </td>
                      <td className="max-w-[220px] px-3 py-3.5">
                        <p className="line-clamp-2" title={r.failedReason ?? undefined}>
                          {reasonText(r.failedReason)}
                        </p>
                      </td>
                      <td className="px-3 py-3.5">{r.attempts}</td>
                      <td className="px-3 py-3.5 whitespace-nowrap">{dt(r.dispatchedAt)}</td>
                      <td className="px-3 py-3.5 whitespace-nowrap">{money(r.valuation.amount)}</td>
                      <td className="px-3 py-3.5">
                        <ShipTag status={r.status} />
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <Link href={`${DR.failed}?shipment=${r.shipmentId}`} className={pbtn(r.status === 'DELIVERY_FAILED' ? 'outline-orange' : 'white', 'h-9 px-3 text-[0.8rem]')}>
                          {r.status === 'DELIVERY_FAILED' ? 'Review' : 'History'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager meta={s.data.meta} page={page} limit={limit} onPage={setPage} onLimit={n => go(() => setLimit(n))} loading={s.status === 'loading'} rowsShown={s.data.items.length} />
          </>
        )}
      </PCard>
    </>
  );
}
/** Reason codes read as words; text a person typed stays as typed. */
const reasonText = (r: string | null) => (r && /^[A-Z0-9_]+$/.test(r) ? label(r) : (r ?? '—'));
const dayText = (d: string) => new Date(`${d}T00:00:00+05:30`).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short'});
const Tile = ({t, v, sub, cls, icon}: {t: string; v: string; sub: string; cls: string; icon: ReactNode}) => (
  <div className="flex min-w-0 items-center gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
    <span className={cn('hidden size-11 shrink-0 place-items-center rounded-xl sm:grid', cls)}>{icon}</span>
    <div className="min-w-0">
      <p className="text-[0.8rem] text-ink-2">{t}</p>
      <p className="text-[1.35rem] leading-tight font-bold">{v}</p>
      <p className="text-[0.74rem] text-ink-3">{sub}</p>
    </div>
  </div>
);

/** The open DELIVERY exception of the shipment: the decision is made on it. */
async function openCase(shipmentId: string, orderId: string, signal: AbortSignal): Promise<ExceptionDetail | null> {
  const list = await flow.exceptions({type: 'DELIVERY', status: 'all', orderId}, {page: 1, limit: 50}, signal);
  const row = list.items.find(e => e.shipmentId === shipmentId && (e.status === 'OPEN' || e.status === 'IN_REVIEW'));
  return row ? flow.exception(row.id, signal) : null;
}

function Case({id}: {id: string}) {
  const can = useCan();
  const router = useRouter();
  const s = useLoad(sig => ops.readiness(id, sig), [id]);
  const attempts = useLoad(sig => flow.deliveryAttempts(id, sig), [id]);
  const orderId = s.data?.orderId;
  const ex = useLoad(sig => (orderId ? openCase(id, orderId, sig) : Promise.resolve(null)), [id, orderId]);
  const [modal, setModal] = useState<'REATTEMPT' | 'RETURN' | null>(null);
  if (s.status === 'error' && !s.data) return <ApiErrorState error={s.error} onRetry={s.retry} title="Couldn’t load this shipment" />;
  if (!s.data) return <PageSkeleton />;
  const o = s.data;
  const reload = () => {
    s.retry();
    attempts.retry();
    ex.retry();
  };
  const manage = can('logistics.delivery_exception_manage');
  const failed = o.status === 'DELIVERY_FAILED';
  const lastTrip = o.legs[o.legs.length - 1];
  const onTrip = o.trip && (o.trip.status === 'PLANNED' || o.trip.status === 'LOADING') ? o.trip : null;
  const last = attempts.data?.items.filter(a => a.outcome === 'FAILED').sort((a, b) => b.attemptNo - a.attemptNo)[0];
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-5">
        <PCard title={o.shipmentNo} note={o.orderNo ? `Order ${o.orderNo}` : undefined} icon={<PackageX size={17} />} action={<ShipTag status={o.status} />}>
          <div className="grid gap-x-8 sm:grid-cols-2">
            <PKV k="Customer" v={o.customer.farmName ?? o.customer.name ?? '—'} />
            <PKV k="Phone" v={o.customer.phoneMasked ?? '—'} />
            <PKV k="Destination" v={[o.destination.district, o.destination.pinCode].filter(Boolean).join(' · ') || '—'} />
            <PKV k="Weight" v={kg(o.weightKg)} />
            <PKV k="Boxes" v={o.packages.total} />
            <PKV k="Value" v={money(o.value)} />
            <PKV k="Delivery attempts" v={o.attempts} />
            <PKV
              k="Last trip"
              v={
                lastTrip ? (
                  <Link href={`${DR.schedule}?trip=${lastTrip.tripId}`} className="text-brand hover:underline">
                    {lastTrip.tripNo}
                  </Link>
                ) : (
                  '—'
                )
              }
            />
          </div>
          {last ? (
            <div className="mt-3 rounded-xl border border-red/25 bg-red-soft p-3.5 text-[0.86rem]">
              <b>Why it failed: {last.reason ? reasonText(last.reason) : 'No reason recorded'}</b>
              {last.note ? <p className="mt-1 break-words text-ink-2">{last.note}</p> : null}
              <p className="mt-1 text-[0.76rem] text-ink-3">
                {dt(last.at)} · reported by {label(last.actorType).toLowerCase()}
              </p>
            </div>
          ) : null}
        </PCard>
        <PCard title="Delivery history" icon={<History size={17} />}>
          <Block s={attempts} h="h-32">
            {a =>
              a.items.length === 0 ? (
                <EmptyState title="No attempts recorded" />
              ) : (
                <ol className="space-y-4">
                  {[...a.items].sort((x, y) => y.attemptNo - x.attemptNo).map(x => (
                    <li key={x.attemptNo} className="flex gap-3">
                      <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-[0.8rem] font-bold text-white', x.outcome === 'DELIVERED' ? 'bg-green' : 'bg-red')}>{x.attemptNo}</span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-[0.88rem] font-semibold">
                          {x.outcome === 'DELIVERED' ? 'Delivered' : x.reason ? reasonText(x.reason) : 'Failed'}
                          {x.decision ? <PTag tone={x.decision === 'REATTEMPT' ? 'blue' : 'amber'}>{x.decision === 'REATTEMPT' ? 'Deliver again' : 'Return'}</PTag> : null}
                        </p>
                        {x.note ? <p className="text-[0.8rem] break-words text-ink-2">{x.note}</p> : null}
                        <p className="text-[0.76rem] text-ink-3">
                          {dt(x.at)} · {label(x.actorType)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )
            }
          </Block>
        </PCard>
      </div>

      <PCard title="Decision" icon={<RotateCcw size={17} />} className="xl:sticky xl:top-4">
        {!failed ? (
          <p className="text-[0.88rem] text-ink-2">{o.status === 'RETURNED_TO_WAREHOUSE' ? 'This shipment is back at the warehouse. Nothing more to decide here.' : `This shipment is now “${label(o.status)}”. There is nothing to decide.`}</p>
        ) : (
          <>
            {o.redelivery ? (
              <div className="rounded-xl bg-blue-soft p-4">
                <p className="text-[0.8rem] text-ink-2">Re-delivery slot</p>
                <p className="text-[1.02rem] font-bold">{windowText(o.redelivery.slotStart, o.redelivery.slotEnd)}</p>
                <p className="mt-1 text-[0.82rem] text-ink-2">{onTrip ? `Planned on trip ${onTrip.tripNo}.` : 'Now put it on a trip for this slot.'}</p>
                {onTrip ? (
                  <Link href={`${DR.schedule}?trip=${onTrip.id}`} className={pbtn('white', 'mt-3 w-full')}>
                    Open trip <ArrowRight size={16} />
                  </Link>
                ) : can('logistics.dispatch_assign') ? (
                  <Link href={`${DR.assign}?shipments=${id}`} className={pbtn('orange', 'mt-3 w-full')}>
                    Plan re-delivery trip <ArrowRight size={16} />
                  </Link>
                ) : null}
              </div>
            ) : null}
            <Block s={ex} h="h-28">
              {e =>
                !e ? (
                  ex.status === 'loading' || !orderId ? (
                    <Skeleton className="h-28" />
                  ) : o.redelivery ? null : (
                    <EmptyState title="No open case" body="The delivery problem of this shipment is already closed. Look it up under Exceptions." />
                  )
                ) : (
                  <div className={cn(o.redelivery && 'mt-4')}>
                    <PKV k="Case" v={e.exNo} />
                    <PKV k="Severity" v={label(e.severity)} />
                    <PKV k="Decide before" v={<span className={cn(e.overdue && 'text-red')}>{dt(e.slaDueAt)}</span>} />
                    {manage ? (
                      <div className="mt-3 space-y-2">
                        <button type="button" disabled={ex.status === 'loading'} onClick={() => setModal('REATTEMPT')} className={pbtn('orange', 'w-full')}>
                          <CalendarClock size={16} /> Deliver again
                        </button>
                        <button type="button" disabled={ex.status === 'loading'} onClick={() => setModal('RETURN')} className={pbtn('outline-red', 'w-full')}>
                          <Undo2 size={16} /> Return to warehouse
                        </button>
                      </div>
                    ) : (
                      <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-[0.82rem] text-ink-2">Your role can see failed deliveries but not decide on them.</p>
                    )}
                  </div>
                )
              }
            </Block>
          </>
        )}
      </PCard>
      {modal && ex.data ? (
        <DecideModal
          action={modal}
          e={ex.data}
          shipmentNo={o.shipmentNo}
          onClose={() => setModal(null)}
          reload={reload}
          onDone={() => {
            setModal(null);
            reload();
            if (modal === 'REATTEMPT' && can('logistics.dispatch_assign')) router.push(`${DR.assign}?shipments=${id}`);
          }}
        />
      ) : null}
    </div>
  );
}

const DAY = 86_400_000;
function DecideModal({action, e, shipmentNo, onClose, onDone, reload}: {action: 'REATTEMPT' | 'RETURN'; e: ExceptionDetail; shipmentNo: string; onClose: () => void; onDone: () => void; reload: () => void}) {
  const w = useWrite();
  const again = action === 'REATTEMPT';
  // Fixed when the dialog opens; the backend takes a start within the next 30 days.
  const [now] = useState(() => Date.now());
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const a = from ? new Date(fromLocal(from) ?? '').getTime() : null;
  const b = to ? new Date(fromLocal(to) ?? '').getTime() : null;
  const fromError = a !== null && a < now - 3_600_000 ? 'Choose a time from now on.' : a !== null && a > now + 30 * DAY ? 'Choose a day within the next 30 days.' : undefined;
  const toError = a !== null && b !== null && b <= a ? 'The end must be after the start.' : a !== null && b !== null && b - a > DAY ? 'A slot can be at most 24 hours long.' : undefined;
  const ok = !again || (a !== null && b !== null && !fromError && !toError);
  const close = () => !w.busy && onClose();
  const save = async () => {
    const r = await w.run(key => flow.resolveException(e.id, {action, params: again ? {slotStart: new Date(a ?? 0).toISOString(), slotEnd: new Date(b ?? 0).toISOString()} : {}, note: note.trim() || null, expectedVersion: e.version}, {idempotencyKey: key}), {
      success: again ? 'Re-delivery slot saved' : 'Return to warehouse started',
      reload,
      onError: refused('The decision was not saved', reload),
    });
    if (r) onDone();
  };
  return (
    <Modal open onClose={close} label={again ? 'Deliver again' : 'Return to warehouse'} className="max-w-lg">
      <div className="max-h-[94vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.15rem] font-bold">{again ? 'Deliver again' : 'Return to warehouse'}</h2>
            <p className="mt-1 text-[0.86rem] text-ink-2">{again ? `Choose the new time slot for ${shipmentNo}. Next you put it on a trip.` : `${shipmentNo} goes back to the warehouse. This closes the delivery and cannot be undone here.`}</p>
          </div>
          <ModalClose onClick={close} />
        </div>
        {again ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Slot from" required error={fromError ?? w.fieldErrors['body.params.slotStart']}>
              <input type="datetime-local" value={from} min={toLocal(new Date(now).toISOString())} max={toLocal(new Date(now + 30 * DAY).toISOString())} onChange={x => setFrom(x.target.value)} className={ctl} />
            </Field>
            <Field label="Slot to" required error={toError ?? w.fieldErrors['body.params.slotEnd']}>
              <input type="datetime-local" value={to} min={from || undefined} onChange={x => setTo(x.target.value)} className={ctl} />
            </Field>
          </div>
        ) : null}
        <Field label="Note" className="mt-4" hint={again ? 'For example what was agreed with the customer.' : undefined}>
          <textarea value={note} onChange={x => setNote(x.target.value)} rows={3} maxLength={500} className={cn(ctl, 'h-auto py-2.5')} />
        </Field>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={w.busy} onClick={close} className={pbtn('white')}>
            Close
          </button>
          <button type="button" disabled={w.busy || !ok} onClick={save} className={pbtn(again ? 'orange' : 'outline-red')}>
            {w.busy ? 'Saving…' : again ? 'Save slot' : 'Return shipment'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
