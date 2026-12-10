'use client';
import Link from 'next/link';
import type {ReactNode} from 'react';
import {ArrowRight, Check, Package} from 'lucide-react';
import {cn} from '@/lib/hooks';
import {toast} from '@/store';
import {FlowCrumbs} from './GateKit';

export type Tone = 'green' | 'orange' | 'red' | 'blue' | 'amber' | 'sky' | 'grey';
export const TONE: Record<Tone, string> = {
  green: 'bg-green-soft text-[#0f6b4f] dark:text-green',
  orange: 'bg-orange-soft text-[#b4430d] dark:text-orange',
  red: 'bg-red-soft text-red',
  blue: 'bg-blue-soft text-[#1d4ed8] dark:text-blue',
  amber: 'bg-amber-soft text-[#b45309] dark:text-amber',
  sky: 'bg-sky-soft text-[#0e7490] dark:text-sky',
  grey: 'bg-surface-2 text-ink-2',
};
const TINT: Record<Tone, string> = {
  green: 'bg-[#f2fbf7] dark:bg-green-soft/40',
  orange: 'bg-[#fff7f2] dark:bg-orange-soft/40',
  red: 'bg-[#fff4f3] dark:bg-red-soft/40',
  blue: 'bg-[#f3f7fd] dark:bg-blue-soft/40',
  amber: 'bg-[#fffaf0] dark:bg-amber-soft/40',
  sky: 'bg-[#f1fbfd] dark:bg-sky-soft/40',
  grey: 'bg-surface',
};

/** Small status pill: "✓ Scanned", "Ready for GRN", "Blocked". */
export const Chip = ({tone, children, check, dot, className}: {tone: Tone; children: ReactNode; check?: boolean; dot?: boolean; className?: string}) => (
  <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[0.74rem] font-semibold tracking-[0.02em] whitespace-nowrap', TONE[tone], className)}>
    {check ? <Check size={11} strokeWidth={3} /> : null}
    {dot ? <span className="size-1.5 rounded-full bg-current" /> : null}
    {children}
  </span>
);

/** White page header card with breadcrumb. */
export function PageCard({crumbs, title, subtitle, icon, right, children, className}: {crumbs: readonly {label: string; href?: string}[]; title: ReactNode; subtitle?: ReactNode; icon?: ReactNode; right?: ReactNode; children?: ReactNode; className?: string}) {
  return (
    <section className={cn('rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6', className)}>
      <div className="flex flex-wrap items-start gap-x-5 gap-y-4">
        <div className="min-w-0 flex-1 basis-[420px]">
          <FlowCrumbs items={crumbs} />
          <div className="mt-2.5 flex items-start gap-4">
            {icon ? <span className="mt-1 grid size-12 shrink-0 place-items-center rounded-xl bg-[linear-gradient(180deg,#ff9a4d,#ff6a1f)] text-white shadow-[0_8px_18px_-8px_#ff6a1f]">{icon}</span> : null}
            <div className="min-w-0">
              <h1 className="text-[clamp(1.6rem,2.8vw,2.15rem)] leading-tight font-bold tracking-tight">{title}</h1>
              {subtitle ? <p className="mt-1.5 max-w-[560px] text-[0.98rem] text-ink-2">{subtitle}</p> : null}
            </div>
          </div>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export const recvCrumbs = (...rest: string[]) => [{label: 'Inbound Operations', href: '/inbound/dashboard'}, {label: 'Receiving & QC', href: '/receiving/workspace'}, ...rest.map(label => ({label}))];
export const grnCrumbs = (...rest: string[]) => [{label: 'Inbound Operations', href: '/inbound/dashboard'}, {label: 'GRN & Consignments', href: '/inbound'}, ...rest.map(label => ({label}))];

/** ASN ✓ · Gate ✓ · Receiving & QC · GRN · QR · Put-away */
const STAGE_HREF = ['/gate/asn', '/gate', '/receiving/workspace', '/inbound/grn', '/qr-label', '/put-away'];
export function StagePills({labels, current, className}: {labels: readonly string[]; current: number; className?: string}) {
  return (
    <nav aria-label="Inbound stages" className={cn('flex max-w-[480px] flex-wrap gap-1.5', className)}>
      {labels.map((l, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <Link
            key={l}
            href={STAGE_HREF[i] ?? '/inbound'}
            aria-current={on ? 'step' : undefined}
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded-full border px-3 text-[0.8rem] font-semibold whitespace-nowrap transition',
              done ? 'border-green/15 bg-green-soft text-[#0f6b4f] dark:text-green' : on ? 'border-transparent bg-[linear-gradient(180deg,#ff6a2a,#ef4a0c)] text-white shadow-[0_6px_14px_-8px_#ef4a0c]' : 'border-line bg-surface text-ink-2 hover:text-ink',
            )}>
            {done ? <Check size={12} strokeWidth={3} /> : null}
            {l}
          </Link>
        );
      })}
    </nav>
  );
}

/** Bordered tab buttons (orange fill or orange outline when active). */
export function BoxTabs<K extends string>({tabs, value, onChange, outline, className}: {tabs: readonly {id: K; label: string}[]; value: K; onChange: (k: K) => void; outline?: boolean; className?: string}) {
  return (
    <div role="tablist" className={cn('no-scrollbar flex gap-1.5 overflow-x-auto', className)}>
      {tabs.map(t => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={cn(
              'h-8 shrink-0 rounded-sm border px-3 text-[0.82rem] font-semibold transition',
              on ? (outline ? 'border-[#ea580c] bg-orange-soft text-[#b4430d] ring-1 ring-[#ea580c] dark:text-orange' : 'border-[#ef4a0c] bg-[#ef4a0c] text-white') : 'border-line bg-surface-2 text-ink-2 hover:text-ink',
            )}>
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** Text tabs with an orange underline. */
export function LineTabs<K extends string>({tabs, value, onChange, className}: {tabs: readonly {id: K; label: string; href?: string}[]; value: K; onChange?: (k: K) => void; className?: string}) {
  const cls = (on: boolean) => cn('relative shrink-0 pb-2 text-[0.9rem] font-semibold transition', on ? 'text-[#c2410c] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-[#ea580c] dark:text-orange' : 'text-ink-2 hover:text-ink');
  return (
    <div role="tablist" className={cn('no-scrollbar flex gap-5 overflow-x-auto border-b border-line', className)}>
      {tabs.map(t =>
        t.href && t.id !== value ? (
          <Link key={t.id} href={t.href} className={cls(false)}>
            {t.label}
          </Link>
        ) : (
          <button key={t.id} role="tab" aria-selected={t.id === value} onClick={() => onChange?.(t.id)} className={cls(t.id === value)}>
            {t.label}
          </button>
        ),
      )}
    </div>
  );
}

/** KPI tile: icon circle, small label, big value. */
export function Kpi({icon, label, value, tone = 'grey', tint, sub, className, stacked}: {icon: ReactNode; label: string; value: ReactNode; tone?: Tone; tint?: boolean; sub?: ReactNode; className?: string; stacked?: boolean}) {
  return (
    <div className={cn('flex min-w-0 items-center gap-3 rounded-[18px] border border-line p-4 shadow-card', tint ? TINT[tone] : 'bg-surface', className)}>
      <span className={cn('grid size-11 shrink-0 place-items-center rounded-full', TONE[tone])}>{icon}</span>
      <div className={cn('min-w-0', stacked && 'flex flex-col-reverse')}>
        <p className="text-[0.74rem] leading-tight font-semibold tracking-[0.05em] text-ink-2">{label}</p>
        <p className="text-[1.45rem] leading-tight font-bold tracking-tight">{value}</p>
        {sub}
      </div>
    </div>
  );
}

/** Blank product thumbnail tile (Figma placeholder). */
export const Thumb = ({className}: {className?: string}) => (
  <span aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink-3', className)}>
    <Package size={14} />
  </span>
);

/** Plain white section card. */
export function Box({title, right, children, className}: {title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('min-w-0 rounded-[20px] border border-line bg-surface p-4 shadow-card sm:p-5', className)}>
      {title ? (
        <div className="mb-3.5 flex flex-wrap items-center gap-3">
          <h2 className="min-w-0 flex-1 text-[1.12rem] font-semibold tracking-tight">{title}</h2>
          {right}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Thin bordered table shell used across receiving / GRN screens. */
export function GridTable({head, children, min = 640, className}: {head: readonly ReactNode[]; children: ReactNode; min?: number; className?: string}) {
  return (
    <div className={cn('thin-scroll overflow-x-auto rounded-xl border border-line', className)}>
      <table className="w-full text-left text-[0.86rem]" style={{minWidth: min}}>
        <thead className="bg-[#fbf6f2] text-[0.8rem] font-semibold text-ink-2 dark:bg-surface-2">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-3 py-3 font-semibold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

/** "Step 1: Ready → Step 2: Review → Step 3: Issue" strip. */
export function StepStrip({icon, title, body, steps, active = 0}: {icon: ReactNode; title: string; body: ReactNode; steps: readonly string[]; active?: number}) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-blue-soft/60 p-4">
      <span className="grid size-10 place-items-center rounded-xl bg-surface text-brand shadow-card">{icon}</span>
      <div className="min-w-[220px] flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-[0.84rem] text-ink-2">{body}</p>
      </div>
      <ol className="flex flex-wrap items-center gap-2 text-[0.8rem]">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className={cn('min-w-[110px] rounded-md px-3 py-1.5 font-medium', i === active ? 'bg-surface font-semibold text-ink shadow-card' : 'bg-blue-soft text-ink-2')}>{s}</span>
            {i < steps.length - 1 ? <ArrowRight size={14} className="text-ink-3" /> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Orange primary / outlined secondary buttons in the Figma style. */
export const primaryBtn = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-sm bg-[linear-gradient(180deg,#ff5a1f,#ea3e0a)] px-5 text-[0.9rem] font-semibold text-white shadow-[0_8px_18px_-10px_#ea3e0a] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50';
export const ghostBtn = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-sm border border-line bg-surface px-5 text-[0.9rem] font-semibold text-ink transition hover:border-line-strong hover:text-brand';
export const outlineBtn = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-sm border border-[#fdba8c] bg-surface px-5 text-[0.9rem] font-semibold text-[#b4430d] transition hover:bg-orange-soft dark:text-orange';
export const dangerBtn = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-sm border border-[#f3a6a6] bg-surface px-5 text-[0.9rem] font-semibold text-[#b42318] transition hover:bg-red-soft';

export function downloadCsv(name: string, head: readonly string[], rows: readonly (readonly (string | number)[])[]) {
  const csv = [head, ...rows].map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
  Object.assign(document.createElement('a'), {href: url, download: name}).click();
  URL.revokeObjectURL(url);
  toast.success('Export ready', `${rows.length} rows`);
}

export const kg = (n: number) => `${n.toLocaleString('en-IN')} kg`;
export const signed = (n: number, unit = '') => (n === 0 ? `0${unit}` : `${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString('en-IN')}${unit}`);

/** Figma "Related actions" strip: soft orange shortcuts to the exception flows of a screen. */
export function RelatedActions({actions, className}: {actions: readonly {label: string; href?: string; onClick?: () => void}[]; className?: string}) {
  const cls = 'inline-flex h-11 items-center gap-1.5 rounded-lg border border-orange/30 bg-orange-soft px-4 text-[0.95rem] font-semibold text-orange transition hover:brightness-95';
  return (
    <div className={className}>
      <p className="text-[0.92rem] font-medium text-ink-2">Related actions</p>
      <div className="mt-2 flex flex-wrap gap-3">
        {actions.map(a =>
          a.href ? (
            <Link key={a.label} href={a.href} className={cls}>
              {a.label} <ArrowRight size={15} />
            </Link>
          ) : (
            <button key={a.label} type="button" onClick={a.onClick} className={cls}>
              {a.label} <ArrowRight size={15} />
            </button>
          ),
        )}
      </div>
    </div>
  );
}
