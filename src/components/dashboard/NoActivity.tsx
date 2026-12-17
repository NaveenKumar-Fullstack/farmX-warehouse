'use client';
import Link from 'next/link';
import {useState} from 'react';
import {CalendarDays, ChevronDown, Plus} from 'lucide-react';
import {rangeOptions} from '@/lib/dateRange';
import {cn} from '@/lib/hooks';
import {useScope} from '@/store';
import {AssetImage} from '../ui/AssetImage';
import {useClickAway} from '../ui/Dropdown';
import {Icon} from '../ui/Icon';

const CREATE = [
  {label: 'Inbound shipment', hint: 'Gate entry with vehicle and documents', href: '/gate/entry', icon: 'download'},
  {label: 'Outbound dispatch', hint: 'Plan a vehicle for staged orders', href: '/dispatch', icon: 'upload'},
  {label: 'Warehouse transfer', hint: 'Move stock to another node', href: '/transfer', icon: 'swap'},
];

/** Figma "No Warehouse Activity Today": shown when the selected node has no movement in the range. */
export function NoActivity({warehouseName}: {warehouseName: string}) {
  const {range, setRange} = useScope();
  const [menu, setMenu] = useState<'create' | 'calendar' | null>(null);
  const ref = useClickAway<HTMLDivElement>(menu !== null, () => setMenu(null));
  return (
    <section className="hero-surface rise relative overflow-hidden rounded-3xl border border-line px-5 py-12 text-center sm:px-10 sm:py-16">
      <AssetImage name="warehouse" priority sizes="(max-width: 640px) 90vw, 580px" className="mx-auto h-auto w-full max-w-[580px]" />
      <h1 className="mt-10 text-[clamp(1.6rem,3vw,2.35rem)] font-extrabold tracking-tight text-ink">No Warehouse Activity Today</h1>
      <p className="mx-auto mt-3 max-w-md text-[0.98rem] leading-relaxed text-ink-2">
        There is no activity at {warehouseName} today.
        <br />
        Change the date to see previous data.
      </p>
      <div ref={ref} className="relative mx-auto mt-7 flex flex-wrap items-start justify-center gap-4">
        <div className="relative">
          <button onClick={() => setMenu(m => (m === 'create' ? null : 'create'))} aria-expanded={menu === 'create'} className="brand-gradient inline-flex h-11 items-center gap-2 rounded-xl px-4 text-[0.92rem] font-semibold text-white shadow-[0_10px_24px_-10px_var(--brand)]">
            <Plus size={17} /> Create Shipment
            <ChevronDown size={15} className={cn('ml-6 transition', menu === 'create' && 'rotate-180')} />
          </button>
          {menu === 'create' ? (
            <div className="rise absolute left-0 top-full z-30 mt-2 w-72 rounded-2xl border border-line bg-surface p-1.5 text-left shadow-pop">
              {CREATE.map(c => (
                <Link key={c.label} href={c.href} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-muted">
                  <span className="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand">
                    <Icon name={c.icon} size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.88rem] font-semibold">{c.label}</span>
                    <span className="block truncate text-[0.76rem] text-ink-3">{c.hint}</span>
                  </span>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
        <div className="relative">
          <button onClick={() => setMenu(m => (m === 'calendar' ? null : 'calendar'))} aria-expanded={menu === 'calendar'} className="inline-flex h-11 items-center gap-2 rounded-xl border border-ink-3/60 bg-surface px-4 text-[0.92rem] font-medium text-ink hover:border-ink">
            <CalendarDays size={16} /> Change Calendar
          </button>
          {menu === 'calendar' ? (
            <div className="rise absolute right-0 top-full z-30 mt-2 w-64 rounded-2xl border border-line bg-surface p-1.5 text-left shadow-pop">
              {rangeOptions().map(p => (
                <button key={p.id} onClick={() => (setRange(p.id), setMenu(null))} className={cn('block w-full rounded-xl px-3 py-2 text-left text-[0.86rem] hover:bg-muted', range === p.id && 'bg-brand-soft font-semibold text-brand')}>
                  {p.label} <span className="text-ink-3">· {p.hint}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
