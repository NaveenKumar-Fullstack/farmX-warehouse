'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import type {ReactNode} from 'react';
import {ChevronDown, ChevronLeft, ChevronRight, Home} from 'lucide-react';
import {cn} from '@/lib/hooks';
import type {StatusTone} from '@/types';

/**
 * Shared building blocks for the Figma "Inventory Management" set (03.xx / W4.0x screens):
 * breadcrumb, page header, section tabs, white cards, KPI tiles, filter boxes, tables, pager and buttons.
 */

export type Crumb = {label: string; href?: string};

/** "⌂ > Inventory Management > Physical Stock > Physical Stock Detail" — last crumb in brand orange. */
export function InvCrumbs({items, className}: {items: readonly Crumb[]; className?: string}) {
  return (
    <nav aria-label="Breadcrumb" className={cn('flex flex-wrap items-center gap-1.5 text-[0.84rem] text-ink-2', className)}>
      <Link href="/dashboard" aria-label="Home" className="hover:text-brand">
        <Home size={15} />
      </Link>
      {items.map((c, i) => {
        const last = i === items.length - 1;
        return (
          <span key={c.label} className="inline-flex items-center gap-1.5">
            <ChevronRight size={13} className="text-ink-3" />
            {c.href && !last ? (
              <Link href={c.href} className="hover:text-brand">
                {c.label}
              </Link>
            ) : (
              <span className={last ? 'font-medium text-brand' : undefined}>{c.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

/** Page title block: optional crumbs, optional orange icon tile, title, subtitle and right-hand actions. */
export function InvHeader({crumbs, title, subtitle, icon, actions, code}: {crumbs?: readonly Crumb[]; title: ReactNode; subtitle?: ReactNode; icon?: ReactNode; actions?: ReactNode; code?: string}) {
  return (
    <div className="space-y-2">
      {crumbs ? <InvCrumbs items={crumbs} /> : null}
      <div className="flex flex-wrap items-start gap-4">
        {icon ? <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">{icon}</span> : null}
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-3 text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">
            {title}
            {code ? <span className="rounded-md bg-[#fff1df] px-2 py-0.5 text-[0.74rem] font-bold text-[#c2410c] dark:bg-[#2e1f12] dark:text-[#ffb37a]">{code}</span> : null}
          </h1>
          {subtitle ? <p className="mt-1 text-[0.9rem] text-ink-2">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
      </div>
    </div>
  );
}

/** Overview · Physical Stock · Accounting Stock · Batch & Location · Stock Movement · Reconciliation. */
export const INV_TABS = [
  {label: 'Overview', href: '/in-stock'},
  {label: 'Physical Stock', href: '/in-stock/physical'},
  {label: 'Accounting Stock', href: '/in-stock/accounting'},
  {label: 'Batch & Location', href: '/in-stock/batch'},
  {label: 'Stock Movement', href: '/in-stock/movements'},
  {label: 'Reconciliation', href: '/in-stock/reconciliation'},
] as const;

export function InvTabs({className}: {className?: string}) {
  const path = usePathname();
  return (
    <nav aria-label="Inventory views" className={cn('no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card', className)}>
      {INV_TABS.map(t => {
        const on = t.href === '/in-stock' ? path === t.href : path === t.href || path.startsWith(`${t.href}/`);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={cn('shrink-0 rounded-xl px-4 py-2 text-[0.88rem] font-medium transition', on ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink hover:bg-muted')}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** White rounded card with an optional header row (icon + title + note + action). */
export function InvCard({title, icon, note, action, children, className, bodyClass}: {title?: ReactNode; icon?: ReactNode; note?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string; bodyClass?: string}) {
  return (
    <section className={cn('rounded-[18px] border border-line bg-surface shadow-card', className)}>
      {title ? (
        <div className="flex flex-wrap items-center gap-2 px-5 pt-5">
          {icon ? <span className="text-brand">{icon}</span> : null}
          <h2 className="text-[1.05rem] font-semibold tracking-tight">
            {title} {note ? <span className="text-[0.86rem] font-normal text-ink-3">{note}</span> : null}
          </h2>
          <span className="flex-1" />
          {action}
        </div>
      ) : null}
      <div className={cn(title ? 'p-5 pt-4' : 'p-5', bodyClass)}>{children}</div>
    </section>
  );
}

const ICON_TILE: Record<StatusTone, string> = {
  orange: 'bg-orange-soft text-brand',
  amber: 'bg-[#fff3e4] text-[#e08a12] dark:bg-amber-soft dark:text-amber',
  green: 'bg-green-soft text-green',
  red: 'bg-red-soft text-red',
  blue: 'bg-blue-soft text-blue',
  sky: 'bg-sky-soft text-sky',
  purple: 'bg-purple-soft text-purple',
  grey: 'bg-grey-soft text-ink-2',
};
export const iconTile = (tone: StatusTone = 'orange') => ICON_TILE[tone];

/** KPI card: soft icon tile, small label, big value + unit, optional delta chip / hint. */
export function InvKpi({label, value, unit, icon, tone = 'orange', delta, deltaTone = 'green', hint, iconRight, valueClass}: {label: ReactNode; value: ReactNode; unit?: string; icon?: ReactNode; tone?: StatusTone; delta?: string; deltaTone?: 'green' | 'red'; hint?: ReactNode; iconRight?: boolean; valueClass?: string}) {
  const tile = icon ? <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', ICON_TILE[tone])}>{icon}</span> : null;
  return (
    <div className="flex items-start gap-3.5 rounded-[18px] border border-line bg-surface p-4 shadow-card">
      {!iconRight ? tile : null}
      <div className="min-w-0 flex-1">
        <p className="text-[0.84rem] text-ink-2">{label}</p>
        <p className={cn('mt-1 text-[1.6rem] leading-tight font-bold tracking-tight', valueClass)}>
          {value} {unit ? <span className="text-[0.86rem] font-normal text-ink-2">{unit}</span> : null}
        </p>
        {delta ? <span className={cn('mt-1.5 inline-flex rounded-md px-1.5 py-0.5 text-[0.76rem] font-semibold', deltaTone === 'green' ? 'bg-green-soft text-green' : 'bg-red-soft text-red')}>{delta}</span> : null}
        {hint ? <p className="mt-1 text-[0.76rem] text-ink-3">{hint}</p> : null}
      </div>
      {iconRight ? tile : null}
    </div>
  );
}

/** Soft rounded status pill. */
const PILL: Record<StatusTone, string> = {
  green: 'bg-green-soft text-[#128a5c] dark:text-green',
  orange: 'bg-orange-soft text-[#c2410c] dark:text-orange',
  amber: 'bg-[#fff3e4] text-[#b4570d] dark:bg-amber-soft dark:text-amber',
  red: 'bg-red-soft text-[#d33a2c] dark:text-red',
  blue: 'bg-blue-soft text-[#2f5bd3] dark:text-blue',
  sky: 'bg-sky-soft text-sky',
  purple: 'bg-purple-soft text-purple',
  grey: 'bg-grey-soft text-ink-2',
};
export function Pill({tone = 'grey', children, dot, className}: {tone?: StatusTone; children: ReactNode; dot?: boolean; className?: string}) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.76rem] leading-none font-semibold whitespace-nowrap', PILL[tone], className)}>
      {dot ? <span className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

/** Orange gradient / white outline buttons (Figma "Add Adjustment", "Scan & Count"). */
type BtnVariant = 'orange' | 'white' | 'outline-orange' | 'outline-red';
const BTN: Record<BtnVariant, string> = {
  orange: 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_10px_20px_-12px_#ff5a14] hover:brightness-105',
  white: 'border border-line bg-surface text-ink shadow-card hover:border-line-strong',
  'outline-orange': 'border border-brand bg-surface text-brand hover:bg-orange-soft',
  'outline-red': 'border border-red/60 bg-surface text-red hover:bg-red-soft',
};
const btnCls = (v: BtnVariant, className?: string) => cn('inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[0.9rem] font-semibold whitespace-nowrap transition disabled:opacity-50', BTN[v], className);
export function InvBtn({variant = 'white', className, children, href, onClick, disabled, type = 'button'}: {variant?: BtnVariant; className?: string; children: ReactNode; href?: string; onClick?: () => void; disabled?: boolean; type?: 'button' | 'submit'}) {
  return href ? (
    <Link href={href} className={btnCls(variant, className)}>
      {children}
    </Link>
  ) : (
    <button type={type} onClick={onClick} disabled={disabled} className={btnCls(variant, className)}>
      {children}
    </button>
  );
}

/** Filter box: icon + tiny label over the value + chevron (wraps a native select). */
export function FilterBox({label, value, options, onChange, icon, className}: {label: string; value: string; options: readonly string[]; onChange: (v: string) => void; icon?: ReactNode; className?: string}) {
  return (
    <label className={cn('relative flex h-12 min-w-[150px] items-center gap-2.5 rounded-xl border border-line bg-surface px-3 shadow-card', className)}>
      {icon ? <span className="text-ink-3">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[0.68rem] leading-tight text-ink-3">{label}</span>
        <span className="block truncate text-[0.86rem] font-semibold">{value}</span>
      </span>
      <ChevronDown size={15} className="text-ink-3" />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

/** Plain data table with a light header band. */
export function InvTable({head, children, className, minW = 720}: {head: readonly ReactNode[]; children: ReactNode; className?: string; minW?: number}) {
  return (
    <div className={cn('thin-scroll overflow-x-auto', className)}>
      <table className="w-full border-collapse text-left" style={{minWidth: minW}}>
        <thead className="bg-table-head text-[0.78rem] font-semibold text-ink-2">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3 whitespace-nowrap first:rounded-l-lg last:rounded-r-lg">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-[0.88rem] [&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({children, className}: {children?: ReactNode; className?: string}) => <td className={cn('px-4 py-3.5 align-middle', className)}>{children}</td>;

/** "Showing 1–5 of 316  ‹ 1 2 3 … 64 ›" */
export function Pager({page, pages, onPage, label}: {page: number; pages: number; onPage: (p: number) => void; label?: ReactNode}) {
  const nums = pages <= 6 ? Array.from({length: pages}, (_, i) => i + 1) : [1, 2, 3, 4, 5, -1, pages];
  const box = 'grid size-8 place-items-center rounded-lg border border-line text-[0.84rem] font-medium transition hover:border-brand disabled:opacity-40';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-[0.84rem] text-ink-2">
      <span>{label}</span>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={box}>
          <ChevronLeft size={15} />
        </button>
        {nums.map((n, i) =>
          n < 0 ? (
            <span key={`gap${i}`} className="px-1">
              …
            </span>
          ) : (
            <button key={n} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)} className={cn(box, n === page && 'border-transparent bg-brand text-white')}>
              {n}
            </button>
          ),
        )}
        <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} className={box}>
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

/** Label / value row used in the right-hand detail cards. */
export const KV = ({k, v, className}: {k: ReactNode; v: ReactNode; className?: string}) => (
  <div className={cn('flex items-start justify-between gap-4 py-2 text-[0.88rem]', className)}>
    <span className="text-ink-2">{k}</span>
    <span className="text-right font-semibold">{v}</span>
  </div>
);
