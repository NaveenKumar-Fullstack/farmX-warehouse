'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {CalendarDays, RefreshCw, Sun} from 'lucide-react';
import {MOCK_LAST_UPDATED, MOCK_WAREHOUSES} from '@/constants/mockData';
import {MOCK_DATE_PRESETS, type RangeId} from '@/mocks/dashboards.mock';
import {DASH_TABS} from '@/constants/nav';
import {cn, useHydrated} from '@/lib/hooks';
import {toast, useAuth, useScope} from '@/store';
import {Dropdown} from '../ui/Dropdown';
import {AssetImage} from '../ui/AssetImage';

export const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
};

/** "☀ Good Morning, Aisha 👋" pill (Figma hero). */
export function GreetingPill() {
  const user = useAuth(s => s.user);
  const hydrated = useHydrated();
  return (
    <span className="inline-flex h-[38px] items-center gap-2.5 rounded-xl border border-line bg-surface/80 px-3.5 text-[1.12rem] font-semibold text-ink shadow-card">
      <Sun size={16} className="text-[#f5a524]" />
      {hydrated ? greeting() : 'Good Morning'}, {(hydrated && user?.name) || 'Aisha'} <span aria-hidden>👋</span>
    </span>
  );
}

/** "● Live • Updated 27 Nov 2026, 10:42 AM (2 min ago) ↻" */
export function LiveStatus({onRefresh}: {onRefresh?: () => void}) {
  const [spin, setSpin] = useState(false);
  return (
    <span className="inline-flex items-center gap-2 text-[0.92rem] text-ink-2">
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
  );
}

const RANGE_SHORT: Record<RangeId, string> = {today: 'Today', week: 'This Week', month: 'This Month', 'last-month': 'Last Month'};

/** Hero filters: "All Warehouses ▾" and "Today ▾" (shared through the scope store). */
export function HeroFilters({className, compact}: {className?: string; compact?: boolean}) {
  const {warehouse, setWarehouse, range, setRange} = useScope();
  const hydrated = useHydrated();
  const btn = cn('rounded-xl border-line bg-surface font-semibold shadow-[0_2px_10px_-4px_rgba(16,24,40,.16)]', compact ? 'h-[44px] min-w-[10rem] justify-between px-4 text-[1.05rem]' : 'h-[44px] px-4 text-[1.05rem]');
  return (
    <div className={cn('flex flex-wrap gap-2.5', className)}>
      <Dropdown
        value={hydrated ? warehouse : 'all'}
        onChange={setWarehouse}
        ariaLabel="Warehouse"
        className={btn}
        options={[{id: 'all', label: 'All Warehouses'}, ...MOCK_WAREHOUSES.map(w => ({id: w.id, label: w.short}))]}
      />
      <Dropdown
        value={hydrated ? range : 'today'}
        onChange={setRange}
        ariaLabel="Date range"
        className={btn}
        label={RANGE_SHORT[hydrated ? range : 'today']}
        options={MOCK_DATE_PRESETS.map(p => ({id: p.id, label: RANGE_SHORT[p.id], hint: p.label}))}
      />
    </div>
  );
}

/** Dashboard hero card (greeting, live status, title, filters, warehouse illustration). */
export function DashHero({title, subtitle = 'Everything moving through the node — in real time.', children, live = true, onRefresh, badge, art}: {title: string; subtitle?: string; children?: ReactNode; live?: boolean; onRefresh?: () => void; badge?: ReactNode | false; art?: ReactNode}) {
  return (
    <section className="relative overflow-hidden rounded-[26px] border border-line px-4 py-4 shadow-card [background:var(--dash-hero)] md:pr-0">
      <div className="relative grid items-center gap-4 md:grid-cols-[1fr_minmax(0,400px)]">
        <div className="min-w-0 py-1">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {badge === false ? null : (badge ?? <GreetingPill />)}
            {live ? <LiveStatus onRefresh={onRefresh} /> : null}
          </div>
          <h1 className="mt-5 text-[clamp(1.9rem,3.2vw,2.75rem)] leading-[1.05] font-extrabold tracking-[-0.02em] text-ink">{title}</h1>
          <p className="mt-2.5 text-[1.07rem] text-ink-2">{subtitle}</p>
          <div className="mt-6">{children ?? <HeroFilters />}</div>
        </div>
        {art ?? <AssetImage name="warehouse" priority sizes="400px" className="hidden h-auto w-full self-start md:block" />}
      </div>
    </section>
  );
}

/** Kept for older screens that show a caption pill instead of the greeting. */
export const HeroBadge = ({children, greeting: g}: {children: ReactNode; greeting?: boolean}) => (
  <span className={cn('inline-flex items-center gap-2 rounded-full border border-[#f6c89b] bg-[#fff1df] px-3.5 py-1.5 font-semibold text-[#c2410c] dark:border-[#5a3a1e] dark:bg-[#2e1f12] dark:text-[#ffb37a]', g ? 'text-[1.02rem]' : 'text-[0.76rem] tracking-[0.12em] uppercase')}>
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

/** Figma tab bar: Overview · Real-time Stock · Order Status · Ownership · SLA · Alerts & My Tasks. */
export function DashTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard views" className="my-6 rounded-2xl border border-line bg-surface/80 p-1.5 shadow-card">
      <div className="no-scrollbar flex gap-1 overflow-x-auto">
        {DASH_TABS.map(t => {
          const on = pathname === t.href || t.match.some(m => pathname.startsWith(m));
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? 'page' : undefined}
              className={cn('inline-flex h-[38px] shrink-0 items-center rounded-[10px] px-3.5 text-[1.07rem] font-semibold whitespace-nowrap transition', on ? 'bg-maroon text-white shadow-[0_6px_14px_-8px_var(--maroon)]' : 'text-ink-2 hover:bg-muted hover:text-ink')}>
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** "← BACK TO DASHBOARD" + title + count, used by Search. */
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
