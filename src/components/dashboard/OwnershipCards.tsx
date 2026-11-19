import {CheckCircle2} from 'lucide-react';
import {MOCK_OWNERSHIP_CARDS} from '@/constants/mockData';
import {cn} from '@/lib/hooks';
import {TONE_BG, TONE_SOFT, TONE_TEXT} from '../ui/primitives';
import {Icon} from '../ui/Icon';

type CardData = (typeof MOCK_OWNERSHIP_CARDS)[number];

/** FarmX-owned · Vendor-owned (SOR) · Vendor-title (JIT) custody cards. */
export function OwnershipCards({cards}: {cards: readonly CardData[]}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {cards.map((c, i) => (
        <div key={c.title} className={cn('rounded-2xl border bg-surface card-pad shadow-card', i === 0 ? 'border-[color-mix(in_srgb,var(--red)_25%,var(--line))]' : 'border-line')}>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                <span className={cn('size-2 rounded-full', TONE_BG[c.tone === 'blue' ? 'green' : c.tone])} /> {c.tag}
              </p>
              <p className="mt-1 text-[1.12rem] font-medium">{c.title}</p>
            </div>
            {c.tone === 'blue' ? <CheckCircle2 size={22} className="text-green" fill="currentColor" stroke="white" /> : null}
            <span className={cn('grid size-10 place-items-center rounded-xl', c.tone === 'red' ? 'text-red' : TONE_SOFT[c.tone])}>
              <Icon name={c.icon} size={20} />
            </span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-[1.9rem] leading-none font-bold">{c.value}</p>
              <p className="mt-2 text-[0.84rem] text-ink-2">{c.sub}</p>
            </div>
            <div className="text-right">
              <span className={cn('rounded-md px-2 py-0.5 text-[0.84rem] font-semibold', c.tone === 'red' ? 'bg-green-soft text-green' : TONE_SOFT[c.tone])}>{c.pct}</span>
              <p className="mt-2 text-[0.74rem] text-ink-3">{c.pctLabel}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl bg-surface-2 px-3.5 py-2.5 text-[0.82rem]">
            <span className="text-ink-2">{c.footL}</span>
            <b className={'footTone' in c && c.footTone ? TONE_TEXT[c.footTone] : ''}>{c.footR}</b>
          </div>
        </div>
      ))}
    </div>
  );
}
