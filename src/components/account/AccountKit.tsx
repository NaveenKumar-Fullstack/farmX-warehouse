'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {Bell, Camera, Check, ChevronDown, ChevronRight, Clock3, Home, LockKeyhole, Settings, UserRound} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';

/** Shared header, tabs and small controls for the Figma "My Account" pages. */

export const AR = {
  profile: '/account/profile',
  edit: '/account/profile/edit',
  security: '/account/security',
  notifications: '/account/notifications',
  preferences: '/account/preferences',
  activity: '/account/activity',
} as const;

/** "⌂ › My Account › {crumb}" + title + subtitle (+ optional icon box / right slot). */
export function AccountHeader({crumb, title, subtitle, icon, right}: {crumb: string; title: string; subtitle: string; icon?: ReactNode; right?: ReactNode}) {
  return (
    <div className="space-y-3">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[0.9rem] text-ink-2">
        <Link href="/dashboard" aria-label="Home" className="text-brand">
          <Home size={16} />
        </Link>
        <ChevronRight size={14} className="text-ink-3" />
        <Link href={AR.profile} className="hover:text-brand">
          My Account
        </Link>
        <ChevronRight size={14} className="text-ink-3" />
        <span className="font-medium text-brand">{crumb}</span>
      </nav>
      <div className="flex flex-wrap items-center gap-4">
        {icon ? <span className="grid size-11 place-items-center rounded-xl bg-orange-soft text-brand">{icon}</span> : null}
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.5rem,2.4vw,1.75rem)] leading-tight font-bold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-[0.95rem] text-ink-2">{subtitle}</p>
        </div>
        {right}
      </div>
    </div>
  );
}

const TABS = [
  {label: 'Profile', href: AR.profile, icon: UserRound, also: [AR.edit]},
  {label: 'Security & Login', href: AR.security, icon: LockKeyhole, also: []},
  {label: 'Notifications', href: AR.notifications, icon: Bell, also: []},
  {label: 'Preferences', href: AR.preferences, icon: Settings, also: []},
  {label: 'Account Activity', href: AR.activity, icon: Clock3, also: []},
] as const;

export function AccountTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Account sections" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
      {TABS.map(t => {
        const on = path === t.href || (t.also as readonly string[]).includes(path);
        const Icon = t.icon;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={cn('inline-flex shrink-0 items-center gap-2 rounded-lg px-5 py-2.5 text-[0.92rem] font-medium transition', on ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink-2 hover:text-ink')}>
            <Icon size={16} /> {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Header + tabs wrapper used by every account page. */
export function AccountPage({crumb, title, subtitle, icon, right, children}: {crumb: string; title: string; subtitle: string; icon?: ReactNode; right?: ReactNode; children: ReactNode}) {
  return (
    <div className="space-y-6">
      <AccountHeader crumb={crumb} title={title} subtitle={subtitle} icon={icon} right={right} />
      <AccountTabs />
      {children}
    </div>
  );
}

/** Rounded white card with an orange-icon title. */
export function ACard({title, icon, sub, action, children, className}: {title?: ReactNode; icon?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('min-w-0 rounded-[20px] border border-line bg-surface p-6 shadow-card', className)}>
      {title ? (
        <div className="mb-5 flex flex-wrap items-start gap-3">
          {icon ? <span className="mt-0.5 text-brand">{icon}</span> : null}
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.08rem] font-bold">{title}</h2>
            {sub ? <p className="mt-0.5 text-[0.84rem] text-ink-2">{sub}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Orange-tinted icon tile + bold title + grey subtitle (Figma account card headings). */
export function IconTitle({icon, title, sub, size = 'md', right}: {icon: ReactNode; title: ReactNode; sub?: ReactNode; size?: 'sm' | 'md' | 'lg'; right?: ReactNode}) {
  return (
    <div className="flex items-start gap-3.5">
      <span className={cn('grid shrink-0 place-items-center rounded-xl border border-brand/15 bg-orange-soft text-brand', size === 'sm' ? 'size-9' : 'size-10')}>{icon}</span>
      <div className="min-w-0 flex-1">
        <h2 className={cn('font-bold', size === 'lg' ? 'text-[1.25rem]' : size === 'sm' ? 'text-[0.95rem]' : 'text-[1.1rem]')}>{title}</h2>
        {sub ? <p className={cn('mt-0.5 text-ink-2', size === 'lg' ? 'text-[0.95rem]' : 'text-[0.82rem]')}>{sub}</p> : null}
      </div>
      {right}
    </div>
  );
}

/** Green-tick success dialog (Figma "Password Changed Successfully!" / "Profile Updated Successfully!"). */
export function SuccessDialog({open, title, body, action, onAction}: {open: boolean; title: string; body: string; action: string; onAction: () => void}) {
  return (
    <Modal open={open} onClose={onAction} label={title} className="max-w-[460px]">
      <div className="flex flex-col items-center px-8 py-10 text-center">
        <span className="grid size-24 place-items-center rounded-full bg-green-soft">
          <span className="grid size-16 place-items-center rounded-full bg-[#16b877] text-white">
            <Check size={30} strokeWidth={3} />
          </span>
        </span>
        <h2 className="mt-6 text-[1.3rem] font-bold">{title}</h2>
        <p className="mt-2 text-[0.9rem] text-ink-2">{body}</p>
        <button type="button" autoFocus onClick={onAction} className="mt-8 inline-flex h-11 items-center rounded-xl bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)] px-8 text-[0.9rem] font-semibold text-white shadow-[0_10px_22px_-10px_#ff5a14] hover:brightness-105">
          {action}
        </button>
      </div>
    </Modal>
  );
}

/** Label / value row with right-aligned value (profile info cards). */
export const Row = ({k, v, icon}: {k: ReactNode; v: ReactNode; icon?: ReactNode}) => (
  <div className="flex items-start justify-between gap-4 py-3 text-[0.92rem]">
    <span className="flex shrink-0 items-center gap-2 text-ink-2">
      {icon}
      {k}
    </span>
    <span className="min-w-0 text-right font-medium">{v}</span>
  </div>
);

/** Orange on/off switch. */
export function Toggle({checked, onChange, label, disabled}: {checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean}) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className={cn('relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50', checked ? 'bg-brand' : 'bg-line-strong')}>
      <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  );
}

/** Native select with chevron and optional leading icon. */
export function ASelect({value, options, onChange, label, icon, className, invalid}: {value: string; options: readonly string[]; onChange: (v: string) => void; label: string; icon?: ReactNode; className?: string; invalid?: boolean}) {
  return (
    <span className={cn('relative block', className)}>
      {icon ? <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3">{icon}</span> : null}
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={cn('h-11 w-full appearance-none rounded-xl border bg-surface pr-9 text-[0.9rem] outline-none focus:border-brand', icon ? 'pl-10' : 'pl-3.5', invalid ? 'border-red' : 'border-line')}>
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('') || '?';

/** Round profile photo — initials when there is no photo (or it failed to load) — with an orange camera button. */
export function Avatar({name, photo, size = 104, onCamera}: {name: string; photo?: string; size?: number; onCamera?: () => void}) {
  const [broken, setBroken] = useState<string | null>(null);
  const show = photo && broken !== photo;
  return (
    <span className="relative inline-block shrink-0" style={{width: size, height: size}}>
      <span className="grid size-full place-items-center overflow-hidden rounded-full border-4 border-surface bg-[linear-gradient(135deg,#ffb27a,#ff5a14)] text-white shadow-card" style={{fontSize: size * 0.32}}>
        {show ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL
          <img src={photo} alt={name} className="size-full object-cover" onError={() => setBroken(photo)} />
        ) : (
          <span className="font-bold">{initials(name)}</span>
        )}
      </span>
      {onCamera ? (
        <button type="button" aria-label="Change photo" onClick={onCamera} className="absolute right-0.5 bottom-1 grid size-8 place-items-center rounded-full border-2 border-surface bg-brand text-white shadow-card hover:brightness-110">
          <Camera size={15} />
        </button>
      ) : null}
    </span>
  );
}

/** "14 Mar 1992" from an ISO date. */
export const dmy = (iso: string) => (iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'}) : '—');

/** Photo picker rules shared by the profile pages: JPG/PNG ≤ 5 MB. */
export const PHOTO_MAX = 5 * 1024 * 1024;
export const photoError = (f: File) => (!/^image\/(jpeg|png)$/.test(f.type) && !/\.(jpe?g|png)$/i.test(f.name) ? 'Only JPG or PNG images are allowed.' : f.size > PHOTO_MAX ? 'Photo must be 5 MB or smaller.' : null);
