'use client';
import Link from 'next/link';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ArrowRight, ClipboardPlus, FileText, Plus, UserRound} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {AlertsPanel} from '@/components/dashboard/AlertsPanel';
import {AssignTeamTask} from '@/components/dashboard/AssignTeamTask';
import {HeroFilters} from '@/components/dashboard/Hero';
import {ArrowAction, Chip, Drawer, DrawerRow, FBtn, Panel} from '@/components/dashboard/DashKit';
import {Block, PickWarehouse, ago, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {Pager} from '@/components/ui/ApiStates';
import {Dropdown} from '@/components/ui/Dropdown';
import {addDays, istToday} from '@/lib/dateRange';
import {cn} from '@/lib/hooks';
import {panelLink} from '@/lib/panelLink';
import {REASSIGN_KEY, commandRepository as C, type InboxStatus, type InboxSubject, type MyTask, type ProductHit, type TeamTaskRow, type TeamTaskStatus, type TeamTaskType, type VendorHit} from '@/repositories/command.repository';
import {dashboardRepository as R} from '@/repositories/dashboard.repository';
import {shellRepository} from '@/repositories/shell.repository';
import {toast} from '@/store';
import {useCan, useWarehouseOptions} from '@/store/shell';
import type {StatusTone} from '@/types';

type Tab = 'alerts' | 'my' | 'staff' | 'approvals';
const TABS: {id: Tab; label: string}[] = [
  {id: 'alerts', label: 'Alerts & Notifications'},
  {id: 'my', label: 'My Task'},
  {id: 'staff', label: 'Staff Task'},
  {id: 'approvals', label: 'Approvals'},
];
const STATUS_TONE: Record<string, StatusTone> = {OPEN: 'amber', IN_PROGRESS: 'blue', NEEDS_REVIEW: 'purple', DONE: 'green', CANCELLED: 'grey', PENDING: 'amber', APPROVED: 'green', REJECTED: 'red'};
const SLA_TONE: Record<string, StatusTone> = {ON_TRACK: 'green', DUE_SOON: 'amber', OVERDUE: 'red'};
const SUBJECTS: InboxSubject[] = ['STOCK_ADJUSTMENT', 'RECEIVING_VARIANCE', 'DEBIT_NOTE', 'GRN', 'RESTOCK', 'WRITE_OFF', 'TRANSFER_CLAIM', 'LABEL_REPRINT', 'PUTAWAY_OVERRIDE', 'GATE_OVERRIDE'];

const fieldCls = 'h-12 w-full rounded-xl border border-line bg-surface px-4 text-[1.07rem] outline-none focus:border-brand';
const Th = ({children, className}: {children?: ReactNode; className?: string}) => <th className={cn('px-4 py-5 font-semibold whitespace-nowrap', className)}>{children}</th>;
const Td = ({children, className}: {children?: ReactNode; className?: string}) => <td className={cn('px-4 py-4', className)}>{children}</td>;
const FieldError = ({msg}: {msg?: string}) => (msg ? <p className="mt-1.5 text-[0.86rem] text-red">{msg}</p> : null);

/** Table shell used by every tab (rounded inner frame, letter-spaced header). */
function TabTable({head, children}: {head: ReactNode; children: ReactNode}) {
  return (
    <div className="thin-scroll overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[820px] text-left">
        <thead className="bg-surface-2 text-[0.9rem] tracking-[0.06em] text-ink-2 uppercase">
          <tr>{head}</tr>
        </thead>
        <tbody className="text-[1.07rem] [&>tr]:border-t [&>tr]:border-line">{children}</tbody>
      </table>
    </div>
  );
}

export default function ActionCenterPage() {
  const {warehouseId} = useDashScope();
  const can = useCan();
  const [tab, setTab] = useState<Tab>('alerts');
  const [tick, setTick] = useState(0);
  const alertsRef = useRef<HTMLDivElement>(null);
  const [urgent, setUrgent] = useState(false);

  // ?tab=approvals deep link (&refill=<variantId> opens the refill drawer).
  const [refillFor, setRefillFor] = useState<string | null>(null);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get('tab');
    if (t && TABS.some(x => x.id === t)) setTab(t as Tab);
    setRefillFor(sp.get('refill'));
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, '', t === 'alerts' ? '/alerts' : `/alerts?tab=${t}`);
  };

  const counts = useLoad(sig => R.alertCounts({warehouseId}, {signal: sig}), [warehouseId, tick]);
  const myStats = useLoad(sig => C.myStats(warehouseId, {signal: sig}), [warehouseId, tick]);
  const team = useLoad(sig => (warehouseId && can('warehouse.view') ? C.teamSummary(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId, tick]);
  const pending = useLoad(sig => C.approvals({warehouseId, status: 'PENDING', page: 1, limit: 1}, {signal: sig}), [warehouseId, tick]);

  const stats: {id: string; label: string; value: string; hint: string; tab: Tab}[] = [
    {id: 'alerts', label: 'Open alerts', value: counts.data ? nf(counts.data.byStatus.OPEN ?? 0) : '—', hint: counts.data ? `${nf(counts.data.bySeverity.CRITICAL ?? 0)} critical` : 'Live conditions', tab: 'alerts'},
    {id: 'my', label: 'My tasks today', value: myStats.data ? `${nf(myStats.data.done)} / ${nf(myStats.data.assigned)}` : '—', hint: 'Done / assigned', tab: 'my'},
    {id: 'staff', label: 'Staff tasks active', value: team.data ? nf(team.data.tasks.open + team.data.tasks.inProgress) : '—', hint: team.data ? `${nf(team.data.tasks.slaAtRisk)} SLA at risk` : warehouseId ? 'Team work' : 'Choose one warehouse', tab: 'staff'},
    {id: 'approvals', label: 'Pending approvals', value: pending.data && typeof pending.data.meta.total === 'number' ? nf(pending.data.meta.total) : '—', hint: 'Requests you raised', tab: 'approvals'},
  ];

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.95rem] text-ink-2">
            <Link href="/dashboard" className="hover:text-brand">
              Warehouse Management
            </Link>
            <span className="mx-3">/</span>Action Center
          </p>
          <h1 className="mt-2 text-[clamp(1.9rem,3.2vw,2.75rem)] leading-tight font-extrabold tracking-[-0.02em]">Alerts &amp; My Tasks</h1>
          <p className="mt-1 text-[1.07rem] text-ink-2">Priorities, escalations, notifications and team work — one focused workspace.</p>
        </div>
        <HeroFilters compact className="pb-6" />
      </div>

      <div className="rise mt-6">
        {/* Priorities + stats */}
        <div className="grid gap-5 xl:grid-cols-[1.06fr_1fr]">
          <section className="rounded-[20px] border border-line bg-[linear-gradient(110deg,#fdeee4_0%,#f8f6f4_55%,#f7f8fb_100%)] p-7 shadow-card dark:bg-[linear-gradient(110deg,#2a1a12,#171a20)]">
            <p className="text-[0.95rem] font-semibold tracking-[0.18em] text-maroon-ink uppercase">Your operational priorities</p>
            <h2 className="mt-3 text-[2.15rem] leading-tight font-extrabold tracking-[-0.02em]">Keep your warehouse moving.</h2>
            <p className="mt-3 max-w-[36rem] text-[1.07rem] leading-relaxed text-ink-2">Review alerts, resolve exceptions and assign operational work. Procurement approvals remain with the authorized Super Admin.</p>
            <FBtn
              variant="maroon"
              className="mt-6 h-[44px] text-[1.07rem]"
              onClick={() => {
                go('alerts');
                setUrgent(true);
                setTimeout(() => alertsRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'}), 50);
              }}>
              Review urgent alerts <ArrowRight size={16} />
            </FBtn>
          </section>
          <div className="grid grid-cols-2 gap-3">
            {stats.map(s => (
              <button key={s.id} onClick={() => go(s.tab)} className="relative rounded-[20px] border border-line bg-surface p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                <p className="text-[1.07rem] text-ink-2">{s.label}</p>
                <p className="mt-3 text-[1.85rem] leading-none font-semibold">{s.value}</p>
                <p className="mt-4 text-[0.92rem] text-ink-2">{s.hint}</p>
                <span className="absolute top-4 right-4 grid size-[46px] place-items-center rounded-xl border border-line bg-surface shadow-[0_4px_12px_-6px_rgba(16,24,40,.35)]">
                  <ClipboardPlus size={22} />
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <nav aria-label="Action center" className="my-6 rounded-2xl border border-line bg-surface/80 p-1.5 shadow-card">
          <div role="tablist" className="no-scrollbar flex gap-2 overflow-x-auto">
            {TABS.map(t => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => go(t.id)} className={cn('inline-flex h-[38px] shrink-0 items-center rounded-[10px] px-4 text-[1.07rem] font-semibold whitespace-nowrap transition', tab === t.id ? 'bg-maroon text-white' : 'text-ink-2 hover:bg-muted hover:text-ink')}>
                {t.label}
              </button>
            ))}
          </div>
        </nav>

        {tab === 'alerts' ? (
          <div className="space-y-6">
            <div className="grid gap-5 xl:grid-cols-2">
              <ActionRequired warehouseId={warehouseId} tick={tick} />
              <RecentNotifications warehouseId={warehouseId} tick={tick} />
            </div>
            <div ref={alertsRef} className="scroll-mt-24">
              <AlertsPanel key={urgent ? 'urgent' : 'all'} severity={urgent ? 'CRITICAL' : 'all'} />
            </div>
          </div>
        ) : null}
        {tab === 'my' ? <MyTasksTab warehouseId={warehouseId} tick={tick} /> : null}
        {tab === 'staff' ? warehouseId ? <StaffTab warehouseId={warehouseId} onChanged={() => setTick(t => t + 1)} /> : <PickWarehouse what="Staff tasks" /> : null}
        {tab === 'approvals' ? <ApprovalsTab warehouseId={warehouseId} refillFor={refillFor} onRefillOpened={() => setRefillFor(null)} /> : null}
      </div>
    </>
  );
}

// ── Alerts tab: action counts + notifications ───────────────────────────────
function ActionRequired({warehouseId, tick}: {warehouseId?: string; tick: number}) {
  const s = useLoad(sig => R.actions({warehouseId}, {signal: sig}), [warehouseId, tick]);
  return (
    <Panel className="p-4">
      <h3 className="text-[1.07rem] font-semibold">Action required</h3>
      <Block s={s} h="h-40" className="mt-3">
        {d => (
          <ul className="mt-3">
            {d.items.map(a => (
              <li key={a.key} className="flex items-center gap-3 border-b border-line py-3.5 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="text-[0.95rem] font-semibold">{a.label}</p>
                </div>
                <Chip tone={a.count > 0 ? 'amber' : 'green'} className="px-2 text-[0.82rem]">
                  {nf(a.count)}
                </Chip>
                <Link href={panelLink(a.deepLink)} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-line-strong">
                  Open <ArrowRight size={12} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Block>
    </Panel>
  );
}

function RecentNotifications({warehouseId, tick}: {warehouseId?: string; tick: number}) {
  const s = useLoad(sig => shellRepository.inbox({warehouseId, limit: 5}, sig), [warehouseId, tick]);
  return (
    <Panel className="p-4">
      <h3 className="text-[1.07rem] font-semibold">Recent notifications</h3>
      <Block s={s} h="h-40" className="mt-3">
        {p =>
          p.items.length === 0 ? (
            <p className="mt-6 text-center text-ink-3">No notifications.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {p.items.map(n => (
                <li key={n.id} className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-4 py-4 shadow-card">
                  <span className={cn('size-1.5 shrink-0 rounded-full', n.readAt ? 'bg-track' : 'bg-[#ff4a12]')} />
                  <span className="min-w-0 flex-1 text-[1.07rem]">{n.title}</span>
                  <span className="shrink-0 text-[0.92rem] text-ink-2">{ago(n.createdAt)}</span>
                </li>
              ))}
            </ul>
          )
        }
      </Block>
    </Panel>
  );
}

// ── My Task (floor/my-tasks + my-stats) ─────────────────────────────────────
function MyTasksTab({warehouseId, tick}: {warehouseId?: string; tick: number}) {
  const [show, setShow] = useState<'open' | 'done'>('open');
  const [open, setOpen] = useState<MyTask | null>(null);
  const s = useLoad(sig => C.myTasks(warehouseId, {signal: sig}), [warehouseId, tick]);
  const rows = s.data ? (show === 'open' ? s.data.open : s.data.doneToday) : [];
  return (
    <Panel className="p-4">
      <div className="flex items-center gap-3">
        <h3 className="flex flex-1 items-center gap-3 text-[1.3rem] font-semibold">
          <FileText size={20} /> My Tasks
        </h3>
        <Dropdown
          value={show}
          onChange={setShow}
          ariaLabel="Task status"
          align="right"
          className="h-[46px] min-w-[9.5rem] justify-between px-4 text-[1.07rem]"
          options={[
            {id: 'open', label: 'Open'},
            {id: 'done', label: 'Done today'},
          ]}
        />
      </div>
      <Block s={s} h="h-48" className="mt-5">
        {() => (
          <div className="mt-5">
            <TabTable
              head={
                <>
                  <Th>Task</Th>
                  <Th>Type</Th>
                  <Th>Priority</Th>
                  <Th>Due</Th>
                  <Th>Status</Th>
                  <Th>Action</Th>
                </>
              }>
              {rows.map(t => (
                <tr key={`${t.source}-${t.id}`}>
                  <Td className="font-semibold">{t.taskNo}</Td>
                  <Td className="text-ink-2">{label(t.source)}</Td>
                  <Td className="text-ink-2">{label(t.priority)}</Td>
                  <Td className="text-ink-2">{timeText(t.dueAt)}</Td>
                  <Td>
                    <Chip tone={t.completedAt ? 'green' : 'amber'} className="text-[0.92rem]">
                      {t.label}
                    </Chip>
                  </Td>
                  <Td>
                    <ArrowAction onClick={() => setOpen(t)} />
                  </Td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-3">
                    {show === 'open' ? 'No open tasks assigned to you.' : 'Nothing finished today yet.'}
                  </td>
                </tr>
              ) : null}
            </TabTable>
          </div>
        )}
      </Block>
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.taskNo ?? ''}>
        {open ? (
          <>
            <DrawerRow>{label(open.source)} task</DrawerRow>
            <DrawerRow>Priority: {label(open.priority)}</DrawerRow>
            <DrawerRow>Due {timeText(open.dueAt)}</DrawerRow>
            <DrawerRow>{open.label}</DrawerRow>
            <p className="mt-5 text-[0.95rem] text-ink-2">Start, scan and finish the task in its own workspace.</p>
            {open.deepLink ? (
              <Link href={panelLink(open.deepLink)} className="mt-4 inline-flex h-12 items-center rounded-xl border border-line bg-surface px-4 text-[1.07rem] font-semibold hover:border-line-strong">
                Open workspace
              </Link>
            ) : null}
          </>
        ) : null}
      </Drawer>
    </Panel>
  );
}

// ── Staff Task (team/tasks N02, reassign per type) ──────────────────────────
function StaffTab({warehouseId, onChanged}: {warehouseId: string; onChanged: () => void}) {
  const can = useCan();
  const [status, setStatus] = useState<TeamTaskStatus | 'active'>('active');
  const [type, setType] = useState<TeamTaskType | 'all'>('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState<TeamTaskRow | null>(null);
  const [assignTo, setAssignTo] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [wizard, setWizard] = useState(false);
  const write = useWrite();
  const supervise = can('fulfilment.supervise');
  const list = useLoad(
    sig => (supervise ? C.teamTasks({warehouseId, ...(status === 'active' ? {} : {status}), ...(type === 'all' ? {} : {type}), page, limit}, {signal: sig}) : Promise.resolve(null)),
    [warehouseId, status, type, page, limit, tick, supervise],
  );
  const operators = useLoad(sig => (open ? R.operators({warehouseId}, {signal: sig}) : Promise.resolve([])), [warehouseId, open?.taskId]);
  const reload = () => (setTick(t => t + 1), onChanged());
  const reassignKey = open ? REASSIGN_KEY[open.type] : undefined;
  const closed = open ? open.status === 'DONE' || open.status === 'CANCELLED' : true;

  if (!supervise) return <Panel className="p-6 text-center text-ink-3">The staff task list needs the fulfilment supervisor role in this warehouse.</Panel>;
  return (
    <Panel className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="flex flex-1 items-center gap-3 text-[1.3rem] font-semibold">
          <UserRound size={20} /> Assigned Staff Work
        </h3>
        <Dropdown
          value={status}
          onChange={v => (setStatus(v), setPage(1))}
          ariaLabel="Status"
          align="right"
          className="h-[46px] min-w-[9.5rem] justify-between px-4 text-[1.07rem]"
          options={[{id: 'active' as const, label: 'Active'}, ...(['OPEN', 'IN_PROGRESS', 'NEEDS_REVIEW', 'DONE', 'CANCELLED'] as const).map(s => ({id: s, label: label(s)}))]}
        />
        <Dropdown
          value={type}
          onChange={v => (setType(v), setPage(1))}
          ariaLabel="Type"
          align="right"
          className="h-[46px] min-w-[9.5rem] justify-between px-4 text-[1.07rem]"
          options={[{id: 'all' as const, label: 'All types'}, ...(['PICK', 'PUTAWAY', 'REPLENISH', 'BIN_TRANSFER', 'COUNT', 'GENERAL'] as const).map(s => ({id: s, label: s === 'PICK' ? 'Pick & pack' : s === 'GENERAL' ? 'Free-form' : label(s)}))]}
        />
        <FBtn variant="maroon" className="h-[46px] text-[1.07rem]" onClick={() => setWizard(true)}>
          <Plus size={16} /> Assign team task
        </FBtn>
      </div>
      <Block s={list} h="h-56" className="mt-5">
        {p =>
          p ? (
            <div className="mt-5">
              <TabTable
                head={
                  <>
                    <Th>Task</Th>
                    <Th>Assignee</Th>
                    <Th>Type</Th>
                    <Th>Due / SLA</Th>
                    <Th>Status</Th>
                    <Th>Action</Th>
                  </>
                }>
                {p.items.map(t => (
                  <tr key={`${t.type}-${t.taskId}`}>
                    <Td>
                      <span className="block font-semibold">{t.taskNo}</span>
                      <span className="text-[0.86rem] text-ink-3">{t.title}</span>
                    </Td>
                    <Td className="text-ink-2">
                      {t.assignee?.name ?? 'Unassigned'}
                      {t.assignee?.roleName ? <span className="block text-[0.82rem] text-ink-3">{t.assignee.roleName}</span> : null}
                    </Td>
                    <Td className="text-ink-2">{t.type === 'PICK' ? 'Pick & pack' : t.type === 'GENERAL' ? 'Free-form' : label(t.type)}</Td>
                    <Td className="text-ink-2">
                      {timeText(t.dueAt)}
                      {t.slaState ? (
                        <Chip tone={SLA_TONE[t.slaState]} className="ml-2 px-1.5 py-0.5 text-[0.7rem]">
                          {label(t.slaState)}
                        </Chip>
                      ) : null}
                    </Td>
                    <Td>
                      <Chip tone={STATUS_TONE[t.status] ?? 'grey'} className="text-[0.92rem]">
                        {label(t.status)}
                      </Chip>
                    </Td>
                    <Td>
                      <ArrowAction
                        onClick={() => {
                          setOpen(t);
                          setAssignTo(t.assignee?.id ?? '');
                          setCancelReason('');
                        }}
                      />
                    </Td>
                  </tr>
                ))}
                {!p.items.length ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-ink-3">
                      No tasks match these filters.
                    </td>
                  </tr>
                ) : null}
              </TabTable>
              <Pager meta={p.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} rowsShown={p.items.length} />
            </div>
          ) : null
        }
      </Block>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.taskNo ?? ''}>
        {open ? (
          <>
            <DrawerRow>{open.title}</DrawerRow>
            <DrawerRow>{open.assignee ? `${open.assignee.name ?? '—'}${open.assignee.roleName ? ` · ${open.assignee.roleName}` : ''}` : 'Unassigned'}</DrawerRow>
            <DrawerRow>
              Due {timeText(open.dueAt)} · {label(open.priority)}
            </DrawerRow>
            <DrawerRow>{label(open.status)}</DrawerRow>
            {!closed && reassignKey && can(reassignKey) ? (
              <form
                onSubmit={async e => {
                  e.preventDefault();
                  if (!assignTo || assignTo === open.assignee?.id) return;
                  const r = await write.run(key => C.reassign(open, assignTo, key), {success: 'Task reassigned', reload});
                  if (r) {
                    setOpen(null);
                    reload();
                  }
                }}>
                <label className="mt-7 block text-[1.07rem] font-semibold" htmlFor="assign-to">
                  Reassign to
                </label>
                <select id="assign-to" value={assignTo} onChange={e => setAssignTo(e.target.value)} className={cn(fieldCls, 'mt-3 font-semibold')} disabled={operators.status === 'loading'}>
                  <option value="">Choose a team member</option>
                  {(operators.data ?? []).map(o => (
                    <option key={o.userId} value={o.userId}>
                      {o.name ?? o.userId} · {o.roleLabel ?? '—'} · {o.openTasks} open{o.onShift ? ' · on shift' : ''}
                    </option>
                  ))}
                </select>
                <FieldError msg={write.fieldErrors.assigneeId ?? write.fieldErrors.assigneeUserId ?? write.fieldErrors.counterId} />
                <FBtn type="submit" variant="maroon" className="mt-4 h-[44px] text-[1.07rem]" disabled={write.busy || !assignTo || assignTo === open.assignee?.id}>
                  {write.busy ? 'Saving…' : 'Reassign'}
                </FBtn>
              </form>
            ) : !closed && !reassignKey ? (
              <p className="mt-6 text-[0.95rem] text-ink-2">{label(open.type)} tasks are reassigned from their own screen.</p>
            ) : null}
            {!closed && open.type === 'GENERAL' && can('fulfilment.supervise') ? (
              <form
                className="mt-8 border-t border-line pt-6"
                onSubmit={async e => {
                  e.preventDefault();
                  if (cancelReason.trim().length < 5) return write.setFieldErrors({reason: 'Give a reason of at least 5 characters.'});
                  const r = await write.run(key => C.cancelTeamTask(open.taskId, cancelReason.trim(), open.version, key), {success: 'Task cancelled', reload});
                  if (r) {
                    setOpen(null);
                    reload();
                  }
                }}>
                <label className="block text-[1.07rem] font-semibold" htmlFor="cancel-reason">
                  Cancel this task
                </label>
                <input id="cancel-reason" value={cancelReason} onChange={e => setCancelReason(e.target.value)} placeholder="Reason (5–500 characters)" className={cn(fieldCls, 'mt-3')} maxLength={500} />
                <FieldError msg={write.fieldErrors.reason} />
                <FBtn type="submit" className="mt-3 h-[44px] text-[1.07rem] !text-red" disabled={write.busy}>
                  Cancel task
                </FBtn>
              </form>
            ) : null}
            {open.deepLink ? (
              <Link href={panelLink(open.deepLink)} className="mt-6 inline-flex h-12 items-center rounded-xl border border-line bg-surface px-4 text-[1.07rem] font-semibold hover:border-line-strong">
                Open task
              </Link>
            ) : null}
          </>
        ) : null}
      </Drawer>
      <AssignTeamTask open={wizard} onClose={() => setWizard(false)} onCreated={reload} />
    </Panel>
  );
}

// ── Approvals (N03 inbox) + refill requests ─────────────────────────────────
function ApprovalsTab({warehouseId, refillFor, onRefillOpened}: {warehouseId?: string; refillFor: string | null; onRefillOpened: () => void}) {
  const can = useCan();
  const [status, setStatus] = useState<InboxStatus | 'all'>('PENDING');
  const [subject, setSubject] = useState<InboxSubject | 'all'>('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [rPage, setRPage] = useState(1);
  const [tick, setTick] = useState(0);
  const [refillOpen, setRefillOpen] = useState(false);
  const inbox = useLoad(sig => C.approvals({warehouseId, ...(status === 'all' ? {} : {status}), ...(subject === 'all' ? {} : {subject}), page, limit}, {signal: sig}), [warehouseId, status, subject, page, limit, tick]);
  const refills = useLoad(sig => C.restockRequests({warehouseId, mine: true, page: rPage, limit: 10}, {signal: sig}), [warehouseId, rPage, tick]);
  const canRefill = can('inventory.restock_request');
  useEffect(() => {
    if (refillFor && canRefill && warehouseId) {
      setRefillOpen(true);
      onRefillOpened();
    }
  }, [refillFor, canRefill, warehouseId, onRefillOpened]);

  return (
    <div className="space-y-6">
      <Panel className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="flex flex-1 items-center gap-3 text-[1.3rem] font-semibold">
            <FileText size={20} /> My Approval Requests
          </h3>
          <Dropdown
            value={status}
            onChange={v => (setStatus(v), setPage(1))}
            ariaLabel="Status"
            align="right"
            className="h-[46px] min-w-[9.5rem] justify-between px-4 text-[1.07rem]"
            options={[{id: 'all' as const, label: 'All statuses'}, ...(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const).map(s => ({id: s, label: label(s)}))]}
          />
          <Dropdown value={subject} onChange={v => (setSubject(v), setPage(1))} ariaLabel="Subject" align="right" className="h-[46px] min-w-[11rem] justify-between px-4 text-[1.07rem]" options={[{id: 'all' as const, label: 'All subjects'}, ...SUBJECTS.map(s => ({id: s, label: label(s)}))]} />
        </div>
        <p className="mt-5 rounded-xl bg-[#fff5ea] px-4 py-4 text-[1.07rem] leading-relaxed text-ink-2 dark:bg-amber-soft">Requests you raised and where they stand. Approvals are decided by the approver role shown on each request; there is no warehouse-level self-approval.</p>
        <Block s={inbox} h="h-48" className="mt-5">
          {p => (
            <div className="mt-5">
              <TabTable
                head={
                  <>
                    <Th>Request</Th>
                    <Th>Subject</Th>
                    <Th>Raised</Th>
                    <Th>Approver</Th>
                    <Th>Status</Th>
                    <Th>Action</Th>
                  </>
                }>
                {p.items.map(a => (
                  <tr key={`${a.subject}-${a.id}`}>
                    <Td>
                      <span className="block font-semibold">{a.refNo ?? '—'}</span>
                      <span className="text-[0.86rem] text-ink-3">{a.title}</span>
                    </Td>
                    <Td className="text-ink-2">{label(a.subject)}</Td>
                    <Td className="text-ink-2">{timeText(a.requestedAt)}</Td>
                    <Td className="text-ink-2">{label(a.approverRole)}</Td>
                    <Td>
                      <Chip tone={STATUS_TONE[a.status] ?? 'grey'} className="text-[0.92rem]">
                        {label(a.status)}
                      </Chip>
                    </Td>
                    <Td>
                      {a.deepLink ? (
                        <Link href={panelLink(a.deepLink)} className="font-semibold text-maroon-ink hover:underline">
                          View
                        </Link>
                      ) : (
                        '—'
                      )}
                    </Td>
                  </tr>
                ))}
                {!p.items.length ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-ink-3">
                      No requests match these filters.
                    </td>
                  </tr>
                ) : null}
              </TabTable>
              <Pager meta={p.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} rowsShown={p.items.length} />
            </div>
          )}
        </Block>
      </Panel>

      <Panel className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="flex flex-1 items-center gap-3 text-[1.3rem] font-semibold">
            <FileText size={20} /> Refill Requests &amp; Procurement Tracking
          </h3>
          {canRefill ? (
            <FBtn variant="maroon" className="h-[44px] text-[1.07rem]" disabled={!warehouseId} title={warehouseId ? undefined : 'Choose one warehouse first'} onClick={() => setRefillOpen(true)}>
              <Plus size={16} /> Create Refill Request
            </FBtn>
          ) : null}
        </div>
        <Block s={refills} h="h-40" className="mt-5">
          {p => (
            <div className="mt-5">
              <TabTable
                head={
                  <>
                    <Th>Request</Th>
                    <Th>Type</Th>
                    <Th>Products / packs</Th>
                    <Th>Required by</Th>
                    <Th>Status</Th>
                    <Th>Action</Th>
                  </>
                }>
                {p.items.map(r => (
                  <tr key={r.id}>
                    <Td className="font-semibold">{r.requestNo}</Td>
                    <Td className="text-ink-2">
                      {r.typeLabel}
                      <span className="block text-[0.82rem] text-ink-3">
                        {r.source ? `${r.source.name ?? r.source.code} → ` : ''}
                        {r.destination.name ?? r.destination.code}
                      </span>
                    </Td>
                    <Td className="text-ink-2">
                      {nf(r.products)} / {nf(r.requestedPacks)}
                    </Td>
                    <Td className="text-ink-2">{r.requiredBy ?? '—'}</Td>
                    <Td>
                      <Chip tone={r.status === 'DRAFT' ? 'grey' : r.status === 'REJECTED' ? 'red' : r.status === 'PENDING_APPROVAL' ? 'amber' : 'green'} className="text-[0.92rem]">
                        {r.statusLabel}
                      </Chip>
                    </Td>
                    <Td>
                      <Link href={`/in-stock/restock/requests?q=${encodeURIComponent(r.requestNo)}`} className="font-semibold text-maroon-ink hover:underline">
                        View
                      </Link>
                    </Td>
                  </tr>
                ))}
                {!p.items.length ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-ink-3">
                      You have not raised refill requests.
                    </td>
                  </tr>
                ) : null}
              </TabTable>
              <Pager meta={p.meta} page={rPage} limit={10} onPage={setRPage} rowsShown={p.items.length} />
            </div>
          )}
        </Block>
      </Panel>
      {warehouseId ? <RefillDrawer open={refillOpen} onClose={() => setRefillOpen(false)} warehouseId={warehouseId} variantId={refillFor} onSaved={() => setTick(t => t + 1)} /> : null}
    </div>
  );
}

/** Create a refill (restock) request: draft, then submit for approval (two writes, one key each). */
function RefillDrawer({open, onClose, warehouseId, variantId, onSaved}: {open: boolean; onClose: () => void; warehouseId: string; variantId: string | null; onSaved: () => void}) {
  const warehouses = useWarehouseOptions().filter(w => w.id !== 'all' && w.id !== warehouseId);
  const [type, setType] = useState<'TRANSFER' | 'PROCUREMENT'>('TRANSFER');
  const [source, setSource] = useState('');
  const [vendorQ, setVendorQ] = useState('');
  const [vendor, setVendor] = useState<VendorHit | null>(null);
  const [vendors, setVendors] = useState<VendorHit[]>([]);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<ProductHit[]>([]);
  const [product, setProduct] = useState<ProductHit | null>(null);
  const [qty, setQty] = useState('');
  const [requiredBy, setRequiredBy] = useState(addDays(istToday(), 7));
  const create = useWrite();
  const submit = useWrite();
  const errors = {...create.fieldErrors, ...submit.fieldErrors};

  useEffect(() => {
    if (!open) return;
    if (variantId && !product) {
      C.product(variantId)
        .then(setProduct)
        .catch(() => undefined);
      C.restockPrefill(warehouseId, [variantId])
        .then(p => p[0] && setQty(String(p[0].suggestedQty || '')))
        .catch(() => undefined);
    }
  }, [open, variantId, warehouseId, product]);
  useEffect(() => {
    if (q.trim().length < 2) return setHits([]);
    const ctrl = new AbortController();
    const t = setTimeout(() => C.searchProducts(warehouseId, q.trim(), {signal: ctrl.signal}).then(setHits, () => undefined), 250);
    return () => (clearTimeout(t), ctrl.abort());
  }, [q, warehouseId]);
  useEffect(() => {
    if (type !== 'PROCUREMENT' || vendorQ.trim().length < 1) return setVendors([]);
    const ctrl = new AbortController();
    const t = setTimeout(() => C.vendors(vendorQ.trim(), {signal: ctrl.signal}).then(setVendors, () => undefined), 250);
    return () => (clearTimeout(t), ctrl.abort());
  }, [vendorQ, type]);

  const save = async () => {
    const n = Number(qty);
    if (!product) return create.setFieldErrors({'lines.0.variantId': 'Choose a product.'});
    if (!Number.isInteger(n) || n < 1) return create.setFieldErrors({'lines.0.requestedQty': 'Enter a whole number of packs greater than 0.'});
    if (type === 'TRANSFER' && !source) return create.setFieldErrors({sourceWarehouseId: 'Choose the warehouse that sends the stock.'});
    if (type === 'PROCUREMENT' && !vendor) return create.setFieldErrors({vendorId: 'Choose a vendor.'});
    const draft = await create.run(key =>
      C.createRestock(
        {type, destWarehouseId: warehouseId, ...(type === 'TRANSFER' ? {sourceWarehouseId: source} : {vendorId: vendor!.id}), requiredBy, lines: [{variantId: product.variantId, requestedQty: n}]},
        key,
      ),
    );
    if (!draft) return;
    const sent = await submit.run(key => C.submitRestock(draft.id, key), {success: `${draft.requestNo} sent for approval`});
    if (!sent) toast.info(`${draft.requestNo} saved as a draft`, 'Submit it from the request page.');
    onSaved();
    onClose();
    setProduct(null);
    setQty('');
    setQ('');
  };

  return (
    <Drawer open={open} onClose={onClose} title="Create Refill Request">
      <form
        onSubmit={e => {
          e.preventDefault();
          void save().catch(err => toast.error('Could not save', errorMessage(err)));
        }}>
        <DrawerRow>The request is created and sent for approval. Procurement approves and issues the vendor PO.</DrawerRow>
        <label className="mt-6 block text-[1.07rem] font-semibold">Type</label>
        <div className="mt-2.5 flex gap-2">
          {(['TRANSFER', 'PROCUREMENT'] as const).map(t => (
            <button key={t} type="button" onClick={() => setType(t)} className={cn('h-11 flex-1 rounded-xl border text-[0.95rem] font-semibold', type === t ? 'border-brand bg-brand-soft text-brand' : 'border-line')}>
              {t === 'TRANSFER' ? 'Warehouse transfer' : 'Vendor purchase'}
            </button>
          ))}
        </div>
        {type === 'TRANSFER' ? (
          <>
            <label htmlFor="refill-source" className="mt-5 block text-[1.07rem] font-semibold">
              From warehouse
            </label>
            <select id="refill-source" value={source} onChange={e => setSource(e.target.value)} className={cn(fieldCls, 'mt-2.5 font-semibold')}>
              <option value="">Choose a warehouse</option>
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
            <FieldError msg={errors.sourceWarehouseId} />
          </>
        ) : (
          <>
            <label htmlFor="refill-vendor" className="mt-5 block text-[1.07rem] font-semibold">
              Vendor
            </label>
            <input id="refill-vendor" value={vendor ? (vendor.name ?? vendor.id) : vendorQ} onChange={e => (setVendor(null), setVendorQ(e.target.value))} placeholder="Search vendor name or code" className={cn(fieldCls, 'mt-2.5')} />
            {!vendor && vendors.length ? (
              <ul className="mt-1 rounded-xl border border-line">
                {vendors.map(v => (
                  <li key={v.id}>
                    <button type="button" onClick={() => setVendor(v)} className="block w-full px-4 py-2 text-left hover:bg-muted">
                      {v.name ?? v.id} {v.code ? <span className="text-ink-3">· {v.code}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <FieldError msg={errors.vendorId} />
          </>
        )}
        <label htmlFor="refill-product" className="mt-5 block text-[1.07rem] font-semibold">
          Product
        </label>
        <input id="refill-product" value={product ? product.name : q} onChange={e => (setProduct(null), setQ(e.target.value))} placeholder="Search SKU or name" className={cn(fieldCls, 'mt-2.5')} />
        {!product && hits.length ? (
          <ul className="mt-1 max-h-56 overflow-auto rounded-xl border border-line">
            {hits.map(h => (
              <li key={h.variantId}>
                <button type="button" onClick={() => setProduct(h)} className="block w-full px-4 py-2 text-left hover:bg-muted">
                  {h.name} <span className="text-ink-3">· {h.sku ?? '—'} · {nf(h.available)} available</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <FieldError msg={errors['lines.0.variantId'] ?? errors.lines} />
        <label htmlFor="refill-qty" className="mt-5 block text-[1.07rem] font-semibold">
          Quantity (packs)
        </label>
        <input id="refill-qty" inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/[^\d]/g, ''))} placeholder="Enter packs" className={cn(fieldCls, 'mt-2.5')} />
        <FieldError msg={errors['lines.0.requestedQty']} />
        <label htmlFor="refill-date" className="mt-5 block text-[1.07rem] font-semibold">
          Required by
        </label>
        <input id="refill-date" type="date" min={istToday()} value={requiredBy} onChange={e => setRequiredBy(e.target.value)} className={cn(fieldCls, 'mt-2.5')} />
        <FieldError msg={errors.requiredBy} />
        <FBtn type="submit" variant="orange" disabled={create.busy || submit.busy} className="mt-6 h-[46px] w-full text-[1.07rem] !text-[#1c1c1c]">
          {create.busy || submit.busy ? 'Sending…' : 'Create and send for approval'}
        </FBtn>
        <FBtn className="mt-4 h-[46px] w-full text-[1.07rem]" onClick={onClose}>
          Back to workspace
        </FBtn>
      </form>
    </Drawer>
  );
}
