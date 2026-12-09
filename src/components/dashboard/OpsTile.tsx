'use client';
import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import {cn} from '@/lib/hooks';
import type {OpsTile as Tile} from '@/types';
import {Ring} from '../charts';
import {AssetImage} from '../ui/AssetImage';
import {Progress, TONE_TEXT} from '../ui/primitives';
import {Icon} from '../ui/Icon';

const ICON = {truck: 'truck', forklift: 'forklift', rack: 'cart', dock: 'grid', box: 'calendar'} as const;

/** Operations tile with a pictorial illustration (Inbound & Gate, Put-away, …). */
export function OpsTile({t}: {t: Tile}) {
  return (
    <Link href={t.href} className="group relative flex min-h-[156px] overflow-hidden rounded-[20px] border border-line bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink shadow-[0_4px_12px_-6px_rgba(16,24,40,.35)]">
            <Icon name={ICON[t.art]} size={17} />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">{t.title}</p>
            <p className="text-[0.78rem] text-ink-3">{t.subtitle}</p>
          </div>
        </div>
        <div className="mt-auto flex items-end gap-5 pt-4">
          {t.ring !== undefined ? <Ring pct={t.ring} size={62} stroke={7} tone="orange" label={`${t.ring}%`} sub="Occupied" /> : null}
          {t.stats.map(s => (
            <div key={s.label}>
              <p className="text-[1.45rem] leading-none font-bold">{s.value}</p>
              <p className={cn('mt-1 text-[0.78rem]', s.tone ? TONE_TEXT[s.tone] : 'text-ink-3')}>{s.label}</p>
            </div>
          ))}
        </div>
        {t.progress !== undefined ? <Progress value={t.progress} color="var(--brand)" className="mt-3 h-1.5 max-w-[55%]" /> : null}
      </div>
      <AssetImage name={t.art} sizes="140px" className="pointer-events-none absolute right-3 bottom-3 h-auto max-h-[62%] w-auto max-w-[44%] object-contain transition-transform duration-500 group-hover:scale-105" />
      {t.live ? <span className="absolute right-4 top-4 z-10 rounded-md bg-amber-soft px-2 py-0.5 text-[0.72rem] font-semibold text-amber">Live</span> : <ArrowRight size={16} className="absolute right-4 top-4 z-10 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-brand" />}
    </Link>
  );
}
