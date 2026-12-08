'use client';
import Link from 'next/link';
import type {ReactNode} from 'react';
import {AlertTriangle, ArrowRight, Inbox, Loader2} from 'lucide-react';
import {cn} from '@/lib/hooks';
import type {StatusTone} from '@/types';

// ── Tone helpers (one place maps a tone to classes) ─────────────────────────
export const TONE_TEXT: Record<StatusTone, string> = {
  green: 'text-green', orange: 'text-orange', blue: 'text-blue', purple: 'text-purple', amber: 'text-amber', red: 'text-red', grey: 'text-ink-3', sky: 'text-sky',
};
export const TONE_SOFT: Record<StatusTone, string> = {
  green: 'bg-green-soft text-green', orange: 'bg-orange-soft text-orange', blue: 'bg-blue-soft text-blue', purple: 'bg-purple-soft text-purple', amber: 'bg-amber-soft text-amber', red: 'bg-red-soft text-red', grey: 'bg-grey-soft text-ink-2', sky: 'bg-sky-soft text-sky',
};
export const TONE_BG: Record<StatusTone, string> = {
  green: 'bg-green', orange: 'bg-orange', blue: 'bg-blue', purple: 'bg-purple', amber: 'bg-amber', red: 'bg-red', grey: 'bg-grey', sky: 'bg-sky',
};
export const TONE_HEX: Record<StatusTone, string> = {
  green: 'var(--green)', orange: 'var(--orange)', blue: 'var(--blue)', purple: 'var(--purple)', amber: 'var(--amber)', red: 'var(--red)', grey: 'var(--grey)', sky: 'var(--sky)',
};

/** Status label → tone, used by every table badge. */
export const STATUS_TONE: Record<string, StatusTone> = {
  Picking: 'orange', Packing: 'amber', Dispatched: 'blue', Delivered: 'green', Fulfilled: 'green', Allocated: 'purple', New: 'sky', Exception: 'red',
  Ready: 'red', 'In Transit': 'amber', Draft: 'grey', Loading: 'blue', Blocked: 'red', Cleared: 'green', Weighing: 'blue', 'In Queue': 'amber',
  'Verified QC': 'green', Unloading: 'blue', 'In QC': 'amber', Expected: 'grey', Printed: 'green', Queued: 'amber', Reprint: 'red',
  'Low Stock': 'red', Healthy: 'green', 'Near Expiry': 'amber', 'Near Full': 'orange', Restricted: 'purple', Due: 'amber', Completed: 'green',
  Quarantine: 'red', Open: 'amber', 'In Progress': 'blue', Resolved: 'green', Low: 'grey', Medium: 'orange', High: 'red', Critical: 'red',
  Pending: 'amber', Scheduled: 'blue', Settled: 'green', Active: 'green', 'Off Shift': 'grey', Loaded: 'green', Inbound: 'purple',
};

// ── Card ────────────────────────────────────────────────────────────────────
export function Card({children, className, pad = true}: {children: ReactNode; className?: string; pad?: boolean}) {
  return <section className={cn('rounded-2xl border border-line bg-surface shadow-card', pad && 'card-pad', className)}>{children}</section>;
}

export function CardHeader({title, subtitle, icon, action, className}: {title: ReactNode; subtitle?: ReactNode; icon?: ReactNode; action?: ReactNode; className?: string}) {
  return (
    <div className={cn('mb-4 flex items-start gap-3', className)}>
      {icon ? <span className="mt-0.5 text-brand">{icon}</span> : null}
      <div className="min-w-0 flex-1">
        <h3 className="text-[1.1rem] font-semibold tracking-tight text-ink">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-[0.86rem] text-ink-3">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function LinkAction({href, children}: {href: string; children: ReactNode}) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-[0.86rem] font-semibold text-brand hover:underline">
      {children} <ArrowRight size={14} />
    </Link>
  );
}

// ── Badge / chips ───────────────────────────────────────────────────────────
export function Badge({children, tone = 'grey', dot, solid, className}: {children: ReactNode; tone?: StatusTone; dot?: boolean; solid?: boolean; className?: string}) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[0.78rem] font-semibold whitespace-nowrap', solid ? `${TONE_BG[tone]} text-white` : TONE_SOFT[tone], className)}>
      {dot ? <span className={cn('size-1.5 rounded-full', solid ? 'bg-white' : TONE_BG[tone])} /> : null}
      {children}
    </span>
  );
}

export const StatusBadge = ({status}: {status: string}) => (
  <Badge tone={STATUS_TONE[status] ?? 'grey'} dot>
    {status}
  </Badge>
);

// ── Buttons ─────────────────────────────────────────────────────────────────
type BtnVariant = 'primary' | 'outline' | 'ghost' | 'soft' | 'danger';
const BTN: Record<BtnVariant, string> = {
  primary: 'brand-gradient text-white shadow-[0_8px_20px_-10px_var(--brand)] hover:brightness-105',
  outline: 'border border-line-strong bg-surface text-ink hover:border-brand hover:text-brand',
  ghost: 'text-ink-2 hover:bg-muted hover:text-ink',
  soft: 'bg-brand-soft text-brand hover:brightness-95',
  danger: 'bg-red text-white hover:brightness-110',
};
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  href,
  loading,
  className,
  ...rest
}: {children: ReactNode; variant?: BtnVariant; size?: 'sm' | 'md' | 'lg'; href?: string; loading?: boolean} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = cn(
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
    size === 'sm' ? 'h-8 px-3 text-[0.8rem]' : size === 'lg' ? 'h-12 px-6 text-[0.95rem]' : 'h-10 px-4 text-[0.88rem]',
    BTN[variant],
    className,
  );
  if (href)
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button className={cls} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Loader2 size={16} className="animate-spin" /> : null}
      {children}
    </button>
  );
}

// ── Progress ────────────────────────────────────────────────────────────────
export function Progress({value, tone = 'green', className, color}: {value: number; tone?: StatusTone; className?: string; color?: string}) {
  return (
    <div className={cn('h-2 overflow-hidden rounded-full bg-track', className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-[width] duration-700', !color && TONE_BG[tone])} style={{width: `${Math.min(100, Math.max(0, value))}%`, background: color}} />
    </div>
  );
}

// ── States ──────────────────────────────────────────────────────────────────
export const Skeleton = ({className}: {className?: string}) => <div className={cn('skeleton rounded-xl', className)} />;

export function PageSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-52" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map(i => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-80" />
        <Skeleton className="h-80 lg:col-span-2" />
      </div>
    </div>
  );
}

export function ErrorState({error, onRetry}: {error?: Error; onRetry?: () => void}) {
  return (
    <Card className="flex flex-col items-center py-14 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-red-soft text-red">
        <AlertTriangle size={22} />
      </span>
      <p className="mt-4 text-[1.05rem] font-semibold">Couldn’t load this view</p>
      <p className="mt-1 max-w-md text-[0.88rem] text-ink-3">{error?.message ?? 'Check your connection and try again.'}</p>
      {onRetry ? (
        <Button className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </Card>
  );
}

export function EmptyState({title, body}: {title: string; body?: string}) {
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-muted text-ink-3">
        <Inbox size={22} />
      </span>
      <p className="mt-3 font-semibold">{title}</p>
      {body ? <p className="mt-1 text-[0.86rem] text-ink-3">{body}</p> : null}
    </div>
  );
}

// ── Tabs (pill row) ─────────────────────────────────────────────────────────
export function PillTabs<K extends string>({tabs, value, onChange}: {tabs: readonly {id: K; label: string; count?: number}[]; value: K; onChange: (k: K) => void}) {
  return (
    <div role="tablist" className="no-scrollbar flex gap-1 overflow-x-auto">
      {tabs.map(t => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={cn('inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[0.86rem] font-semibold transition', on ? 'bg-brand-deep text-white shadow-card' : 'text-ink-2 hover:bg-muted')}>
            {t.label}
            {t.count !== undefined ? <span className={cn('rounded-md px-1.5 text-[0.72rem]', on ? 'bg-white/20' : 'bg-muted text-ink-3')}>{t.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

// ── Table shell ─────────────────────────────────────────────────────────────
export function Table({head, children, className}: {head: ReactNode; children: ReactNode; className?: string}) {
  return (
    <div className={cn('thin-scroll overflow-x-auto', className)}>
      <table className="w-full min-w-[720px] border-collapse text-left text-[0.88rem]">
        <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">{head}</thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
export const Th = ({children, className}: {children?: ReactNode; className?: string}) => <th className={cn('px-5 py-3.5 font-semibold', className)}>{children}</th>;
export const Td = ({children, className}: {children?: ReactNode; className?: string}) => <td className={cn('px-5 py-4 align-middle', className)}>{children}</td>;

// ── Delta line (▲ +6.2% vs yesterday) ───────────────────────────────────────
export function Delta({value, hint, tone = 'green'}: {value?: string; hint?: string; tone?: StatusTone}) {
  if (!value && !hint) return null;
  return (
    <p className="mt-1 truncate text-[0.78rem] text-ink-3">
      {value ? <span className={cn('font-semibold', TONE_TEXT[tone])}>{value.startsWith('-') ? '▼' : '▲'} {value}</span> : null} {hint}
    </p>
  );
}
