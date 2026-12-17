'use client';
import Link from 'next/link';
import {usePathname, useRouter} from 'next/navigation';
import {useState} from 'react';
import {ChevronDown, LogOut, X} from 'lucide-react';
import {SIDEBAR, SIDEBAR_SECONDARY, visibleNav, type NavAccess, type NavItem} from '@/constants/nav';
import {cn} from '@/lib/hooks';
import {errorMessage} from '@/api/errors';
import {authRepository} from '@/repositories/auth.repository';
import {toast, useAuth, useSettings} from '@/store';
import {moduleOn, useCan, useMe} from '@/store/shell';
import {Icon} from '../ui/Icon';
import {LogoMark} from '../illustrations';

const hit = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
const childOn = (pathname: string, c: {href: string; match?: readonly string[]}) => pathname === c.href || !!c.match?.some(m => hit(pathname, m));

/** One module row. Modules with children open a dropdown (Figma caret on the right). */
function ModuleRow({item, active, collapsed, onNavigate}: {item: NavItem; active: boolean; collapsed: boolean; onNavigate?: () => void}) {
  const pathname = usePathname();
  const [open, setOpen] = useState<boolean | null>(null);
  // Figma: the module you are in is open; the caret toggles any module's pages.
  const expanded = open ?? active;
  const rowCls = cn(
    'group relative flex min-h-[48px] items-center rounded-xl text-[1.07rem] leading-[1.35] text-side-ink transition',
    active ? 'font-semibold' : 'font-medium hover:bg-side-hover',
  );
  const icon = <Icon name={item.icon} size={20} strokeWidth={active ? 2.4 : 1.9} className="shrink-0 text-side-ink" />;

  if (collapsed || !item.children) {
    return (
      <Link href={item.href} onClick={onNavigate} title={collapsed ? item.label : undefined} aria-current={active ? 'page' : undefined} className={cn(rowCls, 'gap-3 py-3 pl-[22px] pr-3', collapsed && 'justify-center px-0')}>
        {icon}
        {!collapsed ? <span className="max-w-[9.6rem]">{item.label}</span> : null}
      </Link>
    );
  }
  return (
    <div>
      <div className={rowCls}>
        <Link href={item.href} onClick={onNavigate} aria-current={active ? 'page' : undefined} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-[22px]">
          {icon}
          <span className="max-w-[9.6rem]">{item.label}</span>
        </Link>
        <button onClick={() => setOpen(!expanded)} aria-expanded={expanded} aria-label={`${expanded ? 'Hide' : 'Show'} ${item.label} pages`} className="grid size-12 shrink-0 place-items-center">
          <ChevronDown size={18} strokeWidth={2} className={cn('text-side-ink transition', expanded && 'rotate-180')} />
        </button>
      </div>
      {expanded ? (
        <div className="mb-3 ml-[32px] space-y-0.5 border-l border-side-line pl-[6px]">
          {item.children.map(c => {
            const on = childOn(pathname, c);
            return (
              <Link key={c.href + c.label} href={c.href} onClick={onNavigate} aria-current={on ? 'page' : undefined} className={cn('flex min-h-9 items-center rounded-[10px] px-3 py-1.5 text-[1.07rem] leading-snug text-side-ink transition', on ? 'bg-chip font-medium' : 'hover:bg-side-hover')}>
                <span className="max-w-[11.5rem]">{c.label}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function Sidebar({mobileOpen, onClose, desktopHidden}: {mobileOpen: boolean; onClose: () => void; desktopHidden?: boolean}) {
  const pathname = usePathname();
  const router = useRouter();
  const collapsed = useSettings(s => s.sidebarCollapsed);
  const user = useAuth(s => s.user);
  const [menu, setMenu] = useState(false);
  const can = useCan();
  const me = useMe();
  // D9: only modules / pages the user's keys and the /me module flags allow.
  const allowed = (a: NavAccess | undefined) => (!a?.perm || can(a.perm)) && moduleOn(me, a?.module);
  const primary = visibleNav(SIDEBAR, allowed);
  const secondary = visibleNav(SIDEBAR_SECONDARY, allowed);

  // The most specific module wins, so /dashboard/orders lights Order Fulfilment only.
  const all = [...primary, ...secondary];
  const score = (it: NavItem) => Math.max(-1, ...[it.href, ...(it.match ?? []), ...(it.children ?? []).flatMap(c => [c.href, ...(c.match ?? [])])].filter(m => hit(pathname, m)).map(m => m.length));
  const best = all.reduce<{label: string; s: number}>((b, it) => (score(it) > b.s ? {label: it.label, s: score(it)} : b), {label: '', s: -1}).label;

  const signOut = async (everywhere = false) => {
    setMenu(false);
    try {
      await (everywhere ? authRepository.logoutAll() : authRepository.logout());
      toast.info(everywhere ? 'Signed out on every device' : 'Signed out');
    } catch (e) {
      // The local session is cleared either way; the server session ends at its idle limit.
      toast.info('Signed out', errorMessage(e));
    }
    router.replace('/login');
  };

  const body = (isMobile: boolean) => {
    const c = collapsed && !isMobile;
    const close = isMobile ? onClose : undefined;
    return (
      <div className="relative flex h-full flex-col overflow-hidden border-r border-side-line bg-side text-side-ink">
        <div className={cn('flex h-[78px] shrink-0 items-center gap-3 px-3.5', c && 'justify-center px-0')}>
          <LogoMark size={38} />
          {!c ? (
            <div className="min-w-0 flex-1">
              <p className="text-[1.3rem] leading-tight font-bold tracking-tight text-side-ink">FarmX</p>
              <p className="text-[0.6rem] font-semibold tracking-[0.18em] text-side-ink">WAREHOUSE</p>
            </div>
          ) : null}
          {isMobile ? (
            <button onClick={onClose} aria-label="Close menu" className="grid size-9 place-items-center rounded-lg text-side-ink-2 hover:bg-side-hover">
              <X size={18} />
            </button>
          ) : null}
        </div>
        <nav aria-label="Main" className="thin-scroll relative z-10 flex-1 space-y-2 overflow-y-auto px-2.5 pb-3">
          {primary.map(it => (
            <ModuleRow key={it.label} item={it} active={best === it.label} collapsed={c} onNavigate={close} />
          ))}
          {secondary.map(it => (
            <ModuleRow key={it.label} item={it} active={best === it.label} collapsed={c} onNavigate={close} />
          ))}
        </nav>
        <div className="relative px-3 pt-2 pb-4">
          <div aria-hidden className="pointer-events-none absolute -bottom-16 -left-16 size-56 rounded-full opacity-70 blur-[2px]" style={{background: 'radial-gradient(circle, var(--side-blob) 0%, transparent 68%)'}} />
          <div className="relative">
            <button onClick={() => setMenu(m => !m)} className={cn('flex w-full items-center gap-3 rounded-xl p-2.5 text-left text-side-user-ink shadow-[0_6px_18px_-10px_rgba(91,63,200,.55)]', c && 'justify-center p-1.5')} style={{background: 'var(--side-user)'}} aria-expanded={menu} aria-label="Account menu">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-[0.9rem] font-bold text-[#111318]">{user?.initials ?? ''}</span>
              {!c ? (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.9rem] font-semibold">{user?.name ?? ''}</span>
                    <span className="block truncate text-[0.74rem] opacity-75">{user?.role ?? ''}</span>
                  </span>
                  <ChevronDown size={16} className={cn('opacity-70 transition', menu && 'rotate-180')} />
                </>
              ) : null}
            </button>
            {menu ? (
              <div className="rise absolute bottom-full left-0 z-20 mb-2 w-full min-w-48 rounded-xl border border-line bg-surface p-1.5 text-ink shadow-pop">
                <Link href="/account/profile" onClick={() => (setMenu(false), close?.())} className="block rounded-lg px-3 py-2 text-[0.85rem] hover:bg-muted">
                  My Profile
                </Link>
                <Link href="/account/security" onClick={() => (setMenu(false), close?.())} className="block rounded-lg px-3 py-2 text-[0.85rem] hover:bg-muted">
                  Change Password
                </Link>
                <Link href="/settings" onClick={() => (setMenu(false), close?.())} className="block rounded-lg px-3 py-2 text-[0.85rem] hover:bg-muted">
                  Settings
                </Link>
                <Link href="/help" onClick={() => (setMenu(false), close?.())} className="block rounded-lg px-3 py-2 text-[0.85rem] hover:bg-muted">
                  Help & support
                </Link>
                <button onClick={() => void signOut(true)} className="block w-full rounded-lg px-3 py-2 text-left text-[0.85rem] hover:bg-muted">
                  Sign out of all devices
                </button>
                <button onClick={() => void signOut()} className="block w-full rounded-lg px-3 py-2 text-left text-[0.85rem] text-red hover:bg-red-soft">
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
          <button onClick={() => void signOut()} className={cn('relative mt-3 flex items-center gap-2 px-2 text-[0.86rem] text-side-ink hover:text-brand', c && 'mx-auto px-0')}>
            <LogOut size={16} /> {!c ? 'Sign Out' : null}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className={cn('hidden shrink-0 transition-[width] duration-300', !desktopHidden && 'lg:block', collapsed ? 'w-[84px]' : 'w-[245px]')}>
        <aside className="sticky top-0 h-screen">{body(false)}</aside>
      </div>
      {mobileOpen ? (
        <div className={cn('fixed inset-0 z-50', !desktopHidden && 'lg:hidden')}>
          <button aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={onClose} />
          <aside className="rise absolute inset-y-0 left-0 w-[82%] max-w-[290px]">{body(true)}</aside>
        </div>
      ) : null}
    </>
  );
}
