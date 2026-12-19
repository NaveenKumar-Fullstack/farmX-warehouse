'use client';
import Link from 'next/link';
import type {ReactNode} from 'react';
import {ChevronRight} from 'lucide-react';
import {DashHero} from '@/components/dashboard/Hero';
import {CardLink} from '@/components/ui/CardLink';
import {Icon} from '@/components/ui/Icon';
import {SIDEBAR, SIDEBAR_SECONDARY, visibleNav} from '@/constants/nav';
import {cn} from '@/lib/hooks';
import {moduleOn, useCan, useMe} from '@/store/shell';
import type {StatusTone} from '@/types';

const TILE: Partial<Record<StatusTone, string>> = {orange: 'bg-orange-soft text-brand', blue: 'bg-blue-soft text-blue', green: 'bg-green-soft text-green', red: 'bg-red-soft text-red', amber: 'bg-amber-soft text-amber'};

export interface DashKpi {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: string;
  tone: StatusTone;
  href: string;
}

/** Same KPI card as the main dashboard; opens the screen behind the number. */
export function DashKpis({items}: {items: readonly DashKpi[]}) {
  return (
    <div className={cn('grid grid-cols-2 gap-4', items.length % 3 === 0 ? 'lg:grid-cols-3' : 'lg:grid-cols-4')}>
      {items.map(k => (
        <CardLink key={k.label} href={k.href} className="min-w-0 rounded-[20px] border border-line bg-surface p-4 shadow-card">
          <span className="flex items-start justify-between gap-2">
            <span className="pt-1 text-[0.95rem] font-semibold text-ink-2">{k.label}</span>
            <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', TILE[k.tone] ?? 'bg-muted text-ink-2')}>
              <Icon name={k.icon} size={19} />
            </span>
          </span>
          <span className="mt-2 block text-[2rem] leading-none font-bold tracking-tight tabular-nums">{k.value}</span>
          {k.hint ? <span className="mt-2.5 block pr-5 text-[0.88rem] text-ink-2">{k.hint}</span> : null}
        </CardLink>
      ))}
    </div>
  );
}

export function DashPanel({title, note, href, children}: {title: string; note?: string; href?: string; children: ReactNode}) {
  return (
    <section className="min-w-0 rounded-[20px] border border-line bg-surface p-5 shadow-card">
      <div className="mb-4 flex items-baseline gap-3">
        <h2 className="flex-1 text-[1.2rem] font-semibold">
          {title} {note ? <span className="text-[0.88rem] font-normal text-ink-3">{note}</span> : null}
        </h2>
        {href ? (
          <Link href={href} className="text-[0.9rem] font-semibold whitespace-nowrap text-brand hover:underline">
            View all
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** Label, share bar and count per row; each row opens its screen when it has one. */
export function BarRows({rows, empty}: {rows: readonly {label: string; value: number; href?: string}[]; empty: string}) {
  const max = Math.max(1, ...rows.map(r => r.value));
  if (!rows.some(r => r.value > 0)) return <p className="py-6 text-center text-[0.92rem] text-ink-3">{empty}</p>;
  return (
    <ul className="space-y-1">
      {rows.map(r => {
        const line = (
          <>
            <span className="truncate text-ink-2" title={r.label}>{r.label}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-track">
              <span className="block h-full rounded-full bg-brand" style={{width: `${(r.value / max) * 100}%`}} />
            </span>
            <b className="text-right tabular-nums">{r.value.toLocaleString('en-IN')}</b>
          </>
        );
        const cls = 'grid min-h-9 grid-cols-[minmax(0,9rem)_1fr_3.5rem] items-center gap-3 text-[0.95rem]';
        return <li key={r.label}>{r.href ? <Link href={r.href} className={cn(cls, '-mx-2 rounded-lg px-2 hover:bg-muted')}>{line}</Link> : <div className={cls}>{line}</div>}</li>;
      })}
    </ul>
  );
}

/** A module's dashboard: hero, live content, then every page of the module the user may open. */
export function ModuleDashboard({module, title, subtitle, onRefresh, filters, children}: {module: string; title: string; subtitle: string; onRefresh?: () => void; filters?: ReactNode; children?: ReactNode}) {
  const can = useCan();
  const me = useMe();
  const item = visibleNav([...SIDEBAR, ...SIDEBAR_SECONDARY], a => (!a?.perm || can(a.perm)) && moduleOn(me, a?.module)).find(i => i.label === module);
  const pages = item?.children?.filter(c => c.href !== item.href) ?? [];
  return (
    <div className="rise space-y-5">
      <DashHero title={title} subtitle={subtitle} onRefresh={onRefresh}>
        {filters}
      </DashHero>
      {children}
      {pages.length ? (
        <section>
          <h2 className="mb-3 text-[1.2rem] font-semibold">Go to</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {pages.map(p => (
              <Link key={p.href} href={p.href} className="group flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[1rem] font-semibold shadow-card transition hover:border-brand/50 hover:shadow-pop">
                <span className="min-w-0 flex-1">{p.label}</span>
                <ChevronRight size={17} className="shrink-0 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-brand" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
