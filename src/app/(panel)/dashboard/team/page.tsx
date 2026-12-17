'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useState} from 'react';
import {ArrowLeft, ArrowRight, Plus, Warehouse} from 'lucide-react';
import {AssignTeamTask} from '@/components/dashboard/AssignTeamTask';
import {DashHero} from '@/components/dashboard/Hero';
import {FBtn, Panel} from '@/components/dashboard/DashKit';
import {Icon} from '@/components/ui/Icon';
import {useLoad} from '@/api/useOp';
import {Block, PickWarehouse, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {SIDEBAR} from '@/constants/nav';
import {cn} from '@/lib/hooks';
import {commandRepository as C} from '@/repositories/command.repository';
import {dashboardRepository as R} from '@/repositories/dashboard.repository';
import {useCan, useWarehouseOptions} from '@/store/shell';

const HINT_TONE = ['text-[#0f9d63]', 'text-[#0f9d63]', 'text-[#e8590c]', 'text-[#e8590c]'];

export default function TeamDashboardPage() {
  const {warehouseId} = useDashScope();
  const can = useCan();
  const pathname = usePathname();
  const [assignee, setAssignee] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const summary = useLoad(sig => (warehouseId ? C.teamSummary(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId, tick]);
  const workload = useLoad(sig => (warehouseId ? R.operators({warehouseId}, {signal: sig}) : Promise.resolve(null)), [warehouseId, tick]);
  const canAssign = can('fulfilment.supervise');

  // Dashboard pages in sidebar order: this page sits between Alerts and Stock Ownership.
  const pages = SIDEBAR[0]!.children ?? [];
  const idx = pages.findIndex(p => p.href === pathname);
  const prev = pages[idx - 1];
  const nextPage = pages[idx + 1];
  const node = useWarehouseOptions().find(w => w.id === warehouseId)?.label ?? 'All warehouses';

  const assign = (who?: string) => {
    setAssignee(who);
    setOpen(true);
  };

  return (
    <>
      <DashHero
        title="My Team & Daily Tasks"
        subtitle="Role-based work queue, team workload and attendance. No duplicate task management."
        onRefresh={() => setTick(t => t + 1)}
        badge={
          <span className="inline-flex items-center gap-1.5 text-[0.86rem] font-bold text-[#ff5a14]">
            <Warehouse size={15} className="text-green" /> FarmX Warehouse · Dashboard
          </span>
        }>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-lg bg-muted px-3 py-1.5 text-[0.86rem] font-semibold text-ink-2">{node}</span>
          <span className="rounded-lg bg-orange-soft px-3 py-1.5 text-[0.86rem] font-semibold text-[#ff5a14]">Today</span>
          {canAssign && warehouseId ? (
            <FBtn variant="orange" onClick={() => assign()} className="h-9 text-[0.92rem]">
              <Plus size={15} /> Assign Team Task
            </FBtn>
          ) : null}
        </div>
      </DashHero>

      {/* Dashboard page tabs (Figma: My Team Dashboard active) */}
      <nav aria-label="Dashboard pages" className="my-6 rounded-2xl border border-line bg-surface/80 p-1.5 shadow-card">
        <div className="no-scrollbar flex gap-1 overflow-x-auto">
          {pages.map(p => {
            const on = p.href === pathname;
            return (
              <Link key={p.href} href={p.href} aria-current={on ? 'page' : undefined} className={cn('inline-flex h-[38px] shrink-0 items-center rounded-[10px] px-3.5 text-[0.95rem] font-semibold whitespace-nowrap transition', on ? 'bg-maroon text-white' : 'text-ink-2 hover:bg-muted hover:text-ink')}>
                {p.label === 'Overview' ? 'Warehouse Overview' : p.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {!warehouseId ? <PickWarehouse what="Team workload" /> : (
        <div className="rise space-y-5">
          <Block s={summary} h="h-28">
            {d =>
              d ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                    {[
                      {id: 'shift', label: 'On shift now', value: `${nf(d.team.onShift)} / ${nf(d.team.total)}`, hint: d.team.byRole.slice(0, 2).map(r => `${r.count} ${r.roleName}`).join(' · ') || 'Team members', icon: 'team'},
                      {id: 'active', label: 'Active tasks', value: nf(d.tasks.open + d.tasks.inProgress), hint: `${nf(d.tasks.inProgress)} in progress`, icon: 'clipboard'},
                      {id: 'done', label: 'Completed today', value: nf(d.tasks.completedToday), hint: `${nf(d.tasks.needsReview)} waiting for review`, icon: 'check'},
                      {id: 'sla', label: 'SLA at risk', value: nf(d.tasks.slaAtRisk), hint: 'Due within 2 h or overdue', icon: 'clock'},
                    ].map((k, i) => (
                      <Panel key={k.id} className="flex items-start gap-3 p-4">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-orange-soft text-[#ff5a14]">
                          <Icon name={k.icon} size={17} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[0.84rem] text-ink-2">{k.label}</p>
                          <p className="mt-1 text-[1.6rem] leading-tight font-bold">{k.value}</p>
                          <p className={cn('mt-1 text-[0.8rem] font-medium', HINT_TONE[i])}>{k.hint}</p>
                        </div>
                      </Panel>
                    ))}
                  </div>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <Panel className="p-4">
                      <h3 className="text-[1.07rem] font-semibold">Work by area</h3>
                      <ul className="mt-3 space-y-2.5">
                        {d.tasks.byArea.map(a => (
                          <li key={a.area} className="grid grid-cols-[8rem_1fr_6rem] items-center gap-3 text-[0.86rem]">
                            <span>{a.area === 'PICK_PACK' ? 'Pick & pack' : a.area === 'GENERAL' ? 'Free-form' : a.area.charAt(0) + a.area.slice(1).toLowerCase()}</span>
                            <span className="h-2 overflow-hidden rounded-full bg-track">
                              <span className="block h-full rounded-full bg-[#ff6a1f]" style={{width: `${a.donePct ?? 0}%`}} />
                            </span>
                            <span className="text-right text-ink-2">
                              {nf(a.done)} / {nf(a.open + a.done)} · {pctText(a.donePct)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </Panel>
                    <Panel className="p-4">
                      <h3 className="text-[1.07rem] font-semibold">Shifts today</h3>
                      <ul className="mt-3 divide-y divide-line text-[0.86rem]">
                        {d.shifts.map(s => (
                          <li key={s.shiftId} className="flex items-center gap-3 py-2.5">
                            <span className="flex-1 font-semibold">
                              {s.name} <span className="font-normal text-ink-3">{s.start}–{s.end}</span>
                            </span>
                            {s.onNow ? <span className="rounded-md bg-green-soft px-2 py-0.5 text-[0.74rem] font-semibold text-green">On now</span> : null}
                            <span className="text-ink-2">
                              {nf(s.planned)} planned · present {s.present === null ? '—' : nf(s.present)}
                            </span>
                          </li>
                        ))}
                        {!d.shifts.length ? <li className="py-4 text-center text-ink-3">No shifts set up.</li> : null}
                      </ul>
                      <p className="mt-2 text-[0.76rem] text-ink-3">Attendance is not recorded yet, so present shows —.</p>
                    </Panel>
                  </div>
                </div>
              ) : null
            }
          </Block>

          <Panel className="p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[1.07rem] font-semibold">Team workload</h3>
              {canAssign ? (
                <FBtn onClick={() => assign()} className="h-8 rounded-[10px] px-3 text-[0.8rem]">
                  <Plus size={13} /> Assign task
                </FBtn>
              ) : null}
            </div>
            <Block s={workload} h="h-40" className="mt-4">
              {rows =>
                rows ? (
                  <div className="thin-scroll mt-4 overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left">
                      <thead className="bg-table-head text-[0.74rem] font-semibold text-ink-2">
                        <tr>
                          <th className="px-2.5 py-3">Employee</th>
                          <th className="px-2.5 py-3">Role</th>
                          <th className="px-2.5 py-3">Shift</th>
                          <th className="px-2.5 py-3">Completed today</th>
                          <th className="px-2.5 py-3">Open tasks</th>
                          <th className="px-2.5 py-3">Pick / Put-away / Count</th>
                          <th className="px-2.5 py-3">Assign</th>
                        </tr>
                      </thead>
                      <tbody className="text-[0.86rem] [&>tr]:border-b [&>tr]:border-line">
                        {rows.map(w => (
                          <tr key={w.userId}>
                            <td className="px-2.5 py-3.5 font-semibold">{w.name ?? '—'}</td>
                            <td className="px-2.5 py-3.5">{w.roleLabel ?? '—'}</td>
                            <td className="px-2.5 py-3.5">{w.shift?.name ?? '—'}{w.onShift ? ' · on now' : ''}</td>
                            <td className="px-2.5 py-3.5">{nf(w.completedToday)}</td>
                            <td className="px-2.5 py-3.5">{nf(w.openTasks)}</td>
                            <td className="px-2.5 py-3.5">
                              {nf(w.load.pick)} / {nf(w.load.putaway)} / {nf(w.load.count)}
                            </td>
                            <td className="px-2.5 py-3.5">
                              {canAssign ? (
                                <FBtn onClick={() => assign(w.userId)} className="h-8 rounded-lg px-3 text-[0.8rem]">
                                  Assign
                                </FBtn>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))}
                        {!rows.length ? (
                          <tr>
                            <td colSpan={7} className="px-2.5 py-8 text-center text-ink-3">
                              No active team members.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                ) : null
              }
            </Block>
          </Panel>

          <Panel className="flex flex-wrap items-center justify-between gap-3 p-4">
            {prev ? (
              <Link href={prev.href} className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-6 text-[0.92rem] font-semibold shadow-card hover:border-line-strong">
                <ArrowLeft size={15} /> Previous: {prev.label}
              </Link>
            ) : (
              <span />
            )}
            <div className="text-center">
              <p className="text-[0.95rem] font-bold">
                {String(idx + 1).padStart(2, '0')} / {String(pages.length).padStart(2, '0')}
              </p>
              <p className="text-[0.76rem] text-ink-3">W1.05 · Dashboard</p>
            </div>
            {nextPage ? (
              <Link href={nextPage.href} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-6 text-[0.92rem] font-semibold text-white shadow-[0_10px_20px_-10px_#ff5a14] hover:brightness-105">
                Next: {nextPage.label} <ArrowRight size={15} />
              </Link>
            ) : (
              <span />
            )}
          </Panel>

          <AssignTeamTask open={open} onClose={() => setOpen(false)} assigneeId={assignee} onCreated={() => setTick(t => t + 1)} />
        </div>
      )}
    </>
  );
}
