'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useMemo, useState} from 'react';
import {ArrowLeft, ArrowRight, Plus, Warehouse} from 'lucide-react';
import {AssignTeamTask} from '@/components/dashboard/AssignTeamTask';
import {DashHero} from '@/components/dashboard/Hero';
import {FBtn, Panel} from '@/components/dashboard/DashKit';
import {Icon} from '@/components/ui/Icon';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import {SIDEBAR} from '@/constants/nav';
import {cn, useHydrated, useResource} from '@/lib/hooks';
import {commandRepository} from '@/repositories/command.repository';
import {useScope} from '@/store';

const HINT_TONE = ['text-[#0f9d63]', 'text-[#0f9d63]', 'text-[#e8590c]', 'text-[#e8590c]'];

export default function TeamDashboardPage() {
  const res = useResource(commandRepository.team);
  const pathname = usePathname();
  const hydrated = useHydrated();
  const warehouse = useScope(s => s.warehouse);
  const [assignee, setAssignee] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
  const d = res.data;
  const setup = useMemo(() => (d ? {lines: d.lines, docs: d.docs, draft: d.draft} : null), [d]);

  // Dashboard pages in sidebar order: this page sits between Alerts and Stock Ownership.
  const pages = SIDEBAR[0]!.children ?? [];
  const idx = pages.findIndex(p => p.href === pathname);
  const prev = pages[idx - 1];
  const nextPage = pages[idx + 1];
  const node = hydrated && warehouse !== 'all' ? MOCK_WAREHOUSES.find(w => w.id === warehouse)?.short : 'Mother WH – Eluru';

  const assign = (who?: string) => {
    setAssignee(who);
    setOpen(true);
  };

  return (
    <>
      <DashHero
        title="My Team & Daily Tasks"
        subtitle="Role-based work queue, team workload and attendance. No duplicate task management."
        onRefresh={res.retry}
        badge={
          <span className="inline-flex items-center gap-1.5 text-[0.86rem] font-bold text-[#ff5a14]">
            <Warehouse size={15} className="text-green" /> FarmX Warehouse · Dashboard
          </span>
        }>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-lg bg-muted px-3 py-1.5 text-[0.86rem] font-semibold text-ink-2">{node}</span>
          <span className="rounded-lg bg-orange-soft px-3 py-1.5 text-[0.86rem] font-semibold text-[#ff5a14]">Today</span>
          <FBtn variant="orange" onClick={() => assign()} className="h-9 text-[0.92rem]">
            <Plus size={15} /> Assign Team Task
          </FBtn>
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

      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d || !setup ? <PageSkeleton /> : (
        <div className="rise space-y-5">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {d.kpis.map((k, i) => (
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

          <Panel className="p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[1.07rem] font-semibold">Team workload</h3>
              <FBtn onClick={() => assign()} className="h-8 rounded-[10px] px-3 text-[0.8rem]">
                <Plus size={13} /> Assign task
              </FBtn>
            </div>
            <div className="thin-scroll mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left">
                <thead className="bg-table-head text-[0.74rem] font-semibold text-ink-2">
                  <tr>
                    <th className="px-2.5 py-3">Employee</th>
                    <th className="px-2.5 py-3">Role</th>
                    <th className="px-2.5 py-3">Assigned</th>
                    <th className="px-2.5 py-3">Completed</th>
                    <th className="px-2.5 py-3">Pending</th>
                    <th className="px-2.5 py-3">Open</th>
                  </tr>
                </thead>
                <tbody className="text-[0.86rem] [&>tr]:border-b [&>tr]:border-line">
                  {d.workload.map(w => (
                    <tr key={w.employee}>
                      <td className="px-2.5 py-3.5">{w.employee}</td>
                      <td className="px-2.5 py-3.5">{w.role}</td>
                      <td className="px-2.5 py-3.5">{w.assigned}</td>
                      <td className="px-2.5 py-3.5">{w.completed}</td>
                      <td className="px-2.5 py-3.5">{w.assigned - w.completed}</td>
                      <td className="px-2.5 py-3.5">
                        <FBtn onClick={() => assign(w.employee)} className="h-8 rounded-lg px-3 text-[0.8rem]">
                          Tasks
                        </FBtn>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
          <p className="flex flex-wrap justify-between gap-2 text-[0.72rem] text-ink-3">
            <span>FarmX Warehouse · UX prototype / fictional sample data</span>
            <span>Vendor ASN · ERP prepaid · auto FEFO · Super Admin stock adjustments</span>
          </p>

          <AssignTeamTask open={open} onClose={() => setOpen(false)} setup={setup} assignee={assignee} />
        </div>
      )}
    </>
  );
}
