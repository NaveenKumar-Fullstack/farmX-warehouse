'use client';
import Link from 'next/link';
import {useState} from 'react';
import {Box} from 'lucide-react';
import {Dropdown, useClickAway} from '@/components/ui/Dropdown';
import {ErrorState, Skeleton} from '@/components/ui/primitives';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import {cn, useResource} from '@/lib/hooks';
import {MOCK_DAY_OPTIONS, MOCK_RECON_SHORTCUTS, type DayId} from '@/mocks/dashboards.mock';
import {dashboardRepository} from '@/repositories/dashboard.repository';
import {toast, useScope} from '@/store';

/** Figma "01 · Warehouse Command Center": physical vs accounting stock, reconciled at day end. */
export default function ReconciliationPage() {
  const {warehouse, setWarehouse} = useScope();
  const node = warehouse === 'all' ? 'mother' : warehouse;
  const [day, setDay] = useState<DayId>('today');
  const res = useResource(() => dashboardRepository.reconciliation(node, day), [node, day]);
  const [switching, setSwitching] = useState(false);
  const ref = useClickAway<HTMLDivElement>(switching, () => setSwitching(false));
  const [reviewed, setReviewed] = useState(false);
  const d = res.data;

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[clamp(1.5rem,2.6vw,2.05rem)] font-semibold tracking-tight text-ink">01 · Warehouse Command Center</h1>
          <p className="mt-1.5 text-[0.95rem] text-ink-2">Physical vs accounting stock · reconcile every warehouse at end of day</p>
        </div>
        <Dropdown value={day} options={MOCK_DAY_OPTIONS} onChange={setDay} align="right" ariaLabel="Day" className="h-9 min-w-36 justify-between rounded-full border-transparent bg-orange-soft px-4 text-[0.82rem] font-semibold text-orange shadow-none" />
      </div>

      <section className="mt-6 rounded-2xl bg-surface p-5 shadow-card">
        <p className="text-[1.05rem] font-semibold">{d?.warehouse ?? 'Mother warehouse — Eluru'}</p>
        <div className="mt-3.5 flex flex-wrap gap-3">
          {MOCK_RECON_SHORTCUTS.map(s => (
            <Link key={s.label} href={s.href} className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[1.05rem] font-medium text-ink transition hover:border-brand hover:text-brand">
              {s.label}
            </Link>
          ))}
          <div ref={ref} className="relative">
            <button onClick={() => setSwitching(o => !o)} aria-expanded={switching} className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[1.05rem] font-medium text-ink transition hover:border-brand hover:text-brand">
              Switch warehouse
            </button>
            {switching ? (
              <div className="rise absolute right-0 top-full z-30 mt-2 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
                {MOCK_WAREHOUSES.map(w => (
                  <button key={w.id} onClick={() => (setWarehouse(w.id), setSwitching(false), setReviewed(false))} className={cn('block w-full rounded-xl px-3 py-2 text-left text-[0.86rem] hover:bg-muted', node === w.id && 'bg-brand-soft font-semibold text-brand')}>
                    {w.short}
                    <span className="block text-[0.74rem] font-normal text-ink-3">{w.location}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {res.status === 'error' ? (
        <div className="mt-6">
          <ErrorState error={res.error} onRetry={res.retry} />
        </div>
      ) : !d ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map(i => (
            <Skeleton key={i} className="h-28" />
          ))}
          <Skeleton className="h-56 sm:col-span-2" />
          <Skeleton className="h-56 sm:col-span-2" />
        </div>
      ) : (
        <div className="rise">
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {d.kpis.map((k, i) => (
              <div key={k.id} className={cn('flex gap-4 rounded-2xl bg-surface p-4 shadow-card', i === 0 && 'shadow-[0_8px_24px_-12px_rgba(16,24,40,.25)]')}>
                {k.icon ? (
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-surface shadow-[0_4px_14px_-6px_rgba(16,24,40,.3)]">
                    <Box size={22} />
                  </span>
                ) : null}
                <div className="min-w-0">
                  <p className="text-[0.82rem] text-ink-3">{k.label}</p>
                  <p className={cn('mt-1.5 text-[1.7rem] leading-tight font-semibold tracking-tight', k.id === 'variance' && d.variance && !reviewed ? 'text-ink' : '')}>{k.value}</p>
                  <p className="mt-1.5 text-[0.76rem] text-ink-3">{k.id === 'variance' && reviewed ? 'Reviewed — ready for day close' : k.hint}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <Panel title="Stock movement by category" rows={d.movement} action={{label: 'Open category breakdown', href: '/dashboard/ownership'}} />
            <Panel
              title="End-of-day reconciliation"
              rows={d.reconciliation}
              action={{
                label: reviewed ? 'Variance reviewed' : 'Review variance',
                onClick: () => {
                  setReviewed(true);
                  toast.success('Variance sent for review', `${d.reconciliation[2]!.value} · ${d.warehouse}`);
                },
              }}
            />
            <Panel title="Stock velocity" rows={d.velocity} />
            <Panel title="Actions requiring attention" rows={d.actions} action={{label: 'View stock alerts', href: '/alerts'}} />
          </div>
        </div>
      )}
    </div>
  );
}

function Panel({title, rows, action}: {title: string; rows: {label: string; value: string; href?: string}[]; action?: {label: string; href?: string; onClick?: () => void}}) {
  const btn = 'mt-4 inline-flex h-9 items-center rounded-lg bg-orange-soft px-3 text-[0.84rem] font-semibold text-orange transition hover:brightness-95';
  return (
    <section className="rounded-2xl bg-surface p-4 shadow-card">
      <h2 className="text-[1.3rem] font-semibold tracking-tight">{title}</h2>
      <ul className="mt-3 space-y-3">
        {rows.map(r => {
          const inner = (
            <>
              <span className="font-semibold text-ink">{r.label}</span>
              <span className="ml-3 text-ink-3">{r.value}</span>
            </>
          );
          return (
            <li key={r.label}>
              {r.href ? (
                <Link href={r.href} className="block rounded-lg bg-surface-2 px-3 py-2.5 text-[0.9rem] transition hover:bg-muted">
                  {inner}
                </Link>
              ) : (
                <div className="rounded-lg bg-surface-2 px-3 py-2.5 text-[0.9rem]">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
      {action ? (
        action.href ? (
          <Link href={action.href} className={btn}>
            {action.label}
          </Link>
        ) : (
          <button onClick={action.onClick} className={btn}>
            {action.label}
          </button>
        )
      ) : null}
    </section>
  );
}
