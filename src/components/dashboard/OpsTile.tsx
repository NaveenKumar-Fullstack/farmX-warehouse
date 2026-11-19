'use client';
import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import {cn} from '@/lib/hooks';
import type {OpsTile as Tile} from '@/types';
import {Ring} from '../charts';
import {BoxArt, DockArt, ForkliftArt, RackArt, TruckArt} from '../illustrations';
import {Progress, TONE_TEXT} from '../ui/primitives';
import {Icon} from '../ui/Icon';

const ART = {truck: TruckArt, forklift: ForkliftArt, rack: RackArt, dock: DockArt, box: BoxArt};
const ICON = {truck: 'truck', forklift: 'forklift', rack: 'cart', dock: 'grid', box: 'calendar'} as const;

/** Operations tile with a pictorial illustration (Inbound & Gate, Put-away, …). */
export function OpsTile({t}: {t: Tile}) {
  const Art = ART[t.art];
  return (
    <Link href={t.href} className="group relative flex min-h-[150px] overflow-hidden rounded-2xl border border-line bg-surface card-pad shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-orange-soft text-orange">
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
      <Art className="pointer-events-none absolute bottom-2 right-2 h-[62%] max-w-[46%] transition-transform duration-500 group-hover:scale-105" />
      {t.live ? <span className="absolute right-4 top-4 z-10 rounded-md bg-amber-soft px-2 py-0.5 text-[0.72rem] font-semibold text-amber">Live</span> : <ArrowRight size={16} className="absolute right-4 top-4 z-10 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-brand" />}
    </Link>
  );
}
