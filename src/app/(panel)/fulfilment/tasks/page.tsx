'use client';
import {Suspense, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, PickWarehouse, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {FlowCard, FlowPage, StageTag} from '@/components/fulfilment/FlowKit';
import {CountTabs, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {InvBtn} from '@/components/inventory/InvKit';
import {MiniSelect, RTable, RTd, Tag} from '@/components/refill/RefillKit';
import {PageSkeleton} from '@/components/ui/ApiStates';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {PriorityBand, ShipmentPriority, TaskListItem, TaskStatus} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const STATUS_TABS = [
  {key: 'open', label: 'Open & in progress'},
  {key: 'IN_PROGRESS', label: 'In progress'},
  {key: 'DONE', label: 'Done'},
  {key: 'CANCELLED', label: 'Cancelled'},
] as const;
const BAND = {'All priorities': undefined, Urgent: 'URGENT', High: 'HIGH', Standard: 'STANDARD'} as const;
const BAND_TONE = {URGENT: 'red', HIGH: 'orange', STANDARD: 'grey'} as const;

type Edit = {task: TaskListItem; mode: 'reassign' | 'priority' | 'cancel'};

function Tasks({shipment}: {shipment: string | null}) {
  const can = useCan();
  const manage = can('fulfilment.manage');
  const {warehouseId} = useDashScope();
  const [tab, setTab] = useState<(typeof STATUS_TABS)[number]['key']>('open');
  const [band, setBand] = useState<keyof typeof BAND>('All priorities');
  const [mine, setMine] = useState(false);
  const [q, setQ] = useState('');
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const filter = {warehouseId, status: tab === 'open' ? undefined : (tab as TaskStatus), priority: BAND[band] as PriorityBand | undefined, assignee: mine ? 'me' : undefined, q: q || undefined, type: 'PICK_PACK' as const};
  const list = useList((p, sig) => repo.tasks(filter, p.cursor, sig), [JSON.stringify(filter), tick], 'cursor');
  const template = useLoad(sig => repo.taskTemplate(warehouseId, sig), [warehouseId]);
  const ops = useLoad(sig => (warehouseId ? repo.operators({warehouseId, workArea: 'PICKING'}, sig) : Promise.resolve(null)), [warehouseId, tick]);
  const plan = useLoad(sig => (shipment ? repo.pickPlan(shipment, sig) : Promise.resolve(null)), [shipment, tick]);
  const ready = useList((p, sig) => repo.processing({warehouseId, stage: 'allocated'}, {...p, limit: 50}, sig), [warehouseId, tick]);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [batch, setBatch] = useState<string[]>([]);
  const [assignFor, setAssignFor] = useState<string[] | null>(null);

  return (
    <>
      {shipment ? (
        <Block s={plan}>
          {p =>
            p ? (
              <FlowCard title={`Assign ${p.shipmentNo} · ${p.order.orderNo}`} action={<StageTag stage={p.status} />}>
                <p className="text-[0.82rem] text-ink-2">
                  {p.lines.length} pick line(s) · {nf(p.packs)} pack(s) · deadline {timeText(p.deadlineAt)} · suggested {p.suggestedPicker?.name ?? '—'}
                </p>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {p.lines.map(l => (
                    <li key={l.allocationId} className="rounded-lg border border-line px-3 py-2 text-[0.78rem]">
                      <b>{l.name ?? l.sku}</b> · {nf(l.qty)} · bin {l.bin?.code ?? '—'} · batch {l.batchNo ?? '—'} · pallet {l.pallet ?? '—'}
                    </li>
                  ))}
                </ul>
                {manage && p.status === 'ALLOCATED' && !p.holdActive ? (
                  <InvBtn variant="orange" className="mt-3" onClick={() => setAssignFor([p.shipmentId])}>
                    Create pick task
                  </InvBtn>
                ) : null}
              </FlowCard>
            ) : (
              <span />
            )
          }
        </Block>
      ) : null}

      <FlowCard
        title="Assigned orders"
        action={
          <span className="flex flex-wrap items-center gap-2">
            <MiniSelect label="Priority" value={band} options={Object.keys(BAND)} onChange={v => setBand(v as keyof typeof BAND)} className="w-[130px]" />
            <label className="flex items-center gap-1.5 text-[0.78rem]">
              <input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} /> Mine
            </label>
            <SearchBox value={q} onChange={setQ} placeholder="Task or shipment" className="w-[200px]" />
          </span>
        }>
        <div className="mb-3">
          <CountTabs tabs={STATUS_TABS} value={tab} onChange={setTab} />
        </div>
        <RTable head={['Task', 'Shipment / order', 'Picker', 'Priority', 'Deadline', 'Checklist', 'First bin', 'Status', '']} minW={1040}>
          <Rows s={list} cols={9} empty="No tasks here.">
            {rows =>
              rows.map(t => (
                <tr key={t.id}>
                  <RTd className="font-bold">{t.taskNo}</RTd>
                  <RTd>
                    <p>{t.shipmentNo ?? '—'}</p>
                    <p className="text-[0.72rem] text-ink-3">
                      {t.orderNo ?? '—'} · {t.linesSummary ?? '—'}
                    </p>
                  </RTd>
                  <RTd>{t.assignee?.name ?? (t.assigneeUserId ? 'Staff' : '—')}</RTd>
                  <RTd>
                    <Tag tone={BAND_TONE[t.priorityBand]}>{label(t.priorityBand)}</Tag>
                  </RTd>
                  <RTd className="whitespace-nowrap">{timeText(t.deadlineAt)}</RTd>
                  <RTd>{t.checklistTotal ? `${t.checklistDone ?? 0}/${t.checklistTotal}` : '—'}</RTd>
                  <RTd>{t.firstBin ?? '—'}</RTd>
                  <RTd>{label(t.status)}</RTd>
                  <RTd>
                    {manage && (t.status === 'OPEN' || t.status === 'IN_PROGRESS') ? (
                      <span className="flex gap-1.5">
                        <InvBtn onClick={() => setEdit({task: t, mode: 'reassign'})}>Reassign</InvBtn>
                        <InvBtn onClick={() => setEdit({task: t, mode: 'priority'})}>Priority</InvBtn>
                        {t.status === 'OPEN' ? (
                          <InvBtn variant="outline-red" onClick={() => setEdit({task: t, mode: 'cancel'})}>
                            Cancel
                          </InvBtn>
                        ) : null}
                      </span>
                    ) : null}
                  </RTd>
                </tr>
              ))
            }
          </Rows>
        </RTable>
        {list.pager}
      </FlowCard>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <FlowCard
          title="Allocated, waiting for a picker"
          action={
            manage && batch.length ? (
              <InvBtn variant="orange" onClick={() => setAssignFor(batch)}>
                Batch assign {batch.length}
              </InvBtn>
            ) : null
          }>
          <RTable head={[manage ? '' : ' ', 'Shipment', 'Order', 'Customer', 'Units', 'Zones', 'Due']} minW={720}>
            <Rows s={ready} cols={7} empty="No allocated shipments waiting.">
              {rows =>
                rows.map(r => (
                  <tr key={r.shipmentId}>
                    <RTd>
                      {manage && r.status === 'ALLOCATED' && !r.holdActive ? (
                        <input type="checkbox" aria-label={`Select ${r.shipmentNo}`} checked={batch.includes(r.shipmentId)} onChange={e => setBatch(b => (e.target.checked ? [...b, r.shipmentId].slice(0, 50) : b.filter(x => x !== r.shipmentId)))} />
                      ) : null}
                    </RTd>
                    <RTd className="font-semibold">{r.shipmentNo}</RTd>
                    <RTd>{r.orderNo}</RTd>
                    <RTd>{r.customer.name ?? '—'}</RTd>
                    <RTd>{nf(r.units)}</RTd>
                    <RTd>{r.zoneCodes.join(', ') || '—'}</RTd>
                    <RTd className="whitespace-nowrap">{timeText(r.slaDueAt)}</RTd>
                  </tr>
                ))
              }
            </Rows>
          </RTable>
          {ready.pager}
        </FlowCard>
        <div className="space-y-4">
          <FlowCard title="Pickers">
            {!warehouseId ? (
              <PickWarehouse what="pickers" />
            ) : (
              <Block s={ops}>
                {list2 => (
                  <ul className="divide-y divide-line text-[0.8rem]">
                    {(list2 ?? []).map(o => (
                      <li key={o.userId} className="flex items-center gap-2 py-2">
                        <span className="flex-1 truncate font-semibold">{o.name ?? '—'}</span>
                        <span className="text-ink-3">{o.roleLabel ?? ''}</span>
                        <Tag tone={o.onShift ? 'green' : 'grey'}>{o.onShift ? 'On shift' : 'Off'}</Tag>
                        <span className="w-16 text-right">{o.openTasks} open</span>
                      </li>
                    ))}
                    {list2 && !list2.length ? <li className="py-3 text-ink-3">No pickers on this team.</li> : null}
                  </ul>
                )}
              </Block>
            )}
          </FlowCard>
          <FlowCard title="Pick & pack checklist">
            <Block s={template}>
              {t => (
                <ol className="list-decimal space-y-1 pl-5 text-[0.8rem]">
                  {t.checklist.map(c => (
                    <li key={c.key}>{c.label}</li>
                  ))}
                </ol>
              )}
            </Block>
          </FlowCard>
        </div>
      </div>

      {edit ? <EditTask edit={edit} warehouseId={edit.task.warehouseId} onClose={() => setEdit(null)} onDone={reload} /> : null}
      {assignFor ? (
        <AssignTask
          shipmentIds={assignFor}
          warehouseId={warehouseId ?? plan.data?.warehouse?.id}
          onClose={() => setAssignFor(null)}
          onDone={() => {
            setBatch([]);
            reload();
          }}
        />
      ) : null}
    </>
  );
}

function PickerSelect({warehouseId, value, onChange}: {warehouseId?: string; value: string; onChange: (v: string) => void}) {
  const ops = useLoad(sig => (warehouseId ? repo.operators({warehouseId, workArea: 'PICKING'}, sig) : Promise.resolve([])), [warehouseId]);
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={fieldCls}>
      <option value="">Choose a picker</option>
      {(ops.data ?? []).map(o => (
        <option key={o.userId} value={o.userId}>
          {o.name ?? o.userId} · {o.openTasks} open{o.onShift ? ' · on shift' : ''}
        </option>
      ))}
    </select>
  );
}

function AssignTask({shipmentIds, warehouseId, onClose, onDone}: {shipmentIds: string[]; warehouseId?: string; onClose: () => void; onDone: () => void}) {
  const [picker, setPicker] = useState('');
  const [priority, setPriority] = useState<ShipmentPriority>('STANDARD');
  const w = useWrite();
  const submit = async () => {
    const r =
      shipmentIds.length === 1
        ? await w.run(key => repo.createTask(shipmentIds[0]!, {assigneeUserId: picker, priority}, {idempotencyKey: key}), {reload: onDone})
        : await w.run(key => repo.taskBatch({shipmentIds, assigneeUserId: picker, priority}, {idempotencyKey: key}), {reload: onDone});
    if (r) {
      toast.success(shipmentIds.length === 1 ? 'Pick task created' : `Batch of ${shipmentIds.length} created`);
      onDone();
      onClose();
    }
  };
  return (
    <FieldModal open title={shipmentIds.length === 1 ? 'Create pick task' : `Batch assign ${shipmentIds.length} shipments`} sub="All shipments in a batch must be allocated and in one warehouse." primary="Assign" onPrimary={submit} onClose={onClose} busy={w.busy} disabled={!picker} error={Object.values(w.fieldErrors)[0]}>
      <FlowField label="Picker" required>
        {warehouseId ? <PickerSelect warehouseId={warehouseId} value={picker} onChange={setPicker} /> : <PickWarehouse what="pickers" />}
      </FlowField>
      <FlowField label="Priority">
        <select value={priority} onChange={e => setPriority(e.target.value as ShipmentPriority)} className={fieldCls}>
          <option value="STANDARD">Standard</option>
          <option value="PRIORITY">Priority</option>
        </select>
      </FlowField>
    </FieldModal>
  );
}

function EditTask({edit, warehouseId, onClose, onDone}: {edit: Edit; warehouseId: string; onClose: () => void; onDone: () => void}) {
  const {task, mode} = edit;
  const [picker, setPicker] = useState('');
  const [priority, setPriority] = useState<ShipmentPriority>(task.priority === 'PRIORITY' ? 'STANDARD' : 'PRIORITY');
  const [note, setNote] = useState('');
  const w = useWrite();
  const submit = async () => {
    const body = mode === 'reassign' ? {assigneeUserId: picker} : mode === 'priority' ? {priority} : {status: 'CANCELLED' as const, note: note.trim() || null};
    const r = await w.run(key => repo.patchTask(task.id, {...body, expectedVersion: task.version}, {idempotencyKey: key}), {reload: onDone});
    if (r) {
      toast.success(mode === 'cancel' ? 'Task cancelled' : 'Task updated');
      onDone();
      onClose();
    }
  };
  return (
    <FieldModal open title={`${mode === 'reassign' ? 'Reassign' : mode === 'priority' ? 'Change priority of' : 'Cancel'} ${task.taskNo}`} primary={mode === 'cancel' ? 'Cancel task' : 'Save'} tone={mode === 'cancel' ? 'red' : 'brand'} onPrimary={submit} onClose={onClose} busy={w.busy} disabled={mode === 'reassign' && !picker} error={Object.values(w.fieldErrors)[0]}>
      {mode === 'reassign' ? (
        <FlowField label="New picker" required>
          <PickerSelect warehouseId={warehouseId} value={picker} onChange={setPicker} />
        </FlowField>
      ) : null}
      {mode === 'priority' ? (
        <FlowField label="Priority">
          <select value={priority} onChange={e => setPriority(e.target.value as ShipmentPriority)} className={fieldCls}>
            <option value="STANDARD">Standard</option>
            <option value="PRIORITY">Priority</option>
          </select>
        </FlowField>
      ) : null}
      {mode === 'cancel' ? (
        <FlowField label="Note">
          <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} className={fieldCls} />
        </FlowField>
      ) : null}
    </FieldModal>
  );
}

function Page() {
  const shipment = useSearchParams().get('shipment');
  return (
    <FlowPage slug="tasks" section="Picker Task Assignment" sectionSub="The Warehouse Manager confirms the assignment; the picker receives the product, pallet and bin." sectionSmall>
      <Tasks shipment={shipment} />
    </FlowPage>
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Page />
    </Suspense>
  );
}
