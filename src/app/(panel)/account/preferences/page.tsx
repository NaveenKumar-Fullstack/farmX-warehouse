'use client';
import {useRouter} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {useTheme} from 'next-themes';
import {CalendarDays, Check, ChevronDown, Globe, Home, Languages, List, Monitor, Moon, Palette, Save, Sun, Warehouse, Zap} from 'lucide-react';
import {AccountPage, AR, Toggle} from '@/components/account/AccountKit';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {pbtn} from '@/components/pickpack/PickKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {useLoad} from '@/api/useOp';
import {ACCENT_OPTIONS} from '@/constants/theme';
import {cn, useHydrated} from '@/lib/hooks';
import {useScope, useSettings} from '@/store';
import {useShellStore, useWarehouses} from '@/store/shell';
import {accountRepository as repo, type DateFormat, type Preferences} from '@/repositories/account.repository';

export default function PreferencesPage() {
  const res = useLoad(sig => repo.preferences({signal: sig}), []);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  return <Prefs data={res.data} reload={res.retry} />;
}

const THEMES: {id: 'light' | 'dark' | 'system'; label: string; icon: ReactNode}[] = [
  {id: 'light', label: 'Light', icon: <Sun size={19} />},
  {id: 'dark', label: 'Dark', icon: <Moon size={19} />},
  {id: 'system', label: 'System', icon: <Monitor size={19} />},
];
const TIMEZONES = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'UTC'];
const DATE_FORMATS: DateFormat[] = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'];
const section = 'rounded-[16px] border border-line p-5';
const Label = ({children, req}: {children: ReactNode; req?: boolean}) => (
  <span className="mb-1.5 block text-[0.84rem] font-semibold">
    {children} {req ? <span className="text-red">*</span> : null}
  </span>
);
function Sel({value, options, onChange, label, icon, disabled}: {value: string; options: {v: string; l: string}[]; onChange: (v: string) => void; label: string; icon: ReactNode; disabled?: boolean}) {
  return (
    <span className="relative block">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3">{icon}</span>
      <select aria-label={label} value={value} disabled={disabled} onChange={e => onChange(e.target.value)} className="h-11 w-full appearance-none rounded-xl border border-line bg-surface pr-9 pl-10 text-[0.9rem] outline-none focus:border-brand disabled:bg-muted">
        {options.map(o => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

function Prefs({data, reload}: {data: Preferences; reload: () => void}) {
  const router = useRouter();
  const w = useWrite();
  const warehouses = useWarehouses();
  const settings = useSettings();
  const {theme, setTheme} = useTheme();
  const hydrated = useHydrated();
  const [p, setP] = useState({defaultWarehouseId: data.defaultWarehouseId ?? '', timezone: data.timezone, dateFormat: data.dateFormat});
  const dirty = p.defaultWarehouseId !== (data.defaultWarehouseId ?? '') || p.timezone !== data.timezone || p.dateFormat !== data.dateFormat;
  const tz = TIMEZONES.includes(data.timezone) ? TIMEZONES : [data.timezone, ...TIMEZONES];

  const save = async () => {
    const r = await w.run(k => repo.savePreferences({expectedVersion: data.version, defaultWarehouseId: p.defaultWarehouseId || null, timezone: p.timezone, dateFormat: p.dateFormat}, k), {success: 'Preferences saved', reload});
    if (!r) return;
    // Keep the shell (Prompt 00 store) in step: reload /me and switch scope to the new default.
    if (r.defaultWarehouseId && r.defaultWarehouseId !== data.defaultWarehouseId) useScope.getState().setWarehouse(r.defaultWarehouseId);
    void useShellStore.getState().load();
    reload();
  };
  const cancel = () => {
    if (dirty) setP({defaultWarehouseId: data.defaultWarehouseId ?? '', timezone: data.timezone, dateFormat: data.dateFormat});
    else router.push(AR.profile);
  };

  return (
    <AccountPage crumb="Preferences" title="My Profile" subtitle="View and manage your personal and work information">
      <section className="rounded-[20px] border border-line bg-surface p-6 shadow-card">
        <h2 className="text-[1.25rem] font-bold">Account Preferences</h2>
        <p className="mt-1 text-[0.92rem] text-ink-2">Default warehouse, time and date settings follow your account; appearance stays on this device.</p>

        <div className="mt-5 space-y-5">
          <div className={section}>
            <h3 className="mb-4 flex items-center gap-2.5 text-[1.02rem] font-bold">
              <Home size={18} className="text-brand" /> General Settings
            </h3>
            <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
              <label className="block min-w-0">
                <Label>Default Warehouse</Label>
                <Sel label="Default Warehouse" icon={<Warehouse size={16} />} value={p.defaultWarehouseId} options={[{v: '', l: 'None'}, ...warehouses.map(x => ({v: x.id, l: x.name}))]} onChange={v => setP(s => ({...s, defaultWarehouseId: v}))} />
                {w.fieldErrors['body.defaultWarehouseId'] ? <span className="mt-1 block text-[0.76rem] text-red">{w.fieldErrors['body.defaultWarehouseId']}</span> : null}
              </label>
              <label className="block min-w-0">
                <Label>Language</Label>
                <Sel label="Language" icon={<Languages size={16} />} value="en" disabled options={[{v: 'en', l: 'English'}]} onChange={() => undefined} />
                <span className="mt-1 block text-[0.74rem] text-ink-3">Only English is offered for now.</span>
              </label>
              <label className="block min-w-0">
                <Label>Timezone</Label>
                <Sel label="Timezone" icon={<Globe size={16} />} value={p.timezone} options={tz.map(t => ({v: t, l: t}))} onChange={v => setP(s => ({...s, timezone: v}))} />
              </label>
              <label className="block min-w-0">
                <Label>Date Format</Label>
                <Sel label="Date Format" icon={<CalendarDays size={16} />} value={p.dateFormat} options={DATE_FORMATS.map(d => ({v: d, l: d}))} onChange={v => setP(s => ({...s, dateFormat: v as DateFormat}))} />
              </label>
            </div>
          </div>

          <div className={section}>
            <h3 className="mb-4 flex items-center gap-2.5 text-[1.02rem] font-bold">
              <Palette size={18} className="text-brand" /> Appearance <span className="text-[0.76rem] font-medium text-ink-3">(this device, applies instantly)</span>
            </h3>
            <div className="flex flex-wrap items-start gap-6">
              <div className="min-w-0 flex-1">
                <Label>Theme</Label>
                <div role="radiogroup" aria-label="Theme" className="flex flex-wrap gap-3">
                  {THEMES.map(t => {
                    const on = hydrated && theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setTheme(t.id)}
                        className={cn('relative flex h-[72px] w-[120px] flex-col items-center justify-center gap-1.5 rounded-xl border text-[0.82rem] transition', on ? 'border-2 border-brand bg-orange-soft font-semibold text-brand' : 'border-line text-ink-2 hover:border-brand')}>
                        {on ? (
                          <span className="absolute -top-2 -right-2 grid size-5 place-items-center rounded-full bg-brand text-white">
                            <Check size={12} strokeWidth={3} />
                          </span>
                        ) : null}
                        {t.icon}
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="border-line md:border-l md:pl-8">
                <Label>Brand Color Accent</Label>
                <div role="radiogroup" aria-label="Brand color accent" className="flex gap-3 pt-1">
                  {ACCENT_OPTIONS.map(a => {
                    const on = hydrated && settings.accent === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={a.label}
                        onClick={() => settings.set({accent: a.id})}
                        className={cn('size-8 rounded-full transition', on ? 'ring-2 ring-offset-2 ring-offset-surface' : 'hover:scale-110')}
                        style={{background: a.hex, ['--tw-ring-color' as string]: a.hex}}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className={section}>
            <h3 className="mb-4 flex items-center gap-2.5 text-[1.02rem] font-bold">
              <Monitor size={18} className="text-brand" /> Display Preferences <span className="text-[0.76rem] font-medium text-ink-3">(this device)</span>
            </h3>
            <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
              <div className="flex items-center gap-3">
                <span className="text-ink-2">
                  <List size={16} />
                </span>
                <span className="min-w-0 flex-1 text-[0.9rem]">Compact tables and lists</span>
                <Toggle label="Compact view" checked={hydrated && settings.density === 'compact'} onChange={v => settings.set({density: v ? 'compact' : 'comfortable'})} />
              </div>
              <div className="flex items-center gap-3">
                <span className="text-ink-2">
                  <Zap size={16} />
                </span>
                <span className="min-w-0 flex-1 text-[0.9rem]">Reduce motion</span>
                <Toggle label="Reduce motion" checked={hydrated && settings.reduceMotion} onChange={v => settings.set({reduceMotion: v})} />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={cancel} disabled={w.busy} className={pbtn('white')}>
            Cancel
          </button>
          <button type="button" onClick={save} disabled={w.busy || !dirty} className={pbtn('orange')}>
            <Save size={16} /> {w.busy ? 'Saving…' : 'Save Preferences'}
          </button>
        </div>
      </section>
    </AccountPage>
  );
}
