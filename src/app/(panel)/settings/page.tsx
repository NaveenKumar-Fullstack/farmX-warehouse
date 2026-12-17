'use client';
import Link from 'next/link';
import {useState} from 'react';
import {useTheme} from 'next-themes';
import {Bell, Check, Laptop, Moon, Palette, RotateCcw, Sun, Type, User} from 'lucide-react';
import {Button, Card, CardHeader} from '@/components/ui/primitives';
import {ACCENT_OPTIONS, DENSITY_OPTIONS, FONT_OPTIONS, FONT_SIZE_OPTIONS} from '@/constants/theme';
import {cn, useHydrated} from '@/lib/hooks';
import {useWrite} from '@/components/dashboard/useWrite';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {useLoad} from '@/api/useOp';
import {setupFlowRepository, type NotifPref} from '@/repositories/setup-flow.repository';
import {toast, useSettings} from '@/store';
import {useMe} from '@/store/shell';

function Choice({on, onClick, children, className}: {on: boolean; onClick: () => void; children: React.ReactNode; className?: string}) {
  return (
    <button onClick={onClick} aria-pressed={on} className={cn('relative rounded-2xl border p-4 text-left transition', on ? 'border-brand bg-brand-soft' : 'border-line bg-surface hover:border-line-strong', className)}>
      {children}
      {on ? (
        <span className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-brand text-white">
          <Check size={12} strokeWidth={3} />
        </span>
      ) : null}
    </button>
  );
}

function Toggle({on, onChange, label}: {on: boolean; onChange: (v: boolean) => void; label: string}) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn('relative h-6 w-11 shrink-0 rounded-full transition', on ? 'bg-brand' : 'bg-line-strong')}>
      <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
    </button>
  );
}

export default function SettingsPage() {
  const s = useSettings();
  const {theme, setTheme} = useTheme();
  const me = useMe();
  const hydrated = useHydrated();
  if (!hydrated) return null;

  return (
    <div className="rise mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(1.5rem,2.4vw,2rem)] font-extrabold tracking-tight">Settings</h1>
          <p className="text-[0.92rem] text-ink-2">Appearance, profile and alerts for this device. Changes apply instantly.</p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            s.reset();
            setTheme('light');
            toast.success('Appearance reset to default');
          }}>
          <RotateCcw size={15} /> Reset appearance
        </Button>
      </div>

      <Card>
        <CardHeader title="Theme" subtitle="Light, dark or follow the operating system." icon={<Sun size={18} />} />
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {id: 'light', label: 'Light', icon: Sun, preview: 'bg-[#f6f7f9]', bar: 'bg-[#121418]'},
            {id: 'dark', label: 'Dark', icon: Moon, preview: 'bg-[#0b0d11]', bar: 'bg-[#090b0e]'},
            {id: 'system', label: 'System', icon: Laptop, preview: 'bg-[linear-gradient(90deg,#f6f7f9_50%,#0b0d11_50%)]', bar: 'bg-[#121418]'},
          ].map(o => (
            <Choice key={o.id} on={theme === o.id} onClick={() => setTheme(o.id)}>
              <div className={cn('mb-3 flex h-20 overflow-hidden rounded-xl border border-line', o.preview)}>
                <div className={cn('w-1/4', o.bar)} />
                <div className="flex-1 p-2">
                  <div className="h-2 w-2/3 rounded bg-brand" />
                  <div className="mt-2 h-6 rounded bg-white/70 dark:bg-white/10" />
                </div>
              </div>
              <span className="flex items-center gap-2 font-semibold">
                <o.icon size={16} /> {o.label}
              </span>
            </Choice>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Font family" subtitle="Used for every screen in the panel." icon={<Type size={18} />} />
          <div className="space-y-2">
            {FONT_OPTIONS.map(f => (
              <Choice key={f.id} on={s.font === f.id} onClick={() => s.set({font: f.id})} className="w-full py-3">
                <span className="block text-[1.05rem] font-semibold" style={{fontFamily: f.cssVar}}>
                  {f.label}
                </span>
                <span className="text-[0.84rem] text-ink-3" style={{fontFamily: f.cssVar}}>
                  1,24,560 units · ORD-10256 · Cold chain 2–8°C
                </span>
              </Choice>
            ))}
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Text size" subtitle="Scales all text, tables and spacing." icon={<Type size={18} />} />
            <div className="grid grid-cols-4 gap-2">
              {FONT_SIZE_OPTIONS.map(o => (
                <Choice key={o.id} on={s.fontSize === o.id} onClick={() => s.set({fontSize: o.id})} className="px-2 text-center">
                  <span className="block font-bold" style={{fontSize: o.px + 4}}>
                    Aa
                  </span>
                  <span className="text-[0.76rem] text-ink-3">{o.label}</span>
                </Choice>
              ))}
            </div>
            <p className="mt-3 text-[0.8rem] text-ink-3">Base size: {FONT_SIZE_OPTIONS.find(o => o.id === s.fontSize)?.px}px</p>
          </Card>

          <Card>
            <CardHeader title="Accent colour" subtitle="Buttons, active menu and highlights." icon={<Palette size={18} />} />
            <div className="grid grid-cols-2 gap-2">
              {ACCENT_OPTIONS.map(a => (
                <Choice key={a.id} on={s.accent === a.id} onClick={() => s.set({accent: a.id})} className="flex items-center gap-3 py-3">
                  <span className="size-7 rounded-lg" style={{background: `linear-gradient(135deg, ${a.hex}, ${a.deep})`}} />
                  <span className="text-[0.88rem] font-semibold">{a.label}</span>
                </Choice>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Layout" icon={<Laptop size={18} />} />
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span>
                  <span className="block font-medium">Density</span>
                  <span className="text-[0.8rem] text-ink-3">Compact fits more rows on screen.</span>
                </span>
                <div className="inline-flex rounded-xl border border-line bg-surface-2 p-1">
                  {DENSITY_OPTIONS.map(o => (
                    <button key={o.id} onClick={() => s.set({density: o.id})} className={cn('rounded-lg px-3 py-1.5 text-[0.82rem] font-medium', s.density === o.id ? 'bg-surface text-brand shadow-card' : 'text-ink-3')}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>
                  <span className="block font-medium">Collapsed sidebar</span>
                  <span className="text-[0.8rem] text-ink-3">Icons only, more room for tables.</span>
                </span>
                <Toggle on={s.sidebarCollapsed} onChange={v => s.set({sidebarCollapsed: v})} label="Collapsed sidebar" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>
                  <span className="block font-medium">Reduce motion</span>
                  <span className="text-[0.8rem] text-ink-3">Turns off chart and page animations.</span>
                </span>
                <Toggle on={s.reduceMotion} onChange={v => s.set({reduceMotion: v})} label="Reduce motion" />
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" icon={<User size={18} />} />
          <div className="grid grid-cols-2 gap-3 text-[0.86rem]">
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-ink-3">Name</p>
              <p className="truncate font-medium">{me?.user.fullName ?? '—'}</p>
            </div>
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-ink-3">Employee code</p>
              <p className="truncate font-medium">{me?.user.employeeCode ?? '—'}</p>
            </div>
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-ink-3">Email</p>
              <p className="truncate font-medium">{me?.user.email ?? '—'}</p>
            </div>
            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-ink-3">Role</p>
              <p className="font-medium">{me?.user.jobTitle ?? '—'}</p>
            </div>
          </div>
          <Link href="/account/profile/edit" className="mt-4 inline-flex h-10 items-center rounded-xl bg-brand px-4 text-[0.86rem] font-semibold text-white hover:brightness-105">
            Edit profile
          </Link>
        </Card>
        <AlertPrefs />
      </div>
    </div>
  );
}

/** Push alerts per category (server preferences; in-app is always on). Email / SMS live on My Account → Notifications. */
function AlertPrefs() {
  const res = useLoad(sig => setupFlowRepository.notifPrefs({signal: sig}), []);
  const w = useWrite();
  const [saving, setSaving] = useState('');
  const flip = async (p: NotifPref, v: boolean) => {
    setSaving(p.category);
    const r = await w.run(k => setupFlowRepository.saveNotifPrefs([{category: p.category, channel: 'PUSH', enabled: v}], k), {success: v ? 'Push alerts on' : 'Push alerts off', reload: res.retry});
    setSaving('');
    if (r) res.retry();
  };
  return (
    <Card>
      <CardHeader title="Alert notifications" subtitle="Push alerts on your devices. In-app alerts are always on." icon={<Bell size={18} />} />
      {res.status === 'error' && !res.data ? (
        <ApiErrorState error={res.error} onRetry={res.retry} />
      ) : (
        <div className="divide-y divide-line">
          {(res.data ?? []).map(p => (
            <div key={p.category} className="flex items-center justify-between gap-3 py-3">
              <span>
                <span className="block font-medium">{p.category.charAt(0) + p.category.slice(1).toLowerCase()}</span>
                {p.mandatory ? <span className="text-[0.78rem] text-ink-3">Always delivered</span> : null}
              </span>
              {p.mandatory || w.busy ? (
                <span className={cn('text-[0.78rem] font-semibold', p.push ? 'text-green' : 'text-ink-3')}>{saving === p.category ? 'Saving…' : p.push ? 'On' : 'Off'}</span>
              ) : (
                <Toggle on={p.push} onChange={v => flip(p, v)} label={p.category} />
              )}
            </div>
          ))}
          {res.data === undefined ? <p className="py-6 text-center text-[0.84rem] text-ink-3">Loading…</p> : null}
        </div>
      )}
      <Link href="/account/notifications" className="mt-3 inline-block text-[0.82rem] font-semibold text-brand hover:underline">
        Email and SMS preferences
      </Link>
    </Card>
  );
}
