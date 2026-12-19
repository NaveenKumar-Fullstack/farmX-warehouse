'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {ArrowRight, Zap} from 'lucide-react';
import {isForbidden} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {label, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {StageTag} from '@/components/fulfilment/FlowKit';
import {FileButton, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {BandTag, FloorTabs, floorHref, nextStep, sbtn, refused} from '@/components/pickpack/FloorKit';
import {PCheck, PickHeader, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {istToday} from '@/lib/dateRange';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import type {PriorityBand, TaskListItem, TaskStatus} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const selectCls = 'h-11 min-w-0 rounded-xl border border-line-strong bg-surface px-3 text-[0.86rem] outline-none focus:border-brand';

/** Give the task to another picker (fulfilment.manage). */
function AssignDialog({task, onClose, onDone}: {task: TaskListItem | null; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [who, setWho] = useState('');
  const people = useLoad(async sig => (task ? flow.operators({warehouseId: task.warehouseId, workArea: 'PICKING'}, sig) : []), [task?.warehouseId]);
  useEffect(() => setWho(task?.assigneeUserId ?? ''), [task]);
  const save = async () => {
    if (!task) return;
    const ok = await w.run(k => flow.patchTask(task.id, {assigneeUserId: who, expectedVersion: task.version}, {idempotencyKey: k}), {success: 'Picker changed', onError: refused('Could not change the picker', onDone)});
    if (ok) {
      onClose();
      onDone();
    }
  };
  return (
    <FieldModal open={!!task} title="Assign picker" sub={task ? `${task.taskNo} · ${task.orderNo ?? task.shipmentNo ?? ''}` : undefined} primary="Assign" onPrimary={() => void save()} onClose={onClose} busy={w.busy} disabled={!who || who === task?.assigneeUserId}>
      <FlowField label="Picker" required>
        <select aria-label="Picker" value={who} onChange={e => setWho(e.target.value)} className={fieldCls}>
          <option value="">{people.status === 'loading' ? 'Loading…' : people.status === 'error' ? 'Could not load the team' : 'Choose a picker'}</option>
          {people.data?.map(p => (
            <option key={p.userId} value={p.userId}>
              {p.name ?? 'Unnamed'} · {p.openTasks} open{p.onShift ? ' · on shift' : ''}
            </option>
          ))}
        </select>
      </FlowField>
    </FieldModal>
  );
}

export default function PickingQueuePage() {
  const router = useRouter();
  const can = useCan();
  const {warehouseId} = useDashScope();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | TaskStatus>('');
  const [priority, setPriority] = useState<'' | PriorityBand>('');
  const [mine, setMine] = useState(false);
  const [today, setToday] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [assign, setAssign] = useState<TaskListItem | null>(null);
  const list = useList(
    (p, sig) => flow.tasks({warehouseId, q: q || undefined, status: status || undefined, priority: priority || undefined, assignee: mine ? 'me' : undefined, date: today ? istToday() : undefined}, p.cursor, sig),
    [warehouseId, q, status, priority, mine, today],
    'cursor',
  );
  const settings = useLoad(sig => flow.controlSummary({warehouseId}, sig), [warehouseId]);
  const manage = can('fulfilment.manage');

  const open = (t: TaskListItem) => router.push(floorHref(nextStep(t.shipmentStatus).path, {task: t.id, shipment: t.shipmentId}));
  const startSelected = () => {
    const t = list.rows?.find(r => r.id === sel);
    if (!t) return toast.info('No task selected', 'Select a picking task in the list first.');
    open(t);
  };

  return (
    <div className="space-y-5">
      <PickHeader crumb="Picking Queue" title="Picking Queue" subtitle="Select an assigned picking task and open its pallet and bin." noToday />
      <FloorTabs />

      <section className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-[1_1_260px]">
            <h2 className="text-[1.05rem] font-bold">Assigned picking tasks</h2>
            <p className="mt-0.5 text-[0.86rem] text-ink-2">Prepaid orders allocated to this warehouse. The earliest eligible expiry is reserved first.</p>
          </div>
          <button type="button" onClick={startSelected} className={pbtn('orange')}>
            Start selected task <ArrowRight size={15} />
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <SearchBox value={q} onChange={setQ} placeholder="Task or shipment number" className="h-11 min-w-[200px] flex-1 rounded-xl border-line-strong text-[0.86rem]" />
          <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value as '' | TaskStatus)} className={selectCls}>
            <option value="">Open tasks</option>
            <option value="OPEN">Not started</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="DONE">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <select aria-label="Priority" value={priority} onChange={e => setPriority(e.target.value as '' | PriorityBand)} className={selectCls}>
            <option value="">All priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="STANDARD">Standard</option>
          </select>
          <button type="button" aria-pressed={mine} onClick={() => setMine(!mine)} className={pbtn(mine ? 'outline-orange' : 'white', cn('px-4!', mine && 'bg-orange-soft!'))}>
            My tasks
          </button>
          <button type="button" aria-pressed={today} onClick={() => setToday(!today)} className={pbtn(today ? 'outline-orange' : 'white', cn('px-4!', today && 'bg-orange-soft!'))}>
            Created today
          </button>
          <FileButton load={() => flow.ordersCsv({warehouseId})} fallbackName="orders.csv">
            Export orders
          </FileButton>
        </div>
      </section>

      {list.status === 'error' && !list.rows && isForbidden(list.error) ? (
        <ApiErrorState error={list.error} />
      ) : (
        <section className="overflow-hidden rounded-[20px] border border-line bg-surface shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-left text-[0.86rem]">
              <thead>
                <tr className="border-b border-line bg-muted/50 text-[0.78rem] text-ink-2">
                  <th className="w-12 py-3.5 pl-5">
                    <span className="sr-only">Select</span>
                  </th>
                  <th className="px-3 font-semibold">Task / order</th>
                  <th className="px-3 font-semibold">Products</th>
                  <th className="px-3 font-semibold">First bin</th>
                  <th className="px-3 font-semibold">Picker</th>
                  <th className="px-3 font-semibold">Priority</th>
                  <th className="px-3 font-semibold">Status</th>
                  <th className="px-5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                <Rows s={list} cols={8} empty="No picking tasks match these filters.">
                  {rows =>
                    rows.map(t => (
                      <tr key={t.id} className={cn('border-b border-line transition last:border-0', sel === t.id ? 'bg-orange-soft/50' : 'hover:bg-muted/40')}>
                        <td className="py-4 pl-5">
                          <PCheck checked={sel === t.id} onChange={v => setSel(v ? t.id : null)}>
                            <span className="sr-only">Select {t.taskNo}</span>
                          </PCheck>
                        </td>
                        <td className="px-3">
                          <p className="font-bold whitespace-nowrap">{t.taskNo}</p>
                          <p className="mt-0.5 text-[0.78rem] whitespace-nowrap text-ink-2">{[t.orderNo, t.shipmentNo].filter(Boolean).join(' · ') || '—'}</p>
                        </td>
                        <td className="max-w-[230px] px-3">
                          <p className="truncate font-medium" title={t.linesSummary ?? undefined}>
                            {t.linesSummary ?? '—'}
                          </p>
                          <p className="mt-0.5 text-[0.78rem] text-ink-3">Due {timeText(t.deadlineAt)}</p>
                        </td>
                        <td className="px-3 font-medium whitespace-nowrap">{t.firstBin ?? '—'}</td>
                        <td className="max-w-[160px] px-3">
                          <p className="truncate">{t.assignee?.name ?? (t.assigneeUserId ? 'Assigned' : <span className="text-ink-3">No picker yet</span>)}</p>
                          {manage && (t.status === 'OPEN' || t.status === 'IN_PROGRESS') ? (
                            <button type="button" onClick={() => setAssign(t)} className="text-[0.78rem] font-semibold text-brand hover:underline">
                              {t.assigneeUserId ? 'Change' : 'Assign'}
                            </button>
                          ) : null}
                        </td>
                        <td className="px-3">
                          <BandTag band={t.priorityBand} />
                        </td>
                        <td className="px-3">{t.status === 'CANCELLED' || !t.shipmentStatus ? <PTag>{label(t.status)}</PTag> : <StageTag stage={t.shipmentStatus} />}</td>
                        <td className="px-5 text-right">
                          <button type="button" onClick={() => open(t)} className={sbtn('outline-orange', 'min-w-[92px]')}>
                            {t.status === 'CANCELLED' ? 'View' : nextStep(t.shipmentStatus).label} <ArrowRight size={13} />
                          </button>
                        </td>
                      </tr>
                    ))
                  }
                </Rows>
              </tbody>
            </table>
          </div>
          {list.rows?.length ? (
            <div className="border-t border-line px-5 py-2">
              <p className="py-1 text-[0.8rem] text-ink-2">
                {list.rows.length} task{list.rows.length === 1 ? '' : 's'} shown
              </p>
              {list.pager}
            </div>
          ) : null}
        </section>
      )}

      {settings.data ? (
        <section className="flex flex-wrap items-center gap-3 rounded-[20px] border border-line bg-surface px-5 py-4 shadow-card">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">
            <Zap size={16} />
          </span>
          <p className="min-w-0 flex-1 text-[0.9rem] font-semibold">{settings.data.rules.autoAllocate ? 'Auto-allocation is active' : 'Auto-allocation is off; orders are allocated by hand'}</p>
          <PTag tone={settings.data.rules.autoAllocate ? 'green' : 'grey'}>{settings.data.rules.autoAllocate ? 'System-managed' : 'Manual'}</PTag>
        </section>
      ) : null}

      <AssignDialog task={assign} onClose={() => setAssign(null)} onDone={list.retry} />
    </div>
  );
}
