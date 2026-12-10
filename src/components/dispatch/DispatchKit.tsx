'use client';
import Link from 'next/link';
import type {ReactNode} from 'react';
import {Calendar, Check, FileText, Home, MapPin, Package, Scale} from 'lucide-react';
import {cn} from '@/lib/hooks';

/**
 * Shared pieces of the Figma "Dispatch & Delivery" (07.xx / W11.xx) screens.
 * Cards, tags, buttons, KV rows and checkboxes come from '@/components/pickpack/PickKit' (PCard, PTag, PBtn/pbtn, PKV, PCheck, Thumb).
 */

export const DR = {
  dashboard: '/dispatch',
  ready: '/dispatch/ready',
  assign: '/dispatch/assign',
  logistics: '/dispatch/logistics',
  schedule: '/dispatch/schedule',
  route: '/dispatch/route',
  documents: '/dispatch/documents',
  invoice: '/dispatch/invoice',
  scanOut: '/dispatch/scan-out',
  gatePass: '/dispatch/gate-pass',
  tracking: '/dispatch/tracking',
  pod: '/dispatch/pod',
  failed: '/dispatch/failed',
} as const;

export type Crumb = {label: string; href?: string};

/** Breadcrumb ("⌂ › 07 Dispatch & Delivery › 07.10 Route Optimization"), optional orange icon, title, subtitle and a right-hand slot. */
export function DHeader({crumbs, title, subtitle, icon, right, home = true}: {crumbs: Crumb[]; title: ReactNode; subtitle?: ReactNode; icon?: ReactNode; right?: ReactNode; home?: boolean}) {
  return (
    <div className="flex flex-wrap items-start gap-4">
      <div className="min-w-0 flex-1 space-y-1.5">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[0.8rem] text-ink-2">
          {home ? (
            <Link href="/dashboard" aria-label="Home" className="hover:text-brand">
              <Home size={14} />
            </Link>
          ) : null}
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return (
              <span key={c.label} className="inline-flex items-center gap-1.5">
                {home || i ? <span className="text-ink-3">›</span> : null}
                {c.href && !last ? (
                  <Link href={c.href} className="hover:text-brand">
                    {c.label}
                  </Link>
                ) : (
                  <span className={last ? 'font-semibold text-ink' : undefined}>{c.label}</span>
                )}
              </span>
            );
          })}
        </nav>
        <h1 className="flex items-center gap-2.5 text-[clamp(1.5rem,2.4vw,1.85rem)] leading-tight font-bold tracking-tight">
          {icon ? <span className="text-brand">{icon}</span> : null}
          {title}
        </h1>
        {subtitle ? <p className="text-[0.9rem] text-ink-2">{subtitle}</p> : null}
      </div>
      {right}
    </div>
  );
}

/** 6-step dispatch flow: Dispatch Planning → Documents → Logistics Assignment → Route Optimization → Tracking → Proof of Delivery. */
const FLOW = [
  {label: 'Dispatch Planning', href: DR.ready},
  {label: 'Documents', href: DR.documents},
  {label: 'Logistics Assignment', href: DR.logistics},
  {label: 'Route Optimization', href: DR.route},
  {label: 'Tracking', href: DR.tracking},
  {label: 'Proof of Delivery', href: DR.pod},
];
/** `active` = index (0-5) shown as the orange current step; earlier steps are green ticks. Figma shows all but the last as done, so pass 5 to match. */
export function FlowStepper({active = 5}: {active?: number}) {
  return (
    <ol className="flex items-start">
      {FLOW.map((s, i) => (
        <li key={s.label} className="flex items-start">
          {i ? <span className={cn('mt-3 h-0.5 w-6 lg:w-9', i <= active ? 'bg-brand' : 'bg-line-strong')} /> : null}
          <Link href={s.href} className="flex w-[76px] flex-col items-center text-center">
            <span className={cn('grid size-6 place-items-center rounded-full', i < active ? 'bg-green text-white' : i === active ? 'border-2 border-brand bg-surface text-brand' : 'border-2 border-line-strong bg-surface')}>
              {i < active ? <Check size={13} strokeWidth={3} /> : i === active ? <FileText size={11} /> : null}
            </span>
            <span className={cn('mt-1 text-[0.72rem] leading-tight', i === active ? 'font-semibold text-brand' : 'text-ink')}>{s.label}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Dispatch batch header card: "Dispatch Batch DIS-2026-1187", title, optional status chip / extra line, and stat tiles. */
export const BATCH = {id: 'DIS-2026-1187', title: 'Broiler Feed – AP East Circle', orders: 18, packages: '1,245 bags', weight: '56.20 MT', destinations: '6 locations', target: '29 Nov 2026'};
export type Stat = {label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode};
export const DEFAULT_STATS: Stat[] = [
  {label: 'Orders', value: BATCH.orders, icon: <FileText size={16} />},
  {label: 'Total Packages', value: BATCH.packages, icon: <Package size={16} />},
  {label: 'Total Weight', value: BATCH.weight, icon: <Scale size={16} />},
  {label: 'Destinations', value: BATCH.destinations, icon: <MapPin size={16} />},
  {label: 'Target Delivery', value: BATCH.target, icon: <Calendar size={16} />},
];
export function BatchCard({chip, badge, line, stats = DEFAULT_STATS, title = BATCH.title, id = BATCH.id, tileCls}: {chip?: ReactNode; badge?: ReactNode; line?: ReactNode; stats?: Stat[]; title?: ReactNode; id?: string; tileCls?: string}) {
  return (
    <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[0.86rem] text-ink-2">
            <Package size={15} /> Dispatch Batch <span className="rounded-md bg-orange-soft px-2 py-0.5 text-[0.78rem] font-bold text-brand">{id}</span>
          </p>
          <h2 className="mt-1.5 text-[1.2rem] font-bold">{title}</h2>
          {line ? <div className="mt-1 text-[0.84rem] text-ink-2">{line}</div> : null}
          {chip ? <div className="mt-2">{chip}</div> : null}
        </div>
        {badge}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {stats.map(s => (
          <div key={s.label} className={cn('flex min-w-[118px] items-center gap-3 rounded-xl border border-line bg-muted/40 px-3 py-2.5', tileCls)}>
            {s.icon ? <span className="grid size-8 place-items-center rounded-lg border border-line bg-surface text-ink-2">{s.icon}</span> : null}
            <div>
              <p className="text-[0.72rem] text-ink-2">{s.label}</p>
              <p className="text-[0.95rem] font-bold">{s.value}</p>
              {s.sub ? <p className="text-[0.66rem] text-ink-3">{s.sub}</p> : null}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Orange-dot chip ("● Scan-out Pending", "✓ Partner Assigned"). */
export const DotChip = ({children, tone = 'orange', check}: {children: ReactNode; tone?: 'orange' | 'green' | 'red'; check?: boolean}) => (
  <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.76rem] font-semibold', tone === 'green' ? 'border-green/30 bg-green-soft text-[#128a5c]' : tone === 'red' ? 'border-red/30 bg-red-soft text-red' : 'border-brand/30 bg-orange-soft text-brand')}>
    {check ? <Check size={11} strokeWidth={3} className="rounded-full bg-brand p-px text-white" /> : <span className="size-1.5 rounded-full bg-current" />}
    {children}
  </span>
);
