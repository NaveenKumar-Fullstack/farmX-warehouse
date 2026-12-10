'use client';
import {useState} from 'react';
import {orangeBtn, SmallBtn} from '@/components/refill/RefillKit';
import {AssignTaskModal, TaskQueueModal, TCard, TeamHero, TeamKpiRow, TeamTabs, TTable, TTd, useQueryFlag, WithTeam} from '@/components/team/TeamKit';
import {cn} from '@/lib/hooks';

/** Figma 240: the three floor employees shown on "Task Priorities & SLA". */
const FLOOR = ['Ramesh', 'Priya', 'Kumar'];

export default function TaskPrioritiesPage() {
  const [assign, setAssign] = useState<{owner?: string} | null>(null);
  const [queue, setQueue] = useState<string | null>(null);
  useQueryFlag('assign', () => setAssign({}));
  return (
    <WithTeam>
      {(d, reload) => {
        // Figma rows first, then anyone who has since been given a task on the board.
        const rows = d.staff.filter(s => FLOOR.includes(s.name) || d.tasks.some(t => t.owner === s.name));
        const qStaff = d.staff.find(s => s.name === queue) ?? null;
        return (
          <>
            <TeamHero title="Task Priorities & SLA" subtitle="Assign, review and reassign staff work by priority and SLA." onRefresh={reload} />
            <TeamTabs active="tasks" />
            <TeamKpiRow k={d.kpis} />
            <TCard
              title="Employees"
              action={
                <button type="button" onClick={() => setAssign({})} className={cn(orangeBtn, 'h-9 px-4 text-[0.8rem]')}>
                  Assign Task
                </button>
              }>
              <TTable head={['Employee', 'Role', 'Shift', 'Assigned tasks', 'Completed', 'Action']}>
                {rows.map(s => (
                  <tr key={s.id}>
                    <TTd>{s.name}</TTd>
                    <TTd>{s.role}</TTd>
                    <TTd>{s.shift}</TTd>
                    <TTd>{s.assigned}</TTd>
                    <TTd>{s.completed}</TTd>
                    <TTd>
                      <SmallBtn onClick={() => setQueue(s.name)}>Task queue</SmallBtn>
                    </TTd>
                  </tr>
                ))}
              </TTable>
            </TCard>

            <TaskQueueModal
              staff={qStaff}
              tasks={d.tasks}
              onClose={() => setQueue(null)}
              onAssign={() => {
                setQueue(null);
                setAssign({owner: qStaff?.name});
              }}
            />
            <AssignTaskModal
              open={!!assign}
              owner={assign?.owner}
              onClose={() => setAssign(null)}
              staff={d.staff}
              onDone={() => {
                setAssign(null);
                reload();
              }}
            />
          </>
        );
      }}
    </WithTeam>
  );
}
