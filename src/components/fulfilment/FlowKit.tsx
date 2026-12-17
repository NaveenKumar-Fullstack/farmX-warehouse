'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, Check, LayoutGrid} from 'lucide-react';
import {orangeBtn, Tag} from '@/components/refill/RefillKit';
import {label} from '@/components/dashboard/useDash';
import {cn} from '@/lib/hooks';
import type {ShipmentStatus} from '@/repositories/fulfilment-flow.types';
import type {StatusTone} from '@/types';

/** The 12 guided Order Fulfilment screens, in Figma order (05 / 1 … 05 / 12). */
export const FLOW = [
  {slug: 'new', label: 'New Orders', code: 'W3.01-W3.03'},
  {slug: 'allocation', label: 'Warehouse Allocation', code: 'W3.04, W3.12'},
  {slug: 'fefo', label: 'Stock & FEFO Allocation', code: 'W3.05, W3.13'},
  {slug: 'tasks', label: 'Assign Tasks', code: 'W3.06'},
  {slug: 'processing', label: 'Processing Orders', code: 'W3.07'},
  {slug: 'dispatched', label: 'Dispatched Orders', code: 'W3.08'},
  {slug: 'delivered', label: 'Delivered / Fulfilled', code: 'W3.09-W3.10'},
  {slug: 'exceptions', label: 'Order Exceptions', code: 'W3.11'},
  {slug: 'split', label: 'Split / Partial Orders', code: 'W3.14'},
  {slug: 'holds', label: 'Order Holds', code: 'W3.15'},
  {slug: 'compliance', label: 'Compliance & Payments', code: 'W3.16, W3.18'},
  {slug: 'bulk', label: 'Scheduled / Bulk Orders', code: 'W3.17, W3.19'},
] as const;
export type FlowSlug = (typeof FLOW)[number]['slug'];
/** `order` = orderId (allocation, split, holds); FEFO and tasks take `?shipment=`. */
export const flowHref = (slug: FlowSlug, order?: string) => `/fulfilment/${slug}${order ? `?order=${encodeURIComponent(order)}` : ''}`;
export const shipmentHref = (slug: 'fefo' | 'tasks', shipment: string) => `/fulfilment/${slug}?shipment=${encodeURIComponent(shipment)}`;

const PREV_OUT = {label: 'Expected PO Deliveries', href: '/in-stock/restock/expected'};
const NEXT_OUT = {label: 'Picking Queue', href: '/pick-pack'};

/** Header (crumbs, title, workflow code, page actions, Screen Flow) + optional section title, page body and the prev/next footer. */
export function FlowPage({slug, section, sectionSub, sectionSmall, hero, actions, children}: {slug: FlowSlug; section?: string; sectionSub?: string; sectionSmall?: boolean; hero?: ReactNode; actions?: ReactNode; children: ReactNode}) {
  const i = FLOW.findIndex(f => f.slug === slug);
  const me = FLOW[i]!;
  const prev = i > 0 ? {label: FLOW[i - 1]!.label, href: flowHref(FLOW[i - 1]!.slug)} : PREV_OUT;
  const next = i < FLOW.length - 1 ? {label: FLOW[i + 1]!.label, href: flowHref(FLOW[i + 1]!.slug)} : NEXT_OUT;
  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-[0.7rem] text-ink-3">
        <span>FarmX / Warehouse Manager /</span>
        <Link href="/fulfilment" className="font-semibold text-brand">
          Order Fulfilment
        </Link>
        <span className="ml-4">/ {me.label}</span>
        <span className="ml-auto">{me.code}</span>
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.6rem,2.6vw,2rem)] leading-tight font-bold tracking-tight">{me.label}</h1>
          <p className="mt-1 text-[0.8rem] text-ink-2">Order Fulfilment · {me.code}</p>
        </div>
        {actions}
        <Link href="/fulfilment" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[0.76rem] font-semibold shadow-card hover:border-brand">
          Screen Flow <LayoutGrid size={12} />
        </Link>
      </div>
      {hero}
      {section ? (
        <div>
          <h2 className="text-[1.4rem] font-bold tracking-tight">{section}</h2>
          {sectionSub ? <p className={cn('mt-2 text-ink-2', sectionSmall ? 'text-[0.66rem]' : 'text-[0.84rem]')}>{sectionSub}</p> : null}
        </div>
      ) : null}
      {children}
      <div className="flex flex-wrap items-center gap-4 rounded-[20px] border border-line bg-surface p-4 shadow-card">
        <Link href={prev.href} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-6 text-[0.84rem] font-semibold shadow-card hover:border-brand">
          <ArrowLeft size={14} /> Previous: {prev.label}
        </Link>
        <div className="min-w-[120px] flex-1 text-center">
          <p className="text-[0.9rem] font-bold">05 / {i + 1}</p>
          <p className="text-[0.7rem] text-ink-3">{me.code} · Order Fulfilment</p>
        </div>
        <Link href={next.href} className={cn(orangeBtn, 'px-6')}>
          Next: {next.label} <ArrowRight size={14} />
        </Link>
      </div>
    </div>
  );
}

/** White card with a bold title row (Figma "ERP orders", "Assigned orders"). */
export function FlowCard({title, action, children, className}: {title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('rounded-[20px] border border-line bg-surface p-4 shadow-card', className)}>
      {title ? (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h3 className="flex-1 text-[0.95rem] font-bold">{title}</h3>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Numbered step strip with orange arrows; `done` steps are green (default: the first). */
export function StepStrip({steps, done = 1}: {steps: readonly string[]; done?: number}) {
  return (
    <ol className="flex flex-col gap-2 md:flex-row md:items-center">
      {steps.map((s, i) => (
        <li key={s} className="contents">
          {i ? <ArrowRight size={13} className="mx-auto shrink-0 rotate-90 text-brand md:mx-0 md:rotate-0" /> : null}
          <div className="flex-1 rounded-xl border border-line bg-surface px-3 py-3 text-center shadow-card">
            <span className={cn('mx-auto grid size-6 place-items-center rounded-full text-[0.74rem] font-bold', i < done ? 'bg-green-soft text-green' : 'bg-orange-soft text-brand')}>{i < done ? <Check size={12} strokeWidth={3} /> : i + 1}</span>
            <p className="mt-1.5 text-[0.74rem] font-semibold">{s}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const SHIP_TONE: Partial<Record<ShipmentStatus, StatusTone>> = {
  PENDING_RELEASE: 'grey',
  RELEASED: 'orange',
  ALLOCATED: 'blue',
  ASSIGNED: 'blue',
  PICKING: 'orange',
  PACKING: 'purple',
  QC: 'purple',
  READY_TO_DISPATCH: 'green',
  DISPATCHED: 'sky',
  OUT_FOR_DELIVERY: 'sky',
  DELIVERED: 'green',
  FULFILLED: 'green',
  DELIVERY_FAILED: 'red',
  RETURNED_TO_WAREHOUSE: 'amber',
  CANCELLED: 'grey',
};
/** Shipment status chip. */
export const StageTag = ({stage}: {stage: ShipmentStatus | string}) => <Tag tone={SHIP_TONE[stage as ShipmentStatus] ?? 'grey'}>{stage === 'READY_TO_DISPATCH' ? 'Dispatch ready' : label(stage)}</Tag>;
export const PrepaidTag = ({paid = true}: {paid?: boolean}) =>
  paid ? (
    <span className="inline-flex items-center gap-1 rounded-md bg-green-soft px-2 py-1 text-[0.74rem] leading-none font-semibold text-[#128a5c] dark:text-green">
      Prepaid <Check size={11} strokeWidth={3} />
    </span>
  ) : (
    <Tag tone="amber">Awaiting payment</Tag>
  );

/** Two-row pill bar linking all 12 guided screens. */
export function FlowTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Order fulfilment screens" className="flex flex-wrap gap-x-1 gap-y-1 rounded-2xl border border-line bg-surface p-1.5 shadow-card">
      {FLOW.map(f => {
        const on = path === `/fulfilment/${f.slug}`;
        return (
          <Link key={f.slug} href={flowHref(f.slug)} aria-current={on ? 'page' : undefined} className={cn('rounded-xl px-4 py-2.5 text-[0.78rem] font-semibold transition', on ? 'bg-surface text-brand shadow-[0_2px_12px_-3px_rgba(0,0,0,.22)]' : 'text-ink-2 hover:text-ink')}>
            {f.label}
          </Link>
        );
      })}
    </nav>
  );
}
