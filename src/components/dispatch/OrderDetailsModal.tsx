'use client';
import Image from 'next/image';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {ArrowRight, Box, Check, ChevronDown, Minus, Package, UserRound, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, money} from '@/components/dashboard/useDash';
import {DR} from '@/components/dispatch/DispatchKit';
import {ColdTag, dt, kg, ShipTag, TripTag, windowText} from '@/components/dispatch/plan/PlanKit';
import {pbtn} from '@/components/pickpack/PickKit';
import {ApiErrorState, Skeleton} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';
import {dispatchOpsRepository as repo, type Readiness} from '@/repositories/dispatch-ops.repository';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import {useCan} from '@/store/shell';

/** Figma "Order Details" dialog: dispatch readiness of one shipment (W11.02). */
export function OrderDetailsModal({shipmentId, onClose}: {shipmentId: string | null; onClose: () => void}) {
  return (
    <Modal open={!!shipmentId} onClose={onClose} label="Order Details" className="w-full max-w-[760px]">
      {shipmentId ? <Body key={shipmentId} id={shipmentId} onClose={onClose} /> : null}
    </Modal>
  );
}

function Body({id, onClose}: {id: string; onClose: () => void}) {
  const s = useLoad(sig => repo.readiness(id, sig), [id]);
  return (
    <div className="max-h-[94vh] overflow-y-auto p-5 sm:px-6">
      <div className="flex items-center gap-2">
        <Box size={16} className="shrink-0 text-ink-2" />
        <h2 className="min-w-0 flex-1 text-[0.9rem] font-semibold text-ink-2">Order Details</h2>
        {s.data ? <ShipTag status={s.data.status} /> : null}
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-muted hover:text-ink">
          <X size={17} />
        </button>
      </div>
      {s.status === 'error' && !s.data ? (
        <ApiErrorState error={s.error} onRetry={s.retry} className="mt-4 shadow-none" />
      ) : !s.data ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-12" />
          <Skeleton className="h-16" />
          <Skeleton className="h-28" />
        </div>
      ) : (
        <Details o={s.data} onClose={onClose} />
      )}
    </div>
  );
}

const OPEN_TRIP = ['PLANNED', 'LOADING', 'DEPARTED'];

function Details({o, onClose}: {o: Readiness; onClose: () => void}) {
  const router = useRouter();
  const can = useCan();
  const [more, setMore] = useState(false);
  // Names and pictures live on the shipment lines; the dialog still works without them.
  const lines = useLoad(s => flow.shipmentLines(o.shipmentId, s), [o.shipmentId]);
  const openTrip = o.trip && OPEN_TRIP.includes(o.trip.status) ? o.trip : null;
  const canPlan = !openTrip && !o.holdActive && (o.status === 'READY_TO_DISPATCH' || (o.status === 'DELIVERY_FAILED' && !!o.redelivery)) && can('logistics.dispatch_assign');
  const go = (href: string) => {
    onClose();
    router.push(href);
  };
  const facts = [
    {k: 'Destination', v: [o.destination.district, o.destination.pinCode].filter(Boolean).join(' · ') || '—'},
    {k: 'Packages', v: `${o.packages.total} (${o.packages.verified} verified)`},
    {k: 'Weight', v: kg(o.weightKg)},
    {k: 'Value', v: money(o.value)},
    {k: 'Due', v: dt(o.slaDueAt)},
    {k: 'Delivery attempts', v: o.attempts},
  ];
  const checks = [
    {text: o.payment.label, ok: o.payment.verified},
    {text: o.qaRelease.holdActive ? 'Order is on hold' : 'QA released', ok: o.qaRelease.released},
    {text: o.packingQc.passed ? 'Packing & QC passed' : 'Packing & QC pending', ok: o.packingQc.passed},
    {text: o.invoice.docNo ? `Invoice ${o.invoice.docNo}` : 'Invoice is issued at departure', ok: !!o.invoice.docNo, soft: true},
    {text: o.ewayBill.status === 'ENTERED' ? `E-way bill ${o.ewayBill.refNo ?? ''}` : `E-way bill ${label(o.ewayBill.status).toLowerCase()}`, ok: o.ewayBill.status === 'ENTERED' || o.ewayBill.status === 'NOT_REQUIRED'},
  ];
  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <p className="text-[1.2rem] font-bold tracking-tight break-all">{o.shipmentNo}</p>
        {o.orderNo ? <span className="text-[0.84rem] text-ink-2">Order {o.orderNo}</span> : null}
        {o.coldRequired ? <ColdTag /> : null}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-green-soft text-[#128a5c]">
          <UserRound size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.95rem] font-semibold">{o.customer.farmName ?? o.customer.name ?? '—'}</p>
          <p className="truncate text-[0.78rem] text-ink-2">{[o.customer.farmName ? o.customer.name : null, o.customer.phoneMasked].filter(Boolean).join(' · ') || '—'}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-line py-3 sm:grid-cols-3">
        {facts.map(f => (
          <div key={f.k} className="min-w-0">
            <dt className="text-[0.74rem] text-ink-3">{f.k}</dt>
            <dd className="mt-0.5 text-[0.84rem] font-semibold break-words">{f.v}</dd>
          </div>
        ))}
      </dl>

      <h3 className="mt-4 text-[0.86rem] font-semibold">Dispatch readiness</h3>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {checks.map(c => (
          <li key={c.text} className="flex min-w-0 items-center gap-2 text-[0.82rem]">
            <span className={cn('grid size-5 shrink-0 place-items-center rounded-full text-white', c.ok ? 'bg-green' : c.soft ? 'bg-ink-3' : 'bg-red')}>{c.ok ? <Check size={11} strokeWidth={3.5} /> : <Minus size={11} strokeWidth={3.5} />}</span>
            <span className="min-w-0 break-words">{c.text}</span>
          </li>
        ))}
      </ul>
      {o.redelivery ? <p className="mt-3 rounded-xl bg-blue-soft px-3 py-2 text-[0.82rem]">Re-delivery slot: {windowText(o.redelivery.slotStart, o.redelivery.slotEnd)}</p> : null}
      {openTrip ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-muted px-3 py-2.5 text-[0.82rem]">
          <b>{openTrip.tripNo}</b> <TripTag status={openTrip.status} />
          <span className="min-w-0 text-ink-2">
            {openTrip.vehicleRegNo ?? 'No vehicle'} · {openTrip.driverName ?? 'No driver'}
          </span>
        </p>
      ) : null}

      <h3 className="mt-4 text-[0.86rem] font-semibold">Order items ({o.lines.length})</h3>
      <Block s={lines} className="mt-2" h="h-24">
        {rows => (
          <>
            <ul className="mt-2 space-y-2">
              {(more ? rows : rows.slice(0, 3)).map(i => (
                <li key={i.lineNo} className="flex items-center gap-3 rounded-xl border border-line bg-muted/50 px-3 py-2.5">
                  {i.imageUrl ? (
                    <Image src={i.imageUrl} alt="" width={40} height={40} unoptimized className="size-10 shrink-0 rounded-lg border border-line bg-surface object-cover" />
                  ) : (
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink-3">
                      <Package size={17} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.86rem] font-semibold" title={i.name ?? undefined}>
                      {i.name ?? i.sku ?? '—'}
                    </p>
                    <p className="truncate text-[0.74rem] text-ink-2">{[i.sku, i.packLabel].filter(Boolean).join(' · ') || '—'}</p>
                  </div>
                  <span className="shrink-0 text-right text-[0.8rem]">
                    <b className="block">{i.ordered}</b>
                    <span className="text-ink-3">{i.packed} packed</span>
                  </span>
                </li>
              ))}
            </ul>
            {rows.length > 3 ? (
              <button type="button" onClick={() => setMore(v => !v)} aria-expanded={more} className="mt-2 flex w-full items-center justify-between py-1 text-[0.8rem] text-ink-2 hover:text-ink">
                {more ? 'Show less' : `+ ${rows.length - 3} more items`}
                <ChevronDown size={15} className={cn('text-ink-3 transition', more && 'rotate-180')} />
              </button>
            ) : null}
          </>
        )}
      </Block>

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} className={pbtn('white')}>
          Close
        </button>
        {openTrip ? (
          <button type="button" onClick={() => go(`${DR.schedule}?trip=${openTrip.id}`)} className={pbtn('orange')}>
            Open trip <ArrowRight size={16} />
          </button>
        ) : canPlan ? (
          <button type="button" onClick={() => go(`${DR.assign}?shipments=${o.shipmentId}`)} className={pbtn('orange')}>
            Assign delivery partner <ArrowRight size={16} />
          </button>
        ) : null}
      </div>
    </>
  );
}
