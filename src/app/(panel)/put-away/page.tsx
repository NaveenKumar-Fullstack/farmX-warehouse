'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {AlertTriangle, Check, Filter, Loader2, ScanLine, Search, X} from 'lucide-react';
import {errorMessage, isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, DeltaText, PickWarehouse, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {StatTile} from '@/components/inbound/InboundParts';
import {ComingSoon, Pager} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {Stepper} from '@/components/ui/Stepper';
import {Badge, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {dashboardRepository} from '@/repositories/dashboard.repository';
import {
  MANUAL_REASONS,
  OVERRIDE_REASONS,
  STORAGE_CLASSES,
  TASK_STATUSES,
  putawayRepository as P,
  type BinOffer,
  type FloorTask,
  type ManualReason,
  type OverrideReason,
  type Priority,
  type StorageClass,
  type TaskDetail,
  type TaskFilter,
} from '@/repositories/putaway.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const STEPS = ['Queue', 'Scan items', 'Choose bin', 'Scan bin', 'Confirm'] as const;
const STEP_INDEX: Record<string, number> = {SCAN_ITEMS: 1, ALLOCATE_BIN: 2, APPROVAL: 2, VERIFY_BIN: 3, CONFIRM: 4, DONE: 4, CANCELLED: 0};
const STATUS_TONE = {OPEN: 'grey', ASSIGNED: 'blue', IN_PROGRESS: 'amber', PENDING_APPROVAL: 'amber', DONE: 'green', CANCELLED: 'red'} as const;
const PRIORITIES: Priority[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];
type Filters = {status: string; storageClass: StorageClass | ''; receiptDate: string; grnNo: string};
const NO_FILTERS: Filters = {status: 'OPEN_ALL', storageClass: '', receiptDate: '', grnNo: ''};

/** W8.01 "Put-away Queue" + the task wizard (02.13–02.17, 02.68–02.89) on the floor put-away routes. */
function PutawayView() {
  const router = useRouter();
  const sp = useSearchParams();
  const taskId = sp.get('task');
  const receiptId = sp.get('receiptId') ?? undefined;
  const {warehouseId} = useDashScope();
  const can = useCan();
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [draft, setDraft] = useState<Filters | null>(null);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [tick, setTick] = useState(0);
  const [assign, setAssign] = useState<FloorTask | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().length >= 2 ? q.trim() : ''), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [warehouseId, f, query, receiptId]);
  const filter: TaskFilter = {
    warehouseId,
    status: f.status,
    ...(f.storageClass ? {storageClass: f.storageClass} : {}),
    ...(f.receiptDate ? {receiptDate: f.receiptDate} : {}),
    ...(f.grnNo.trim().length >= 3 ? {grnNo: f.grnNo.trim()} : {}),
    ...(query ? {q: query} : {}),
    ...(receiptId ? {receiptId} : {}),
  };
  const summary = useLoad(sig => P.summary(warehouseId, {signal: sig}), [warehouseId, tick]);
  const list = useLoad(sig => P.tasks(filter, page, limit, {signal: sig}), [warehouseId, f, query, receiptId, page, limit, tick]);
  const active = [f.status !== 'OPEN_ALL', f.storageClass, f.receiptDate, f.grnNo].filter(Boolean).length;
  const reload = () => setTick(t => t + 1);
  const openTask = (id: string | null) => router.replace(id ? `/put-away?task=${id}${receiptId ? `&receiptId=${receiptId}` : ''}` : `/put-away${receiptId ? `?receiptId=${receiptId}` : ''}`);
  const s = summary.data;

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="text-[0.9rem] text-ink-2">
        <Link href="/dashboard" className="hover:text-brand">
          Home
        </Link>{' '}
        /{' '}
        <Link href="/storage" className="hover:text-brand">
          Storage Grid
        </Link>{' '}
        / <span>Put-away Queue</span>
      </nav>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.6rem,2.8vw,2rem)] font-semibold tracking-tight">Put-away Queue</h1>
          <p className="text-[0.92rem] text-ink-2">Received stock waiting for a compatible bin. Scan items, choose a bin, scan it, confirm.</p>
        </div>
        <span className="rounded-md bg-orange-soft px-4 py-1 text-[0.8rem] font-semibold text-[#c2410c] dark:text-orange">W8.01</span>
      </div>
      <Stepper steps={STEPS} step={0} compact />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile label="Awaiting put-away" value={summary.status === 'loading' ? '…' : nf(s?.awaiting)} tone="red" upper={false} />
        <StatTile label="Cold storage" value={summary.status === 'loading' ? '…' : nf(s?.coldStorage)} upper={false} />
        <StatTile label="Assigned / ready to scan" value={summary.status === 'loading' ? '…' : `${nf(s?.assigned)} / ${nf(s?.readyToScan)}`} upper={false} />
        <StatTile label="Waiting for approval" value={summary.status === 'loading' ? '…' : nf(s?.pendingApproval)} upper={false} />
        <StatTile label="In progress" value={summary.status === 'loading' ? '…' : nf(s?.inProgress)} upper={false} />
        <div className="rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
          <p className="text-[0.8rem] text-ink-2">Completed today</p>
          <p className="mt-1 text-[1.6rem] font-semibold">{nf(s?.completed)}</p>
          <DeltaText pct={s?.delta?.changePct} />
        </div>
        <StatTile label="Exceptions (overdue / approval)" value={summary.status === 'loading' ? '…' : nf(s?.exceptions)} tone="red" upper={false} />
        <div className="rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
          <p className="text-[0.8rem] text-ink-2">Pallet No. · distance from receiving</p>
          <div className="mt-2">
            <ComingSoon />
          </div>
        </div>
      </div>

      <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="text-[1.15rem] font-semibold">Put-away tasks</h2>
          {receiptId ? (
            <Link href="/put-away" className="inline-flex items-center gap-1 rounded-full bg-orange-soft px-3 py-1 text-[0.8rem] font-semibold text-[#c2410c]">
              One consignment <X size={13} />
            </Link>
          ) : null}
          <span className="flex-1" />
          <label className="flex h-10 min-w-0 flex-[0_1_260px] items-center gap-2 rounded-lg border border-line px-3">
            <Search size={16} className="text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Task or CN number…" aria-label="Search tasks" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
          </label>
          <button onClick={() => setDraft(f)} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-[0.9rem] font-semibold hover:border-brand">
            <Filter size={15} /> Filters {active ? `(${active})` : ''}
          </button>
        </div>
        {!warehouseId ? <p className="mb-3 text-[0.84rem] text-ink-3">Showing every warehouse in your scope. Pick one in the header to work on tasks.</p> : null}
        <Block s={list} h="h-72">
          {d => (
            <>
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-[0.9rem]">
                  <thead className="bg-surface-2 text-[0.8rem] font-semibold text-ink-2">
                    <tr>
                      {['Task', 'CN / GRN', 'Batch', 'Product', 'Units', 'Class', 'Assignee', 'Step', 'Status', ''].map(h => (
                        <th key={h} className="px-3 py-3">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {d.items.map(t => (
                      <tr key={t.id} onClick={() => openTask(t.id)} className="cursor-pointer hover:bg-surface-2">
                        <td className="px-3 py-3.5 font-mono text-[0.84rem] font-semibold">
                          {t.taskNo}
                          {t.overdue ? <span className="block text-[0.72rem] font-normal text-red">Overdue</span> : null}
                        </td>
                        <td className="px-3 py-3.5 font-mono text-[0.82rem]">
                          {t.cnNo ?? '—'}
                          <span className="block text-ink-3">{t.grnNo ?? ''}</span>
                        </td>
                        <td className="px-3 py-3.5 font-mono text-[0.82rem]">{t.batch.batchNo ?? '—'}</td>
                        <td className="px-3 py-3.5">
                          {t.product.name ?? '—'}
                          <span className="block text-[0.76rem] text-ink-2">{t.product.packLabel ?? t.product.sku ?? ''}</span>
                        </td>
                        <td className="px-3 py-3.5">
                          {nf(t.scannedQty)}/{nf(t.qty)}
                        </td>
                        <td className="px-3 py-3.5">
                          {t.storageClass}
                          {t.coldChain ? <span className="ml-1 text-[0.72rem] text-[#0e7490]">cold</span> : null}
                        </td>
                        <td className="px-3 py-3.5">{t.assignee?.name ?? '—'}</td>
                        <td className="px-3 py-3.5 text-[0.86rem]">{t.stepLabel}</td>
                        <td className="px-3 py-3.5">
                          <Badge tone={STATUS_TONE[t.status]}>{label(t.status)}</Badge>
                        </td>
                        <td className="px-3 py-3.5 text-right" onClick={e => e.stopPropagation()}>
                          {can('putaway.assign') && ['OPEN', 'ASSIGNED', 'IN_PROGRESS'].includes(t.status) ? (
                            <button onClick={() => setAssign(t)} className="rounded-md border border-line px-2.5 py-1 text-[0.8rem] font-semibold hover:border-brand">
                              {t.assignee ? 'Reassign' : 'Assign'}
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                    {!d.items.length ? (
                      <tr>
                        <td colSpan={10} className="px-3 py-12 text-center text-ink-3">
                          {active || query ? 'No tasks match these filters.' : 'Nothing waiting for put-away.'}
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
            </>
          )}
        </Block>
      </section>

      {draft ? (
        <FieldModal open title="Filter put-away tasks" primary="Apply filters" onPrimary={() => (setF(draft), setDraft(null))} onClose={() => setDraft(null)} secondary={{label: 'Clear', onClick: () => (setF(NO_FILTERS), setDraft(null))}}>
          <FlowField label="Status">
            <select value={draft.status} onChange={e => setDraft({...draft, status: e.target.value})} className={fieldCls} aria-label="Status">
              <option value="OPEN_ALL">All open</option>
              {TASK_STATUSES.map(s => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </FlowField>
          <FlowField label="Storage class">
            <select value={draft.storageClass} onChange={e => setDraft({...draft, storageClass: e.target.value as StorageClass | ''})} className={fieldCls} aria-label="Storage class">
              <option value="">Any</option>
              {STORAGE_CLASSES.map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </FlowField>
          <FlowField label="Received on">
            <input type="date" value={draft.receiptDate} onChange={e => setDraft({...draft, receiptDate: e.target.value})} className={fieldCls} aria-label="Received on" />
          </FlowField>
          <FlowField label="GRN number">
            <input value={draft.grnNo} onChange={e => setDraft({...draft, grnNo: e.target.value})} placeholder="GRN-…" className={fieldCls} aria-label="GRN number" />
          </FlowField>
        </FieldModal>
      ) : null}
      {assign && assign.warehouseId ? <AssignModal task={assign} onClose={() => setAssign(null)} onDone={() => (setAssign(null), reload())} reload={reload} /> : null}
      {taskId ? <TaskModal id={taskId} onClose={() => (openTask(null), reload())} onAssign={t => setAssign(t)} onOpen={openTask} /> : null}
    </div>
  );
}

function AssignModal({task, onClose, onDone, reload}: {task: FloorTask; onClose: () => void; onDone: () => void; reload: () => void}) {
  const ops = useLoad(sig => dashboardRepository.operators({warehouseId: task.warehouseId}, {signal: sig}), [task.warehouseId]);
  const [assigneeId, setAssignee] = useState(task.assignee?.id ?? '');
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [dueAt, setDueAt] = useState(task.dueAt ? task.dueAt.slice(0, 16) : '');
  const [note, setNote] = useState(task.note ?? '');
  const write = useWrite();
  const save = async () => {
    const r = await write.run(
      key => P.assign(task.id, {...(assigneeId ? {assigneeId} : {}), priority, dueAt: dueAt ? new Date(dueAt).toISOString() : null, note: note.trim() || null, expectedVersion: task.version}, key),
      {success: task.assignee ? 'Task reassigned' : 'Task assigned', reload},
    );
    if (r) onDone();
  };
  return (
    <FieldModal open title={`${task.assignee ? 'Reassign' : 'Assign'} ${task.taskNo}`} sub="An in-progress task moves only after 30 minutes without progress." primary="Save" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Operator">
        <select value={assigneeId} onChange={e => setAssignee(e.target.value)} className={fieldCls} aria-label="Operator">
          <option value="">{ops.status === 'loading' ? 'Loading team…' : 'Unassigned'}</option>
          {(ops.data ?? []).map(o => (
            <option key={o.userId} value={o.userId}>
              {o.name ?? o.userId} {o.onShift ? '· on shift' : ''}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Priority">
        <select value={priority} onChange={e => setPriority(e.target.value as Priority)} className={fieldCls} aria-label="Priority">
          {PRIORITIES.map(p => (
            <option key={p} value={p}>
              {label(p)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Due by">
        <input type="datetime-local" value={dueAt} onChange={e => setDueAt(e.target.value)} className={fieldCls} aria-label="Due by" />
      </FlowField>
      <FlowField label="Note">
        <input value={note} onChange={e => setNote(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Note" />
      </FlowField>
    </FieldModal>
  );
}

/** The put-away wizard for one task. Each step is a server call; the server decides the next step. */
function TaskModal({id, onClose, onAssign, onOpen}: {id: string; onClose: () => void; onAssign: (t: FloorTask) => void; onOpen: (id: string) => void}) {
  const can = useCan();
  const [tick, setTick] = useState(0);
  const res = useLoad(sig => P.task(id, {signal: sig}), [id, tick]);
  const reload = () => setTick(t => t + 1);
  return (
    <Modal open onClose={onClose} label="Put-away task" className="max-w-[880px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-6">
        <Block s={res} h="h-80">
          {t => (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-[1.4rem] font-semibold tracking-tight">
                    {t.taskNo} <Badge tone={STATUS_TONE[t.status]}>{label(t.status)}</Badge>
                  </h2>
                  <p className="text-[0.9rem] text-ink-2">
                    {t.product.name ?? '—'} · batch {t.batch.batchNo ?? '—'}
                    {t.batch.expiry ? ` · exp ${t.batch.expiry}` : ''} · {nf(t.qty)} units · {t.cnNo ?? ''}
                  </p>
                </div>
                <button onClick={onClose} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 hover:bg-muted">
                  <X size={18} />
                </button>
              </div>
              <Stepper steps={STEPS} step={STEP_INDEX[t.current.step] ?? 0} compact />
              <div className="grid grid-cols-2 gap-3 text-[0.86rem] sm:grid-cols-4">
                {(
                  [
                    ['Storage', `${t.storageClass} · ${t.temperature.label}`],
                    ['Live temperature', null],
                    ['Assignee', t.assignee?.name ?? '—'],
                    ['Bin', t.allocatedBin?.code ?? '—'],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-surface-2 px-3 py-2">
                    <p className="text-[0.74rem] text-ink-2">{k}</p>
                    <p className="font-medium">{v ?? <ComingSoon />}</p>
                  </div>
                ))}
              </div>
              <StepPanel t={t} canWork={can('inventory.receive')} reload={reload} />
              {t.scans.length ? (
                <details className="rounded-xl border border-line px-4 py-3 text-[0.84rem]">
                  <summary className="cursor-pointer font-semibold">Scan log ({t.scans.length})</summary>
                  <ul className="mt-2 space-y-1">
                    {t.scans.map(s => (
                      <li key={s.at + s.code} className={s.ok ? '' : 'text-red'}>
                        {timeText(s.at)} · {label(s.step)} · <span className="font-mono">{s.code}</span> · {s.method}
                        {s.reason ? ` · ${label(s.reason)}` : ''}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
              <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                {can('putaway.assign') && ['OPEN', 'ASSIGNED', 'IN_PROGRESS'].includes(t.status) ? (
                  <>
                    <button onClick={() => onAssign(t)} className="h-10 rounded-lg border border-line px-4 text-[0.88rem] font-semibold hover:border-brand">
                      {t.assignee ? 'Reassign' : 'Assign'}
                    </button>
                    <CancelButton t={t} reload={reload} />
                  </>
                ) : null}
                {can('putaway.assign') && t.status === 'CANCELLED' && t.receiptId && t.lineNo ? <RecreateButton t={t} onOpen={onOpen} /> : null}
              </div>
            </div>
          )}
        </Block>
      </div>
    </Modal>
  );
}

function StepPanel({t, canWork, reload}: {t: TaskDetail; canWork: boolean; reload: () => void}) {
  const step = t.current.step;
  if (step === 'DONE') return <p className="flex items-center gap-2 rounded-xl bg-green-soft px-4 py-3 text-green"><Check size={17} /> Stored in {t.allocatedBin?.code ?? '—'} · {timeText(t.completedAt)}</p>;
  if (step === 'CANCELLED') return <p className="rounded-xl bg-red-soft px-4 py-3 text-red">This task was cancelled. The stock is still on the dock.</p>;
  if (step === 'APPROVAL') {
    const a = t.approvals.find(x => x.status === 'PENDING');
    return (
      <div className="rounded-xl border border-amber/40 bg-amber-soft/50 px-4 py-3 text-[0.9rem]">
        <p className="font-semibold">Waiting for approval {a ? `· ${a.approvalNo}` : ''}</p>
        {a ? <p className="text-ink-2">{label(a.type)} to bin {a.bin.code ?? '—'} · {label(a.reasonCode)}{a.note ? ` · ${a.note}` : ''}</p> : null}
        <p className="mt-1 text-ink-3">An approver with {a?.approverPermission ?? 'putaway.approve'} decides it; this task continues after the decision.</p>
      </div>
    );
  }
  if (!canWork) return <p className="rounded-xl bg-muted px-4 py-3 text-[0.88rem] text-ink-3">Next: {t.current.label}. Working put-away tasks needs inventory.receive in this warehouse.</p>;
  if (t.status === 'OPEN' || t.status === 'ASSIGNED') return <StartStep t={t} reload={reload} />;
  if (step === 'SCAN_ITEMS') return <ScanItems t={t} reload={reload} />;
  if (step === 'ALLOCATE_BIN') return <ChooseBin t={t} reload={reload} />;
  if (step === 'VERIFY_BIN') return <VerifyBin t={t} reload={reload} />;
  if (step === 'CONFIRM') return <ConfirmStep t={t} reload={reload} />;
  return null;
}

function StartStep({t, reload}: {t: TaskDetail; reload: () => void}) {
  const write = useWrite();
  const go = async () => {
    const r = await write.run(key => P.start(t.id, key), {reload});
    if (r) reload();
  };
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-4 py-3">
      <p className="flex-1 text-[0.9rem]">Start the task to lock it to you{t.assignee ? ` (assigned to ${t.assignee.name ?? 'someone'})` : ''}.</p>
      <button onClick={go} disabled={write.busy} className="brand-gradient inline-flex h-10 items-center gap-2 rounded-lg px-5 font-semibold text-white disabled:opacity-50">
        {write.busy ? <Loader2 size={15} className="animate-spin" /> : null} Start task
      </button>
    </div>
  );
}

function ManualFields({manual, setManual, reason, setReason}: {manual: boolean; setManual: (b: boolean) => void; reason: ManualReason; setReason: (r: ManualReason) => void}) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-[0.84rem]">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={manual} onChange={e => setManual(e.target.checked)} className="size-4 accent-[var(--brand)]" /> Typed in (no scan)
      </label>
      {manual ? (
        <select value={reason} onChange={e => setReason(e.target.value as ManualReason)} className="h-9 rounded-md border border-line bg-surface px-2" aria-label="Manual reason">
          {MANUAL_REASONS.map(r => (
            <option key={r} value={r}>
              {label(r)}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}

function ScanItems({t, reload}: {t: TaskDetail; reload: () => void}) {
  const [code, setCode] = useState('');
  const [manual, setManual] = useState(false);
  const [reason, setReason] = useState<ManualReason>('QR_DAMAGED');
  const [problem, setProblem] = useState('');
  const write = useWrite();
  const scan = async () => {
    if (!code.trim()) return;
    setProblem('');
    const r = await write.run(key => P.scan(t.id, {code: code.trim(), method: manual ? 'MANUAL' : 'SCAN', ...(manual ? {reasonCode: reason} : {})}, key), {
      onError: e => {
        if (isApiError(e) && (e.code === 'QR_MISMATCH' || e.code === 'PARENT_BROKEN' || e.code === 'UNIT_CLAIMED')) {
          const d = e.details as {mismatch?: string; taskNo?: string} | undefined;
          setProblem(`${e.message}${d?.mismatch ? ` (${label(d.mismatch)})` : ''}${d?.taskNo ? ` — held by ${d.taskNo}` : ''}`);
          return true;
        }
        return false;
      },
    });
    if (r) {
      setCode('');
      toast.success(`+${nf(r.added)} scanned`, `${nf(r.remaining)} remaining`);
      reload();
    }
  };
  return (
    <div className="space-y-3 rounded-xl border border-line px-4 py-4">
      <p className="font-semibold">
        Scan items · {nf(t.scannedQty)} of {nf(t.qty)}
      </p>
      <p className="text-[0.82rem] text-ink-2">Serialized batches: scan every unit QR (or a parent label). Others: one scan of the batch number, GTIN, vendor barcode or SKU.</p>
      <div className="flex gap-2">
        <input value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => e.key === 'Enter' && scan()} autoFocus placeholder="Scan or type code" aria-label="Item code" className={cn(fieldCls, 'font-mono')} />
        <button onClick={scan} disabled={write.busy || !code.trim()} className="brand-gradient inline-flex h-11 shrink-0 items-center gap-2 rounded-lg px-5 font-semibold text-white disabled:opacity-50">
          <ScanLine size={16} /> Scan
        </button>
      </div>
      <ManualFields manual={manual} setManual={setManual} reason={reason} setReason={setReason} />
      {problem ? <p className="flex items-center gap-2 rounded-lg bg-red-soft px-3 py-2 text-[0.86rem] text-red"><AlertTriangle size={15} /> {problem}</p> : null}
    </div>
  );
}

function OfferCard({o, pick, busy, primary}: {o: BinOffer; pick?: () => void; busy?: boolean; primary?: boolean}) {
  return (
    <div className={cn('rounded-xl border px-4 py-3', primary ? 'border-brand/50 bg-orange-soft/30' : 'border-line')}>
      <div className="flex flex-wrap items-center gap-2">
        <b className="font-mono">{o.bin.code}</b>
        <span className="text-[0.82rem] text-ink-2">{o.bin.path}</span>
        {o.strategy ? <Badge tone="blue">{label(o.strategy)}</Badge> : null}
        <span className="flex-1" />
        {pick ? (
          <button onClick={pick} disabled={busy} className={cn('h-9 rounded-lg px-4 text-[0.86rem] font-semibold disabled:opacity-50', primary ? 'brand-gradient text-white' : 'border border-line hover:border-brand')}>
            {primary ? 'Use this bin' : 'Choose (needs approval)'}
          </button>
        ) : null}
      </div>
      <p className="mt-1 text-[0.82rem] text-ink-2">
        {nf(o.before.units)} → {nf(o.after.units)} units{o.max.units !== null ? ` of ${nf(o.max.units)}` : ''}
        {o.occupiedPctAfter !== null ? ` · ${Math.round(o.occupiedPctAfter)}% after` : ''} · {o.checks.filter(c => c.ok).length}/{o.checks.length} checks passed
      </p>
    </div>
  );
}

function ChooseBin({t, reload}: {t: TaskDetail; reload: () => void}) {
  const [offer, setOffer] = useState<BinOffer | null>(null);
  const [noBin, setNoBin] = useState('');
  const [others, setOthers] = useState<BinOffer[] | null>(null);
  const [override, setOverride] = useState<BinOffer | null>(null);
  const write = useWrite();
  const suggest = async () => {
    setNoBin('');
    const r = await write.run(key => P.suggest(t.id, key), {
      onError: e => {
        if (isApiError(e) && e.code === 'NO_COMPATIBLE_BIN') {
          setNoBin('No compatible bin has room for this stock. Raise a bin exception or ask a manager to free space.');
          return true;
        }
        return false;
      },
    });
    if (r) setOffer(r);
  };
  const allocate = async (binId: string) => {
    const r = await write.run(key => P.allocate(t.id, binId, key), {
      reload,
      onError: e => {
        if (isApiError(e) && e.code === 'APPROVAL_REQUIRED') {
          const o = others?.find(x => x.bin.id === binId) ?? null;
          if (o) setOverride(o);
          return true;
        }
        return false;
      },
    });
    if (r) {
      toast.success('Bin allocated', r.allocatedBin?.code ?? '');
      reload();
    }
  };
  const loadOthers = async () => {
    try {
      setOthers(await P.bins(t.id, 10));
    } catch (e) {
      toast.error('Could not load bins', errorMessage(e));
    }
  };
  return (
    <div className="space-y-3 rounded-xl border border-line px-4 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex-1 font-semibold">Choose a bin</p>
        {!offer ? (
          <button onClick={suggest} disabled={write.busy} className="brand-gradient inline-flex h-10 items-center gap-2 rounded-lg px-5 font-semibold text-white disabled:opacity-50">
            {write.busy ? <Loader2 size={15} className="animate-spin" /> : null} Suggest bin
          </button>
        ) : null}
        <button onClick={loadOthers} className="h-10 rounded-lg border border-line px-4 text-[0.86rem] font-semibold hover:border-brand">
          Other compatible bins
        </button>
      </div>
      {noBin ? <p className="rounded-lg bg-red-soft px-3 py-2 text-[0.86rem] text-red">{noBin}</p> : null}
      {offer ? <OfferCard o={offer} primary busy={write.busy} pick={() => allocate(offer.bin.id)} /> : null}
      {others ? (
        <div className="space-y-2">
          {others.map((o, i) => (
            <OfferCard key={o.bin.id} o={o} primary={i === 0 && !offer} busy={write.busy} pick={() => (i === 0 || o.bin.id === offer?.bin.id ? allocate(o.bin.id) : setOverride(o))} />
          ))}
          {!others.length ? <p className="text-[0.86rem] text-ink-3">No other compatible bins.</p> : null}
        </div>
      ) : null}
      {override ? <OverrideModal t={t} o={override} onClose={() => setOverride(null)} onDone={() => (setOverride(null), reload())} /> : null}
    </div>
  );
}

function OverrideModal({t, o, onClose, onDone}: {t: TaskDetail; o: BinOffer; onClose: () => void; onDone: () => void}) {
  const [reasonCode, setReason] = useState<OverrideReason>('SUGGESTED_FULL');
  const [note, setNote] = useState('');
  const write = useWrite();
  const send = async () => {
    if (reasonCode === 'OTHER' && !note.trim()) return write.setFieldErrors({note: 'Explain the reason.'});
    const r = await write.run(key => P.requestOverride(t.id, {type: 'OVERRIDE', binId: o.bin.id, reasonCode, ...(note.trim() ? {note: note.trim()} : {})}, key));
    if (r) {
      toast.success(`${r.approvalNo} requested`, 'The task waits for an approver.');
      onDone();
    }
  };
  return (
    <FieldModal open title={`Use bin ${o.bin.code}?`} sub="Not the suggested bin, so an approver must accept it. The bin must still pass every compatibility check." primary="Request approval" onPrimary={send} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Reason" required>
        <select value={reasonCode} onChange={e => setReason(e.target.value as OverrideReason)} className={fieldCls} aria-label="Reason">
          {OVERRIDE_REASONS.map(r => (
            <option key={r} value={r}>
              {label(r)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Note" required={reasonCode === 'OTHER'}>
        <input value={note} onChange={e => setNote(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Note" />
      </FlowField>
    </FieldModal>
  );
}

function VerifyBin({t, reload}: {t: TaskDetail; reload: () => void}) {
  const [code, setCode] = useState('');
  const [manual, setManual] = useState(false);
  const [reason, setReason] = useState<ManualReason>('QR_DAMAGED');
  const [problem, setProblem] = useState('');
  const write = useWrite();
  const verify = async () => {
    if (!code.trim()) return;
    setProblem('');
    const r = await write.run(key => P.verifyBin(t.id, {binCode: code.trim(), method: manual ? 'MANUAL' : 'SCAN', ...(manual ? {reasonCode: reason} : {})}, key), {
      onError: e => {
        if (isApiError(e) && e.code === 'BIN_MISMATCH') {
          const d = e.details as {expected?: string; actual?: string; reasons?: string[]} | undefined;
          setProblem(`Wrong bin: expected ${d?.expected ?? t.allocatedBin?.code ?? '—'}, scanned ${d?.actual ?? code.trim()}${d?.reasons?.length ? ` (${d.reasons.map(label).join(', ')})` : ''}.`);
          return true;
        }
        return false;
      },
    });
    if (r) {
      toast.success('Bin verified', r.allocatedBin?.code ?? '');
      reload();
    }
  };
  return (
    <div className="space-y-3 rounded-xl border border-line px-4 py-4">
      <p className="font-semibold">
        Scan bin <span className="font-mono">{t.allocatedBin?.code ?? '—'}</span>
      </p>
      <div className="flex gap-2">
        <input value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => e.key === 'Enter' && verify()} autoFocus placeholder="Bin code" aria-label="Bin code" className={cn(fieldCls, 'font-mono')} />
        <button onClick={verify} disabled={write.busy || !code.trim()} className="brand-gradient inline-flex h-11 shrink-0 items-center gap-2 rounded-lg px-5 font-semibold text-white disabled:opacity-50">
          <ScanLine size={16} /> Verify
        </button>
      </div>
      <ManualFields manual={manual} setManual={setManual} reason={reason} setReason={setReason} />
      {problem ? <p className="flex items-center gap-2 rounded-lg bg-red-soft px-3 py-2 text-[0.86rem] text-red"><AlertTriangle size={15} /> {problem}</p> : null}
    </div>
  );
}

function ConfirmStep({t, reload}: {t: TaskDetail; reload: () => void}) {
  const effect = useLoad(sig => P.preview(t.id, {signal: sig}), [t.id]);
  const [checked, setChecked] = useState(false);
  const write = useWrite();
  const confirm = async () => {
    const r = await write.run(key => P.confirm(t.id, t.version, key), {reload});
    if (r) {
      toast.success(`${r.taskNo} stored`, `${nf(r.qty)} in ${r.binCode ?? '—'} · ${label(r.qualityStatus)}`);
      reload();
    }
  };
  return (
    <div className="space-y-3 rounded-xl border border-line px-4 py-4">
      <p className="font-semibold">Confirm put-away</p>
      <Block s={effect} h="h-20">
        {e => (
          <dl className="grid grid-cols-2 gap-3 text-[0.86rem] sm:grid-cols-4">
            {(
              [
                ['Bin', e.bin?.code ?? '—'],
                ['Bin use', `${nf(e.binUsedBefore)} → ${nf(e.binUsedAfter)}${e.maxUnits !== null ? ` / ${nf(e.maxUnits)}` : ''}`],
                ['On QC hold', nf(e.onQcHold)],
                ['Status after', label(e.statusAfter)],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt className="text-[0.76rem] text-ink-2">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </Block>
      <label className="flex items-center gap-2 text-[0.88rem]">
        <input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} className="size-4 accent-[var(--brand)]" /> Items are physically in the bin and the label faces out
      </label>
      <div className="flex justify-end">
        <button onClick={confirm} disabled={write.busy || !checked} className="brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-6 font-semibold text-white disabled:opacity-50">
          {write.busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={16} />} Confirm put-away
        </button>
      </div>
    </div>
  );
}

function CancelButton({t, reload}: {t: FloorTask; reload: () => void}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const write = useWrite();
  const go = async () => {
    if (reason.trim().length < 3) return write.setFieldErrors({reason: 'Give a reason.'});
    const r = await write.run(key => P.cancel(t.id, reason.trim(), key), {success: 'Task cancelled', reload});
    if (r) {
      setOpen(false);
      reload();
    }
  };
  return (
    <>
      <button onClick={() => (setReason(''), setOpen(true))} className="h-10 rounded-lg border border-red/40 px-4 text-[0.88rem] font-semibold text-red hover:bg-red-soft">
        Cancel task
      </button>
      <FieldModal open={open} title={`Cancel ${t.taskNo}?`} sub="Stock stays on the dock; unit claims and the bin allocation are freed." primary="Cancel task" onPrimary={go} onClose={() => setOpen(false)} busy={write.busy} error={write.fieldErrors.reason} tone="red">
        <FlowField label="Reason" required>
          <input value={reason} onChange={e => setReason(e.target.value)} className={fieldCls} aria-label="Reason" />
        </FlowField>
      </FieldModal>
    </>
  );
}

function RecreateButton({t, onOpen}: {t: FloorTask; onOpen: (id: string) => void}) {
  const write = useWrite();
  const go = async () => {
    const r = await write.run(key => P.create({receiptId: t.receiptId!, lineNo: t.lineNo!}, key), {success: 'New put-away task created'});
    if (r) onOpen(r.id);
  };
  return (
    <button onClick={go} disabled={write.busy} className="brand-gradient h-10 rounded-lg px-4 text-[0.88rem] font-semibold text-white disabled:opacity-50">
      Create a new task for this line
    </button>
  );
}

export default function PutawayPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PutawayView />
      <PutawayWarehouseHint />
    </Suspense>
  );
}

function PutawayWarehouseHint() {
  const {warehouseId} = useDashScope();
  return warehouseId ? null : <PickWarehouse what="Working put-away tasks" />;
}
