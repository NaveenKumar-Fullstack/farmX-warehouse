'use client';
import Link from 'next/link';
import {usePathname, useRouter} from 'next/navigation';
import {useState} from 'react';
import {CalendarDays, Menu, Search, Warehouse} from 'lucide-react';
import {TOP_NAV} from '@/constants/nav';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import {cn, useHydrated} from '@/lib/hooks';
import {MOCK_DAY_OPTIONS, type DayId} from '@/mocks/dashboards.mock';
import {useScope, useShell} from '@/store';
import {Notifications, UserMenu} from '../layout/Topbar';
import {Dropdown} from '../ui/Dropdown';
import {Icon} from '../ui/Icon';

/**
 * Pill navigation of the "Warehouse Dashboard" variants (Figma): Dashboard ·
 * Inventory · Orders · Inbound · Outbound · Reports, search, alerts, profile.
 * `wordmark` shows the FarmX logotype (the full-width variant).
 */
export function TopNav({wordmark, dark, menuAlways}: {wordmark?: boolean; dark?: boolean; menuAlways?: boolean}) {
  const pathname = usePathname();
  const router = useRouter();
  const setMenu = useShell(s => s.setMenu);
  const [q, setQ] = useState('');
  return (
    <header className="sticky top-0 z-30 -mx-4 mb-5 px-4 pt-3 pb-2 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface/95 p-2 shadow-[0_8px_30px_-14px_rgba(16,24,40,.25)] sm:gap-3">
        <button onClick={() => setMenu(true)} aria-label="Open menu" className={cn('grid size-10 shrink-0 place-items-center rounded-xl text-ink hover:bg-muted', !menuAlways && 'lg:hidden')}>
          <Menu size={20} />
        </button>
        {wordmark ? (
          <Link href="/dashboard" className="hidden shrink-0 px-2 text-[1.75rem] leading-none font-extrabold tracking-tight italic text-brand xl:block">
            FarmX
          </Link>
        ) : null}
        <nav aria-label="Warehouse" className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto xl:justify-center">
          {TOP_NAV.map(t => {
            const on = t.label === 'Dashboard' ? pathname.startsWith('/dashboard') : pathname.startsWith(t.href);
            return (
              <Link
                key={t.label}
                href={t.href}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[0.88rem] font-medium transition',
                  on ? (dark ? 'bg-[#111318] text-white' : 'brand-gradient text-white shadow-[0_8px_18px_-10px_var(--brand)]') : 'text-ink hover:bg-muted',
                )}>
                <Icon name={t.icon} size={17} />
                {t.label}
              </Link>
            );
          })}
        </nav>
        <form
          onSubmit={e => {
            e.preventDefault();
            router.push(`/search?q=${encodeURIComponent(q)}`);
          }}
          className="hidden h-10 w-[15rem] shrink-0 items-center gap-2 rounded-full border border-line bg-surface-2 px-3.5 focus-within:border-brand min-[1380px]:flex">
          <Search size={16} className="text-ink-3" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search stock, order, SKU..." aria-label="Search" className="h-full min-w-0 flex-1 bg-transparent text-[0.84rem] outline-none placeholder:text-ink-3" />
        </form>
        <Link href="/search" aria-label="Search" className="grid size-10 shrink-0 place-items-center rounded-xl text-ink-2 hover:bg-muted min-[1380px]:hidden">
          <Search size={19} />
        </Link>
        <Notifications />
        <UserMenu />
      </div>
    </header>
  );
}

/** "Warehouse Management / Warehouse Dashboard" heading with warehouse + day selectors. */
export function DashboardHeading({subtitle, day, onDay}: {subtitle: string; day: DayId; onDay: (d: DayId) => void}) {
  const {warehouse, setWarehouse} = useScope();
  const hydrated = useHydrated();
  const options = [{id: 'all', label: 'Main Warehouse', hint: 'All nodes'}, ...MOCK_WAREHOUSES.map(w => ({id: w.id, label: w.short, hint: w.location}))];
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[0.9rem] text-ink-2">Warehouse Management</p>
        <h1 className="mt-0.5 text-[clamp(1.6rem,2.8vw,2.15rem)] leading-tight font-bold tracking-tight">Warehouse Dashboard</h1>
        <p className="mt-1 text-[0.98rem] text-ink-2">{subtitle}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Dropdown value={hydrated ? warehouse : 'all'} options={options} onChange={setWarehouse} icon={<Warehouse size={18} />} ariaLabel="Warehouse" className="h-11 min-w-48 justify-between" />
        <Dropdown value={day} options={MOCK_DAY_OPTIONS} onChange={onDay} align="right" icon={<CalendarDays size={18} />} ariaLabel="Day" className="h-11 min-w-36 justify-between" />
      </div>
    </div>
  );
}
