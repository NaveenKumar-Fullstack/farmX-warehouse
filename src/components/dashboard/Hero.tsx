'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {CalendarDays, RefreshCw, Sun} from 'lucide-react';
import {MOCK_LAST_UPDATED} from '@/constants/mockData';
import {MOCK_DATE_PRESETS} from '@/mocks/dashboards.mock';
import {DASH_TABS} from '@/constants/nav';
import {cn, useHydrated} from '@/lib/hooks';
import {toast, useScope} from '@/store';
import {Dropdown} from '../ui/Dropdown';
import {Icon} from '../ui/Icon';
import {AssetImage} from '../ui/AssetImage';

/** Dashboard hero card (badge, live status, title, date range, warehouse illustration). */
export function DashHero({badge, title, subtitle = 'Everything moving through the node — in real time.', children, live = true, onRefresh}: {badge: ReactNode; title: string; subtitle?: string; children?: ReactNode; live?: boolean; onRefresh?: () => void}) {
  const [spin, setSpin] = useState(false);
  return (
    <section className="hero-surface relative overflow-hidden rounded-3xl border border-line card-pad md:p-8">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--brand)_14%,transparent),transparent_70%)]" />
      <div className="relative grid items-center gap-6 md:grid-cols-[1fr_minmax(0,380px)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            {badge}
            {live ? (
              <span className="inline-flex items-center gap-2 text-[0.84rem] text-ink-2">
                <span className="pulse-dot size-2 rounded-full bg-green" /> Live • Updated {MOCK_LAST_UPDATED} (2 min ago)
                <button
                  onClick={() => {
                    setSpin(true);
                    onRefresh?.();
                    toast.success('Dashboard refreshed');
                    setTimeout(() => setSpin(false), 700);
                  }}
                  aria-label="Refresh"
                  className="text-ink-3 hover:text-brand">
                  <RefreshCw size={15} className={cn(spin && 'animate-spin')} />
                </button>
              </span>
            ) : null}
          </div>
          <h1 className="mt-4 text-[clamp(1.7rem,3.2vw,2.6rem)] leading-tight font-extrabold tracking-tight text-ink">{title}</h1>
          <p className="mt-2 text-[0.98rem] text-ink-2">{subtitle}</p>
          <div className="mt-5">{children ?? <DateRange />}</div>
        </div>
        <AssetImage name="warehouse" priority sizes="380px" className="hidden h-auto w-full md:block" />
      </div>
    </section>
  );
}

export const HeroBadge = ({children, greeting}: {children: ReactNode; greeting?: boolean}) => (
  <span className={cn('inline-flex items-center gap-2 rounded-full border border-[#f6c89b] bg-[#fff1df] px-3.5 py-1.5 font-semibold text-[#c2410c] dark:border-[#5a3a1e] dark:bg-[#2e1f12] dark:text-[#ffb37a]', greeting ? 'text-[1.02rem]' : 'text-[0.76rem] tracking-[0.12em] uppercase')}>
    <Sun size={15} className="text-[#f59e0b]" />
    {children}
  </span>
);

/** Dashboard date range (shared through the scope store, so every tab uses the same range). */
export function DateRange() {
  const range = useScope(s => s.range);
  const setRange = useScope(s => s.setRange);
  const hydrated = useHydrated();
  return <Dropdown value={hydrated ? range : 'month'} options={MOCK_DATE_PRESETS} onChange={setRange} icon={<CalendarDays size={16} className="text-ink-3" />} ariaLabel="Date range" />;
}

/** Dashboard tab row (Overview · Real-time Stock · …). */
export function DashTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard views" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-5 sm:mx-0 sm:px-0">
      {DASH_TABS.map(t => {
        const on = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-[0.88rem] font-medium transition',
              on ? 'brand-gradient border-transparent text-white shadow-[0_10px_24px_-12px_var(--brand)]' : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink',
            )}>
            <Icon name={t.icon} size={16} />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** "← BACK TO DASHBOARD" + title + count, used by Alerts and Search. */
export function SubPageHeader({title, count, subtitle}: {title: string; count?: string; subtitle: string}) {
  return (
    <div className="mb-5">
      <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[0.74rem] font-semibold tracking-[0.12em] text-ink-3 uppercase hover:text-brand">
        ← Back to dashboard
      </Link>
      <div className="mt-2 flex flex-wrap items-baseline gap-3">
        <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] font-extrabold tracking-tight">{title}</h1>
        {count ? <span className="rounded-md bg-green-soft px-2 py-0.5 text-[0.76rem] font-semibold text-green">{count}</span> : null}
      </div>
      <p className="mt-1 max-w-3xl text-[0.95rem] text-ink-2">{subtitle}</p>
    </div>
  );
}
