'use client';
import Link from 'next/link';
import {ChevronRight} from 'lucide-react';
import {cn} from '@/lib/hooks';
import type {Kpi} from '@/types';
import {Delta, TONE_SOFT, TONE_TEXT} from '../ui/primitives';
import {Icon} from '../ui/Icon';

/** KPI tile (icon, label, big value, unit, delta). Tinted border like the Figma. */
export function KpiCard({k, upper, inline, className}: {k: Kpi; upper?: boolean; inline?: boolean; className?: string}) {
  const inner = inline ? (
    // Real-time Stock (Figma): raised icon tile, label over value, delta beside the value.
    <div className="flex items-center gap-4">
      <span className="grid size-[52px] shrink-0 place-items-center rounded-xl bg-surface text-ink shadow-[0_4px_14px_-6px_rgba(16,24,40,.35)]">
        <Icon name={k.icon} size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.88rem] font-medium text-ink">{k.label}</p>
        <p className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2">
          <span className="text-[1.7rem] leading-none font-semibold tracking-tight text-ink">{k.value}</span>
          {k.delta ? <span className={cn('text-[0.8rem] font-semibold', k.delta.startsWith('-') ? 'text-red' : 'text-green')}>{k.delta.startsWith('-') ? '↓' : '↑'} {k.delta}</span> : null}
        </p>
      </div>
    </div>
  ) : (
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
