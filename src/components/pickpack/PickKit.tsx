'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {Check, ChevronDown, Home} from 'lucide-react';
import {cn} from '@/lib/hooks';
import type {StatusTone} from '@/types';

/**
 * Shared building blocks for the Figma "Picking & Packing" screens (06.xx):
 * breadcrumb header, picking sub-tabs, packing 3-step stepper, cards, tags and buttons.
 */

export const PP = {
  overview: '/pick-pack',
  queue: '/pick-pack/queue',
  bin: '/pick-pack/location',
  scan: '/pick-pack/scan',
  verify: '/pick-pack/verify',
  weight: '/pick-pack/weight',
  review: '/pick-pack/review',
  exceptions: '/pick-pack/exceptions',
  packing: '/pick-pack/packing',
  station: '/pick-pack/station',
  qc: '/pick-pack/qc',
  handover: '/pick-pack/dispatch',
} as const;

/** "⌂ > Picking & Packing > {crumb}" + title + subtitle, with an optional right-hand slot (defaults to a "Today" select). */
export function PickHeader({crumb, title, subtitle, right, noToday}: {crumb: string; title: string; subtitle: string; right?: ReactNode; noToday?: boolean}) {
  const [range, setRange] = useState('Today');
  return (
    <div className="space-y-3">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[0.84rem] text-ink-2">
        <Link href="/dashboard" aria-label="Home" className="hover:text-brand">
          <Home size={15} />
        </Link>
        <span>&gt;</span>
        <Link href={PP.overview} className="font-medium hover:text-brand">
          Picking &amp; Packing
        </Link>
        <span>&gt;</span>
        <span className="font-medium text-brand">{crumb}</span>
      </nav>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.55rem,2.5vw,1.95rem)] leading-tight font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-[0.92rem] text-ink-2">{subtitle}</p>
        </div>
        {right}
        {noToday ? null : <PickSelect label="Date range" value={range} options={['Today', 'Yesterday', 'This week']} onChange={setRange} className="w-[116px]" />}
      </div>
    </div>
  );
}

/** Native select with chevron, Figma "Today ▾" style. */
export function PickSelect({value, options, onChange, label, className}: {value: string; options: readonly string[]; onChange: (v: string) => void; label: string; className?: string}) {
  return (
    <span className={cn('relative inline-flex', className)}>
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="h-11 w-full appearance-none rounded-xl border border-line bg-surface pr-9 pl-3.5 text-[0.88rem] shadow-card outline-none focus:border-brand">
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

/** Picking sub-tabs: Picking Queue · Scan & Verify · weigh checking · Picking Review · Exceptions. */
const PICK_TABS = [
  {label: 'Picking Queue', href: PP.queue, also: [PP.bin]},
  {label: 'Scan & Verify', href: PP.scan, also: [PP.verify]},
  {label: 'weigh checking', href: PP.weight, also: []},
  {label: 'Picking Review', href: PP.review, also: []},
  {label: 'Exceptions', href: PP.exceptions, also: []},
] as const;
export function PickTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Picking steps" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
      {PICK_TABS.map(t => {
        const on = path === t.href || (t.also as readonly string[]).includes(path);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={cn('shrink-0 rounded-xl px-5 py-2.5 text-[0.84rem] font-medium transition', on ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink-2 hover:text-ink')}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Packing stepper: Packing Completed → Packing QC & Seal Verification → Ready for Dispatch. `step` is the active (1-based) step; earlier steps show a tick. */
export function PackStepper({step}: {step: 1 | 2 | 3}) {
  const steps = [
    {label: 'Packing Completed', href: PP.station},
    {label: 'Packing QC & Seal Verification', href: PP.qc},
    {label: 'Ready for Dispatch', href: PP.handover},
  ];
  return (
    <nav aria-label="Packing progress" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-[20px] border border-line bg-surface px-5 py-5 shadow-card">
      {steps.map((s, i) => {
        const n = i + 1;
        const done = n < step || (step === 3 && n === 3 ? false : n < step);
        const active = n === step;
        const lit = n <= step;
        return (
          <span key={s.label} className="flex items-center gap-4">
            {i ? <span className={cn('hidden h-px w-14 sm:block', lit ? 'bg-brand' : 'bg-line-strong')} /> : null}
            <Link href={s.href} className="flex items-center gap-2.5">
              <span className={cn('grid size-7 place-items-center rounded-full text-[0.8rem] font-bold', done ? 'bg-orange-soft text-brand ring-1 ring-brand/40' : active ? (step === 2 ? 'bg-brand text-white' : 'bg-orange-soft text-brand ring-1 ring-brand/40') : 'bg-muted text-ink-2')}>{done ? <Check size={14} strokeWidth={3} /> : n}</span>
              <span className={cn('text-[0.98rem] font-semibold', lit ? 'text-brand' : 'text-ink-2 font-normal')}>{s.label}</span>
            </Link>
          </span>
        );
      })}
    </nav>
  );
}

/** White rounded card with an optional title row (icon + title + note + right action). */
export function PCard({title, icon, note, action, children, className, sub}: {title?: ReactNode; icon?: ReactNode; note?: ReactNode; sub?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string}) {
  return (
    <section className={cn('min-w-0 rounded-[20px] border border-line bg-surface p-5 shadow-card', className)}>
      {title ? (
        <div className="mb-4 flex flex-wrap items-start gap-2">
          {icon ? <span className="mt-0.5 text-brand">{icon}</span> : null}
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.02rem] font-bold tracking-tight">
              {title} {note ? <span className="text-[0.84rem] font-normal text-ink-2">{note}</span> : null}
            </h2>
            {sub ? <p className="mt-0.5 text-[0.84rem] text-ink-2">{sub}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

const TAG: Record<StatusTone, string> = {
  green: 'bg-green-soft text-[#128a5c] dark:text-green border-green/25',
  orange: 'bg-orange-soft text-[#e2551b] dark:text-orange border-brand/25',
  amber: 'bg-[#fff6e0] text-[#b4570d] dark:bg-amber-soft dark:text-amber border-[#f6c56b]/50',
  red: 'bg-red-soft text-red border-red/25',
  blue: 'bg-blue-soft text-[#2f5bd3] dark:text-blue border-blue/25',
  sky: 'bg-sky-soft text-sky border-sky/25',
  purple: 'bg-purple-soft text-purple border-purple/25',
  grey: 'bg-muted text-ink-2 border-line',
};
/** Soft rounded status tag; `check` prefixes a ✓. */
export function PTag({tone = 'grey', children, check, className}: {tone?: StatusTone; children: ReactNode; check?: boolean; className?: string}) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[0.74rem] leading-none font-semibold whitespace-nowrap', TAG[tone], className)}>
      {check ? <Check size={11} strokeWidth={3} /> : null}
      {children}
    </span>
  );
}

type V = 'orange' | 'white' | 'outline-orange' | 'outline-red';
const BTN: Record<V, string> = {
  orange: 'bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)] text-white shadow-[0_10px_22px_-10px_#ff5a14] hover:brightness-105',
  white: 'border border-line bg-surface text-ink shadow-card hover:border-brand',
  'outline-orange': 'border border-brand/60 bg-surface text-brand hover:bg-orange-soft',
  'outline-red': 'border border-red/50 bg-surface text-red hover:bg-red-soft',
};
export const pbtn = (v: V = 'white', className?: string) => cn('inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-[0.9rem] font-semibold whitespace-nowrap transition disabled:opacity-50', BTN[v], className);
export function PBtn({variant = 'white', className, children, href, onClick, disabled}: {variant?: V; className?: string; children: ReactNode; href?: string; onClick?: () => void; disabled?: boolean}) {
  return href ? (
    <Link href={href} className={pbtn(variant, className)}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} disabled={disabled} className={pbtn(variant, className)}>
      {children}
    </button>
  );
}

/** Label / value row (right-aligned bold value) used in summary cards. */
export const PKV = ({k, v, className}: {k: ReactNode; v: ReactNode; className?: string}) => (
  <div className={cn('flex items-start justify-between gap-4 py-2 text-[0.88rem]', className)}>
    <span className="text-ink-2">{k}</span>
    <span className="text-right font-semibold">{v}</span>
  </div>
);

/** Product thumbnail tile (emoji stands in for the Figma product photo). */
export const Thumb = ({emoji, size = 'md'}: {emoji: string; size?: 'sm' | 'md' | 'lg'}) => (
  <span className={cn('grid shrink-0 place-items-center rounded-lg border border-line bg-[#fff7f0] shadow-card dark:bg-muted', size === 'sm' ? 'size-8 text-[0.95rem]' : size === 'lg' ? 'size-14 text-[1.6rem]' : 'size-11 text-[1.2rem]')} aria-hidden>
    {emoji}
  </span>
);

/** Orange checkbox (controlled) with label. */
export function PCheck({checked, onChange, children, className}: {checked: boolean; onChange: (v: boolean) => void; children?: ReactNode; className?: string}) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-3 text-[0.88rem]', className)}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="peer sr-only" />
      <span className={cn('mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-[5px] border transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand', checked ? 'border-brand bg-brand text-white' : 'border-line-strong bg-surface')}>{checked ? <Check size={12} strokeWidth={3} /> : null}</span>
      {children ? <span className="min-w-0 flex-1">{children}</span> : null}
    </label>
  );
}
