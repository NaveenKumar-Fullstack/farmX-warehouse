'use client';
import {useState} from 'react';
import {Repeat, Search} from 'lucide-react';
import {orangeBtn, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {Avatar, dueText, ghostBtn, KpiTile, NeedWarehouse, PRIORITY_LABEL, PRIORITY_TONE, STAGE_LABEL, STAGE_TONE, TCard, TeamHero, TeamTabs, TModal, TTable, TTd, TYPE_LABEL} from '@/components/team/TeamKit';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {REASSIGN_KEY, teamRepository as repo, type TeamTaskRow, type TeamTaskType} from '@/repositories/team.repository';
import {useCan} from '@/store/shell';

const TYPES: TeamTaskType[] = ['PICK', 'PUTAWAY', 'COUNT', 'GENERAL', 'REPLENISH', 'BIN_TRANSFER'];

function Picker({warehouseId, task, onClose, onDone}: {warehouseId: string; task: TeamTaskRow; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const ops = useLoad(sig => repo.operators({warehouseId}, {signal: sig}), [warehouseId]);
  const others = (ops.data ?? []).filter(o => o.userId !== task.assignee?.id).sort((a, b) => Number(b.onShift) - Number(a.onShift) || a.openTasks - b.openTasks);
  const [to, setTo] = useState('');
  const pick = to || others[0]?.userId || '';
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-muted px-3 py-2.5 text-[0.8rem]">
        <b>{task.title}</b> · {TYPE_LABEL[task.type]} {task.taskNo} · currently with {task.assignee?.name ?? 'nobody'} · <Tag tone={STAGE_TONE[task.status]}>{STAGE_LABEL[task.status] ?? task.status}</Tag>
      </div>
      <p className="mt-4 mb-2 text-[0.76rem] font-semibold">Reassign to (on shift and least loaded first)</p>
      {ops.status === 'error' ? <ApiErrorState error={ops.error} onRetry={ops.retry} /> : null}
      <ul className="thin-scroll max-h-[280px] space-y-1.5 overflow-y-auto pr-1">
        {others.map(o => (
          <li key={o.userId}>
            <label className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-[0.8rem] transition', pick === o.userId ? 'border-brand bg-orange-soft/40' : 'border-line hover:border-brand/50')}>
              <input type="radio" name="reassign-to" checked={pick === o.userId} onChange={() => setTo(o.userId)} className="accent-[#ff5a14]" />
              <Avatar name={o.name ?? '?'} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{o.name ?? '—'}</span>
                <span className="block text-[0.7rem] text-ink-3">
                  {o.roleLabel ?? '—'} · {o.shift?.name ?? 'No shift'}
                  {o.onShift ? ' · on now' : ''}
                </span>
              </span>
              <span className={cn('text-[0.72rem] font-semibold', o.openTasks > 5 ? 'text-red' : 'text-green')}>{o.openTasks} open</span>
            </label>
          </li>
        ))}
        {ops.data && !others.length ? <li className="py-4 text-center text-[0.8rem] text-ink-3">No other operator on this warehouse team.</li> : null}
      </ul>
      <p className="mt-3 text-[0.72rem] text-ink-3">An in-progress pick is handed over only after 30 minutes idle; the new assignee is notified.</p>
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button
          type="button"
          disabled={w.busy || !pick}
          onClick={async () => {
            const r = await w.run(
              async k => {
                await repo.reassign(task, pick, k);
                return true;
              },
              {success: 'Task reassigned', reload: onDone},
            );
            if (r) onDone();
          }}
          className={orangeBtn}>
          {w.busy ? 'Reassigning…' : 'Reassign'}
        </button>
      </div>
    </div>
  );
}

function OpenTasks({warehouseId}: {warehouseId: string}) {
  const can = useCan();
  const [type, setType] = useState<TeamTaskType | ''>('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [pick, setPick] = useState<TeamTaskRow | null>(null);
  const query = q.trim().length >= 2 ? q.trim() : undefined;
  const res = useLoad(sig => repo.teamTasks({warehouseId, ...(type ? {type} : {}), ...(query ? {q: query} : {}), page, limit}, {signal: sig}), [warehouseId, type, query, page, limit]);
  const summary = useLoad(sig => repo.teamSummary(warehouseId, {signal: sig}), [warehouseId]);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  const rows = res.data.items;
  const t = summary.data?.tasks;
  const reload = () => {
    setPick(null);
    res.retry();
    summary.retry();
  };
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Open" value={t ? t.open : '—'} />
        <KpiTile label="In progress" value={t ? t.inProgress : '—'} />
        <KpiTile label="Needs review" value={t ? t.needsReview : '—'} />
        <KpiTile label="SLA At Risk" value={t ? t.slaAtRisk : '—'} />
      </div>
      <TCard
        title={`Open tasks (${res.data.meta.total ?? rows.length})`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
              <input
                aria-label="Search tasks"
                value={q}
                onChange={e => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Task no., title"
                className="h-9 w-[160px] rounded-xl border border-line bg-surface pr-3 pl-8 text-[0.8rem] outline-none focus:border-brand"
              />
            </label>
            <select
              aria-label="Type"
              value={type}
              onChange={e => {
                setType(e.target.value as TeamTaskType | '');
                setPage(1);
              }}
              className="h-9 rounded-xl border border-line bg-surface px-2 text-[0.8rem]">
              <option value="">All types</option>
              {TYPES.map(x => (
                <option key={x} value={x}>
                  {TYPE_LABEL[x]}
                </option>
              ))}
            </select>
          </div>
        }>
        <TTable head={['Task', 'Type', 'Assigned to', 'Stage', 'Priority', 'Due', 'Action']} minW={880}>
          {rows.map(r => {
            const key = REASSIGN_KEY[r.type];
            return (
              <tr key={r.type + r.taskId}>
                <TTd className="font-medium">
                  {r.title}
                  <p className="text-[0.7rem] text-ink-3">{r.taskNo}</p>
                </TTd>
                <TTd>{TYPE_LABEL[r.type]}</TTd>
                <TTd>{r.assignee?.name ?? <span className="text-ink-3">Unassigned</span>}</TTd>
                <TTd>
                  <Tag tone={STAGE_TONE[r.status]}>{STAGE_LABEL[r.status] ?? r.status}</Tag>
                </TTd>
                <TTd>
                  <Tag tone={PRIORITY_TONE[r.priority]}>{PRIORITY_LABEL[r.priority] ?? r.priority}</Tag>
                </TTd>
                <TTd className={cn(r.slaState === 'OVERDUE' && 'font-semibold text-red')}>{dueText(r.dueAt)}</TTd>
                <TTd>
                  {key && can(key) ? (
                    <SmallBtn onClick={() => setPick(r)}>
                      <Repeat size={13} /> Reassign
                    </SmallBtn>
                  ) : (
                    <span className="text-ink-3" title={key ? `Needs ${key}` : 'No reassign route for this task type'}>
                      —
                    </span>
                  )}
                </TTd>
              </tr>
            );
          })}
          {!rows.length ? (
            <tr>
              <td colSpan={7} className="py-8 text-center text-ink-3">
                No open tasks.
              </td>
            </tr>
          ) : null}
        </TTable>
        <Pager meta={res.data.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} sizes={[20, 50, 100]} />
        <p className="mt-2 text-[0.7rem] text-ink-3">Replenishment and bin-transfer tasks have no reassign route yet.</p>
      </TCard>
      <TModal open={!!pick} onClose={() => setPick(null)} title="Reassign task" subtitle="Each task type is reassigned through its own route.">
        {pick ? <Picker warehouseId={warehouseId} task={pick} onClose={() => setPick(null)} onDone={reload} /> : null}
      </TModal>
    </>
  );
}

export default function TaskReassignmentPage() {
  const can = useCan();
  return (
    <div className="min-w-0 space-y-5">
      <TeamHero title="Task Reassignment" subtitle="Move open work between staff when shifts change, someone is absent or a queue is overloaded." />
      <TeamTabs active="tasks" />
      {can('fulfilment.supervise') ? (
        <NeedWarehouse what="Open tasks">{id => <OpenTasks warehouseId={id} />}</NeedWarehouse>
      ) : (
        <TCard>
          <p className="py-8 text-center text-[0.86rem] text-ink-2">The team task list needs fulfilment.supervise in this warehouse.</p>
        </TCard>
      )}
    </div>
  );
}
