'use client';
import Link from 'next/link';
import {useEffect, useState, type ReactNode} from 'react';
import {ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Search} from 'lucide-react';
import {cn, fmt} from '@/lib/hooks';
import type {StatusTone} from '@/types';
import {Icon} from '../ui/Icon';
import {TONE_SOFT} from '../ui/primitives';

/** Breadcrumb / back link + title + badge + subtitle + actions. */
export function OpsHead({crumbs, back, title, badge, subtitle, actions}: {crumbs?: string[]; back?: {href: string; label: string}; title: ReactNode; badge?: ReactNode; subtitle?: ReactNode; actions?: ReactNode}) {
  return (
    <div className="space-y-2">
      {crumbs ? (
        <p className="text-[0.8rem] font-medium text-ink-2">
          {crumbs.slice(0, -1).join(' › ')} › <span className="font-semibold text-brand">{crumbs[crumbs.length - 1]}</span>
        </p>
      ) : back ? (
        <Link href={back.href} className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
          <ArrowLeft size={13} /> {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1 basis-full sm:basis-auto">
          <h1 className="flex flex-wrap items-center gap-3 text-[clamp(1.55rem,2.6vw,2.05rem)] font-bold tracking-tight">
            {title}
            {badge}
          </h1>
          {subtitle ? <p className="mt-1 max-w-3xl text-[0.92rem] text-ink-2">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

export const Tag = ({children, tone = 'green', className}: {children: ReactNode; tone?: StatusTone; className?: string}) => <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[0.74rem] font-semibold whitespace-nowrap', TONE_SOFT[tone], className)}>{children}</span>;

/** KPI tile: label, icon, big value, footer, optional bottom bar. */
export function OpsKpi({label, value, unit, icon, tone = 'orange', foot, bar, barTone, onClick, active}: {label: ReactNode; value: ReactNode; unit?: string; icon?: string; tone?: StatusTone; foot?: ReactNode; bar?: number; barTone?: string; onClick?: () => void; active?: boolean}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={cn('relative flex flex-col overflow-hidden rounded-2xl border bg-surface p-4 text-left shadow-card transition', onClick && 'hover:-translate-y-0.5 hover:shadow-pop', active ? 'border-brand/50' : 'border-line')}>
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{label}</p>
        {icon ? (
          <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', TONE_SOFT[tone])}>
            <Icon name={icon} size={19} />
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-[1.75rem] leading-tight font-bold tracking-tight">
        {typeof value === 'number' ? fmt(value) : value}
        {unit ? <span className="ml-1.5 text-[0.95rem] font-medium text-ink-2">{unit}</span> : null}
      </p>
      {foot ? <div className="mt-2 text-[0.8rem] text-ink-2">{foot}</div> : null}
      {bar !== undefined ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full transition-[width] duration-700" style={{width: `${Math.min(bar, 100)}%`, background: barTone ?? 'var(--brand)'}} />
        </div>
      ) : null}
    </Tag>
  );
}

export function SearchBox({value, onChange, placeholder, className}: {value: string; onChange: (v: string) => void; placeholder: string; className?: string}) {
  return (
    <label className={cn('flex h-11 min-w-0 items-center gap-3 rounded-xl bg-blue-soft/70 px-3.5', className)}>
      <Search size={17} className="shrink-0 text-ink-2" />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none placeholder:text-ink-3" />
    </label>
  );
}

/** "Label: Value ▾" select pill. */
export function SelectPill({label, value, onChange, options, className}: {label?: string; value: string; onChange: (v: string) => void; options: (string | [string, string])[]; className?: string}) {
  const opts = options.map(o => (Array.isArray(o) ? o : [o, o])) as [string, string][];
  const shown = opts.find(o => o[0] === value)?.[1] ?? value;
  return (
    <label className={cn('relative flex h-11 items-center rounded-xl bg-blue-soft/70', className)}>
      <span className="pointer-events-none absolute left-3 max-w-[calc(100%-2.2rem)] truncate text-[0.86rem] text-ink-2">
        {label ? `${label}: ` : ''}
        <b className="text-ink">{shown}</b>
      </span>
      <select value={value} onChange={e => onChange(e.target.value)} aria-label={label ?? 'Filter'} className="h-full w-full min-w-36 cursor-pointer appearance-none bg-transparent pr-8 pl-3 text-transparent outline-none [&>option]:bg-surface [&>option]:text-ink">
        {opts.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute right-2.5 text-ink-2" />
    </label>
  );
}

/** Pill tabs with counts. */
export function CountTabs<K extends string>({tabs, value, onChange, className}: {tabs: {id: K; label: ReactNode; count?: number}[]; value: K; onChange: (k: K) => void; className?: string}) {
  return (
    <div role="tablist" className={cn('no-scrollbar flex gap-1.5 overflow-x-auto', className)}>
      {tabs.map(t => {
        const on = t.id === value;
        return (
          <button key={t.id} role="tab" aria-selected={on} onClick={() => onChange(t.id)} className={cn('inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[0.86rem] font-semibold transition', on ? 'bg-[#b23a0b] text-white shadow-card' : 'bg-surface-2 text-ink-2 hover:text-ink')}>
            {t.label}
            {t.count !== undefined ? <span className={cn('rounded-md px-1.5 text-[0.72rem]', on ? 'bg-white/25' : 'bg-blue-soft text-ink-2')}>{fmt(t.count)}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Client-side paging (resets to page 1 when `resetKey` changes). */
export function usePaged<T>(rows: T[], size: number, resetKey: unknown) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [resetKey]);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(page, pages);
  return {page: p, pages, setPage, shown: rows.slice((p - 1) * size, p * size), from: rows.length ? (p - 1) * size + 1 : 0, to: Math.min(p * size, rows.length)};
}

export function Pager({page, pages, setPage, edges}: {page: number; pages: number; setPage: (n: number) => void; edges?: boolean}) {
  const nums = Array.from({length: pages}, (_, i) => i + 1).filter(n => n <= 3 || n === pages || Math.abs(n - page) <= 1);
  const btn = 'grid size-9 place-items-center rounded-lg border border-line bg-surface disabled:opacity-40';
  return (
    <nav aria-label="Pages" className="flex items-center gap-1.5">
      {edges ? (
        <button disabled={page === 1} onClick={() => setPage(1)} aria-label="First page" className={btn}>
          <ChevronsLeft size={15} />
        </button>
      ) : null}
      <button disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Previous page" className={btn}>
        <ChevronLeft size={15} />
      </button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5">
          {i > 0 && n - nums[i - 1]! > 1 ? <span className="text-ink-3">…</span> : null}
          <button onClick={() => setPage(n)} aria-current={page === n ? 'page' : undefined} className={cn('grid size-9 place-items-center rounded-lg text-[0.86rem] font-semibold', page === n ? 'bg-[#b23a0b] text-white' : 'border border-line bg-surface')}>
            {n}
          </button>
        </span>
      ))}
      <button disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Next page" className={btn}>
        <ChevronRight size={15} />
      </button>
      {edges ? (
        <button disabled={page === pages} onClick={() => setPage(pages)} aria-label="Last page" className={btn}>
          <ChevronsRight size={15} />
        </button>
      ) : null}
    </nav>
  );
}

export const Avatar = ({name, className}: {name: string; className?: string}) => (
  <span className={cn('grid size-9 shrink-0 place-items-center rounded-full bg-muted text-[0.74rem] font-bold text-ink-2', className)}>
    {name
      .split(/\s+/)
      .map(w => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()}
  </span>
);

export function downloadCsv(name: string, head: string[], rows: (string | number)[][]) {
  const csv = [head, ...rows].map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
  Object.assign(document.createElement('a'), {href: url, download: name}).click();
  URL.revokeObjectURL(url);
}

export const rupee = (n: number, dp = 0) => `₹${n.toLocaleString('en-IN', {minimumFractionDigits: dp, maximumFractionDigits: dp})}`;

export const Box = ({children, className}: {children: ReactNode; className?: string}) => <section className={cn('rounded-2xl border border-line bg-surface shadow-card', className)}>{children}</section>;
