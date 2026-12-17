'use client';
import {useState} from 'react';
import {Clock3, Download} from 'lucide-react';
import {ACard, AccountPage} from '@/components/account/AccountKit';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {PTag, pbtn} from '@/components/pickpack/PickKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {useKeyset} from '@/api/useKeyset';
import {saveFile} from '@/api/download';
import {accountRepository as repo, ACTIVITY_TYPES, type ActivityType} from '@/repositories/account.repository';
import type {StatusTone} from '@/types';

const TONE: Record<ActivityType, StatusTone> = {
  LOGIN_OK: 'blue',
  LOGIN_FAILED: 'red',
  PASSWORD_CHANGED: 'purple',
  PROFILE_UPDATED: 'amber',
  MFA_ENABLED: 'green',
  MFA_DISABLED: 'orange',
  SESSION_REVOKED: 'purple',
  PREFERENCES_UPDATED: 'amber',
};
const LABEL: Record<ActivityType, string> = {
  LOGIN_OK: 'Signed in',
  LOGIN_FAILED: 'Failed sign-in',
  PASSWORD_CHANGED: 'Password changed',
  PROFILE_UPDATED: 'Profile updated',
  MFA_ENABLED: 'Authenticator on',
  MFA_DISABLED: 'Authenticator off',
  SESSION_REVOKED: 'Session signed out',
  PREFERENCES_UPDATED: 'Preferences updated',
};
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'});
const field = 'h-11 rounded-xl border border-line bg-surface px-3.5 text-[0.9rem] outline-none focus:border-brand';

export default function AccountActivityPage() {
  const [from, setFrom] = useState(() => ymd(new Date(Date.now() - 29 * 864e5)));
  const [to, setTo] = useState(() => ymd(new Date()));
  const [type, setType] = useState<ActivityType | ''>('');
  const f = {from, to, ...(type ? {type} : {})};
  const list = useKeyset((cursor, sig) => repo.activity(f, cursor, {signal: sig}), [from, to, type]);
  const ok = useKeyset((cursor, sig) => repo.activity({from, to, type: 'LOGIN_OK'}, cursor, {signal: sig}), [from, to]);
  const failed = useKeyset((cursor, sig) => repo.activity({from, to, type: 'LOGIN_FAILED'}, cursor, {signal: sig}), [from, to]);
  const w = useWrite();
  const count = (l: {items: unknown[]; next: string | null; status: string}) => (l.status === 'loading' && !l.items.length ? '—' : `${l.items.length}${l.next ? '+' : ''}`);
  const exportCsv = async () => {
    await w.run(
      async () => {
        await saveFile(await repo.activityCsv(f), 'account-activity.csv');
        return true;
      },
      {success: 'Activity exported'},
    );
  };

  return (
    <AccountPage crumb="Account Activity" title="My Profile" subtitle="View and manage your personal and work information">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Events in range', count(list)],
          ['Sign-ins', count(ok)],
          ['Failed attempts', count(failed)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <p className="text-[0.82rem] text-ink-2">{k}</p>
            <p className={`mt-1 text-[1.5rem] font-bold ${k === 'Failed attempts' && failed.items.length ? 'text-red' : ''}`}>{v}</p>
          </div>
        ))}
      </div>

      <ACard
        title="Activity Log"
        icon={<Clock3 size={20} />}
        action={
          <button type="button" onClick={exportCsv} disabled={w.busy || !list.items.length} className={pbtn('white', 'h-10 px-4')}>
            <Download size={15} /> {w.busy ? 'Exporting…' : 'Export CSV'}
          </button>
        }>
        <div className="mb-4 flex flex-wrap gap-3">
          <input aria-label="From" type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className={field} />
          <input aria-label="To" type="date" value={to} min={from} max={ymd(new Date())} onChange={e => setTo(e.target.value)} className={field} />
          <select aria-label="Activity type" value={type} onChange={e => setType(e.target.value as ActivityType | '')} className={field}>
            <option value="">All types</option>
            {ACTIVITY_TYPES.map(t => (
              <option key={t} value={t}>
                {LABEL[t]}
              </option>
            ))}
          </select>
          <span className="self-center text-[0.76rem] text-ink-3">At most 92 days at a time.</span>
        </div>
        {list.status === 'error' && !list.items.length ? (
          <ApiErrorState error={list.error} onRetry={list.retry} />
        ) : list.status === 'loading' && !list.items.length ? (
          <PageSkeleton />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-[0.86rem]">
                <thead className="bg-table-head text-left text-[0.72rem] font-semibold tracking-wide text-ink-2 uppercase">
                  <tr>
                    <th className="px-4 py-3">Date &amp; Time</th>
                    <th className="px-3 py-3">Activity</th>
                    <th className="px-3 py-3">Device</th>
                    <th className="px-3 py-3">Browser</th>
                    <th className="px-3 py-3">Location</th>
                    <th className="px-4 py-3">IP Address</th>
                  </tr>
                </thead>
                <tbody>
                  {list.items.map(r => (
                    <tr key={r.id} className="border-t border-line">
                      <td className="px-4 py-3 whitespace-nowrap text-ink-2">{when(r.at)}</td>
                      <td className="px-3 py-3">
                        <PTag tone={TONE[r.type] ?? 'grey'}>{LABEL[r.type] ?? r.type}</PTag>
                      </td>
                      <td className="px-3 py-3 text-ink-2">{r.device ?? '—'}</td>
                      <td className="px-3 py-3 text-ink-2">{r.browser ?? '—'}</td>
                      <td className="px-3 py-3 text-ink-2">{r.city ?? '—'}</td>
                      <td className="px-4 py-3 font-mono text-[0.8rem] text-ink-2">{r.ipMasked ?? '—'}</td>
                    </tr>
                  ))}
                  {!list.items.length ? (
                    <tr>
                      <td colSpan={6} className="border-t border-line py-10 text-center text-ink-2">
                        No activity matches these filters.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            {list.next ? (
              <div className="mt-4 text-center">
                <button type="button" disabled={list.status === 'loading'} onClick={list.loadMore} className={pbtn('white', 'h-10')}>
                  {list.status === 'loading' ? 'Loading…' : 'Load more'}
                </button>
              </div>
            ) : null}
          </>
        )}
      </ACard>
    </AccountPage>
  );
}
