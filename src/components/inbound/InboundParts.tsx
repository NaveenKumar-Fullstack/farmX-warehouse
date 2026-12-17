'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import type {ReactNode} from 'react';
import {ArrowLeft, Check, ChevronLeft, ChevronRight} from 'lucide-react';
import {cn, fmt} from '@/lib/hooks';
import {useScope} from '@/store';
import {useWarehouses} from '@/store/shell';

/** Gate entry journey (static navigation; the live step of an entry comes from its `stepBar`). */
export const GATE_STEPS = [
  {n: '01', label: 'Shipment', href: '/gate/entry'},
  {n: '02', label: 'Arrival', href: '/gate/entry'},
  {n: '03', label: 'Gross weight', href: '/gate/weighbridge'},
  {n: '04', label: 'Documents', href: '/gate/documents'},
  {n: '05', label: 'Gate pass', href: '/gate/pass'},
  {n: '06', label: 'Receiving', href: '/receiving'},
  {n: '07', label: 'Exit tare', href: '/gate/weighbridge'},
  {n: '08', label: 'Outward pass', href: '/gate/pass'},
] as const;

export const GATE_TABS = [
  {label: 'Gate overview', href: '/gate'},
  {label: 'Shipments', href: '/inbound/expected'},
  {label: 'Weighbridge', href: '/gate/weighbridge'},
  {label: 'Dock slots', href: '/gate/dock'},
  {label: 'Vendor ASN', href: '/gate/asn'},
  {label: 'Security log', href: '/gate/security'},
] as const;

/** Shared form control look for the inbound screens (Figma: 44px, 10px radius). */
export const inputCls =
  'h-11 w-full rounded-[10px] border border-line bg-surface px-3.5 text-[0.92rem] text-ink outline-none transition placeholder:text-ink-3 focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-surface-2 read-only:bg-surface';

/** White section card used across the inbound screens. */
export function Panel({children, className, as: As = 'section'}: {children: ReactNode; className?: string; as?: 'section' | 'div'}) {
  return <As className={cn('rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5', className)}>{children}</As>;
}

export function PanelTitle({children, sub, action}: {children: ReactNode; sub?: ReactNode; action?: ReactNode}) {
  return (
    <div className="mb-4 flex flex-wrap items-start gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="text-[1.15rem] font-semibold tracking-tight">{children}</h2>
        {sub ? <p className="mt-0.5 text-[0.86rem] text-ink-2">{sub}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** "← GATE & WEIGHBRIDGE / W5.05" + big title + subtitle. */
export function GateHeader({code, title, subtitle, children}: {code: string; title: string; subtitle: string; children?: ReactNode}) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="min-w-0 flex-1">
        <Link href="/gate" className="inline-flex items-center gap-1.5 text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2 uppercase hover:text-brand">
          <ArrowLeft size={13} /> Gate &amp; Weighbridge <span className="text-ink-3">/</span> {code}
        </Link>
        <h1 className="mt-3 text-[clamp(1.6rem,2.8vw,2.05rem)] font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-[0.95rem] text-ink-2">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

/** Gate module tabs (Gate overview … Security log). */
export function GateTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Gate sections" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
      {GATE_TABS.map(t => {
        const on = pathname === t.href;
        return (
          <Link
            key={t.label}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={cn('inline-flex h-10 min-w-max flex-1 items-center justify-center rounded-[10px] px-4 text-[0.92rem] font-medium transition', on ? 'bg-brand text-white shadow-[0_8px_18px_-10px_var(--brand)]' : 'text-ink hover:bg-muted')}>
            {on && t.href === '/gate/asn' ? 'ASN Submitted' : t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** 01 Shipment … 08 Outward pass. Done steps are green, the current one orange, later ones locked. */
export function GateSteps({current}: {current: number}) {
  return (
    <ol aria-label="Gate entry steps" className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
      {GATE_STEPS.map((s, i) => {
        const done = i < current;
        const on = i === current;
        const cls = cn(
          'flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-[0.8rem] font-semibold whitespace-nowrap transition',
          done ? 'bg-green-soft text-green hover:brightness-95' : on ? 'bg-brand text-white shadow-[0_8px_18px_-10px_var(--brand)]' : 'border border-line bg-surface text-ink',
        );
        return (
          <li key={s.n}>
            {done ? (
              <Link href={s.href} className={cls}>
                <span className="opacity-80">{s.n}</span> {s.label}
              </Link>
            ) : (
              <span aria-current={on ? 'step' : undefined} className={cls}>
                <span className={on ? '' : 'text-ink-3'}>{s.n}</span> {s.label}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const TILE_TONE = {ink: 'text-ink', green: 'text-green', amber: 'text-amber', red: 'text-red', orange: 'text-brand'} as const;

/** Uppercase KPI tile (ARRIVAL QUEUE · 2 · Vehicles waiting). */
export function StatTile({label, value, hint, tone = 'ink', upper = true}: {label: string; value: ReactNode; hint?: string; tone?: keyof typeof TILE_TONE; upper?: boolean}) {
  return (
    <div className="rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
      <p className={cn('truncate text-[0.8rem] text-ink-2', upper && 'font-semibold tracking-[0.03em] uppercase')}>{label}</p>
      <p className={cn('mt-3 text-[clamp(1.6rem,2.6vw,2.1rem)] leading-none font-bold tracking-tight', TILE_TONE[tone])}>{typeof value === 'number' ? fmt(value) : value}</p>
      {hint ? <p className="mt-3 truncate text-[0.82rem] text-ink-2">{hint}</p> : null}
    </div>
  );
}

const BANNER = {
  green: 'bg-green-soft/70 [&_b]:text-green',
  amber: 'bg-amber-soft/80 [&_b]:text-amber',
  red: 'bg-red-soft/70 [&_b]:text-red',
} as const;
export function Banner({tone, title, children, action}: {tone: keyof typeof BANNER; title: ReactNode; children?: ReactNode; action?: ReactNode}) {
  return (
    <div role={tone === 'red' ? 'alert' : 'status'} className={cn('flex flex-wrap items-center gap-3 rounded-xl px-4 py-3', BANNER[tone])}>
      <div className="min-w-0 flex-1">
        <b className="block text-[1rem] font-semibold">{title}</b>
        {children ? <p className="mt-0.5 text-[0.88rem] text-ink-2">{children}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** Label-left / value-right rows (gate pass, ASN detail). */
export function DetailRows({rows, className}: {rows: readonly (readonly [string, ReactNode])[]; className?: string}) {
  return (
    <dl className={cn('space-y-2.5', className)}>
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-4 text-[0.92rem]">
          <dt className="text-ink-2">{k}</dt>
          <dd className="text-right font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Field({label, required, children, className, htmlFor}: {label: string; required?: boolean; children: ReactNode; className?: string; htmlFor?: string}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[0.86rem] font-semibold">
        {label}
        {required ? ' *' : null}
      </label>
      {children}
    </div>
  );
}

/** ‹ 1 2 › pager in the Figma's small orange style. */
export function MiniPager({page, pages, onPage}: {page: number; pages: number; onPage: (p: number) => void}) {
  return (
    <nav aria-label="Pages" className="flex items-center gap-1 text-[0.9rem] font-semibold text-brand">
      <button disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="Previous page" className="grid size-7 place-items-center rounded-md hover:bg-brand-soft disabled:opacity-30">
        <ChevronLeft size={15} />
      </button>
      {Array.from({length: pages}, (_, i) => i + 1).map(n => (
        <button key={n} onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined} className={cn('grid size-7 place-items-center rounded-md', n === page ? 'bg-brand-soft' : 'hover:bg-brand-soft/60')}>
          {n}
        </button>
      ))}
      <button disabled={page === pages} onClick={() => onPage(page + 1)} aria-label="Next page" className="grid size-7 place-items-center rounded-md hover:bg-brand-soft disabled:opacity-30">
        <ChevronRight size={15} />
      </button>
    </nav>
  );
}

/** Numbered pager with arrow buttons (Receiving / QR label queues). */
export function BoxPager({page, pages, onPage}: {page: number; pages: number; onPage: (p: number) => void}) {
  return (
    <nav aria-label="Pages" className="flex items-center gap-2">
      <button disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="Previous page" className="grid size-8 place-items-center rounded-lg border border-line text-ink-2 disabled:opacity-40">
        <ChevronLeft size={15} />
      </button>
      {Array.from({length: pages}, (_, i) => i + 1).map(n => (
        <button key={n} onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined} className={cn('grid size-8 place-items-center rounded-lg text-[0.86rem] font-semibold', n === page ? 'bg-brand text-white' : 'border border-line text-ink-2 hover:border-brand')}>
          {n}
        </button>
      ))}
      <button disabled={page === pages} onClick={() => onPage(page + 1)} aria-label="Next page" className="grid size-8 place-items-center rounded-lg border border-line text-ink-2 disabled:opacity-40">
        <ChevronRight size={15} />
      </button>
    </nav>
  );
}

/** Warehouse > QR Labels > Generate QR (W7.03) */
export function Crumbs({items}: {items: readonly {label: string; href?: string}[]}) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[0.9rem] text-ink-2">
      {items.map((c, i) => (
        <span key={c.label} className="flex items-center gap-2">
          {i > 0 ? <span className="text-ink-3">{i < items.length ? '>' : ''}</span> : null}
          {c.href ? (
            <Link href={c.href} className="hover:text-brand">
              {c.label}
            </Link>
          ) : (
            <span className="font-medium text-ink">{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

/** Circle stepper of the QR labelling flow (green check = done, orange = current). */
export function FlowSteps({steps, current}: {steps: readonly {label: string; href?: string}[]; current: number}) {
  return (
    <Panel className="thin-scroll overflow-x-auto !py-4">
      <ol className="flex min-w-[560px] items-start">
        {steps.map((s, i) => {
          const done = i < current;
          const on = i === current;
          const dot = (
            <span className={cn('relative z-10 grid size-9 place-items-center rounded-full text-[0.82rem] font-semibold', done ? 'bg-[#0f6b4f] text-white' : on ? 'bg-brand text-white ring-4 ring-brand/15' : 'border border-line-strong bg-surface text-ink-2')}>
              {done ? <Check size={16} strokeWidth={3} /> : i + 1}
            </span>
          );
          return (
            <li key={s.label} className="relative flex flex-1 flex-col items-center gap-2 text-center">
              {i < steps.length - 1 ? <span className={cn('absolute top-[18px] left-1/2 h-0.5 w-full', done ? 'bg-[#0f6b4f]' : 'bg-line')} /> : null}
              {done && s.href ? (
                <Link href={s.href} aria-label={`Back to ${s.label}`}>
                  {dot}
                </Link>
              ) : (
                dot
              )}
              <span className={cn('text-[0.8rem]', on ? 'font-semibold text-brand' : done ? 'text-ink' : 'text-ink-2')}>{s.label}</span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

/** "FarmX Warehouse · FarmX Bhopal Hub" (the selected warehouse from /wms/me). */
export function SampleFooter({text}: {text?: string}) {
  const wh = useScope(s => s.warehouse);
  const name = useWarehouses().find(w => w.id === wh)?.name ?? 'All warehouses';
  return <p className="pt-2 text-[0.78rem] text-ink-2">{text ?? `FarmX Warehouse · ${name}`}</p>;
}

/** Soft grey "cell pill" the Figma uses inside document / ASN tables. */
export const CellPill = ({children, className}: {children: ReactNode; className?: string}) => (
  <span className={cn('inline-flex min-h-10 items-center rounded-[10px] bg-surface-2 px-4 py-2 text-[0.9rem] font-medium', className)}>{children}</span>
);

/** Downloads rows as CSV (client-side export of the visible table). */
export function downloadCsv(name: string, head: string[], rows: (string | number)[][]) {
  const csv = [head, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
  Object.assign(document.createElement('a'), {href: url, download: name}).click();
  URL.revokeObjectURL(url);
}

const RECV_TABS = [
  {label: 'Receiving queue', href: '/receiving'},
  {label: 'Blind receiving', href: '/receiving/blind'},
  {label: 'Vendor debit note', href: '/receiving/debit-note'},
  {label: 'Vendor scorecard', href: '/receiving/scorecard'},
] as const;

/** W6.1x header: Home / Receiving / code breadcrumb, title, subtitle and the receiving tabs. */
export function RecvHeader({code, title, subtitle}: {code: string; title: string; subtitle: string}) {
  const pathname = usePathname();
  return (
    <div>
      <Crumbs items={[{label: 'Home', href: '/dashboard'}, {label: 'Receiving', href: '/receiving'}, {label: code}]} />
      <h1 className="mt-1 text-[clamp(1.6rem,2.8vw,2rem)] leading-tight font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-[0.95rem] text-ink-2">{subtitle}</p>
      <nav aria-label="Receiving sections" className="no-scrollbar -mx-1 mt-4 flex gap-3 overflow-x-auto px-1 pb-1">
        {RECV_TABS.map(t => {
          const on = pathname === t.href;
          return (
            <Link key={t.href} href={t.href} aria-current={on ? 'page' : undefined} className={cn('inline-flex h-11 shrink-0 items-center rounded-lg border bg-surface px-4 text-[0.95rem] font-medium transition hover:border-brand hover:text-brand', on ? 'border-brand text-brand' : 'border-line')}>
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** Small bordered label / value box (Shipment · Purchase order · Vendor). */
export function InfoBox({label, children}: {label: string; children: ReactNode}) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-surface px-4 py-3">
      <p className="text-[0.84rem] text-ink-2">{label}</p>
      <div className="mt-1 truncate text-[1rem] font-medium">{children}</div>
    </div>
  );
}

/** Outlined secondary action button used on the W6 screens. */
export const outlineBtn = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 text-[0.95rem] font-medium transition hover:border-brand hover:text-brand disabled:opacity-50';
