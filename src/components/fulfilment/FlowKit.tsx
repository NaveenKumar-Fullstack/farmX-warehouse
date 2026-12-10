'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, Check, LayoutGrid, X} from 'lucide-react';
import {MiniSelect, orangeBtn, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {Modal} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';
import type {FlowOrder, FlowStage} from '@/mocks/fulfilment-flow.mock';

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
export const flowHref = (slug: FlowSlug, order?: string) => `/fulfilment/${slug}${order ? `?order=${encodeURIComponent(order)}` : ''}`;

const PREV_OUT = {label: 'Expected PO Deliveries', href: '/in-stock/restock/expected'};
const NEXT_OUT = {label: 'Picking Queue', href: '/pick-pack'};

/** Header (crumbs, title, workflow code, Today, Screen Flow) + optional section title, page body and the prev/next footer. */
export function FlowPage({slug, section, sectionSub, sectionSmall, hero, children}: {slug: FlowSlug; section?: string; sectionSub?: string; sectionSmall?: boolean; hero?: ReactNode; children: ReactNode}) {
  const i = FLOW.findIndex(f => f.slug === slug);
  const me = FLOW[i]!;
  const prev = i > 0 ? {label: FLOW[i - 1]!.label, href: flowHref(FLOW[i - 1]!.slug)} : PREV_OUT;
  const next = i < FLOW.length - 1 ? {label: FLOW[i + 1]!.label, href: flowHref(FLOW[i + 1]!.slug)} : NEXT_OUT;
  const [range, setRange] = useState('Today');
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
          <p className="mt-1 text-[0.8rem] text-ink-2">Order Fulfilment · {me.code} · Client-aligned operational workflow</p>
        </div>
        <MiniSelect label="Date range" value={range} options={['Today', 'This week', 'This month']} onChange={setRange} className="w-[114px]" />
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
      <div className="flex flex-wrap justify-between gap-2 text-[0.66rem] text-ink-3">
        <span>FarmX Warehouse · 1280px source design · UX prototype / fictional sample data</span>
        <span>Vendor ASN · ERP prepaid · auto FEFO · Super Admin stock adjustments</span>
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

/** Numbered 5-step strip with orange arrows; the first step is green. */
export function StepStrip({steps}: {steps: readonly string[]}) {
  return (
    <ol className="flex flex-col gap-2 md:flex-row md:items-center">
      {steps.map((s, i) => (
        <li key={s} className="contents">
          {i ? <ArrowRight size={13} className="mx-auto shrink-0 rotate-90 text-brand md:mx-0 md:rotate-0" /> : null}
          <div className="flex-1 rounded-xl border border-line bg-surface px-3 py-3 text-center shadow-card">
            <span className={cn('mx-auto grid size-6 place-items-center rounded-full text-[0.74rem] font-bold', i === 0 ? 'bg-green-soft text-green' : 'bg-orange-soft text-brand')}>{i + 1}</span>
            <p className="mt-1.5 text-[0.74rem] font-semibold">{s}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const STAGE_TONE = {Picking: 'orange', Packing: 'blue', Allocated: 'blue', 'Dispatch ready': 'green'} as const;
export const StageTag = ({stage}: {stage: FlowStage}) => <Tag tone={STAGE_TONE[stage]}>{stage}</Tag>;
export const PrepaidTag = () => (
  <span className="inline-flex items-center gap-1 rounded-md bg-green-soft px-2 py-1 text-[0.74rem] leading-none font-semibold text-[#128a5c] dark:text-green">
    Prepaid <Check size={11} strokeWidth={3} />
  </span>
);

/** ERP order / status register table used by New, Dispatched, Delivered and Bulk screens. */
export function OrderRegister({orders, onOpen}: {orders: FlowOrder[]; onOpen: (o: FlowOrder) => void}) {
  return (
    <RTable head={['ERP Order', 'Customer / PIN', 'Payment', 'Allocated warehouse', 'Stage', 'Action']}>
      {orders.map(o => (
        <tr key={o.id}>
          <RTd>
            <p className="font-bold">{o.id}</p>
            <p className="text-[0.72rem] text-ink-3">{o.tag}</p>
          </RTd>
          <RTd>
            <p>{o.customer}</p>
            <p className="text-[0.72rem] text-ink-3">{o.pin}</p>
          </RTd>
          <RTd>
            <PrepaidTag />
          </RTd>
          <RTd>{o.warehouse}</RTd>
          <RTd>
            <StageTag stage={o.stage} />
          </RTd>
          <RTd>
            <SmallBtn arrow onClick={() => onOpen(o)}>
              Open order
            </SmallBtn>
          </RTd>
        </tr>
      ))}
    </RTable>
  );
}

/** "FarmX · Guided Process" review dialog (Figma Order Exception modal). */
export function GuidedModal({open, title, rows, onClose, onConfirm, busy, note}: {open: boolean; title: string; rows: [string, ReactNode][]; onClose: () => void; onConfirm: () => void; busy?: boolean; note?: string}) {
  return (
    <Modal open={open} onClose={onClose} label={title} className="max-w-[870px]">
      <div className="bg-[#f7f7f8] p-6 sm:p-7 dark:bg-surface">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[0.72rem] font-bold text-brand">FarmX · Guided Process</p>
            <h2 className="text-[1.4rem] leading-tight font-semibold tracking-tight">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-[0.78rem] font-semibold shadow-card hover:border-brand">
            <X size={14} /> Close
          </button>
        </div>
        <div className="mt-4 rounded-2xl bg-surface p-5 shadow-card">
          <h3 className="text-[0.98rem] font-semibold">Review {title} before submitting</h3>
          <dl className="mt-1">
            {rows.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 border-b border-line py-2.5 text-[0.88rem] last:border-0">
                <dt>{k}</dt>
                <dd className="text-right font-bold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 rounded-r-lg border-l-[3px] border-brand bg-[#fff6ee] px-4 py-2.5 text-[0.76rem] text-[#9a4a12] dark:bg-muted dark:text-orange">
            {note ?? 'This is a front-end demonstration. No backend record or approval is created. Vendor/Super Admin authority requirements remain enforced as design guidance.'}
          </p>
        </div>
        <div className="mt-5 flex items-center justify-between gap-3">
          <button type="button" onClick={onClose} className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3.5 text-[0.8rem] font-semibold shadow-card hover:border-brand">
            <ArrowLeft size={13} /> Back
          </button>
          <button type="button" disabled={busy} onClick={onConfirm} className={cn(orangeBtn, 'h-9 px-6 text-[0.8rem]')}>
            {busy ? 'Confirming…' : 'Confirm in Prototype'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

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
