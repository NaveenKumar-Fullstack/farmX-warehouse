'use client';
import Link from 'next/link';
import {ChevronRight} from 'lucide-react';
import {cn} from '@/lib/hooks';
import type {Kpi} from '@/types';
import {Delta, TONE_SOFT, TONE_TEXT} from '../ui/primitives';
import {Icon} from '../ui/Icon';

/** KPI tile (icon, label, big value, unit, delta). Tinted border like the Figma. */
export function KpiCard({k, upper, className}: {k: Kpi; upper?: boolean; className?: string}) {
  const inner = (
    <>
      <div className="flex items-start gap-2.5">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', TONE_SOFT[k.tone])}>
          <Icon name={k.icon} size={18} />
        </span>
        <p className={cn('min-w-0 flex-1 pt-0.5 leading-snug font-medium text-ink-2', upper ? 'text-[0.74rem] font-semibold tracking-wider uppercase' : 'text-[0.9rem]')}>{k.label}</p>
        {k.href ? <ChevronRight size={16} className="text-ink-3 transition group-hover:translate-x-0.5" /> : null}
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5">
        <span className={cn('text-[1.6rem] font-bold tracking-tight', k.tone === 'blue' && k.id === 'alerts' ? 'text-red' : 'text-ink')}>{k.value}</span>
        {k.unit ? <span className="text-[0.78rem] text-ink-3">{k.unit}</span> : null}
        {k.extra ? <span className="text-[0.74rem] font-medium text-ink-2">{k.extra}</span> : null}
      </p>
      <Delta value={k.delta} hint={k.hint} tone={k.deltaTone} />
    </>
  );
  const cls = cn('group block rounded-2xl border bg-surface card-pad shadow-card transition hover:-translate-y-0.5 hover:shadow-pop', k.tone === 'red' ? 'border-[color-mix(in_srgb,var(--red)_25%,var(--line))]' : 'border-[color-mix(in_srgb,var(--green)_18%,var(--line))]', className);
  return k.href ? (
    <Link href={k.href} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export const toneText = TONE_TEXT;
