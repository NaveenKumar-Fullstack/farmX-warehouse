'use client';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {ArrowRight, Bell, Box, Check, ChevronDown, MessageSquare, Phone, X} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import {Skeleton} from '@/components/ui/primitives';
import {Thumb} from '@/components/pickpack/PickKit';
import {DR} from '@/components/dispatch/DispatchKit';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {dispatchOpsRepository as repo} from '@/repositories/dispatch-ops.repository';
import type {ReadyOrder} from '@/mocks/dispatch-ops.mock';

/** Figma "Order Details" dialog (FX-ORD-88472 · GreenField Feeds). Opens from the Ready for Dispatch list and from Assign Delivery Partner (?order=). */
export function OrderDetailsModal({orderId, onClose, assignHref}: {orderId: string | null; onClose: () => void; assignHref?: (id: string) => string}) {
  return (
    <Modal open={!!orderId} onClose={onClose} label="Order Details" className="w-full max-w-[740px]">
      {orderId ? <Body key={orderId} id={orderId} onClose={onClose} assignHref={assignHref} /> : null}
    </Modal>
  );
}

function Body({id, onClose, assignHref}: {id: string; onClose: () => void; assignHref?: (id: string) => string}) {
  const {status, data, error} = useResource(() => repo.order(id), [id]);
  return (
    <div className="max-h-[94vh] overflow-y-auto p-5 sm:px-6">
      <div className="flex items-center gap-2">
        <Box size={16} className="text-ink-2" />
        <h2 className="flex-1 text-[0.9rem] font-semibold text-ink-2">Order Details</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-green-soft px-2.5 py-1 text-[0.74rem] font-semibold text-[#128a5c]">
          <span className="size-1.5 rounded-full bg-green" /> Ready for Dispatch
        </span>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-muted hover:text-ink">
          <X size={17} />
        </button>
      </div>
      {status === 'error' ? (
        <p className="mt-6 rounded-xl bg-red-soft p-4 text-[0.86rem] text-red">{error?.message ?? 'Could not load the order.'}</p>
      ) : !data ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-12" />
          <Skeleton className="h-16" />
          <Skeleton className="h-28" />
        </div>
      ) : (
        <Details o={data} onClose={onClose} assignHref={assignHref} />
      )}
    </div>
  );
}

function Details({o, onClose, assignHref}: {o: ReadyOrder; onClose: () => void; assignHref?: (id: string) => string}) {
  const router = useRouter();
  const [more, setMore] = useState(false);
  const shown = more ? o.items : o.items.slice(0, 2);
  const rest = o.items.length - 2;
  const facts = [
    {k: 'Route Zone', v: o.zone},
    {k: 'Packages', v: o.packages},
    {k: 'Total', v: `${o.pallets} Pallets`},
    {k: 'Dispatch ETA', v: o.eta},
    {
      k: 'Payment',
      v: (
        <span className={cn('inline-flex items-center gap-1', o.payment === 'Prepaid' ? 'text-green' : 'text-brand')}>
          {o.payment} {o.payment === 'Prepaid' ? <Check size={12} strokeWidth={3} /> : null}
        </span>
      ),
    },
    {k: 'Node allocation', v: o.node},
  ];
  return (
    <>
      <p className="mt-3 text-[1.2rem] font-bold tracking-tight">{o.id}</p>
      <div className="mt-3 flex items-center gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-green-soft text-[#128a5c]">
          <Bell size={14} fill="currentColor" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.95rem] font-semibold">
            {o.customer}(PIN code-{o.pin})
          </p>
          <p className="text-[0.76rem] text-ink-2">Customer ID: {o.customerId}</p>
        </div>
        <button type="button" aria-label={`Call ${o.customer}`} onClick={() => toast.info(`Calling ${o.customer}`, `Customer ${o.customerId}`)} className="grid size-8 place-items-center rounded-full border border-line bg-muted text-ink-2 hover:text-brand">
          <Phone size={14} />
        </button>
        <button type="button" aria-label={`Message ${o.customer}`} onClick={() => toast.info(`Message sent to ${o.customer}`, `Dispatch ETA ${o.eta}.`)} className="grid size-8 place-items-center rounded-full border border-line bg-muted text-ink-2 hover:text-brand">
          <MessageSquare size={14} />
        </button>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-y-3 border-y border-line py-3 sm:grid-cols-6">
        {facts.map(f => (
          <div key={f.k} className="min-w-0 pr-2">
            <dt className="text-[0.72rem] text-ink-3">{f.k}</dt>
            <dd className="mt-1 text-[0.78rem] font-semibold">{f.v}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-4 text-[0.84rem] font-semibold">Order Items ({o.items.length})</h3>
      <ul className="mt-2 space-y-2">
        {shown.map(i => (
          <li key={i.name} className="flex items-center gap-3 rounded-xl border border-line bg-muted/50 px-3 py-2.5">
            <Thumb emoji={i.emoji} size="md" />
            <div className="min-w-0 flex-1">
              <p className="text-[0.84rem] font-semibold">{i.name}</p>
              <p className="text-[0.72rem] text-ink-2">{i.desc}</p>
            </div>
            <span className="text-[0.8rem] font-semibold whitespace-nowrap">{i.qty}</span>
          </li>
        ))}
      </ul>
      {rest > 0 ? (
        <button type="button" onClick={() => setMore(v => !v)} aria-expanded={more} className="mt-2 flex w-full items-center justify-between py-1 text-[0.8rem] text-ink-2 hover:text-ink">
          {more ? 'Show less' : `+ ${rest} more items`}
          <ChevronDown size={15} className={cn('text-ink-3 transition', more && 'rotate-180')} />
        </button>
      ) : null}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} className="h-10 rounded-lg bg-muted px-6 text-[0.84rem] font-semibold text-ink-2 hover:text-ink">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            router.push(assignHref ? assignHref(o.id) : `${DR.assign}?order=${encodeURIComponent(o.id)}`);
          }}
          className="inline-flex h-10 min-w-[276px] items-center justify-center gap-3 rounded-lg bg-[linear-gradient(90deg,#ff5a14,#ff3d00)] px-6 text-[0.92rem] font-semibold text-white shadow-[0_10px_22px_-10px_#ff5a14] hover:brightness-105">
          Assign Delivery Partner <ArrowRight size={17} />
        </button>
      </div>
    </>
  );
}
