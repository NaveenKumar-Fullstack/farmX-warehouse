'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import type {ReactNode} from 'react';
import {STOCK_TABS} from '@/constants/nav';
import {CardLink} from '@/components/ui/CardLink';
import {cn, fmt} from '@/lib/hooks';

/** Breadcrumb + title (+ code badge) + subtitle + action, as on the W4.0x screens. */
export function StockHeader({crumb, title, badge, subtitle, action, noCrumb}: {crumb: string; title: string; badge?: string; subtitle: string; action?: ReactNode; noCrumb?: boolean}) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="min-w-0 flex-1 basis-full sm:basis-auto">
        {!noCrumb ? (
          <nav aria-label="Breadcrumb" className="mb-1 text-[0.84rem] text-ink-3">
            <Link href="/dashboard" className="hover:text-brand">
              Home
            </Link>{' '}
            /{' '}
            <Link href="/in-stock/overview" className="hover:text-brand">
              In-stock Management
            </Link>{' '}
            / <span className="text-ink-2">{crumb}</span>
          </nav>
        ) : null}
        <h1 className="flex flex-wrap items-center gap-3 text-[clamp(1.6rem,2.6vw,2rem)] font-bold tracking-tight">
          {title}
          {badge ? <span className="rounded-md border border-[#f6c89b] bg-[#fff1df] px-2 py-0.5 text-[0.76rem] font-bold text-[#c2410c] dark:border-[#5a3a1e] dark:bg-[#2e1f12] dark:text-[#ffb37a]">{badge}</span> : null}
        </h1>
        <p className="mt-1 text-[0.9rem] text-ink-2">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

/** Overview · All Stock · Reserved · … tab bar. */
export function StockTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="In-stock views" className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1.5 shadow-card">
      {STOCK_TABS.map(t => {
        const on = pathname === t.href || ('match' in t && t.match.some(m => pathname.startsWith(m)));
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={cn('shrink-0 rounded-lg px-3.5 py-2 text-[0.88rem] font-medium transition', on ? 'brand-gradient text-white shadow-[0_8px_18px_-10px_var(--brand)]' : 'text-ink-2 hover:bg-muted hover:text-ink')}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export const STAT_COLOR = {green: '#0f8a5f', blue: '#2563eb', orange: '#ea6a0c', red: '#dc2626', ink: 'var(--ink)'} as const;

/** "On-hand stock 887 · Total physical packs" tile. */
export function StatTile({label, value, hint, color = 'ink', href}: {label: string; value: ReactNode; hint: string; href?: string; color?: keyof typeof STAT_COLOR}) {
  return (
    <CardLink href={href} className="block rounded-xl border border-line bg-surface p-4 shadow-card">
      <p className="text-[0.84rem] text-ink-2">{label}</p>
      <p className="mt-1 text-[1.75rem] leading-tight font-bold tracking-tight" style={{color: STAT_COLOR[color]}}>
        {typeof value === 'number' ? fmt(value) : value}
      </p>
      <p className="text-[0.78rem] text-ink-3">{hint}</p>
    </CardLink>
  );
}

export const OutlineBtn = ({children, onClick, href, className}: {children: ReactNode; onClick?: () => void; href?: string; className?: string}) => {
  const cls = cn('inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3.5 text-[0.86rem] font-medium shadow-card transition hover:border-brand hover:text-brand', className);
  return href ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <button onClick={onClick} className={cls}>
      {children}
    </button>
  );
};

export function SubTabs<K extends string>({tabs, value, onChange}: {tabs: readonly {id: K; label: string; count?: number}[]; value: K; onChange: (k: K) => void}) {
  return (
    <div role="tablist" className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1.5 shadow-card">
      {tabs.map(t => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)} className={cn('shrink-0 rounded-lg px-3.5 py-2 text-[0.88rem] font-medium', value === t.id ? 'brand-gradient text-white' : 'text-ink-2 hover:bg-muted')}>
          {t.label}
          {t.count !== undefined ? <span className="ml-1.5 opacity-80">({t.count})</span> : null}
        </button>
      ))}
    </div>
  );
}

/** Simple bordered card with a title row. */
export function Panel({title, action, children, className}: {title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('rounded-2xl border border-line bg-surface shadow-card', className)}>
      {title ? (
        <div className="flex flex-wrap items-center gap-3 px-5 pt-5 pb-4">
          <h2 className="flex-1 text-[1.1rem] font-semibold">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Batch traceability page (takes a batch id; a batch number also resolves). */
export const recordHref = (batchId: string) => `/in-stock/batch/${encodeURIComponent(batchId)}`;
export const productHref = (variantId: string) => `/in-stock/product/${encodeURIComponent(variantId)}`;
