'use client';
import Link from 'next/link';
import {usePathname, useRouter} from 'next/navigation';
import {useEffect, useId, useRef, useState, type KeyboardEvent} from 'react';
import {ChevronDown, ChevronsUpDown, LogOut, PanelLeftClose, PanelLeftOpen, Search, X} from 'lucide-react';
import {activeNav, NAV_GROUPS, searchNav, SIDEBAR, SIDEBAR_SECONDARY, visibleNav, type NavAccess, type NavItem} from '@/constants/nav';
import {cn} from '@/lib/hooks';
import {errorMessage} from '@/api/errors';
import {authRepository} from '@/repositories/auth.repository';
import {toast, useAuth, useSettings} from '@/store';
import {moduleOn, useCan, useMe} from '@/store/shell';
import {Icon} from '../ui/Icon';
import {LogoMark} from '../illustrations';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand';

function Tile({icon, active}: {icon: string; active: boolean}) {
  return (
    <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg transition', active ? 'brand-gradient text-white shadow-[0_6px_14px_-8px_var(--brand)]' : 'text-side-ink-2 group-hover:text-side-ink')}>
      <Icon name={icon} size={18} strokeWidth={active ? 2.2 : 1.9} />
    </span>
  );
}

/** The pages of one module (dropdown and the collapsed-rail flyout). */
function PageLinks({item, current, onNavigate}: {item: NavItem; current: string | null; onNavigate?: () => void}) {
  return (
    <ul className="space-y-0.5">
      {(item.children ?? [{label: item.label, href: item.href}]).map(c => {
        const on = c.href === current;
        return (
          <li key={c.href}>
            <Link
              href={c.href}
              onClick={onNavigate}
              aria-current={on ? 'page' : undefined}
              className={cn('relative flex min-h-9 items-center rounded-lg px-3 py-1.5 text-[0.95rem] leading-snug transition', focusRing, on ? 'bg-orange-soft font-semibold text-[#a24a12] before:absolute before:inset-y-2 before:-left-[11px] before:w-[3px] before:rounded-full before:bg-brand dark:text-orange' : 'text-side-ink-2 hover:bg-side-hover hover:text-side-ink')}>
              {c.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function Sidebar({mobileOpen, onClose, desktopHidden}: {mobileOpen: boolean; onClose: () => void; desktopHidden?: boolean}) {
  const collapsed = useSettings(s => s.sidebarCollapsed);
  return (
    <>
      <div className={cn('hidden shrink-0 transition-[width] duration-200', !desktopHidden && 'lg:block', collapsed ? 'w-[72px]' : 'w-[268px]')}>
        <aside className="sticky top-0 z-40 h-screen">
          <SidebarBody rail={collapsed} />
        </aside>
      </div>
      {mobileOpen ? (
        <div className={cn('fixed inset-0 z-50', !desktopHidden && 'lg:hidden')}>
          <button aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={onClose} />
          <aside className="rise absolute inset-y-0 left-0 w-[86%] max-w-[310px]">
            <SidebarBody rail={false} onClose={onClose} />
          </aside>
        </div>
      ) : null}
    </>
  );
}

/** `rail` = icons only: each icon opens its pages in a flyout. `onClose` is set in the mobile drawer. */
function SidebarBody({rail, onClose}: {rail: boolean; onClose?: () => void}) {
  const pathname = usePathname();
  const router = useRouter();
  const uid = useId();
  const setSettings = useSettings(s => s.set);
  const can = useCan();
  const me = useMe();
  // D9: only modules / pages the user's keys and the /me module flags allow.
  const allowed = (a: NavAccess | undefined) => (!a?.perm || can(a.perm)) && moduleOn(me, a?.module);
  const items = visibleNav([...SIDEBAR, ...SIDEBAR_SECONDARY], allowed);
  const active = activeNav(items, pathname);

  // One module is open at a time. Going to another module opens that one.
  const [open, setOpen] = useState<string | null>(active.module);
  useEffect(() => setOpen(active.module), [active.module]);
  const [query, setQuery] = useState('');
  const [fly, setFly] = useState<{label: string; top: number} | null>(null);
  useEffect(() => {
    setFly(null);
    setQuery('');
  }, [pathname, rail]);

  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({block: 'nearest'});
  }, [pathname, rail]);

  const results = searchNav(items, query);
  const onSearchKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') setQuery('');
    if (e.key === 'Enter' && results[0]) {
      router.push(results[0].href);
      setQuery('');
      onClose?.();
    }
  };

  const showFly = (it: NavItem, el: HTMLElement) => {
    const height = (it.children?.length ?? 1) * 38 + 64;
    setFly({label: it.label, top: Math.max(8, Math.min(el.getBoundingClientRect().top, window.innerHeight - height - 8))});
  };
  const flyItem = fly ? items.find(i => i.label === fly.label) : undefined;

  const railRow = (it: NavItem) => (
    <div key={it.label}>
      <button
        aria-label={it.label}
        aria-expanded={fly?.label === it.label}
        onMouseEnter={e => showFly(it, e.currentTarget)}
        onClick={e => showFly(it, e.currentTarget)}
        className={cn('group grid h-11 w-full place-items-center rounded-xl transition hover:bg-side-hover', fly?.label === it.label && 'bg-side-hover', focusRing)}>
        <Tile icon={it.icon} active={active.module === it.label} />
      </button>
      {/* Next to its button, so Tab goes from the icon into its pages. */}
      {fly && flyItem === it ? (
        <div className="fixed left-[70px] z-50 pl-1.5" style={{top: fly.top}}>
          <div role="group" aria-label={it.label} className="thin-scroll max-h-[calc(100vh-16px)] w-64 overflow-y-auto rounded-2xl border border-line bg-surface p-2 pl-3.5 shadow-pop">
            <p className="px-3 pt-1.5 pb-2 text-[1rem] font-semibold text-ink">{it.label}</p>
            <PageLinks item={it} current={active.page} onNavigate={() => setFly(null)} />
          </div>
        </div>
      ) : null}
    </div>
  );

  const moduleRow = (it: NavItem) => {
    const on = active.module === it.label;
    const expanded = open === it.label;
    const id = `${uid}-${it.href}`;
    return (
      <div key={it.label}>
        <button
          onClick={() => setOpen(expanded ? null : it.label)}
          aria-expanded={expanded}
          aria-controls={expanded ? id : undefined}
          className={cn('group flex min-h-11 w-full items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left text-[1rem] leading-snug transition hover:bg-side-hover', on ? 'font-semibold' : 'font-medium', focusRing)}>
          <Tile icon={it.icon} active={on} />
          <span className="min-w-0 flex-1">{it.label}</span>
          <ChevronDown size={16} aria-hidden className={cn('mr-1 shrink-0 text-side-ink-2 transition-transform duration-200', expanded && 'rotate-180')} />
        </button>
        {expanded ? (
          <div id={id} className="rise my-1 ml-[21px] border-l border-side-line pl-[9px]">
            <PageLinks item={it} current={active.page} onNavigate={onClose} />
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div
      className="relative flex h-full flex-col border-r border-side-line bg-side text-side-ink"
      onMouseLeave={() => setFly(null)}
      onKeyDown={e => {
        if (e.key === 'Escape') setFly(null);
      }}>
      <div className={cn('flex shrink-0 items-center gap-3 px-4 pt-4 pb-3', rail && 'flex-col px-0')}>
        <Link href="/dashboard" onClick={onClose} aria-label="FarmX Warehouse dashboard" className={cn('flex min-w-0 items-center gap-3 rounded-lg', !rail && 'flex-1', focusRing)}>
          <LogoMark size={36} />
          {!rail ? (
            <span className="min-w-0">
              <span className="block text-[1.25rem] leading-tight font-bold tracking-tight">FarmX</span>
              <span className="block text-[0.6rem] font-semibold tracking-[0.18em] text-side-ink-2">WAREHOUSE</span>
            </span>
          ) : null}
        </Link>
        {onClose ? (
          <button onClick={onClose} aria-label="Close menu" className={cn('grid size-9 place-items-center rounded-lg text-side-ink-2 hover:bg-side-hover', focusRing)}>
            <X size={18} />
          </button>
        ) : (
          <button onClick={() => setSettings({sidebarCollapsed: !rail})} aria-label={rail ? 'Expand menu' : 'Collapse menu'} title={rail ? 'Expand menu' : 'Collapse menu'} className={cn('grid size-9 place-items-center rounded-lg text-side-ink-2 hover:bg-side-hover hover:text-side-ink', focusRing)}>
            {rail ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        )}
      </div>

      {!rail ? (
        <label className="mx-3 mb-2 flex h-10 shrink-0 items-center gap-2 rounded-xl border border-side-line bg-side-2 px-3 text-side-ink-2 focus-within:border-brand">
          <Search size={15} className="shrink-0" />
          <input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={onSearchKey} placeholder="Find a page" aria-label="Find a page" className="min-w-0 flex-1 bg-transparent text-[0.95rem] text-side-ink outline-none placeholder:text-side-ink-2" />
          {query ? (
            <button onClick={() => setQuery('')} aria-label="Clear page search" className="grid size-6 place-items-center rounded-md hover:bg-side-hover">
              <X size={14} />
            </button>
          ) : null}
        </label>
      ) : null}

      <nav ref={navRef} aria-label="Main" className="thin-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {!query.trim() || rail ? (
          NAV_GROUPS.map((g, gi) => {
            const rows = items.filter(i => i.group === g);
            if (!rows.length) return null;
            return (
              <div key={g} className={cn(gi > 0 && (rail ? 'mt-2 border-t border-side-line pt-2' : 'mt-4'))}>
                {!rail && gi > 0 ? <p className="px-2 pb-1 text-[0.8rem] font-semibold text-side-ink-2">{g}</p> : null}
                <div className="space-y-0.5">{rows.map(rail ? railRow : moduleRow)}</div>
              </div>
            );
          })
        ) : results.length ? (
          <ul className="space-y-0.5 pt-1">
            {results.map(r => (
              <li key={r.module + r.href}>
                <Link href={r.href} onClick={() => (setQuery(''), onClose?.())} className={cn('block rounded-lg px-3 py-2 hover:bg-side-hover', focusRing)}>
                  <span className="block text-[0.95rem] font-medium text-side-ink">{r.label}</span>
                  <span className="block text-[0.8rem] text-side-ink-2">{r.module}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-3 py-6 text-center text-[0.9rem] text-side-ink-2">No page matches “{query.trim()}”.</p>
        )}
      </nav>

      <AccountMenu rail={rail} onNavigate={onClose} />
    </div>
  );
}

function AccountMenu({rail, onNavigate}: {rail: boolean; onNavigate?: () => void}) {
  const router = useRouter();
  const user = useAuth(s => s.user);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const signOut = async (everywhere = false) => {
    setOpen(false);
    try {
      await (everywhere ? authRepository.logoutAll() : authRepository.logout());
      toast.info(everywhere ? 'Signed out on every device' : 'Signed out');
    } catch (e) {
      // The local session is cleared either way; the server session ends at its idle limit.
      toast.info('Signed out', errorMessage(e));
    }
    router.replace('/login');
  };
  const row = cn('flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[0.95rem] hover:bg-muted', focusRing);

  return (
    <div ref={ref} className="relative shrink-0 border-t border-side-line p-3" onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label="Account menu" className={cn('flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-side-hover', rail && 'justify-center p-1', focusRing)}>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#111318] text-[0.85rem] font-bold text-white dark:bg-white dark:text-[#111318]">{user?.initials ?? ''}</span>
        {!rail ? (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.95rem] font-semibold">{user?.name ?? ''}</span>
              <span className="block truncate text-[0.82rem] text-side-ink-2">{user?.role ?? ''}</span>
            </span>
            <ChevronsUpDown size={16} aria-hidden className="shrink-0 text-side-ink-2" />
          </>
        ) : null}
      </button>
      {open ? (
        <div className="rise absolute bottom-full left-3 z-50 mb-1 w-[236px] rounded-xl border border-line bg-surface p-1.5 text-ink shadow-pop">
          {[
            {label: 'My profile', href: '/account/profile'},
            {label: 'Change password', href: '/account/security'},
            {label: 'Settings', href: '/settings'},
            {label: 'Help and support', href: '/setup/system'},
          ].map(l => (
            <Link key={l.href} href={l.href} onClick={() => (setOpen(false), onNavigate?.())} className={row}>
              {l.label}
            </Link>
          ))}
          <div className="my-1 border-t border-line" />
          <button onClick={() => void signOut(true)} className={row}>
            Sign out of all devices
          </button>
          <button onClick={() => void signOut()} className={cn(row, 'text-red hover:bg-red-soft')}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
