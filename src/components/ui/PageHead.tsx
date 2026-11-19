'use client';
import Link from 'next/link';
import type {ReactNode} from 'react';
import {ArrowLeft} from 'lucide-react';
import {cn, fmt} from '@/lib/hooks';
import type {StatusTone} from '@/types';
import {Icon} from './Icon';

/** "← BACK TO …" + page title + subtitle + right-side actions. */
export function PageHead({back = {href: '/dashboard', label: 'Back to dashboard'}, title, subtitle, badge, children, plainBack}: {back?: {href: string; label: string}; title: ReactNode; subtitle?: ReactNode; badge?: ReactNode; children?: ReactNode; plainBack?: boolean}) {
  return (
    <div>
      <Link
        href={back.href}
        className={cn('inline-flex items-center gap-1.5 hover:text-brand', plainBack ? 'text-[0.9rem] font-medium text-ink-2' : 'text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase')}>
        <ArrowLeft size={plainBack ? 16 : 13} /> {back.label}
      </Link>
      <div className="mt-3 flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1 basis-full sm:basis-auto">
          <h1 className="flex flex-wrap items-center gap-3 text-[clamp(1.6rem,2.6vw,2.05rem)] font-semibold tracking-tight">
            {title}
            {badge}
          </h1>
          {subtitle ? <p className="mt-1 text-[0.86rem] text-ink-3">{subtitle}</p> : null}
        </div>
        {children}
      </div>
    </div>
  );
}

const TOP: Record<string, string> = {red: 'var(--red)', green: '#0f7a55', sky: '#0e7490', orange: 'var(--brand)', blue: 'var(--blue)', amber: 'var(--amber)', purple: 'var(--purple)', grey: 'var(--grey)'};

/** KPI card with a coloured top edge (Figma: In Stock / empty gate). */
export function TopKpi({label, value, unit, icon, tone = 'green', colorValue}: {label: string; value: number | string; unit?: string; icon: string; tone?: StatusTone; colorValue?: boolean}) {
  const c = TOP[tone];
  return (
    <div className="relative overflow-hidden rounded-2xl bg-surface card-pad shadow-card transition hover:-translate-y-0.5 hover:shadow-pop" style={{borderTop: `3px solid ${c}`}}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.76rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{label}</p>
          <p className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[clamp(1.6rem,2.4vw,2.2rem)] leading-tight font-bold tracking-tight" style={colorValue ? {color: c} : undefined}>
              {typeof value === 'number' ? fmt(value) : value}
            </span>
            {unit ? <span className="text-[0.82rem] text-ink-3">{unit}</span> : null}
          </p>
        </div>
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-surface-2" style={{color: c}}>
          <Icon name={icon} size={22} />
        </span>
      </div>
    </div>
  );
}
