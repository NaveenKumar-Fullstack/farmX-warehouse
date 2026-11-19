'use client';
import Link from 'next/link';
import {usePathname, useRouter} from 'next/navigation';
import {useState} from 'react';
import {ChevronDown, ChevronsLeft, LogOut, X} from 'lucide-react';
import {SIDEBAR, SIDEBAR_SECONDARY} from '@/constants/nav';
import {cn} from '@/lib/hooks';
import {toast, useAuth, useSettings} from '@/store';
import {Icon} from '../ui/Icon';
import {LogoMark} from '../illustrations';

type Item = {label: string; href: string; icon: string; match?: readonly string[]; children?: readonly {label: string; href: string; match?: readonly string[]}[]};

function NavItem({item, active, collapsed, onNavigate}: {item: Item; active: boolean; collapsed: boolean; onNavigate?: () => void}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(active);
  if (item.children && !collapsed) {
    const expanded = open || active;
    return (
      <div>
        <div className={cn('group relative flex h-11 items-center rounded-xl text-[0.9rem] font-medium transition', active ? 'brand-gradient text-white shadow-[0_10px_24px_-12px_var(--brand)]' : 'text-side-ink hover:bg-white/[.06] hover:text-white')}>
          <Link href={item.href} onClick={onNavigate} aria-current={active ? 'page' : undefined} className="flex h-full min-w-0 flex-1 items-center gap-3 pl-3">
            <Icon name={item.icon} size={18} className={cn('shrink-0', active ? 'text-white' : 'text-side-ink-2 group-hover:text-white')} />
            <span className="truncate">{item.label}</span>
          </Link>
          <button onClick={() => setOpen(!expanded)} aria-expanded={expanded} aria-label={`${expanded ? 'Hide' : 'Show'} ${item.label} pages`} className="grid h-full w-10 place-items-center">
            <ChevronDown size={16} className={cn('transition', expanded && 'rotate-180')} />
          </button>
        </div>
        {expanded ? (
          <div className="mt-1 ml-[22px] space-y-0.5 border-l border-white/[.09] pl-3">
            {item.children.map(c => {
              const on = pathname === c.href || (c.href !== item.href && pathname.startsWith(`${c.href}/`)) || !!c.match?.some(m => pathname === m || pathname.startsWith(`${m}/`));
              return (
                <Link key={c.href} href={c.href} onClick={onNavigate} aria-current={on ? 'page' : undefined} className={cn('flex h-9 items-center gap-2 rounded-lg px-3 text-[0.84rem] transition', on ? 'bg-white/[.08] font-semibold text-white' : 'text-side-ink-2 hover:bg-white/[.05] hover:text-white')}>
                  <span className={cn('size-1.5 rounded-full', on ? 'bg-brand' : 'bg-side-ink-2/50')} />
                  {c.label}
                </Link>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex h-11 items-center gap-3 rounded-xl px-3 text-[0.9rem] font-medium transition',
        active ? 'brand-gradient text-white shadow-[0_10px_24px_-12px_var(--brand)]' : 'text-side-ink hover:bg-white/[.06] hover:text-white',
        collapsed && 'justify-center px-0',
      )}>
      <Icon name={item.icon} size={18} className={cn('shrink-0', active ? 'text-white' : 'text-side-ink-2 group-hover:text-white')} />
      {!collapsed ? <span className="truncate">{item.label}</span> : null}
    </Link>
  );
}

export function Sidebar({mobileOpen, onClose}: {mobileOpen: boolean; onClose: () => void}) {
  const pathname = usePathname();
  const router = useRouter();
  const collapsed = useSettings(s => s.sidebarCollapsed);
  const setSettings = useSettings(s => s.set);
  const {user, logout} = useAuth();
  const [menu, setMenu] = useState(false);

  const isActive = (it: Item) => (it.match ?? [it.href]).some(m => pathname === m || pathname.startsWith(`${m}/`));

  const signOut = () => {
    logout();
    toast.info('Signed out');
    router.replace('/login');
  };

  const body = (isMobile: boolean) => {
    const c = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col bg-side text-side-ink">
        <div className={cn('flex h-[74px] items-center gap-3 px-5', c && 'justify-center px-0')}>
          <LogoMark size={38} />
          {!c ? (
            <div className="min-w-0 flex-1">
              <p className="text-[1.1rem] leading-tight font-bold text-white">FarmX</p>
              <p className="text-[0.62rem] font-semibold tracking-[0.2em] text-side-ink-2">WAREHOUSE</p>
            </div>
          ) : null}
          {isMobile ? (
            <button onClick={onClose} aria-label="Close menu" className="grid size-9 place-items-center rounded-lg text-side-ink-2 hover:bg-white/10">
              <X size={18} />
            </button>
          ) : null}
        </div>
        <nav aria-label="Main" className="thin-scroll flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {SIDEBAR.map(it => (
            <NavItem key={it.href} item={it} active={isActive(it)} collapsed={c} onNavigate={isMobile ? onClose : undefined} />
          ))}
          <div className="!my-4 border-t border-white/[.07]" />
          {SIDEBAR_SECONDARY.map(it => (
            <NavItem key={it.href} item={it} active={isActive(it)} collapsed={c} onNavigate={isMobile ? onClose : undefined} />
          ))}
        </nav>
        <div className="relative px-3 pb-4">
          <div aria-hidden className="pointer-events-none absolute -bottom-10 -left-10 size-44 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--brand)_55%,transparent),transparent_70%)] opacity-60" />
          {!isMobile ? (
            <button
              onClick={() => setSettings({sidebarCollapsed: !collapsed})}
              className={cn('relative mb-2 hidden h-9 w-full items-center gap-2 rounded-lg px-3 text-[0.8rem] text-side-ink-2 hover:bg-white/[.06] hover:text-white lg:flex', c && 'justify-center px-0')}
              aria-label={c ? 'Expand sidebar' : 'Collapse sidebar'}>
              <ChevronsLeft size={16} className={cn('transition', c && 'rotate-180')} />
              {!c ? 'Collapse' : null}
            </button>
          ) : null}
          <div className="relative">
            <button onClick={() => setMenu(m => !m)} className={cn('flex w-full items-center gap-3 rounded-xl border border-white/[.08] bg-side-2 p-2.5 text-left', c && 'justify-center p-1.5')} aria-expanded={menu}>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-[0.9rem] font-bold text-[#111318]">{user?.initials ?? 'A'}</span>
              {!c ? (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.88rem] font-semibold text-white">{user?.name ?? 'Aisha'}</span>
                    <span className="block truncate text-[0.74rem] text-side-ink-2">{user?.role ?? 'Warehouse Manager'}</span>
                  </span>
                  <ChevronDown size={16} className={cn('text-side-ink-2 transition', menu && 'rotate-180')} />
                </>
              ) : null}
            </button>
            {menu ? (
              <div className="rise absolute bottom-full left-0 z-10 mb-2 w-full min-w-48 rounded-xl border border-white/10 bg-side-2 p-1.5 shadow-pop">
                <Link href="/settings" onClick={() => (setMenu(false), isMobile && onClose())} className="block rounded-lg px-3 py-2 text-[0.85rem] hover:bg-white/[.06]">
                  Profile & settings
                </Link>
                <Link href="/help" onClick={() => (setMenu(false), isMobile && onClose())} className="block rounded-lg px-3 py-2 text-[0.85rem] hover:bg-white/[.06]">
                  Help & support
                </Link>
              </div>
            ) : null}
          </div>
          <button onClick={signOut} className={cn('relative mt-3 flex items-center gap-2 px-2 text-[0.86rem] text-side-ink hover:text-white', c && 'mx-auto px-0')}>
            <LogOut size={16} /> {!c ? 'Sign Out' : null}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Outer column paints the dark rail the full page height; inner part stays pinned. */}
      <div className={cn('hidden shrink-0 bg-side transition-[width] duration-300 lg:block', collapsed ? 'w-[84px]' : 'w-[264px]')}>
        <aside className="sticky top-0 h-screen">{body(false)}</aside>
      </div>
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-black/50" onClick={onClose} />
          <aside className="rise absolute inset-y-0 left-0 w-[82%] max-w-[290px]">{body(true)}</aside>
        </div>
      ) : null}
    </>
  );
}
