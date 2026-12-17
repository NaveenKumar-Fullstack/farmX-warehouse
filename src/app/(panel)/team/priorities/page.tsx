'use client';
import {useState} from 'react';
import {Search} from 'lucide-react';
import {orangeBtn, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {AssignTeamTask} from '@/components/dashboard/AssignTeamTask';
import {KpiTile, NeedWarehouse, TaskQueueModal, TCard, TeamHero, TeamTabs, TTable, TTd, useQueryFlag} from '@/components/team/TeamKit';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {teamRepository as repo, type Operator} from '@/repositories/team.repository';
import {useCan} from '@/store/shell';

const LOAD_LABEL: [keyof Operator['load'], string][] = [
  ['pick', 'Pick'],
  ['putaway', 'Put-away'],
  ['replenish', 'Replenish'],
  ['binTransfer', 'Bin transfer'],
  ['count', 'Count'],
];

function Employees({warehouseId}: {warehouseId: string}) {
  const can = useCan();
  const supervisor = can('fulfilment.supervise');
  const [onShift, setOnShift] = useState(false);
  const [q, setQ] = useState('');
  const [assign, setAssign] = useState<{assigneeId?: string} | null>(null);
  const [queue, setQueue] = useState<Operator | null>(null);
  useQueryFlag('assign', () => supervisor && setAssign({}));
  const query = q.trim().length >= 2 ? q.trim() : undefined;
  const ops = useLoad(sig => repo.operators({warehouseId, ...(onShift ? {onShift: true} : {}), ...(query ? {q: query} : {})}, {signal: sig}), [warehouseId, onShift, query]);
  const cal = useLoad(sig => repo.calendar(warehouseId, {signal: sig}), [warehouseId]);
  const summary = useLoad(sig => repo.teamSummary(warehouseId, {signal: sig}), [warehouseId]);
  if (ops.status === 'error' && !ops.data) return <ApiErrorState error={ops.error} onRetry={ops.retry} />;
  if (!ops.data) return <PageSkeleton />;
  const rows = ops.data;
  const shiftTimes = (id: string | undefined) => {
    const s = cal.data?.shifts.find(x => x.id === id);
    return s ? `${s.startsAt}–${s.endsAt}` : '';
  };
  const t = summary.data?.tasks;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Open tasks" value={t ? t.open + t.inProgress + t.needsReview : '—'} />
        <KpiTile label="SLA At Risk" value={t ? t.slaAtRisk : '—'} hint="Due within 2 h or overdue" />
        <KpiTile label="On shift now" value={rows.filter(o => o.onShift).length} hint={`of ${rows.length} operators`} />
        <KpiTile label="Completed today" value={rows.reduce((a, o) => a + o.completedToday, 0)} />
      </div>
      <TCard
        title="Employees"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
              <input aria-label="Search operators" value={q} onChange={e => setQ(e.target.value)} placeholder="Search name" className="h-9 w-[160px] rounded-xl border border-line bg-surface pr-3 pl-8 text-[0.8rem] outline-none focus:border-brand" />
            </label>
            <label className="flex items-center gap-1.5 text-[0.8rem] font-semibold text-ink-2">
              <input type="checkbox" checked={onShift} onChange={e => setOnShift(e.target.checked)} /> On shift only
            </label>
            {supervisor ? (
              <button type="button" onClick={() => setAssign({})} className={cn(orangeBtn, 'h-9 px-4 text-[0.8rem]')}>
                Assign Task
              </button>
            ) : null}
          </div>
        }>
        <TTable head={['Employee', 'Role', 'Shift', 'Open tasks', 'Queue by type', 'Completed today', 'Action']} minW={900}>
          {rows.map(o => (
            <tr key={o.userId}>
              <TTd>
                <span className="font-medium">{o.name ?? '—'}</span>
                {o.jobTitle ? <p className="text-[0.7rem] text-ink-3">{o.jobTitle}</p> : null}
              </TTd>
              <TTd>{o.roleLabel ?? '—'}</TTd>
              <TTd>
                {o.shift?.name ?? '—'} <span className="text-[0.7rem] text-ink-3">{shiftTimes(o.shift?.id)}</span>
                {o.onShift ? (
                  <span className="ml-1.5">
                    <Tag tone="green">On now</Tag>
                  </span>
                ) : null}
              </TTd>
              <TTd className="font-semibold">{o.openTasks}</TTd>
              <TTd className="text-[0.74rem] text-ink-2">
                {LOAD_LABEL.filter(([k]) => o.load[k] > 0)
                  .map(([k, l]) => `${l} ${o.load[k]}`)
                  .join(' · ') || '—'}
              </TTd>
              <TTd>{o.completedToday}</TTd>
              <TTd>
                <div className="flex gap-1.5">
                  {supervisor ? <SmallBtn onClick={() => setQueue(o)}>Task queue</SmallBtn> : null}
                  {supervisor ? <SmallBtn onClick={() => setAssign({assigneeId: o.userId})}>Assign</SmallBtn> : null}
                  {!supervisor ? <span className="text-ink-3">—</span> : null}
                </div>
              </TTd>
            </tr>
          ))}
          {!rows.length ? (
            <tr>
              <td colSpan={7} className="py-8 text-center text-ink-3">
                No operators match.
              </td>
            </tr>
          ) : null}
        </TTable>
      </TCard>
      <TaskQueueModal
        warehouseId={warehouseId}
        op={queue}
        canAssign={supervisor}
        onClose={() => setQueue(null)}
        onAssign={() => {
          const id = queue?.userId;
          setQueue(null);
          setAssign({assigneeId: id});
        }}
      />
      <AssignTeamTask
        open={!!assign}
        assigneeId={assign?.assigneeId}
        onClose={() => setAssign(null)}
        onCreated={() => {
          ops.retry();
          summary.retry();
        }}
      />
    </>
  );
}

export default function TaskPrioritiesPage() {
  return (
    <div className="min-w-0 space-y-5">
      <TeamHero title="Task Priorities & SLA" subtitle="Every operator’s queue, load by task type and shift." />
      <TeamTabs active="tasks" />
      <NeedWarehouse what="Operators and their queues">{id => <Employees warehouseId={id} />}</NeedWarehouse>
    </div>
  );
}
