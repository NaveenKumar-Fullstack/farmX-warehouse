'use client';
import Link from 'next/link';
import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {ArrowRight, Bell, ClipboardPlus, FileText, Plus, UserRound} from 'lucide-react';
import {HeroFilters} from '@/components/dashboard/Hero';
import {ArrowAction, Chip, Drawer, DrawerRow, FBtn, Panel} from '@/components/dashboard/DashKit';
import {Dropdown} from '@/components/ui/Dropdown';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {SEVERITY_TONE, STAFF_TONE, type Severity, type TaskStatus} from '@/mocks/command.mock';
import {commandRepository, type RefillDraft, type ReassignNote} from '@/repositories/command.repository';
import {toast} from '@/store';

type Tab = 'alerts' | 'my' | 'staff' | 'approvals';
const TABS: {id: Tab; label: string}[] = [
  {id: 'alerts', label: 'Alerts & Notifications'},
  {id: 'my', label: 'My Task'},
  {id: 'staff', label: 'Staff Task'},
  {id: 'approvals', label: 'Approvals'},
];

type Data = Awaited<ReturnType<typeof commandRepository.actionCenter>>;
type AlertRow = Data['alerts'][number];
type MyTask = Data['myTasks'][number];
type StaffRow = Data['staff'][number];

const fieldCls = 'h-12 w-full rounded-xl border border-line bg-surface px-4 text-[1.07rem] outline-none focus:border-brand';
const Th = ({children, className}: {children?: ReactNode; className?: string}) => <th className={cn('px-4 py-5 font-semibold whitespace-nowrap', className)}>{children}</th>;
const Td = ({children, className}: {children?: ReactNode; className?: string}) => <td className={cn('px-4 py-4', className)}>{children}</td>;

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
  const res = useResource(commandRepository.actionCenter);
  const d = res.data;
  const [tab, setTab] = useState<Tab>('alerts');
  const [type, setType] = useState('all');
  const [priority, setPriority] = useState('all');
  const [taskStatus, setTaskStatus] = useState('all');
  const [alert, setAlert] = useState<AlertRow | null>(null);
  const [acked, setAcked] = useState<string[]>([]);
  const [task, setTask] = useState<MyTask | null>(null);
  const [taskOverride, setTaskOverride] = useState<Record<string, TaskStatus>>({});
  const [staff, setStaff] = useState<StaffRow | null>(null);
  const [assignTo, setAssignTo] = useState('');
  const [notes, setNotes] = useState<ReassignNote[]>([]);
  const [refills, setRefills] = useState<RefillDraft[]>([]);
  const [refillOpen, setRefillOpen] = useState(false);
  const [refillView, setRefillView] = useState<{id: string; product: string; qty: string; status: string; at?: string} | null>(null);
  const [product, setProduct] = useState('');
  const [qty, setQty] = useState('');
  const [qtyError, setQtyError] = useState('');
  const [saving, setSaving] = useState(false);
  const alertsRef = useRef<HTMLDivElement>(null);

  // ?tab=approvals deep link + local drafts kept in this browser.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t && TABS.some(x => x.id === t)) setTab(t as Tab);
    const local = commandRepository.localDrafts();
    setRefills(local.refills);
    setNotes(local.notes);
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, '', t === 'alerts' ? '/alerts' : `/alerts?tab=${t}`);
  };

  const alerts = useMemo(() => (d?.alerts ?? []).filter(a => (type === 'all' || a.type === type) && (priority === 'all' || a.severity === priority)), [d, type, priority]);
  const tasks = useMemo(() => (d?.myTasks ?? []).map(t => ({...t, status: taskOverride[t.id] ?? t.status})).filter(t => taskStatus === 'all' || t.status === taskStatus), [d, taskOverride, taskStatus]);

  const saveRefill = async () => {
    const n = Number(qty);
    if (!qty.trim() || !Number.isInteger(n) || n <= 0) return setQtyError('Enter a whole number of units greater than 0.');
    if (n > 100000) return setQtyError('Quantity looks too large — enter 100,000 units or fewer.');
    setSaving(true);
    const r = await commandRepository.saveRefill(product || d!.refillProducts[0]!, n);
    setRefills(x => [...x, r]);
    setSaving(false);
    setRefillOpen(false);
    setQty('');
    toast.success(`${r.id} saved as local draft`, `${r.product} · ${r.qty} units — not sent to procurement`);
  };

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

      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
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
                  setPriority('Critical');
                  setTimeout(() => alertsRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'}), 50);
                }}>
                Review urgent alerts <ArrowRight size={16} />
              </FBtn>
            </section>
            <div className="grid grid-cols-2 gap-3">
              {d.stats.map(s => (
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
                <Panel className="p-4">
                  <h3 className="text-[1.07rem] font-semibold">Action required</h3>
                  <ul className="mt-3">
                    {d.actions.map(a => (
                      <li key={a.id} className="flex items-center gap-3 border-b border-line py-3.5 last:border-0">
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 text-[0.95rem] font-semibold">
                            <Chip tone={SEVERITY_TONE[a.severity]} className="px-2 text-[0.78rem]">
                              {a.severity}
                            </Chip>
                            {a.title}
                          </p>
                          <p className="mt-1.5 text-[0.8rem] text-ink-2">
                            {a.id} · {a.when}
                          </p>
                        </div>
                        <button
                          onClick={() => setAlert({type: a.severity === 'Medium' ? 'Task' : 'Exception', item: a.title, warehouse: 'Mother WH – Eluru', severity: a.severity, raised: a.when})}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-line-strong">
                          Open <ArrowRight size={12} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </Panel>
                <Panel className="p-4">
                  <h3 className="text-[1.07rem] font-semibold">Recent notifications</h3>
                  <ul className="mt-3 space-y-2.5">
                    {d.notifications.map(n => (
                      <li key={n.text} className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-4 py-4 shadow-card">
                        <span className="size-1.5 shrink-0 rounded-full bg-[#ff4a12]" />
                        <span className="min-w-0 flex-1 text-[1.07rem]">{n.text}</span>
                        <span className="shrink-0 text-[0.92rem] text-ink-2">{n.when}</span>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>

              <div ref={alertsRef} className="scroll-mt-24">
                <Panel className="p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="flex flex-1 items-center gap-3 text-[1.3rem] font-semibold">
                      <Bell size={20} /> Operational Alerts
                    </h3>
                    <Dropdown value={type} onChange={setType} ariaLabel="Alert type" align="right" className="h-[46px] min-w-[9.5rem] justify-between px-4 text-[1.07rem]" options={[{id: 'all', label: 'All types'}, ...[...new Set(d.alerts.map(a => a.type))].map(t => ({id: t, label: t}))]} />
                    <Dropdown value={priority} onChange={setPriority} ariaLabel="Priority" align="right" className="h-[46px] min-w-[9.5rem] justify-between px-4 text-[1.07rem]" options={[{id: 'all', label: 'All priorities'}, {id: 'Critical', label: 'Critical'}, {id: 'High', label: 'High'}, {id: 'Medium', label: 'Medium'}]} />
                  </div>
                  <div className="mt-5">
                    <TabTable
                      head={
                        <>
                          <Th>Alert</Th>
                          <Th>Product / Order</Th>
                          <Th>Warehouse</Th>
                          <Th>Severity</Th>
                          <Th>Raised</Th>
                          <Th className="text-right">Action</Th>
                        </>
                      }>
                      {alerts.map(a => (
                        <tr key={a.item} className={cn(acked.includes(a.item) && 'opacity-55')}>
                          <Td className="font-semibold">{a.type}</Td>
                          <Td className="text-ink-2">{a.item}</Td>
                          <Td className="text-ink-2">{a.warehouse}</Td>
                          <Td>
                            <Chip tone={a.severity === 'Critical' ? 'orange' : SEVERITY_TONE[a.severity]} className="rounded-md px-2 text-[1.07rem] font-medium">
                              {a.severity}
                            </Chip>
                          </Td>
                          <Td>
                            <Chip tone="amber" className="text-[0.88rem]">
                              {a.raised}
                            </Chip>
                          </Td>
                          <Td className="text-right">
                            <button onClick={() => setAlert(a)} className="text-[1.07rem] font-semibold text-maroon-ink hover:underline">
                              {acked.includes(a.item) ? 'Acknowledged' : 'View'}
                            </button>
                          </Td>
                        </tr>
                      ))}
                      {!alerts.length ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-ink-3">
                            No alerts match these filters.
                          </td>
                        </tr>
                      ) : null}
                    </TabTable>
                  </div>
                </Panel>
              </div>
            </div>
          ) : null}

          {tab === 'my' ? (
            <Panel className="p-4">
              <div className="flex items-center gap-3">
                <h3 className="flex flex-1 items-center gap-3 text-[1.3rem] font-semibold">
                  <FileText size={20} /> Warehouse Manager Tasks
                </h3>
                <Dropdown value={taskStatus} onChange={setTaskStatus} ariaLabel="Task status" align="right" className="h-[46px] min-w-[9.5rem] justify-between px-4 text-[1.07rem]" options={[{id: 'all', label: 'All statuses'}, {id: 'Pending', label: 'Pending'}, {id: 'In Progress', label: 'In Progress'}, {id: 'Done', label: 'Done'}]} />
              </div>
              <div className="mt-5">
                <TabTable
                  head={
                    <>
                      <Th>Task ID</Th>
                      <Th>Task</Th>
                      <Th>Priority</Th>
                      <Th>Due</Th>
                      <Th>Status</Th>
                      <Th>Action</Th>
                    </>
                  }>
                  {tasks.map(t => (
                    <tr key={t.id}>
                      <Td className="font-semibold">{t.id}</Td>
                      <Td className="text-ink-2">{t.task}</Td>
                      <Td className="text-ink-2">{t.priority}</Td>
                      <Td className="text-ink-2">{t.due}</Td>
                      <Td>
                        <Chip tone={t.status === 'Done' ? 'green' : 'amber'} className="text-[0.92rem]">
                          {t.status}
                        </Chip>
                      </Td>
                      <Td>
                        <ArrowAction onClick={() => setTask(t)} />
                      </Td>
                    </tr>
                  ))}
                  {!tasks.length ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-ink-3">
                        No tasks with this status.
                      </td>
                    </tr>
                  ) : null}
                </TabTable>
              </div>
            </Panel>
          ) : null}

          {tab === 'staff' ? (
            <Panel className="p-4">
              <h3 className="flex items-center gap-3 text-[1.3rem] font-semibold">
                <UserRound size={20} /> Assigned Staff Work
              </h3>
              <div className="mt-5">
                <TabTable
                  head={
                    <>
                      <Th>Staff</Th>
                      <Th>Role</Th>
                      <Th>Assignment</Th>
                      <Th>Due / SLA</Th>
                      <Th>Status</Th>
                      <Th>Action</Th>
                    </>
                  }>
                  {d.staff.map(s => {
                    const note = notes.find(n => n.staff === s.staff);
                    return (
                      <tr key={s.staff}>
                        <Td className="font-semibold">{s.staff}</Td>
                        <Td className="text-ink-2">{s.role}</Td>
                        <Td className="text-ink-2">
                          {s.assignment}
                          {note && note.to !== s.staff ? <span className="mt-0.5 block text-[0.8rem] text-maroon-ink">Review → {note.to} (local note)</span> : null}
                        </Td>
                        <Td className="text-ink-2">{s.due}</Td>
                        <Td>
                          <Chip tone={STAFF_TONE[s.status]} className="text-[0.92rem]">
                            {s.status}
                          </Chip>
                        </Td>
                        <Td>
                          <ArrowAction
                            onClick={() => {
                              setStaff(s);
                              setAssignTo(note?.to ?? s.staff);
                            }}
                          />
                        </Td>
                      </tr>
                    );
                  })}
                </TabTable>
              </div>
            </Panel>
          ) : null}

          {tab === 'approvals' ? (
            <Panel className="p-4">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="flex flex-1 items-center gap-3 text-[1.3rem] font-semibold">
                  <FileText size={20} /> Pending Approvals &amp; Procurement Tracking
                </h3>
                <FBtn
                  variant="maroon"
                  className="h-[44px] text-[1.07rem]"
                  onClick={() => {
                    setProduct(d.refillProducts[0] ?? '');
                    setQty('');
                    setQtyError('');
                    setRefillOpen(true);
                  }}>
                  <Plus size={16} /> Create Refill Request
                </FBtn>
              </div>
              <p className="mt-5 rounded-xl bg-[#fff5ea] px-4 py-4 text-[1.07rem] leading-relaxed text-ink-2 dark:bg-amber-soft">
                Warehouse Manager can create and track refill requests. Super Admin / authorized Procurement team approves and places vendor purchase orders. No warehouse-level self-approval.
              </p>
              <div className="mt-5">
                <TabTable
                  head={
                    <>
                      <Th>Request</Th>
                      <Th>Product</Th>
                      <Th>Qty</Th>
                      <Th>Submitted to</Th>
                      <Th>Current status</Th>
                      <Th>Action</Th>
                    </>
                  }>
                  {d.approvals.map(a => (
                    <tr key={a.id}>
                      <Td className="font-semibold">{a.id}</Td>
                      <Td className="text-ink-2">{a.product}</Td>
                      <Td className="text-ink-2">{a.qty}</Td>
                      <Td className="text-ink-2">{a.to}</Td>
                      <Td>
                        <Chip tone="amber" className="text-[0.92rem]">
                          {a.status}
                        </Chip>
                      </Td>
                      <Td>
                        <button onClick={() => setRefillView(a)} className="font-semibold text-maroon-ink hover:underline">
                          View
                        </button>
                      </Td>
                    </tr>
                  ))}
                  {refills.map(r => (
                    <tr key={r.id}>
                      <Td className="font-semibold">{r.id}</Td>
                      <Td className="text-ink-2">
                        {r.product} ·
                        <span className="block text-[0.92rem]">
                          {r.qty} units <span className="ml-2">{r.at}</span>
                        </span>
                      </Td>
                      <Td className="text-ink-2">See request</Td>
                      <Td className="text-ink-2">Super Admin Procurement</Td>
                      <Td>
                        <Chip tone="amber" className="text-[0.92rem]">
                          Local draft
                        </Chip>
                      </Td>
                      <Td>
                        <button onClick={() => setRefillView({id: r.id, product: r.product, qty: String(r.qty), status: 'Local draft', at: r.at})} className="font-semibold text-maroon-ink hover:underline">
                          View
                        </button>
                      </Td>
                    </tr>
                  ))}
                </TabTable>
              </div>
            </Panel>
          ) : null}
        </div>
      )}

      {/* Alert detail */}
      <Drawer open={!!alert} onClose={() => setAlert(null)} title={alert ? `${alert.type} alert` : ''}>
        {alert ? (
          <>
            <DrawerRow>{alert.item}</DrawerRow>
            <DrawerRow>{alert.warehouse}</DrawerRow>
            <DrawerRow>Raised {alert.raised}</DrawerRow>
            <div className="border-b border-line py-5">
              <Chip tone={SEVERITY_TONE[alert.severity as Severity]}>{alert.severity}</Chip>
            </div>
            <p className="mt-5 text-[0.95rem] text-ink-2">Preview only; acknowledging here does not close the alert in ERP.</p>
            <FBtn
              variant="maroon"
              className="mt-4 h-12 text-[1.07rem]"
              disabled={acked.includes(alert.item)}
              onClick={() => {
                setAcked(x => [...x, alert.item]);
                toast.success('Alert acknowledged locally', alert.item);
                setAlert(null);
              }}>
              {acked.includes(alert.item) ? 'Acknowledged' : 'Acknowledge alert'}
            </FBtn>
          </>
        ) : null}
      </Drawer>

      {/* My task detail */}
      <Drawer open={!!task} onClose={() => setTask(null)} title={task?.id ?? ''}>
        {task ? (
          <>
            <DrawerRow>{task.task}</DrawerRow>
            <DrawerRow>Priority: {task.priority}</DrawerRow>
            <DrawerRow>Due {task.due}</DrawerRow>
            <DrawerRow>{taskOverride[task.id] ?? task.status}</DrawerRow>
            <div className="mt-6 flex flex-wrap gap-3">
              {(taskOverride[task.id] ?? task.status) !== 'Done' ? (
                <FBtn
                  variant="maroon"
                  className="h-12 text-[1.07rem]"
                  onClick={() => {
                    const next: TaskStatus = (taskOverride[task.id] ?? task.status) === 'Pending' ? 'In Progress' : 'Done';
                    setTaskOverride(o => ({...o, [task.id]: next}));
                    toast.success(`${task.id} marked ${next}`, 'Local preview only');
                    setTask(null);
                  }}>
                  {(taskOverride[task.id] ?? task.status) === 'Pending' ? 'Start task' : 'Mark as done'}
                </FBtn>
              ) : null}
              <Link href={task.href} className="inline-flex h-12 items-center rounded-xl border border-line bg-surface px-4 text-[1.07rem] font-semibold hover:border-line-strong">
                Open workspace
              </Link>
            </div>
          </>
        ) : null}
      </Drawer>

      {/* Staff reassignment (Figma: Ramesh Kumar drawer) */}
      <Drawer open={!!staff} onClose={() => setStaff(null)} title={staff?.staff ?? ''}>
        {staff && d ? (
          <>
            <DrawerRow>{staff.role}</DrawerRow>
            <DrawerRow>{staff.assignment}</DrawerRow>
            <DrawerRow>{staff.due}</DrawerRow>
            <DrawerRow>{staff.status}</DrawerRow>
            <label className="mt-7 block text-[1.07rem] font-semibold" htmlFor="assign-to">
              Assign review to
            </label>
            <select id="assign-to" value={assignTo} onChange={e => setAssignTo(e.target.value)} className={cn(fieldCls, 'mt-3 font-semibold')}>
              {d.staff.map(s => (
                <option key={s.staff}>{s.staff}</option>
              ))}
            </select>
            <p className="mt-4 text-[1.07rem] text-ink-2">Preview note only; no staff assignment is sent.</p>
            <FBtn
              variant="maroon"
              className="mt-4 h-[44px] text-[1.07rem]"
              onClick={async () => {
                const n = await commandRepository.saveReassign(staff.staff, assignTo);
                setNotes(x => [...x.filter(y => y.staff !== n.staff), n]);
                toast.success('Local reassignment note saved', `${staff.staff} → review by ${assignTo}`);
                setStaff(null);
              }}>
              Save local reassignment note
            </FBtn>
          </>
        ) : null}
      </Drawer>

      {/* Create refill request (Figma) */}
      <Drawer open={refillOpen} onClose={() => setRefillOpen(false)} title="Create Refill Request">
        {d ? (
          <form
            onSubmit={e => {
              e.preventDefault();
              void saveRefill();
            }}>
            <DrawerRow>Select a low-stock product and enter the requested quantity.</DrawerRow>
            <DrawerRow>Requests are saved on this browser for design review only.</DrawerRow>
            <label htmlFor="refill-product" className="mt-6 block text-[1.07rem] font-semibold">
              Product
            </label>
            <select id="refill-product" value={product} onChange={e => setProduct(e.target.value)} className={cn(fieldCls, 'mt-2.5 font-semibold')}>
              {d.refillProducts.map(p => (
                <option key={p}>{p}</option>
              ))}
            </select>
            <label htmlFor="refill-qty" className="mt-5 block text-[1.07rem] font-semibold">
              Quantity
            </label>
            <input
              id="refill-qty"
              inputMode="numeric"
              value={qty}
              onChange={e => {
                setQty(e.target.value.replace(/[^\d]/g, ''));
                setQtyError('');
              }}
              placeholder="Enter units"
              aria-invalid={!!qtyError}
              aria-describedby={qtyError ? 'refill-qty-error' : undefined}
              className={cn(fieldCls, 'mt-2.5', qtyError && 'border-red')}
            />
            {qtyError ? (
              <p id="refill-qty-error" className="mt-2 text-[0.92rem] text-red">
                {qtyError}
              </p>
            ) : null}
            <FBtn type="submit" variant="orange" disabled={saving} className="mt-5 h-[46px] w-full text-[1.07rem] !text-[#1c1c1c]">
              {saving ? 'Saving…' : 'Save local refill draft'}
            </FBtn>
            <FBtn className="mt-8 h-[46px] w-full text-[1.07rem]" onClick={() => setRefillOpen(false)}>
              Back to workspace
            </FBtn>
          </form>
        ) : null}
      </Drawer>

      {/* Refill request detail */}
      <Drawer open={!!refillView} onClose={() => setRefillView(null)} title={refillView?.id ?? ''}>
        {refillView ? (
          <>
            <DrawerRow>{refillView.product}</DrawerRow>
            <DrawerRow>{refillView.qty} units</DrawerRow>
            <DrawerRow>Submitted to Super Admin Procurement</DrawerRow>
            {refillView.at ? <DrawerRow>Saved {refillView.at}</DrawerRow> : null}
            <div className="py-5">
              <Chip tone="amber">{refillView.status}</Chip>
            </div>
            {refillView.status === 'Local draft' ? (
              <FBtn
                className="h-12 text-[1.07rem] !text-red"
                onClick={async () => {
                  await commandRepository.deleteRefill(refillView.id);
                  setRefills(x => x.filter(r => r.id !== refillView.id));
                  toast.info(`${refillView.id} draft deleted`);
                  setRefillView(null);
                }}>
                Delete local draft
              </FBtn>
            ) : (
              <p className="text-[0.95rem] text-ink-2">Approval and vendor PO are handled by the authorized Super Admin / Procurement team.</p>
            )}
          </>
        ) : null}
      </Drawer>
    </>
  );
}
