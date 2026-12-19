'use client';
import Link from 'next/link';
import {useState, type DragEvent} from 'react';
import {ArrowRight, GripVertical, Plus, Search} from 'lucide-react';
import {orangeBtn, Tag} from '@/components/refill/RefillKit';
import {AssignTeamTask} from '@/components/dashboard/AssignTeamTask';
import {useWrite} from '@/components/dashboard/useWrite';
import {
  dueText,
  Field,
  FieldErr,
  fieldCls,
  ghostBtn,
  humanize,
  InboxTable,
  KpiTile,
  NeedWarehouse,
  PRIORITY_LABEL,
  PRIORITY_TONE,
  Sel,
  shortTime,
  SLA_TONE,
  STAGE_LABEL,
  STAGE_TONE,
  STAGES,
  TCard,
  TeamHero,
  TeamTabs,
  TModal,
  TTable,
  TTd,
  TYPE_LABEL,
} from '@/components/team/TeamKit';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {useDashScope} from '@/components/dashboard/useDash';
import {useLoad} from '@/api/useOp';
import {isApiError} from '@/api/errors';
import {cn} from '@/lib/hooks';
import {panelLink} from '@/lib/panelLink';
import {teamRepository as repo, type TeamTask, type TeamTaskPriority, type TeamTaskRow, type TeamTaskStatus, type TeamTaskType} from '@/repositories/team.repository';
import {toast} from '@/store';
import {useCan, useMe} from '@/store/shell';

const TYPES: TeamTaskType[] = ['PICK', 'PUTAWAY', 'REPLENISH', 'BIN_TRANSFER', 'COUNT', 'GENERAL'];
const PRIOS: TeamTaskPriority[] = ['URGENT', 'HIGH', 'STANDARD'];
const ORDER: TeamTaskStatus[] = ['OPEN', 'IN_PROGRESS', 'NEEDS_REVIEW', 'DONE'];

/** Moves a free-form task may make for this caller (D12 rules). */
function allowedMoves(t: {status: string; assignee: {id: string} | null}, meId: string | undefined, supervisor: boolean): TeamTaskStatus[] {
  if (t.status === 'DONE' || t.status === 'CANCELLED') return [];
  const mine = !!meId && t.assignee?.id === meId;
  const out: TeamTaskStatus[] = [];
  for (const s of ['OPEN', 'IN_PROGRESS', 'NEEDS_REVIEW'] as const) if (s !== t.status && (mine || supervisor)) out.push(s);
  if (t.status === 'NEEDS_REVIEW' && supervisor && !mine) out.push('DONE');
  return out;
}

type Filters = {type: string; priority: string; q: string};

function Column({warehouseId, status, f, version, supervisor, meId, onOpen, onDrop, dropOn, setDropOn}: {warehouseId: string; status: TeamTaskStatus; f: Filters; version: number; supervisor: boolean; meId?: string; onOpen: (r: TeamTaskRow) => void; onDrop: (r: TeamTaskRow, to: TeamTaskStatus) => void; dropOn: string | null; setDropOn: (s: string | null) => void}) {
  const [limit, setLimit] = useState(20);
  const res = useLoad(
    sig => repo.teamTasks({warehouseId, status, ...(f.type ? {type: f.type as TeamTaskType} : {}), ...(f.priority ? {priority: f.priority as TeamTaskPriority} : {}), ...(f.q.trim().length >= 2 ? {q: f.q.trim()} : {}), page: 1, limit}, {signal: sig}),
    [warehouseId, status, f.type, f.priority, f.q, limit, version],
  );
  const rows = res.data?.items ?? [];
  const total = res.data?.meta.total ?? rows.length;
  const label = STAGE_LABEL[status];
  const next = ORDER[ORDER.indexOf(status) + 1];
  return (
    <div
      onDragOver={e => {
        e.preventDefault();
        setDropOn(status);
      }}
      onDragLeave={() => setDropOn(null)}
      onDrop={(e: DragEvent) => {
        e.preventDefault();
        setDropOn(null);
        try {
          const r = JSON.parse(e.dataTransfer.getData('application/json')) as TeamTaskRow;
          if (r.status !== status) onDrop(r, status);
        } catch {
          /* not a task card */
        }
      }}
      className={cn('min-w-0 self-start rounded-xl border border-line bg-surface p-2.5 transition', dropOn === status && 'border-brand bg-orange-soft/40')}>
      <p className="mb-2.5 flex items-center px-1 text-[0.8rem] font-bold">
        <span className="flex-1">{label}</span>
        <span className="text-[0.7rem] font-semibold text-ink-3">{total}</span>
      </p>
      {res.status === 'error' && !res.data ? <ApiErrorState error={res.error} onRetry={res.retry} /> : null}
      <div className="space-y-2">
        {rows.map(t => {
          const general = t.type === 'GENERAL';
          const moves = general ? allowedMoves(t, meId, supervisor) : [];
          return (
            <article
              key={t.type + t.taskId}
              draggable={moves.length > 0}
              onDragStart={e => e.dataTransfer.setData('application/json', JSON.stringify(t))}
              className={cn('group rounded-lg border border-line bg-surface px-3 py-2.5 shadow-card', moves.length > 0 && 'cursor-grab active:cursor-grabbing')}>
              <div className="flex items-start gap-1">
                <button type="button" onClick={() => onOpen(t)} className="min-w-0 flex-1 text-left text-[0.8rem] font-medium hover:text-brand">
                  {t.title}
                </button>
                {moves.length ? <GripVertical size={13} className="mt-0.5 shrink-0 text-ink-3 opacity-0 transition group-hover:opacity-100" aria-hidden /> : null}
              </div>
              <p className="mt-1 text-[0.68rem] text-ink-3">
                {TYPE_LABEL[t.type]} · {t.taskNo} · {t.assignee?.name ?? 'Unassigned'}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Tag tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABEL[t.priority] ?? t.priority}</Tag>
                {t.slaState ? <Tag tone={SLA_TONE[t.slaState]}>{dueText(t.dueAt)}</Tag> : <span className="text-[0.66rem] text-ink-3">{dueText(t.dueAt)}</span>}
                {next && moves.includes(next) ? (
                  <button
                    type="button"
                    onClick={() => onDrop(t, next)}
                    aria-label={`Move ${t.title} to ${STAGE_LABEL[next]}`}
                    className="ml-auto inline-flex h-6 items-center gap-0.5 rounded-md border border-line px-1.5 text-[0.66rem] font-semibold text-ink-2 hover:border-brand hover:text-brand">
                    {next === 'DONE' ? 'Done' : 'Next'} <ArrowRight size={11} />
                  </button>
                ) : !general && t.deepLink ? (
                  <Link href={panelLink(t.deepLink, t.type)} className="ml-auto text-[0.66rem] font-semibold text-brand hover:underline">
                    Open
                  </Link>
                ) : null}
              </div>
            </article>
          );
        })}
        {res.data && !rows.length ? <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[0.72rem] text-ink-3">No tasks</p> : null}
        {rows.length < total ? (
          <button type="button" onClick={() => setLimit(l => Math.min(100, l + 20))} disabled={limit >= 100} className="w-full rounded-lg py-1.5 text-[0.72rem] font-semibold text-brand hover:bg-muted disabled:text-ink-3">
            {limit >= 100 ? `${total - rows.length} more — narrow the filters` : 'Load more'}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** D12 free-form task: tick items, move status, edit (supervisor), cancel (supervisor). */
function TaskDetail({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const can = useCan();
  const me = useMe();
  const supervisor = can('fulfilment.supervise');
  const res = useLoad(sig => repo.teamTask(id, {signal: sig}), [id]);
  const w = useWrite();
  const [edit, setEdit] = useState<{title: string; description: string; priority: TeamTaskPriority; dueAt: string; refNo: string} | null>(null);
  const [cancel, setCancel] = useState<string | null>(null);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <p className="py-8 text-center text-[0.84rem] text-ink-3">Loading…</p>;
  const t: TeamTask = res.data;
  const mine = t.assignee?.id === me?.user.id;
  const moves = allowedMoves(t, me?.user.id, supervisor);
  const reload = () => {
    res.retry();
    onChanged();
  };
  const patch = async (body: Parameters<typeof repo.updateTeamTask>[1], success: string) => {
    const r = await w.run(k => repo.updateTeamTask(t.id, body, k), {success, reload});
    if (r) reload();
    return r;
  };
  const fe = (k: string) => w.fieldErrors[`body.${k}`];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-[0.8rem]">
        <Tag tone={STAGE_TONE[t.status]}>{STAGE_LABEL[t.status]}</Tag>
        <Tag tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABEL[t.priority]}</Tag>
        <span className="text-ink-2">
          {t.taskNo} · {t.assignee?.name ?? 'Unassigned'} · due {shortTime(t.dueAt)}
          {t.refNo ? ` · ref ${t.refNo}` : ''}
        </span>
      </div>
      {edit ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title">
            <input value={edit.title} onChange={e => setEdit({...edit, title: e.target.value})} maxLength={160} className={fieldCls} />
            <FieldErr msg={fe('title')} />
          </Field>
          <Field label="Reference">
            <input value={edit.refNo} onChange={e => setEdit({...edit, refNo: e.target.value})} maxLength={40} className={fieldCls} />
          </Field>
          <Field label="Priority">
            <Sel label="Priority" value={edit.priority} options={PRIOS.map(p => ({v: p, l: PRIORITY_LABEL[p]!}))} onChange={v => setEdit({...edit, priority: v as TeamTaskPriority})} />
          </Field>
          <Field label="Due">
            <input type="datetime-local" value={edit.dueAt} onChange={e => setEdit({...edit, dueAt: e.target.value})} className={fieldCls} />
            <FieldErr msg={fe('dueAt')} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description">
              <textarea value={edit.description} onChange={e => setEdit({...edit, description: e.target.value})} rows={3} maxLength={1000} className={cn(fieldCls, 'h-auto py-2')} />
            </Field>
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button type="button" onClick={() => setEdit(null)} className={ghostBtn}>
              Cancel
            </button>
            <button
              type="button"
              disabled={w.busy || edit.title.trim().length < 3}
              onClick={async () => {
                const r = await patch({expectedVersion: t.version, title: edit.title.trim(), description: edit.description.trim() || null, priority: edit.priority, refNo: edit.refNo.trim() || null, dueAt: edit.dueAt ? new Date(edit.dueAt).toISOString() : null}, 'Task updated');
                if (r) setEdit(null);
              }}
              className={orangeBtn}>
              {w.busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : (
        <>
          {t.description ? <p className="text-[0.86rem] whitespace-pre-line">{t.description}</p> : null}
          {t.items.length ? (
            <ul className="space-y-1.5">
              {t.items.map((it, i) => (
                <li key={i}>
                  <label className="flex items-center gap-2 text-[0.84rem]">
                    <input
                      type="checkbox"
                      checked={it.done}
                      disabled={w.busy || !(mine || supervisor) || t.status === 'DONE' || t.status === 'CANCELLED'}
                      onChange={() => void patch({expectedVersion: t.version, items: t.items.map((x, j) => ({label: x.label, qty: x.qty, done: j === i ? !x.done : x.done}))}, it.done ? 'Item reopened' : 'Item done')}
                    />
                    <span className={cn(it.done && 'text-ink-3 line-through')}>{it.label}</span>
                    {it.qty !== null ? <span className="text-ink-3">× {it.qty}</span> : null}
                  </label>
                </li>
              ))}
            </ul>
          ) : null}
          {t.documents.length ? (
            <div className="flex flex-wrap gap-2">
              {t.documents.map((d, i) => (
                <a key={i} href={d.url} target="_blank" rel="noreferrer" className="rounded-lg border border-line px-2.5 py-1 text-[0.76rem] font-semibold text-brand hover:border-brand">
                  Document {i + 1}
                </a>
              ))}
            </div>
          ) : null}
          {t.cancelReason ? <p className="rounded-lg bg-muted px-3 py-2 text-[0.8rem]">Cancelled: {t.cancelReason}</p> : null}
        </>
      )}
      {cancel !== null ? (
        <div className="rounded-xl bg-muted p-3">
          <Field label="Reason for cancelling *">
            <textarea value={cancel} onChange={e => setCancel(e.target.value)} rows={2} maxLength={500} className={cn(fieldCls, 'h-auto py-2')} />
            <FieldErr msg={fe('reason')} />
          </Field>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setCancel(null)} className={ghostBtn}>
              Keep task
            </button>
            <button
              type="button"
              disabled={w.busy || cancel.trim().length < 5}
              onClick={async () => {
                const r = await w.run(k => repo.cancelTeamTask(t.id, cancel.trim(), t.version, k), {success: 'Task cancelled', reload});
                if (r) {
                  setCancel(null);
                  reload();
                }
              }}
              className={cn(orangeBtn, 'bg-red')}>
              {w.busy ? 'Cancelling…' : 'Cancel task'}
            </button>
          </div>
        </div>
      ) : null}
      {!edit && cancel === null ? (
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          {moves.map(s => (
            <button key={s} type="button" disabled={w.busy} onClick={() => void patch({expectedVersion: t.version, status: s}, `Moved to ${STAGE_LABEL[s]}`)} className={s === 'DONE' ? orangeBtn : ghostBtn}>
              {s === 'DONE' ? 'Approve & complete' : `Move to ${STAGE_LABEL[s]}`}
            </button>
          ))}
          {supervisor && t.status !== 'DONE' && t.status !== 'CANCELLED' ? (
            <>
              <button type="button" onClick={() => setEdit({title: t.title, description: t.description ?? '', priority: t.priority, dueAt: t.dueAt ? new Date(new Date(t.dueAt).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '', refNo: t.refNo ?? ''})} className={ghostBtn}>
                Edit
              </button>
              <button type="button" onClick={() => setCancel('')} className={ghostBtn}>
                Cancel task
              </button>
            </>
          ) : null}
          <button type="button" onClick={onClose} className={cn(ghostBtn, 'ml-auto')}>
            Close
          </button>
        </div>
      ) : null}
    </div>
  );
}

function StaffBoard({warehouseId}: {warehouseId: string}) {
  const can = useCan();
  const me = useMe();
  const supervisor = can('fulfilment.supervise');
  const [f, setF] = useState<Filters>({type: '', priority: '', q: ''});
  const [version, setVersion] = useState(0);
  const [dropOn, setDropOn] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [assign, setAssign] = useState(false);
  const [moving, setMoving] = useState(false);
  const summary = useLoad(sig => repo.teamSummary(warehouseId, {signal: sig}), [warehouseId, version]);
  const bump = () => setVersion(v => v + 1);
  const move = async (r: TeamTaskRow, to: TeamTaskStatus) => {
    if (r.type !== 'GENERAL' || !allowedMoves(r, me?.user.id, supervisor).includes(to) || moving) {
      if (r.type !== 'GENERAL') toast.info('Moved in its own screen', `${TYPE_LABEL[r.type]} tasks change status as the work is done.`);
      return;
    }
    setMoving(true);
    try {
      await repo.updateTeamTask(r.taskId, {status: to, expectedVersion: r.version}, crypto.randomUUID());
      toast.success(`Moved to ${STAGE_LABEL[to]}`, r.title);
    } catch (e) {
      toast.error(isApiError(e) && (e.status === 409 || e.status === 412) ? 'Changed by someone else' : 'Could not move the task', isApiError(e) ? e.message : undefined);
    } finally {
      setMoving(false);
      bump();
    }
  };
  const s = summary.data?.tasks;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Open" value={s ? s.open : '—'} />
        <KpiTile label="In progress / review" value={s ? `${s.inProgress} / ${s.needsReview}` : '—'} />
        <KpiTile label="SLA At Risk" value={s ? s.slaAtRisk : '—'} hint="Due within 2 h or overdue" />
        <KpiTile label="Completed today" value={s ? s.completedToday : '—'} />
      </div>
      <TCard
        title="Staff task board"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
              <input aria-label="Search tasks" value={f.q} onChange={e => setF({...f, q: e.target.value})} placeholder="Task no., title" className="h-9 w-[160px] rounded-xl border border-line bg-surface pr-3 pl-8 text-[0.8rem] outline-none focus:border-brand" />
            </label>
            <select aria-label="Type" value={f.type} onChange={e => setF({...f, type: e.target.value})} className="h-9 rounded-xl border border-line bg-surface px-2 text-[0.8rem]">
              <option value="">All types</option>
              {TYPES.map(t => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </select>
            <select aria-label="Priority" value={f.priority} onChange={e => setF({...f, priority: e.target.value})} className="h-9 rounded-xl border border-line bg-surface px-2 text-[0.8rem]">
              <option value="">All priorities</option>
              {PRIOS.map(p => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
            {supervisor ? (
              <button type="button" onClick={() => setAssign(true)} className={cn(orangeBtn, 'h-9 px-4 text-[0.8rem]')}>
                <Plus size={14} /> Assign task
              </button>
            ) : null}
          </div>
        }>
        <div className="grid gap-3 rounded-2xl border border-line bg-surface-2 p-3 sm:grid-cols-2 xl:grid-cols-4">
          {STAGES.map(st => (
            <Column
              key={st.status}
              warehouseId={warehouseId}
              status={st.status}
              f={f}
              version={version}
              supervisor={supervisor}
              meId={me?.user.id}
              onOpen={r => (r.type === 'GENERAL' ? setOpen(r.taskId) : r.deepLink ? window.location.assign(panelLink(r.deepLink, r.type)) : null)}
              onDrop={move}
              dropOn={dropOn}
              setDropOn={setDropOn}
            />
          ))}
        </div>
        <p className="mt-2 text-[0.7rem] text-ink-3">Team tasks move here (drag or Next). Pick, put-away, count and replenishment tasks move as the work is done on their own screens.</p>
      </TCard>
      <TModal open={!!open} onClose={() => setOpen(null)} title="Team task" wide>
        {open ? <TaskDetail id={open} onClose={() => setOpen(null)} onChanged={bump} /> : null}
      </TModal>
      <AssignTeamTask open={assign} onClose={() => setAssign(false)} onCreated={bump} />
    </>
  );
}

function MyTasks() {
  const {warehouseId} = useDashScope();
  const res = useLoad(sig => repo.myTasks(warehouseId, {signal: sig}), [warehouseId]);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  const row = (t: NonNullable<typeof d>['open'][number]) => (
    <tr key={t.source + t.id}>
      <TTd className="font-medium">
        {t.deepLink ? (
          <Link href={panelLink(t.deepLink, t.source)} className="hover:text-brand">
            {t.label}
          </Link>
        ) : (
          t.label
        )}
        <p className="text-[0.7rem] text-ink-3">{t.taskNo}</p>
      </TTd>
      <TTd>{TYPE_LABEL[t.source] ?? humanize(t.source)}</TTd>
      <TTd>{humanize(t.status)}</TTd>
      <TTd>
        <Tag tone={PRIORITY_TONE[t.priority] ?? 'blue'}>{PRIORITY_LABEL[t.priority] ?? humanize(t.priority)}</Tag>
      </TTd>
      <TTd>{t.completedAt ? shortTime(t.completedAt) : dueText(t.dueAt)}</TTd>
    </tr>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TCard title={`Open (${d?.open.length ?? '—'})`}>
        <TTable head={['Task', 'Type', 'Status', 'Priority', 'Due']} minW={520}>
          {d?.open.map(row)}
          {d && !d.open.length ? (
            <tr>
              <td colSpan={5} className="py-6 text-center text-ink-3">
                Nothing assigned to you.
              </td>
            </tr>
          ) : null}
        </TTable>
      </TCard>
      <TCard title={`Done today (${d?.doneToday.length ?? '—'})`}>
        <TTable head={['Task', 'Type', 'Status', 'Priority', 'Completed']} minW={520}>
          {d?.doneToday.map(row)}
          {d && !d.doneToday.length ? (
            <tr>
              <td colSpan={5} className="py-6 text-center text-ink-3">
                No tasks completed yet today.
              </td>
            </tr>
          ) : null}
        </TTable>
      </TCard>
    </div>
  );
}



function PendingRequests() {
  const {warehouseId} = useDashScope();
  const res = useLoad(sig => repo.approvals({warehouseId, status: 'PENDING', page: 1, limit: 5}, {signal: sig}), [warehouseId]);
  return (
    <>
      <div className="flex items-end gap-3 pt-3">
        <div className="flex-1">
          <h2 className="text-[1.45rem] font-bold tracking-tight">Pending Approval Requests</h2>
          <p className="mt-1 text-[0.7rem] text-ink-3">Requests you raised that are waiting for a decision. Decisions are made on each record’s own screen.</p>
        </div>
        <Link href="/team/approvals" className="text-[0.8rem] font-semibold text-brand hover:underline">
          All my requests ({res.data?.meta.total ?? '—'})
        </Link>
      </div>
      <TCard title="My open requests">
        {res.status === 'error' && !res.data ? <ApiErrorState error={res.error} onRetry={res.retry} /> : res.data?.items.length ? <InboxTable rows={res.data.items} /> : <p className="py-6 text-center text-[0.84rem] text-ink-3">{res.data ? 'No pending requests.' : 'Loading…'}</p>}
      </TCard>
    </>
  );
}

export default function MyTasksPage() {
  const can = useCan();
  const supervisor = can('fulfilment.supervise');
  const [tab, setTab] = useState<'staff' | 'mine'>(supervisor ? 'staff' : 'mine');
  const view = supervisor ? tab : 'mine';
  return (
    <div className="min-w-0 space-y-5">
      <TeamHero title="My Tasks / Staff Tasks" subtitle="Assign, review and move staff work by priority and SLA." />
      <TeamTabs active="tasks" />
      {supervisor ? (
        <div className="flex gap-2">
          {(['staff', 'mine'] as const).map(k => (
            <button key={k} type="button" onClick={() => setTab(k)} aria-pressed={view === k} className={cn('rounded-xl px-4 py-2 text-[0.84rem] font-semibold', view === k ? 'bg-orange-soft text-brand' : 'text-ink-2 hover:bg-muted')}>
              {k === 'staff' ? 'Staff tasks' : 'My tasks'}
            </button>
          ))}
        </div>
      ) : null}
      {view === 'staff' ? <NeedWarehouse what="The staff task board">{id => <StaffBoard warehouseId={id} />}</NeedWarehouse> : <MyTasks />}
      <PendingRequests />
    </div>
  );
}

