'use client';
import {useState, type ReactNode} from 'react';
import {ArrowLeftRight, Bell, Box, Check, Clock3, Download, Megaphone, RotateCcw, ShieldCheck, SlidersHorizontal, TriangleAlert, Truck} from 'lucide-react';
import {AccountPage, IconTitle, Toggle} from '@/components/account/AccountKit';
import {ApiErrorState, ComingSoon} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {pbtn} from '@/components/pickpack/PickKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {useLoad} from '@/api/useOp';
import {setupFlowRepository as repo, type NotifChannel, type NotifPref} from '@/repositories/setup-flow.repository';

export default function NotificationsPage() {
  const res = useLoad(sig => repo.notifPrefs({signal: sig}), []);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  return <Notifications rows={res.data} reload={res.retry} />;
}

const ICON: Record<string, ReactNode> = {
  STOCK: <Box size={17} />,
  INVENTORY: <Box size={17} />,
  TRANSFER: <ArrowLeftRight size={17} />,
  RECEIVING: <Download size={17} />,
  DISPATCH: <Truck size={17} />,
  ADJUSTMENT: <SlidersHorizontal size={17} />,
  PROMO: <Megaphone size={17} />,
  SECURITY: <ShieldCheck size={17} />,
};
const DESC: Record<string, string> = {
  STOCK: 'Low stock, expiry and stock alerts',
  TRANSFER: 'Stock transfers between warehouses',
  RECEIVING: 'Inbound arrivals, GRNs and variances',
  DISPATCH: 'Shipments, trips and delivery updates',
  ADJUSTMENT: 'Stock adjustments and their approvals',
  SECURITY: 'Sign-ins and account security',
  PROMO: 'Offers and announcements',
};
const CH: {key: 'push' | 'email' | 'sms'; ch: NotifChannel; label: string}[] = [
  {key: 'push', ch: 'PUSH', label: 'Push'},
  {key: 'email', ch: 'EMAIL', label: 'Email'},
  {key: 'sms', ch: 'SMS', label: 'SMS'},
];
const card = 'min-w-0 rounded-[20px] border border-line bg-surface p-6 shadow-card';
const label = (c: string) => c.charAt(0) + c.slice(1).toLowerCase();

function Notifications({rows, reload}: {rows: NotifPref[]; reload: () => void}) {
  const w = useWrite();
  const [d, setD] = useState(rows);
  const changes = d.flatMap(p => {
    const base = rows.find(r => r.category === p.category)!;
    return CH.filter(c => p[c.key] !== base[c.key]).map(c => ({category: p.category, channel: c.ch, enabled: p[c.key]}));
  });
  const flip = (cat: string, k: 'push' | 'email' | 'sms', v: boolean) => setD(s => s.map(x => (x.category === cat ? {...x, [k]: v} : x)));
  const save = async () => {
    const r = await w.run(key => repo.saveNotifPrefs(changes, key), {success: 'Notification settings saved', reload});
    if (r) {
      setD(r);
      reload();
    }
  };
  const resetDefault = () => setD(s => s.map(p => (p.mandatory ? p : {...p, push: p.category !== 'PROMO', email: p.category !== 'PROMO', sms: p.category !== 'PROMO'})));

  return (
    <AccountPage crumb="Notifications" title="My Profile" subtitle="View and manage your personal and work information">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]">
        <section className={card}>
          <IconTitle icon={<SlidersHorizontal size={18} />} title="Notification Preferences" sub="Choose, per alert type, how you want to receive it." />
          <ul className="mt-5 divide-y divide-line border-t border-line">
            {d.map(p => (
              <li key={p.category} className="flex flex-wrap items-center gap-3.5 py-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-brand/15 bg-orange-soft text-brand">{ICON[p.category] ?? <Bell size={17} />}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[0.92rem] font-semibold">{label(p.category)}</p>
                  <p className="text-[0.8rem] text-ink-2">{p.mandatory ? 'Always delivered' : (DESC[p.category] ?? `${label(p.category)} updates`)}</p>
                </div>
                <div className="flex items-center gap-4">
                  {CH.map(c => (
                    <span key={c.key} className="flex flex-col items-center gap-1 text-[0.7rem] text-ink-3">
                      {c.label}
                      <Toggle label={`${label(p.category)} ${c.label}`} checked={p[c.key]} disabled={p.mandatory || w.busy} onChange={v => flip(p.category, c.key, v)} />
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="min-w-0 space-y-6">
          <section className={card}>
            <IconTitle icon={<TriangleAlert size={18} />} title="Delivery Channels" sub="How each channel is used." />
            <ul className="mt-5 space-y-3 border-t border-line pt-4 text-[0.86rem]">
              <li>
                <b>In-app</b> <span className="text-ink-2">— always on, in the bell.</span>
              </li>
              <li>
                <b>Push</b> <span className="text-ink-2">— on the devices where you use the FarmX app.</span>
              </li>
              <li>
                <b>Email</b> <span className="text-ink-2">— to your account email.</span>
              </li>
              <li>
                <b>SMS</b> <span className="text-ink-2">— only for high and critical alerts.</span>
              </li>
            </ul>
          </section>

          <section className={card}>
            <IconTitle icon={<Clock3 size={18} />} title="Notification Frequency" sub="Summary digests." />
            <div className="mt-5 flex items-center gap-3">
              <ComingSoon />
              <span className="text-[0.82rem] text-ink-2">Alerts are sent as they happen; digests are not offered yet.</span>
            </div>
          </section>

          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={resetDefault} disabled={w.busy} className={pbtn('white')}>
              <RotateCcw size={16} /> Reset to Default
            </button>
            <button type="button" onClick={save} disabled={w.busy || !changes.length} className={pbtn('orange')}>
              <Check size={16} /> {w.busy ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </AccountPage>
  );
}
