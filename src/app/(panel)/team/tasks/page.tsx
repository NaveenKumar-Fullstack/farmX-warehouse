'use client';
import {useState, type DragEvent} from 'react';
import {ArrowRight, GripVertical} from 'lucide-react';
import {orangeBtn, Tag} from '@/components/refill/RefillKit';
import {AssignTaskModal, PRIORITY_TONE, TCard, TeamHero, TeamKpiRow, TeamTabs, TTable, TTd, WithTeam} from '@/components/team/TeamKit';
import {cn} from '@/lib/hooks';
import {STAGES, type Stage, type TeamTask} from '@/mocks/team.mock';
import {teamRepository} from '@/repositories/team.repository';
import {toast} from '@/store';

function Board({tasks, onMoved}: {tasks: TeamTask[]; onMoved: () => void}) {
  const [over, setOver] = useState<Record<string, Stage>>({});
  const [dropOn, setDropOn] = useState<Stage | null>(null);
  const list = tasks.map(t => (over[t.id] ? {...t, stage: over[t.id]!} : t));

  const move = async (t: TeamTask, stage: Stage) => {
    if (t.stage === stage) return;
    setOver(o => ({...o, [t.id]: stage}));
    try {
      await teamRepository.moveTask(t.id, stage);
      toast.success(`Moved to ${stage}`, `${t.title} · ${t.owner}`);
      onMoved();
    } catch (e) {
      setOver(o => {
        const n = {...o};
        delete n[t.id];
        return n;
      });
      toast.error('Could not move the task', e instanceof Error ? e.message : undefined);
    }
  };
  const onDrop = (e: DragEvent, stage: Stage) => {
    e.preventDefault();
    setDropOn(null);
    const t = list.find(x => x.id === e.dataTransfer.getData('text/plain'));
    if (t) void move(t, stage);
  };

  return (
    <div className="grid gap-3 rounded-2xl border border-line bg-surface-2 p-3 sm:grid-cols-2 xl:grid-cols-4">
      {STAGES.map((stage, si) => {
        const col = list.filter(t => t.stage === stage);
        const next = STAGES[si + 1];
        return (
          <div
            key={stage}
            onDragOver={e => {
              e.preventDefault();
              setDropOn(stage);
            }}
            onDragLeave={() => setDropOn(s => (s === stage ? null : s))}
            onDrop={e => onDrop(e, stage)}
            className={cn('min-w-0 self-start rounded-xl border border-line bg-surface p-2.5 transition', dropOn === stage && 'border-brand bg-orange-soft/40')}>
            <p className="mb-2.5 flex items-center px-1 text-[0.8rem] font-bold">
              <span className="flex-1">{stage}</span>
              <span className="text-[0.7rem] font-semibold text-ink-3">{col.length}</span>
            </p>
            <div className="space-y-2">
              {col.map(t => (
                <article
                  key={t.id}
                  draggable
                  onDragStart={e => e.dataTransfer.setData('text/plain', t.id)}
                  className="group cursor-grab rounded-lg border border-line bg-surface px-3 py-2.5 shadow-card active:cursor-grabbing">
                  <div className="flex items-start gap-1">
                    <p className="min-w-0 flex-1 text-[0.8rem] font-medium">{t.title}</p>
                    <GripVertical size={13} className="mt-0.5 shrink-0 text-ink-3 opacity-0 transition group-hover:opacity-100" aria-hidden />
                  </div>
                  <p className="mt-1 text-[0.68rem] text-ink-3">{t.owner}</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <Tag tone={PRIORITY_TONE[t.priority]}>{t.priority}</Tag>
                    <span className="text-[0.66rem] text-ink-3">SLA {t.sla}</span>
                    {next ? (
                      <button
                        type="button"
                        onClick={() => void move(t, next)}
                        aria-label={`Move ${t.title} to ${next}`}
                        title={`Move to ${next}`}
                        className="ml-auto inline-flex h-6 items-center gap-0.5 rounded-md border border-line px-1.5 text-[0.66rem] font-semibold text-ink-2 hover:border-brand hover:text-brand">
                        {next === 'Completed' ? 'Done' : 'Next'} <ArrowRight size={11} />
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}
              {!col.length ? <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[0.72rem] text-ink-3">Drop a task here</p> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function MyTasksPage() {
  const [assign, setAssign] = useState(false);
  return (
    <WithTeam>
      {(d, reload) => (
        <>
          <TeamHero title="My Tasks / Staff Tasks" subtitle="Assign, review and reassign staff work by priority and SLA." onRefresh={reload} />
          <TeamTabs active="tasks" />
          <TeamKpiRow k={d.kpis} />
          <TCard title="Staff task board">
            <Board tasks={d.tasks} onMoved={reload} />
            <button type="button" onClick={() => setAssign(true)} className={cn(orangeBtn, 'mt-4')}>
              Assign order picking
            </button>
          </TCard>

          <div className="pt-3">
            <h2 className="text-[1.45rem] font-bold tracking-tight">Pending Approval Requests</h2>
            <p className="mt-1 text-[0.7rem] text-ink-3">View approvals assigned to Warehouse Manager. Procurement PO authorization belongs to Super Admin.</p>
          </div>
          <TCard title="Review queue">
            <TTable head={['Request', 'From', 'Type', 'Owner', 'Status']}>
              {d.review.map(r => (
                <tr key={r.id}>
                  <TTd>{r.id}</TTd>
                  <TTd>{r.from}</TTd>
                  <TTd>{r.type}</TTd>
                  <TTd>{r.owner}</TTd>
                  <TTd>
                    <Tag tone={r.status === 'Pending' ? 'orange' : 'blue'}>{r.status}</Tag>
                  </TTd>
                </tr>
              ))}
            </TTable>
          </TCard>

          <AssignTaskModal
            open={assign}
            onClose={() => setAssign(false)}
            heading="Assign order picking"
            title="Order picking – ORD-9902"
            owner={d.staff.find(s => s.role === 'Picker')?.name}
            staff={d.staff}
            onDone={() => {
              setAssign(false);
              reload();
            }}
          />
        </>
      )}
    </WithTeam>
  );
}
