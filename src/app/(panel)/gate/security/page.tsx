'use client';
import {useMemo, useState} from 'react';
import {Download, Search} from 'lucide-react';
import {GateHeader, GateTabs, Panel, downloadCsv} from '@/components/inbound/InboundParts';
import {Badge, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {inboundRepository} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const TONE: Record<string, 'green' | 'blue' | 'red' | 'grey'> = {'Gate in': 'green', 'Gross weight': 'blue', 'Gate out': 'grey', 'Entry refused': 'red'};

/** Gate security log (reached from the gate tabs). */
export default function SecurityLogPage() {
  const res = useResource(inboundRepository.securityLog);
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (res.data ?? []).filter(r => !n || `${r.vehicle} ${r.event} ${r.by} ${r.note}`.toLowerCase().includes(n));
  }, [res.data, q]);
  return (
    <div className="space-y-5">
      <GateHeader code="W5.13" title="Security log" subtitle="Every gate movement with the guard or device that recorded it." />
      <GateTabs />
      {res.status === 'error' ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !res.data ? (
        <PageSkeleton />
      ) : (
        <Panel className="rise">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label className="flex h-10 min-w-0 flex-[1_1_260px] items-center gap-2 rounded-xl bg-blue-soft/70 px-3 sm:max-w-sm">
              <Search size={16} className="text-ink-2" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search vehicle, event or guard…" aria-label="Search security log" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
            </label>
            <span className="flex-1" />
            <button
              onClick={() => (downloadCsv('farmx-security-log.csv', ['Time', 'Vehicle', 'Event', 'Recorded by', 'Note'], rows.map(r => [r.time, r.vehicle, r.event, r.by, r.note])), toast.success('Export ready', `${rows.length} rows`))}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold">
              <Download size={16} /> Export
            </button>
          </div>
          {rows.length ? (
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[0.9rem]">
                <thead className="bg-table-head text-[0.76rem] font-semibold text-ink-2 uppercase">
                  <tr>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Vehicle</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Recorded by</th>
                    <th className="px-4 py-3">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map(r => (
                    <tr key={r.time + r.vehicle + r.event}>
                      <td className="px-4 py-3 font-semibold">{r.time}</td>
                      <td className="px-4 py-3 font-mono text-[0.86rem]">{r.vehicle}</td>
                      <td className="px-4 py-3">
                        <Badge tone={TONE[r.event] ?? 'grey'}>{r.event}</Badge>
                      </td>
                      <td className="px-4 py-3">{r.by}</td>
                      <td className="px-4 py-3 text-ink-2">{r.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No log entries match" body="Clear the search to see every movement." />
          )}
        </Panel>
      )}
    </div>
  );
}
