'use client';
import Link from 'next/link';
import {useEffect, type ButtonHTMLAttributes, type ReactNode} from 'react';
import {ArrowRight, X} from 'lucide-react';
import {cn} from '@/lib/hooks';
import type {StatusTone} from '@/types';
import {Portal} from '../ui/Modal';
import {Icon} from '../ui/Icon';

/** White rounded card used across the Figma dashboard set. */
export function Panel({children, className, as: Tag = 'section'}: {children: ReactNode; className?: string; as?: 'section' | 'div'}) {
  return <Tag className={cn('rounded-[20px] border border-line bg-surface shadow-card', className)}>{children}</Tag>;
}

/** Soft status pill ("Low Stock", "Prepaid ✓", "On time"). */
const CHIP: Record<StatusTone, string> = {
  green: 'bg-green-soft text-[#128a5c] dark:text-green',
  orange: 'bg-orange-soft text-[#c2410c] dark:text-orange',
  amber: 'bg-[#fff3e4] text-[#b4570d] dark:bg-amber-soft dark:text-amber',
  red: 'bg-red-soft text-[#d33a2c] dark:text-red',
  blue: 'bg-blue-soft text-[#2f5bd3] dark:text-blue',
  sky: 'bg-sky-soft text-sky',
  purple: 'bg-purple-soft text-purple',
  grey: 'bg-grey-soft text-ink-2',
};
export function Chip({tone = 'grey', children, className}: {tone?: StatusTone; children: ReactNode; className?: string}) {
  return <span className={cn('inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[0.86rem] leading-none font-semibold whitespace-nowrap', CHIP[tone], className)}>{children}</span>;
}

/** Dark maroon (Figma "View fulfilment", "Review urgent alerts →") / orange gradient / white buttons. */
type Variant = 'maroon' | 'orange' | 'white';
const BTN: Record<Variant, string> = {
  maroon: 'bg-maroon text-white shadow-[0_8px_18px_-10px_var(--maroon)] hover:brightness-110',
  orange: 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_10px_20px_-10px_#ff5a14] hover:brightness-105',
  white: 'border border-line bg-surface text-ink shadow-card hover:border-line-strong',
};
export function FBtn({variant = 'white', className, children, ...rest}: ButtonHTMLAttributes<HTMLButtonElement> & {variant?: Variant}) {
  return (
    <button type="button" {...rest} className={cn('inline-flex items-center justify-center gap-1.5 rounded-xl px-4 font-semibold transition disabled:opacity-50', BTN[variant], className)}>
      {children}
    </button>
  );
}
export function FLink({variant = 'white', className, href, children}: {variant?: Variant; className?: string; href: string; children: ReactNode}) {
  return (
    <Link href={href} className={cn('inline-flex items-center justify-center gap-1.5 rounded-xl px-4 font-semibold transition', BTN[variant], className)}>
      {children}
    </Link>
  );
}

/** "View details →" text action. */
export function ArrowAction({children = 'View details', onClick, href}: {children?: ReactNode; onClick?: () => void; href?: string}) {
  const cls = 'inline-flex items-center gap-1.5 whitespace-nowrap text-[1.07rem] font-semibold text-maroon-ink hover:underline';
  const body = (
    <>
      {children} <ArrowRight size={16} strokeWidth={2.4} />
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

/** Table with the Figma header band (uppercase, letter-spaced). */
export function FTable({head, children, className, small}: {head: ReactNode; children: ReactNode; className?: string; small?: boolean}) {
  return (
    <div className={cn('thin-scroll overflow-x-auto rounded-2xl border border-line', className)}>
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead className={cn('bg-table-head text-ink-2', small ? 'text-[0.78rem] font-semibold' : 'text-[0.9rem] font-semibold tracking-[0.06em] uppercase')}>
          <tr>{head}</tr>
        </thead>
        <tbody className={cn('[&>tr]:border-t [&>tr]:border-line', small ? 'text-[0.92rem]' : 'text-[1.07rem]')}>{children}</tbody>
      </table>
    </div>
  );
}
export const FTh = ({children, className}: {children?: ReactNode; className?: string}) => <th className={cn('px-4 py-4 whitespace-nowrap', className)}>{children}</th>;
export const FTd = ({children, className}: {children?: ReactNode; className?: string}) => <td className={cn('px-4 py-4 align-middle', className)}>{children}</td>;

/** KPI with a raised icon tile (Order Status, SLA & Performance). */
const VALUE_COLOR = {ink: 'text-ink', maroon: 'text-maroon-ink', blue: 'text-[#1f5ee6]'} as const;
export function IconStat({label, value, hint, icon, color = 'ink'}: {label: string; value: string; hint?: string; icon: string; color?: keyof typeof VALUE_COLOR}) {
  return (
    <Panel className="flex items-center gap-3.5 px-3.5 py-4">
      <span className="grid size-[46px] shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink shadow-[0_4px_12px_-6px_rgba(16,24,40,.35)]">
        <Icon name={icon} size={22} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[0.8rem] font-semibold tracking-[0.04em] text-ink-2 uppercase" title={label}>{label}</p>
        <p className={cn('text-[1.9rem] leading-[1.15] font-bold tracking-tight', VALUE_COLOR[color])}>{value}</p>
        {hint ? <p className="text-[0.74rem] tracking-[0.06em] text-ink-3 uppercase">{hint}</p> : null}
      </div>
    </Panel>
  );
}

/** Right-hand sheet (Figma "FARMX · OPERATIONS" drawers). */
export function Drawer({open, onClose, title, children, label}: {open: boolean; onClose: () => void; title: string; children: ReactNode; label?: string}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', key);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <Portal>
      <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
        <button aria-label="Close" tabIndex={-1} onClick={onClose} className="fade-in absolute inset-0 bg-[#e9edf3]/40 backdrop-blur-[6px] dark:bg-black/40" />
        <aside className="slide-in thin-scroll absolute inset-y-0 right-0 flex w-full max-w-[514px] flex-col overflow-y-auto bg-[#f5f7fa] px-7 py-7 shadow-[-20px_0_50px_-20px_rgba(16,24,40,.25)] dark:bg-surface">
          <div className="flex items-center justify-between">
            <p className="text-[1rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{label ?? 'FarmX · Operations'}</p>
            <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-lg text-ink hover:bg-muted">
              <X size={20} />
            </button>
          </div>
          <h2 className="mt-8 text-[1.75rem] leading-tight font-bold tracking-tight text-ink">{title}</h2>
          <div className="mt-5 flex-1">{children}</div>
        </aside>
      </div>
    </Portal>
  );
}

/** Plain row inside a drawer (value with a hairline under it). */
export const DrawerRow = ({children}: {children: ReactNode}) => <p className="border-b border-line py-5 text-[1.07rem] text-ink-2">{children}</p>;

/** Thin progress bar with an orange gradient fill. */
export function OrangeBar({pct, className, faded}: {pct: number; className?: string; faded?: boolean}) {
  return (
    <div className={cn('h-2.5 overflow-hidden rounded-full bg-track', className)}>
      <div className="h-full rounded-full" style={{width: `${Math.min(100, pct)}%`, background: faded ? 'linear-gradient(90deg,#ffcfa8,#ffe2c9)' : 'linear-gradient(90deg,#ff5a14,#ff8a3d)'}} />
    </div>
  );
}
