'use client';
import {useMemo, useState} from 'react';
import {Clock3, Download, Search} from 'lucide-react';
import {ACard, AccountPage, ASelect} from '@/components/account/AccountKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {PTag, pbtn} from '@/components/pickpack/PickKit';
import {useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {accountRepository as repo} from '@/repositories/account.repository';
import type {Activity, ActivityType} from '@/mocks/account.mock';
import type {StatusTone} from '@/types';

export default function AccountActivityPage() {
  const {status, data, error, retry} = useResource(repo.activity);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <ActivityLog rows={data} />;
}

const TYPES = ['All types', 'Login', 'Security', 'Profile', 'Operation'] as const;
const STATUSES = ['All statuses', 'Success', 'Failed'] as const;
const TONE: Record<ActivityType, StatusTone> = {Login: 'blue', Security: 'purple', Profile: 'amber', Operation: 'orange'};
const PAGE = 8;
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'});

function ActivityLog({rows}: {rows: Activity[]}) {
  const [q, setQ] = useState('');
  const [type, setType] = useState<string>(TYPES[0]);
  const [st, setSt] = useState<string>(STATUSES[0]);
  const [limit, setLimit] = useState(PAGE);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter(r => (type === TYPES[0] || r.type === type) && (st === STATUSES[0] || r.status === st) && (!s || `${r.action} ${r.device} ${r.ip}`.toLowerCase().includes(s)));
  }, [rows, q, type, st]);
  const failed = rows.filter(r => r.status === 'Failed').length;

  const exportCsv = () => {
    const csv = ['Date,Type,Action,Device,IP,Status', ...list.map(r => [when(r.at), r.type, r.action, r.device, r.ip, r.status].map(v => `"${v.replace(/"/g, '""')}"`).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'account-activity.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Activity exported', `${list.length} entries`);
  };

  return (
    <AccountPage crumb="Account Activity" title="My Profile" subtitle="View and manage your personal and work information">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Total events', rows.length],
          ['Sign-ins (last 30 days)', rows.filter(r => r.type === 'Login' && r.status === 'Success').length],
          ['Failed attempts', failed],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <p className="text-[0.82rem] text-ink-2">{k}</p>
            <p className={`mt-1 text-[1.5rem] font-bold ${k === 'Failed attempts' && failed ? 'text-red' : ''}`}>{v}</p>
          </div>
        ))}
      </div>

      <ACard
        title="Activity Log"
        icon={<Clock3 size={20} />}
        action={
          <button type="button" onClick={exportCsv} disabled={!list.length} className={pbtn('white', 'h-10 px-4')}>
            <Download size={15} /> Export CSV
          </button>
        }>
        <div className="mb-4 flex flex-wrap gap-3">
          <span className="relative min-w-[220px] flex-1">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" />
            <input
              value={q}
              onChange={e => {
                setQ(e.target.value);
                setLimit(PAGE);
              }}
              placeholder="Search action, device or IP"
              aria-label="Search activity"
              className="h-11 w-full rounded-xl border border-line bg-surface pr-3.5 pl-10 text-[0.9rem] outline-none focus:border-brand"
            />
          </span>
          <ASelect label="Activity type" value={type} options={TYPES} onChange={setType} className="w-44" />
          <ASelect label="Status" value={st} options={STATUSES} onChange={setSt} className="w-40" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[0.86rem]">
            <thead className="bg-table-head text-left text-[0.72rem] font-semibold tracking-wide text-ink-2 uppercase">
              <tr>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Activity</th>
                <th className="px-3 py-3">Device</th>
                <th className="px-3 py-3">IP Address</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, limit).map(r => (
                <tr key={r.id} className="border-t border-line">
                  <td className="px-4 py-3 whitespace-nowrap text-ink-2">{when(r.at)}</td>
                  <td className="px-3 py-3">
                    <PTag tone={TONE[r.type]}>{r.type}</PTag>
                  </td>
                  <td className="px-3 py-3 font-medium">{r.action}</td>
                  <td className="px-3 py-3 text-ink-2">{r.device}</td>
                  <td className="px-3 py-3 font-mono text-[0.8rem] text-ink-2">{r.ip}</td>
                  <td className="px-4 py-3">
                    <PTag tone={r.status === 'Success' ? 'green' : 'red'}>{r.status}</PTag>
                  </td>
                </tr>
              ))}
              {!list.length ? (
                <tr>
                  <td colSpan={6} className="border-t border-line py-10 text-center text-ink-2">
                    No activity matches these filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {list.length > limit ? (
          <div className="mt-4 text-center">
            <button type="button" onClick={() => setLimit(l => l + PAGE)} className={pbtn('white', 'h-10')}>
              Load more ({list.length - limit} remaining)
            </button>
          </div>
        ) : null}
      </ACard>
    </AccountPage>
  );
}
