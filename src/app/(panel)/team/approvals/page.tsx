'use client';
import {useState} from 'react';
import {humanize, InboxTable, KpiTile, SUBJECT_LABEL, TCard, TeamHero, TeamTabs} from '@/components/team/TeamKit';
import {useDashScope} from '@/components/dashboard/useDash';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {teamRepository as repo, type InboxStatus, type InboxSubject} from '@/repositories/team.repository';

const STATUSES: (InboxStatus | '')[] = ['', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];

export default function PendingApprovalsPage() {
  const {warehouseId} = useDashScope();
  const [status, setStatus] = useState<InboxStatus | ''>('PENDING');
  const [subject, setSubject] = useState<InboxSubject | ''>('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const res = useLoad(sig => repo.approvals({warehouseId, ...(status ? {status} : {}), ...(subject ? {subject} : {}), page, limit}, {signal: sig}), [warehouseId, status, subject, page, limit]);
  const pending = useLoad(sig => repo.approvals({warehouseId, status: 'PENDING', page: 1, limit: 1}, {signal: sig}), [warehouseId]);
  const rejected = useLoad(sig => repo.approvals({warehouseId, status: 'REJECTED', page: 1, limit: 1}, {signal: sig}), [warehouseId]);
  const all = useLoad(sig => repo.approvals({warehouseId, page: 1, limit: 1}, {signal: sig}), [warehouseId]);
  return (
    <div className="min-w-0 space-y-5">
      <TeamHero title="Pending Approval Requests" subtitle="Requests you raised: adjustments, variances, refills, overrides and their status." onRefresh={res.retry} />
      <TeamTabs active="approvals" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <KpiTile label="Waiting for a decision" value={pending.data?.meta.total ?? '—'} />
        <KpiTile label="Rejected or sent back" value={rejected.data?.meta.total ?? '—'} />
        <KpiTile label="All my requests" value={all.data?.meta.total ?? '—'} />
      </div>
      <TCard
        title="Records & status"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-xl bg-muted p-1">
              {STATUSES.map(s => (
                <button
                  key={s || 'all'}
                  type="button"
                  onClick={() => {
                    setStatus(s);
                    setPage(1);
                  }}
                  className={cn('rounded-lg px-3 py-1.5 text-[0.74rem] font-semibold', status === s ? 'bg-surface text-brand shadow-card' : 'text-ink-2')}>
                  {s ? humanize(s) : 'All'}
                </button>
              ))}
            </div>
            <select
              aria-label="Request type"
              value={subject}
              onChange={e => {
                setSubject(e.target.value as InboxSubject | '');
                setPage(1);
              }}
              className="h-9 rounded-xl border border-line bg-surface px-2 text-[0.8rem]">
              <option value="">All types</option>
              {Object.entries(SUBJECT_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        }>
        {res.status === 'error' && !res.data ? (
          <ApiErrorState error={res.error} onRetry={res.retry} />
        ) : !res.data ? (
          <PageSkeleton />
        ) : res.data.items.length ? (
          <>
            <InboxTable rows={res.data.items} />
            <Pager meta={res.data.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} sizes={[20, 50, 100]} />
          </>
        ) : (
          <p className="py-8 text-center text-[0.84rem] text-ink-3">No requests match.</p>
        )}
        <p className="mt-3 text-[0.7rem] text-ink-3">Approvers decide on each record’s own screen; this list shows where your requests stand.</p>
      </TCard>
    </div>
  );
}
