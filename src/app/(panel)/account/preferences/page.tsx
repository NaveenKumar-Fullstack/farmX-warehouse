'use client';
import {useRouter} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {CalendarDays, Check, Globe, Home, Image as ImageIcon, Languages, List, Monitor, Moon, Palette, RefreshCw, Save, Sun, TriangleAlert, Warehouse, Zap} from 'lucide-react';
import {AccountPage, AR, ASelect, Toggle} from '@/components/account/AccountKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {pbtn} from '@/components/pickpack/PickKit';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {accountRepository as repo, type PreferencesData} from '@/repositories/account.repository';
import {DISPLAY_PREFS, type Accent, type DisplayKey, type Preferences} from '@/mocks/account.mock';

export default function PreferencesPage() {
  const {status, data, error, retry} = useResource(repo.preferences);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Prefs data={data} />;
}

const THEMES: {id: Preferences['theme']; icon: ReactNode}[] = [
  {id: 'Light', icon: <Sun size={19} />},
  {id: 'Dark', icon: <Moon size={19} />},
  {id: 'System', icon: <Monitor size={19} />},
];
const ACCENTS: {id: Accent; hex: string}[] = [
  {id: 'orange', hex: '#ff6a1a'},
  {id: 'blue', hex: '#3b82f6'},
  {id: 'green', hex: '#22a052'},
  {id: 'purple', hex: '#8b5cf6'},
];
const DISPLAY_ICON: Record<DisplayKey, ReactNode> = {
  lowStock: <TriangleAlert size={16} />,
  quickActions: <Zap size={16} />,
  expiry: <CalendarDays size={16} />,
  autoRefresh: <RefreshCw size={16} />,
  compact: <List size={16} />,
  images: <ImageIcon size={16} />,
};
const section = 'rounded-[16px] border border-line p-5';
const Label = ({children, req}: {children: ReactNode; req?: boolean}) => (
  <span className="mb-1.5 block text-[0.84rem] font-semibold">
    {children} {req ? <span className="text-red">*</span> : null}
  </span>
);

function Prefs({data}: {data: PreferencesData}) {
  const router = useRouter();
  const o = data.options;
  const [p, setP] = useState(data.prefs);
  const [base, setBase] = useState(data.prefs);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(p) !== JSON.stringify(base);
  const set = <K extends keyof Preferences>(k: K, v: Preferences[K]) => setP(s => ({...s, [k]: v}));

  const save = async () => {
    setBusy(true);
    try {
      const r = await repo.savePreferences(p);
      setP(r);
      setBase(r);
      toast.success('Preferences saved', `${r.theme} theme · ${r.language} · ${r.warehouse}`);
    } catch (e) {
      toast.error('Could not save', (e as Error).message);
    }
    setBusy(false);
  };
  const cancel = () => {
    if (dirty) {
      setP(base);
      toast.info('Changes discarded');
    } else router.push(AR.profile);
  };

  return (
    <AccountPage crumb="Preferences" title="My Profile" subtitle="View and manage your personal and work information">
      <section className="rounded-[20px] border border-line bg-surface p-6 shadow-card">
        <h2 className="text-[1.25rem] font-bold">Account Preferences</h2>
        <p className="mt-1 text-[0.92rem] text-ink-2">Customize your warehouse experience, language, and display settings.</p>

        <div className="mt-5 space-y-5">
          <div className={section}>
            <h3 className="mb-4 flex items-center gap-2.5 text-[1.02rem] font-bold">
              <Home size={18} className="text-brand" /> General Settings
            </h3>
            <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
              <label className="block min-w-0">
                <Label req>Default Warehouse</Label>
                <ASelect label="Default Warehouse" icon={<Warehouse size={16} />} value={p.warehouse} options={o.warehouse} onChange={v => set('warehouse', v)} />
              </label>
              <label className="block min-w-0">
                <Label>Language</Label>
                <ASelect label="Language" icon={<Languages size={16} />} value={p.language} options={o.language} onChange={v => set('language', v)} />
              </label>
              <label className="block min-w-0">
                <Label>Timezone</Label>
                <ASelect label="Timezone" icon={<Globe size={16} />} value={p.timezone} options={o.timezone} onChange={v => set('timezone', v)} />
              </label>
              <label className="block min-w-0">
                <Label>Date Format</Label>
                <ASelect label="Date Format" icon={<CalendarDays size={16} />} value={p.dateFormat} options={o.dateFormat} onChange={v => set('dateFormat', v)} />
              </label>
            </div>
          </div>

          <div className={section}>
            <h3 className="mb-4 flex items-center gap-2.5 text-[1.02rem] font-bold">
              <Palette size={18} className="text-brand" /> Appearance
            </h3>
            <div className="flex flex-wrap items-start gap-6">
              <div className="min-w-0 flex-1">
                <Label>Theme</Label>
                <div role="radiogroup" aria-label="Theme" className="flex flex-wrap gap-3">
                  {THEMES.map(t => {
                    const on = p.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => set('theme', t.id)}
                        className={cn('relative flex h-[72px] w-[120px] flex-col items-center justify-center gap-1.5 rounded-xl border text-[0.82rem] transition', on ? 'border-2 border-brand bg-orange-soft font-semibold text-brand' : 'border-line text-ink-2 hover:border-brand')}>
                        {on ? (
                          <span className="absolute -top-2 -right-2 grid size-5 place-items-center rounded-full bg-brand text-white">
                            <Check size={12} strokeWidth={3} />
                          </span>
                        ) : null}
                        {t.icon}
                        {t.id}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="border-line md:border-l md:pl-8">
                <Label>Brand Color Accent</Label>
                <div role="radiogroup" aria-label="Brand color accent" className="flex gap-3 pt-1">
                  {ACCENTS.map(a => {
                    const on = p.accent === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={a.id}
                        onClick={() => set('accent', a.id)}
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
              <Monitor size={18} className="text-brand" /> Display Preferences
            </h3>
            <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
              {DISPLAY_PREFS.map(d => (
                <div key={d.key} className="flex items-center gap-3">
                  <span className="text-ink-2">{DISPLAY_ICON[d.key]}</span>
                  <span className="min-w-0 flex-1 text-[0.9rem]">{d.label}</span>
                  <Toggle label={d.label} checked={p.display[d.key]} onChange={v => set('display', {...p.display, [d.key]: v})} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={cancel} disabled={busy} className={pbtn('white')}>
            Cancel
          </button>
          <button type="button" onClick={save} disabled={busy || !dirty} className={pbtn('orange')}>
            <Save size={16} /> {busy ? 'Saving…' : 'Save Preferences'}
          </button>
        </div>
      </section>
    </AccountPage>
  );
}
