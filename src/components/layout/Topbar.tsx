'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';
import {useTheme} from 'next-themes';
import {Bell, Check, ChevronDown, Laptop, MapPin, Menu, Moon, Search, Settings, Sun} from 'lucide-react';
import {MOCK_NOTIFICATIONS, MOCK_WAREHOUSES} from '@/constants/mockData';
import {cn, useHydrated} from '@/lib/hooks';
import {useAuth, useInbox, useScope} from '@/store';

function useClickAway<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const on = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', on);
    document.addEventListener('keydown', key);
    return () => (document.removeEventListener('mousedown', on), document.removeEventListener('keydown', key));
  }, [open, close]);
  return ref;
}

function WarehousePicker() {
  const {warehouse, setWarehouse} = useScope();
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const ref = useClickAway<HTMLDivElement>(open, () => setOpen(false));
  const current = MOCK_WAREHOUSES.find(w => w.id === warehouse);
  const label = hydrated && current ? current.short : `All Warehouses (${MOCK_WAREHOUSES.length})`;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[0.95rem] font-semibold shadow-card hover:border-line-strong">
        <MapPin size={15} className="text-brand" />
        <span className="max-w-[9rem] truncate sm:max-w-none">{label}</span>
        <ChevronDown size={15} className="text-ink-3" />
      </button>
      {open ? (
        <div className="rise absolute left-0 top-12 z-40 w-72 rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
          {[{id: 'all', short: `All Warehouses (${MOCK_WAREHOUSES.length})`, location: 'Every node'}, ...MOCK_WAREHOUSES].map(w => (
            <button
              key={w.id}
              onClick={() => (setWarehouse(w.id), setOpen(false))}
              className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-muted', warehouse === w.id && 'bg-brand-soft')}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.88rem] font-semibold">{w.short}</span>
                <span className="block truncate text-[0.76rem] text-ink-3">{w.location}</span>
              </span>
              {warehouse === w.id ? <Check size={16} className="text-brand" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ThemeSwitch({compact}: {compact?: boolean}) {
  const {theme, setTheme} = useTheme();
  const hydrated = useHydrated();
  const opts = [
    {id: 'light', icon: Sun, label: 'Light'},
    {id: 'dark', icon: Moon, label: 'Dark'},
    {id: 'system', icon: Laptop, label: 'System'},
  ];
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-xl border border-line bg-surface-2 p-1">
      {opts.map(o => {
        const on = hydrated && theme === o.id;
        return (
          <button key={o.id} role="radio" aria-checked={on} aria-label={o.label} onClick={() => setTheme(o.id)} className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[0.8rem] font-medium', on ? 'bg-surface text-brand shadow-card' : 'text-ink-3 hover:text-ink')}>
            <o.icon size={15} />
            {!compact ? o.label : null}
          </button>
        );
      })}
    </div>
  );
}

export function Notifications() {
  const [open, setOpen] = useState(false);
  const {read, markRead} = useInbox();
  const hydrated = useHydrated();
  const ref = useClickAway<HTMLDivElement>(open, () => setOpen(false));
  const unread = MOCK_NOTIFICATIONS.filter(n => n.unread && !read.includes(n.id));
  const count = hydrated ? unread.length : 0;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} aria-label={`Notifications${count ? `, ${count} unread` : ''}`} className="relative grid size-10 place-items-center rounded-xl text-ink-2 hover:bg-muted hover:text-ink">
        <Bell size={19} />
        {count ? <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[0.62rem] font-bold text-white ring-2 ring-surface">{count}</span> : null}
      </button>
      {open ? (
        <div className="rise absolute right-0 top-12 z-40 w-[22rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-line bg-surface shadow-pop">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold">Notifications</p>
            <button onClick={() => markRead(MOCK_NOTIFICATIONS.map(n => n.id))} className="text-[0.8rem] font-semibold text-brand">
              Mark all as read
            </button>
          </div>
          <div className="thin-scroll max-h-80 overflow-y-auto">
            {MOCK_NOTIFICATIONS.slice(0, 5).map(n => (
              <Link key={n.id} href="/search" onClick={() => (markRead([n.id]), setOpen(false))} className="flex gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-surface-2">
                <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.unread && !read.includes(n.id) ? 'bg-brand' : 'bg-transparent')} />
                <span className="min-w-0">
                  <span className="line-clamp-2 block text-[0.85rem] font-medium">{n.title}</span>
                  <span className="text-[0.76rem] text-ink-3">{n.time}</span>
                </span>
              </Link>
            ))}
          </div>
          <Link href="/search" onClick={() => setOpen(false)} className="block py-3 text-center text-[0.84rem] font-semibold text-brand">
            View all notifications
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export function UserMenu() {
  const {user} = useAuth();
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);
  const ref = useClickAway<HTMLDivElement>(open, () => setOpen(false));
  const name = hydrated && user ? user.name : 'Aisha';
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 hover:bg-muted">
        <span className="grid size-9 place-items-center rounded-full bg-[#111318] text-[0.88rem] font-bold text-white dark:bg-white dark:text-[#111318]">{name[0]}</span>
        <span className="hidden text-[0.9rem] font-semibold sm:block">{name}</span>
        <ChevronDown size={15} className="hidden text-ink-3 sm:block" />
      </button>
      {open ? (
        <div className="rise absolute right-0 top-12 z-40 w-64 rounded-2xl border border-line bg-surface p-3 shadow-pop">
          <p className="font-semibold">{name}</p>
          <p className="text-[0.8rem] text-ink-3">{hydrated && user ? user.email : 'aisha@farmx.in'}</p>
          <div className="mt-3">
            <ThemeSwitch compact />
          </div>
          <Link href="/settings" onClick={() => setOpen(false)} className="mt-3 flex items-center gap-2 rounded-lg px-2 py-2 text-[0.86rem] hover:bg-muted">
            <Settings size={15} /> Appearance & settings
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export function Topbar({onMenu}: {onMenu: () => void}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');

  // ⌘K / Ctrl+K focuses search
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:h-[72px] lg:px-8">
        <button onClick={onMenu} aria-label="Open menu" className="grid size-10 place-items-center rounded-xl text-ink hover:bg-muted lg:hidden">
          <Menu size={20} />
        </button>
        <WarehousePicker />
        <form
          onSubmit={e => {
            e.preventDefault();
            router.push(`/search?q=${encodeURIComponent(q)}`);
          }}
          className="mx-auto hidden h-11 w-full max-w-[36rem] items-center gap-2 rounded-full border border-line bg-surface px-4 shadow-card focus-within:border-brand md:flex">
          <Search size={16} className="text-ink-3" />
          <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Search batch, bin, order or vehicle..." aria-label="Search" className="h-full min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none placeholder:text-ink-3" />
          <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[0.7rem] text-ink-3">⌘K</kbd>
        </form>
        <div className="ml-auto flex items-center gap-1 sm:gap-2 md:ml-0">
          <Link href="/search" aria-label="Search" className="grid size-10 place-items-center rounded-xl text-ink-2 hover:bg-muted md:hidden">
            <Search size={19} />
          </Link>
          <Notifications />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
