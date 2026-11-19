'use client';
import Link from 'next/link';
import type {ReactNode} from 'react';
import {Boxes, ExternalLink, Layers, MapPin, ShoppingCart, User} from 'lucide-react';
import {ProductArt} from '@/components/illustrations/scenes';
import {cn, fmt} from '@/lib/hooks';
import type {SalesOrder} from '@/types';

export const orderDate = (iso: string) => new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'});
export const totalQty = (o: SalesOrder) => o.items.reduce((t, i) => t + i.qty, 0);

export const ProductThumb = ({tone, className}: {tone: string; className?: string}) => (
  <span className={cn('grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-surface-2', className)}>
    <ProductArt className="size-8" tone={tone} />
  </span>
);

/** "Order # FX-ORD-48291" summary strip (allocation + task pages). */
export function OrderSummaryCard({o, action}: {o: SalesOrder; action?: ReactNode}) {
  const stat = (icon: ReactNode, label: string, value: ReactNode, sub?: string) => (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-ink-2">{icon}</span>
      <span>
        <span className="block text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{label}</span>
        <span className="block font-bold">{value}</span>
        {sub ? <span className="block text-[0.78rem] text-ink-3">{sub}</span> : null}
      </span>
    </div>
  );
  return (
    <section className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-2xl border border-line bg-surface card-pad shadow-card">
      <div className="flex items-start gap-3">
        <span className="brand-gradient grid size-12 place-items-center rounded-xl text-white">
          <ShoppingCart size={22} />
        </span>
        <div>
          <p className="text-[1.15rem] font-semibold">Order # {o.id}</p>
          <span className={cn('mt-0.5 inline-block rounded-full px-2 py-0.5 text-[0.74rem] font-semibold', o.task ? 'bg-green-soft text-green' : 'bg-red-soft text-red')}>{o.task ? 'Task Assigned' : o.stage === 'New' ? 'New Order' : `${o.stage} Order`}</span>
          <p className="mt-1 text-[0.84rem] text-ink-2">Order Date: {orderDate(o.date)}</p>
        </div>
      </div>
      {stat(<User size={17} />, 'Customer', o.customer)}
      {stat(<MapPin size={17} />, 'Delivery PIN', o.pin, `${o.place}, ${o.state === 'Madhya Pradesh' ? 'MP' : 'UP'}`)}
      {stat(<Boxes size={17} />, 'Total Items', o.items.length)}
      {stat(<Layers size={17} />, 'Total Qty', <>{fmt(totalQty(o))} <span className="font-normal text-ink-2">Units</span></>)}
      <span className="ml-auto">{action}</span>
    </section>
  );
}

export const ViewOrderLink = ({href, children = 'View Order Details'}: {href: string; children?: ReactNode}) => (
  <Link href={href} className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-soft px-3.5 text-[0.88rem] font-semibold hover:brightness-95">
    {children} <ExternalLink size={15} />
  </Link>
);
