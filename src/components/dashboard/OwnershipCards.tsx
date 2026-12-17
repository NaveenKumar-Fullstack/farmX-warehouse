import {cn} from '@/lib/hooks';
import type {OwnershipKpis, OwnerType} from '@/repositories/dashboard.repository';
import {TONE_BG, TONE_SOFT} from '../ui/primitives';
import {Icon} from '../ui/Icon';
import {money, nf, pctText} from './useDash';

const CARDS: {key: OwnerType; tag: string; icon: string; tone: 'blue' | 'purple' | 'amber'}[] = [
  {key: 'FARMX', tag: 'Purchased', icon: 'boxes', tone: 'blue'},
  {key: 'SOR', tag: 'Sale or return', icon: 'swap', tone: 'purple'},
  {key: 'JIT', tag: 'Vendor title', icon: 'truck', tone: 'amber'},
];

/** FarmX-owned · Vendor-owned (SOR) · Vendor-title (JIT) custody cards from stock/ownership/kpis. */
export function OwnershipCards({kpis}: {kpis: OwnershipKpis}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {CARDS.map(c => {
        const b = kpis[c.key];
        return (
          <div key={c.key} className="rounded-2xl border border-line bg-surface card-pad shadow-card">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                  <span className={cn('size-2 rounded-full', TONE_BG[c.tone])} /> {c.tag}
                </p>
                <p className="mt-1 text-[1.12rem] font-medium">{b.label}</p>
              </div>
              <span className={cn('grid size-10 place-items-center rounded-xl', TONE_SOFT[c.tone])}>
                <Icon name={c.icon} size={20} />
              </span>
            </div>
            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <p className="text-[1.9rem] leading-none font-bold">{nf(b.onHand)}</p>
                <p className="mt-2 text-[0.84rem] text-ink-2">{kpis.unit} on hand</p>
              </div>
              <div className="text-right">
                <span className={cn('rounded-md px-2 py-0.5 text-[0.84rem] font-semibold', TONE_SOFT[c.tone])}>{pctText(b.pctOfTotal)}</span>
                <p className="mt-2 text-[0.74rem] text-ink-3">of total stock</p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-surface-2 px-3.5 py-2.5 text-[0.82rem]">
              <span className="text-ink-2">{c.key === 'SOR' && 'vendorCount' in b ? `${nf(b.vendorCount)} vendors` : 'Stock value'}</span>
              <b>{money(b.value)}</b>
            </div>
          </div>
        );
      })}
    </div>
  );
}
