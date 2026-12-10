'use client';
import {useState} from 'react';
import {Repeat} from 'lucide-react';
import {MiniSelect, orangeBtn, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {Avatar, Err, Field, fieldCls, ghostBtn, Person, PRIORITY_TONE, STAGE_TONE, TCard, TeamHero, TeamKpiRow, TeamTabs, TModal, TTable, TTd, WithTeam} from '@/components/team/TeamKit';
import {cn} from '@/lib/hooks';
import type {Staff, TeamTask} from '@/mocks/team.mock';
import {teamRepository} from '@/repositories/team.repository';
import {toast} from '@/store';

const REASONS = ['Shift ended', 'Staff on break', 'Workload balancing', 'Skill match', 'Staff absent'];

function Picker({task, staff, onClose, onDone}: {task: TeamTask; staff: Staff[]; onClose: () => void; onDone: () => void}) {
  const others = staff.filter(s => s.status === 'Active' && s.name !== task.owner).sort((a, b) => a.assigned - a.completed - (b.assigned - b.completed));
  const [to, setTo] = useState(others[0]?.name ?? '');
  const [reason, setReason] = useState(REASONS[2]!);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setErr('');
    setBusy(true);
    try {
      const t = await teamRepository.reassignTask(task.id, to);
      toast.success('Task reassigned', `${t.title} → ${t.owner} · ${reason}`);
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not reassign the task.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="rounded-xl bg-muted px-3 py-2.5 text-[0.8rem]">
        <b>{task.title}</b> · currently with {task.owner} · <Tag tone={STAGE_TONE[task.stage]}>{task.stage}</Tag>
      </div>
      <p className="mt-4 mb-2 text-[0.76rem] font-semibold">Reassign to</p>
      <ul className="thin-scroll max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
        {others.map(s => {
          const open = s.assigned - s.completed;
          return (
            <li key={s.id}>
              <label className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-[0.8rem] transition', to === s.name ? 'border-brand bg-orange-soft/40' : 'border-line hover:border-brand/50')}>
                <input type="radio" name="reassign-to" checked={to === s.name} onChange={() => setTo(s.name)} className="accent-[#ff5a14]" />
                <Avatar name={s.name} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{s.name}</span>
                  <span className="block text-[0.7rem] text-ink-3">
                    {s.role} · {s.shift} shift
                  </span>
                </span>
                <span className={cn('text-[0.72rem] font-semibold', open > 3 ? 'text-red' : 'text-green')}>{open} open</span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="mt-4">
        <Field label="Reason">
          <select value={reason} onChange={e => setReason(e.target.value)} className={fieldCls}>
            {REASONS.map(r => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Field>
      </div>
      <Err msg={err} />
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="button" disabled={busy || !to} onClick={save} className={orangeBtn}>
          {busy ? 'Reassigning…' : 'Reassign'}
        </button>
      </div>
    </div>
  );
}

export default function TaskReassignmentPage() {
  const [pick, setPick] = useState<string | null>(null);
  const [owner, setOwner] = useState('All staff');
  return (
    <WithTeam>
      {(d, reload) => {
        const open = d.tasks.filter(t => t.stage !== 'Completed');
        const owners = Array.from(new Set(open.map(t => t.owner)));
        const rows = open.filter(t => owner === 'All staff' || t.owner === owner);
        const task = d.tasks.find(t => t.id === pick);
        return (
          <>
            <TeamHero title="Task Reassignment" subtitle="Move open work between staff when shifts change, someone is absent or a queue is overloaded." onRefresh={reload} />
            <TeamTabs active="tasks" />
            <TeamKpiRow k={d.kpis} />
            <TCard title="Open tasks" action={<MiniSelect label="Owner" value={owner} options={['All staff', ...owners]} onChange={setOwner} className="w-[150px] [&_select]:h-9 [&_select]:text-[0.8rem]" />}>
              <TTable head={['Task', 'Owner', 'Stage', 'Priority', 'SLA', 'Action']}>
                {rows.map(t => (
                  <tr key={t.id}>
                    <TTd className="font-medium">
                      {t.title} <span className="ml-1 text-[0.7rem] text-ink-3">{t.id}</span>
                    </TTd>
                    <TTd>
                      <Person name={t.owner} />
                    </TTd>
                    <TTd>
                      <Tag tone={STAGE_TONE[t.stage]}>{t.stage}</Tag>
                    </TTd>
                    <TTd>
                      <Tag tone={PRIORITY_TONE[t.priority]}>{t.priority}</Tag>
                    </TTd>
                    <TTd>{t.sla}</TTd>
                    <TTd>
                      <SmallBtn onClick={() => setPick(t.id)}>
                        <Repeat size={12} /> Reassign
                      </SmallBtn>
                    </TTd>
                  </tr>
                ))}
                {!rows.length ? (
                  <tr>
                    <td colSpan={6} className="px-2.5 py-8 text-center text-ink-3">
                      No open tasks.
                    </td>
                  </tr>
                ) : null}
              </TTable>
            </TCard>
            <TModal open={!!task} onClose={() => setPick(null)} title="Reassign task" subtitle="Pick a staff member — the least loaded are listed first.">
              {task ? (
                <Picker
                  key={task.id}
                  task={task}
                  staff={d.staff}
                  onClose={() => setPick(null)}
                  onDone={() => {
                    setPick(null);
                    reload();
                  }}
                />
              ) : null}
            </TModal>
          </>
        );
      }}
    </WithTeam>
  );
}
