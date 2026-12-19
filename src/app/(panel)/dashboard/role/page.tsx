'use client';
import Link from 'next/link';
import {ArrowRight, BarChart3, BadgeCheck, ClipboardList, Layers, LayoutList, Navigation, ScanBarcode, ScanLine, Warehouse, Zap} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Ring} from '@/components/charts';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {WorkerAvatar} from '@/components/illustrations';
import {ComingSoon} from '@/components/ui/ApiStates';
import {Card, LinkAction, Table, Td, Th, TONE_SOFT} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {panelLink} from '@/lib/panelLink';
import {commandRepository as C} from '@/repositories/command.repository';
import {useMe, useWarehouseOptions} from '@/store/shell';

const KIND_LABEL: Record<string, string> = {PICK: 'Pick', PUTAWAY: 'Put-away', REPLENISH: 'Replenish', BIN_TRANSFER: 'Bin transfer', COUNT: 'Count'};
const RAIL = ['border-l-brand-deep', 'border-l-amber', 'border-l-green'] as const;
const RAIL_TONE = ['red', 'amber', 'green'] as const;

/** Role-based home for the signed-in user: their profile, today's numbers and open tasks (floor/my-tasks, my-stats). */
export default function RoleHomePage() {
  const {warehouseId} = useDashScope();
  const me = useMe();
  const whName = useWarehouseOptions().find(w => w.id === warehouseId)?.label ?? 'All warehouses';
  const stats = useLoad(sig => C.myStats(warehouseId, {signal: sig}), [warehouseId]);
  const tasks = useLoad(sig => C.myTasks(warehouseId, {signal: sig}), [warehouseId]);
  const u = me?.user;
  const role = u?.jobTitle ?? (u?.roles[0] ? label(u.roles[0]) : 'Warehouse team');

  return (
    <>
      <DashHero
        badge={
          <span className="inline-flex items-center gap-2 text-[0.76rem] font-semibold tracking-[0.12em] text-ink-2 uppercase">
            Active shift profile {u?.shift?.onNow ? <span className="rounded-md bg-green-soft px-1.5 py-0.5 text-[0.7rem] text-green">● ON SHIFT</span> : null}
          </span>
        }
        live={false}
        title="Role-based Home"
      />
      <DashTabs />
      <div className="rise space-y-5">
        <section className="flex flex-col gap-5 rounded-2xl border border-line bg-[linear-gradient(120deg,var(--blue-soft),var(--surface))] card-pad md:flex-row md:items-center">
          <div className="relative shrink-0">
            <WorkerAvatar className="size-20 rounded-2xl" />
            {u?.shift?.onNow ? <span className="absolute -bottom-1 -right-1 size-4 rounded-full border-2 border-surface bg-green" /> : null}
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-orange-soft px-2 py-0.5 text-[0.76rem] font-semibold text-brand-deep">
              <Warehouse size={13} /> {whName}
            </span>
            <h2 className="mt-1.5 text-[1.6rem] font-bold">Welcome{u?.fullName ? `, ${u.fullName}` : ''}</h2>
            <p className="text-[0.9rem] text-ink-2">
              {role}
              {u?.employeeCode ? ` • ${u.employeeCode}` : ''}
              {u?.shift ? ` • ${u.shift.name} (${u.shift.startsAt}–${u.shift.endsAt})` : ''}
            </p>
          </div>
          <Block s={stats} h="h-24">
            {s => (
              <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-card">
                <Ring pct={Math.round(s.completionPct ?? 0)} size={58} stroke={6} tone="orange" label={s.completionPct === null ? '—' : `${Math.round(s.completionPct)}%`} />
                <div>
                  <p className="text-[0.72rem] font-semibold tracking-wider text-ink-3 uppercase">Today’s completion</p>
                  <p className="text-[1.1rem] font-bold">
                    {nf(s.done)} / {nf(s.assigned)} tasks
                  </p>
                  <p className="flex items-center gap-1.5 text-[0.8rem] text-ink-3">
                    Daily target <ComingSoon />
                  </p>
                </div>
              </div>
            )}
          </Block>
        </section>

        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[1.2rem] font-semibold">
            <ClipboardList size={20} className="text-brand" /> My Tasks (Today)
          </h3>
        </div>
        <Block s={stats} h="h-32">
          {s => {
            const kinds = Object.entries(s.byKind).filter(([, v]) => v.assigned > 0);
            return kinds.length ? (
              <div className="grid gap-4 md:grid-cols-3">
                {kinds.map(([k, v], i) => (
                  <div key={k} className={cn('rounded-2xl border border-l-4 border-line bg-surface card-pad shadow-card', RAIL[i % 3])}>
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">{KIND_LABEL[k] ?? label(k)}</p>
                        <p className="mt-2 text-[2rem] leading-none font-bold">{nf(v.assigned - v.done)}</p>
                        <p className="mt-2 text-[0.9rem]">open</p>
                      </div>
                      <span className={cn('grid size-12 place-items-center rounded-xl', TONE_SOFT[RAIL_TONE[i % 3]])}>
                        <Layers size={22} />
                      </span>
                    </div>
                    <div className="mt-4 flex justify-between rounded-xl bg-surface-2 px-3 py-2 text-[0.82rem]">
                      <span className="text-ink-2">Done today</span>
                      <b className="text-green">
                        {nf(v.done)} / {nf(v.assigned)}
                      </b>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-line bg-surface p-6 text-center text-ink-3">No tasks assigned to you today.</p>
            );
          }}
        </Block>

        <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
          <Card pad={false} className="overflow-hidden">
            <div className="flex items-center gap-3 card-pad">
              <h3 className="text-[1.1rem] font-semibold">Open work</h3>
              {tasks.data ? <span className="rounded-md bg-red-soft px-2 py-0.5 text-[0.76rem] font-semibold text-red">{nf(tasks.data.open.length)} queued</span> : null}
              <span className="ml-auto">
                <LinkAction href="/alerts?tab=my">View All</LinkAction>
              </span>
            </div>
            <Block s={tasks} h="h-48">
              {d => (
                <Table
                  head={
                    <tr>
                      <Th>Task</Th>
                      <Th>Type</Th>
                      <Th>Priority</Th>
                      <Th>Due</Th>
                      <Th className="text-center">Action</Th>
                    </tr>
                  }>
                  {d.open.slice(0, 8).map(t => (
                    <tr key={`${t.source}-${t.id}`} className="hover:bg-surface-2">
                      <Td>
                        <p className="font-semibold">{t.taskNo}</p>
                        <p className="text-[0.78rem] text-ink-3">{t.label}</p>
                      </Td>
                      <Td>{KIND_LABEL[t.source] ?? label(t.source)}</Td>
                      <Td>{label(t.priority)}</Td>
                      <Td>{timeText(t.dueAt)}</Td>
                      <Td className="text-center">
                        {t.deepLink ? (
                          <Link href={panelLink(t.deepLink, t.source)} className="font-semibold text-brand-deep hover:underline dark:text-brand">
                            Open
                          </Link>
                        ) : (
                          '—'
                        )}
                      </Td>
                    </tr>
                  ))}
                  {!d.open.length ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-ink-3">
                        Nothing open.
                      </td>
                    </tr>
                  ) : null}
                </Table>
              )}
            </Block>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-soft px-5 py-3 text-[0.82rem]">
              <span className="flex items-center gap-2 text-brand-deep dark:text-brand">
                <BadgeCheck size={15} /> Always confirm the bin and batch barcode before you move stock
              </span>
              {tasks.data ? <span className="text-ink-2">Done today: {nf(tasks.data.doneToday.length)}</span> : null}
            </div>
          </Card>

          <div className="space-y-4">
            <Card className="flex items-center gap-3">
              <Navigation size={17} className="text-brand" />
              <h3 className="flex-1 text-[1.1rem] font-semibold">Optimal Pick Route</h3>
              <ComingSoon />
            </Card>
            <Card className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-muted">
                <ScanBarcode size={20} />
              </span>
              <p className="flex-1 font-semibold">Scanner status</p>
              <ComingSoon />
            </Card>
          </div>
        </div>

        <h3 className="flex items-center gap-2 text-[1.2rem] font-semibold">
          <Zap size={18} className="text-brand" /> Quick Links
        </h3>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {t: 'Scan Label', s: 'Look up a QR or barcode', href: '/qr-label', icon: ScanLine, tone: 'red' as const},
            {t: 'Pick & Pack', s: 'FEFO batch fulfillment flow', href: '/pick-pack', icon: LayoutList, tone: 'blue' as const},
            {t: 'SLA & Performance', s: 'Service levels for this warehouse', href: '/dashboard/sla', icon: BarChart3, tone: 'green' as const},
          ].map(q => (
            <Link key={q.t} href={q.href} className="group flex items-center gap-4 rounded-2xl border border-line bg-surface card-pad shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
              <span className={cn('grid size-12 place-items-center rounded-xl', TONE_SOFT[q.tone])}>
                <q.icon size={22} />
              </span>
              <span className="flex-1">
                <span className="block font-semibold">{q.t}</span>
                <span className="text-[0.82rem] text-ink-3">{q.s}</span>
              </span>
              <ArrowRight size={17} className="text-ink-3 transition group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
