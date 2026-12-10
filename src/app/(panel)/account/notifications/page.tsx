'use client';
import {useState, type ReactNode} from 'react';
import {ArrowLeftRight, Box, Check, Clock3, Download, Megaphone, RotateCcw, SlidersHorizontal, TriangleAlert, Truck} from 'lucide-react';
import {AccountPage, ASelect, IconTitle, Toggle} from '@/components/account/AccountKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {PCheck, pbtn} from '@/components/pickpack/PickKit';
import {useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {accountRepository as repo} from '@/repositories/account.repository';
import {MOCK_NOTIFICATIONS, NOTIF_CHANNELS, NOTIF_FREQUENCIES, type NotifIcon, type NotifSettings} from '@/mocks/account.mock';

export default function NotificationsPage() {
  const {status, data, error, retry} = useResource(repo.notifications);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Notifications data={data} />;
}

const ICON: Record<NotifIcon, ReactNode> = {
  box: <Box size={17} />,
  transfer: <ArrowLeftRight size={17} />,
  receive: <Download size={17} />,
  truck: <Truck size={17} />,
  sliders: <SlidersHorizontal size={17} />,
  megaphone: <Megaphone size={17} />,
};
const card = 'min-w-0 rounded-[20px] border border-line bg-surface p-6 shadow-card';

function Notifications({data}: {data: NotifSettings}) {
  const [d, setD] = useState(data);
  const [base, setBase] = useState(data);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(d) !== JSON.stringify(base);

  const save = async () => {
    setBusy(true);
    try {
      const r = await repo.saveNotifications(d);
      setD(r);
      setBase(r);
      toast.success('Notification settings saved', `${r.prefs.filter(p => p.on).length} alert types on · ${r.frequency}`);
    } catch (e) {
      toast.error('Could not save', (e as Error).message);
    }
    setBusy(false);
  };
  const resetDefault = () => {
    setD(structuredClone(MOCK_NOTIFICATIONS));
    toast.info('Defaults restored', 'Click Save Changes to apply.');
  };

  return (
    <AccountPage crumb="Notifications" title="My Profile" subtitle="View and manage your personal and work information">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]">
        <section className={card}>
          <IconTitle icon={<SlidersHorizontal size={18} />} title="Notification Preferences" sub="Choose the alerts you want to receive and how you want to receive them." />
          <ul className="mt-5 divide-y divide-line border-t border-line">
            {d.prefs.map(p => (
              <li key={p.id} className="flex items-center gap-3.5 py-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand/15 bg-orange-soft text-brand">{ICON[p.icon]}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[0.92rem] font-semibold">{p.label}</p>
                  <p className="text-[0.8rem] text-ink-2">{p.desc}</p>
                </div>
                <Toggle label={p.label} checked={p.on} onChange={v => setD(s => ({...s, prefs: s.prefs.map(x => (x.id === p.id ? {...x, on: v} : x))}))} />
              </li>
            ))}
          </ul>
        </section>

        <div className="min-w-0 space-y-6">
          <section className={card}>
            <IconTitle icon={<TriangleAlert size={18} />} title="Delivery Channels" sub="Choose how you want to receive notifications." />
            <div className="mt-5 space-y-4 border-t border-line pt-4">
              {NOTIF_CHANNELS.map(c => (
                <PCheck key={c.id} checked={d.channels[c.id]} onChange={v => setD(s => ({...s, channels: {...s.channels, [c.id]: v}}))}>
                  <span className="block text-[0.92rem] font-semibold">{c.label}</span>
                  <span className="block text-[0.8rem] text-ink-2">{c.desc}</span>
                </PCheck>
              ))}
            </div>
          </section>

          <section className={card}>
            <IconTitle icon={<Clock3 size={18} />} title="Notification Frequency" sub="Set how often you want to receive summary alerts." />
            <ASelect label="Notification frequency" value={d.frequency} options={NOTIF_FREQUENCIES} onChange={v => setD(s => ({...s, frequency: v}))} className="mt-5 [&_select]:h-12" />
          </section>

          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={resetDefault} disabled={busy} className={pbtn('white')}>
              <RotateCcw size={16} /> Reset to Default
            </button>
            <button type="button" onClick={save} disabled={busy || !dirty} className={pbtn('orange')}>
              <Check size={16} /> {busy ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </AccountPage>
  );
}
