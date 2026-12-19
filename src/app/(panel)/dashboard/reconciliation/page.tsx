'use client';
import Link from 'next/link';
import {useState} from 'react';
import {Box} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, PickWarehouse, label, money, nf, pctText} from '@/components/dashboard/useDash';
import {Dropdown, useClickAway} from '@/components/ui/Dropdown';
import {DAY_LABEL, dayDates, dayOptions, type DayId} from '@/lib/dateRange';
import {cn} from '@/lib/hooks';
import {panelLink} from '@/lib/panelLink';
import {dashboardRepository as R} from '@/repositories/dashboard.repository';
import {useScope} from '@/store';
import {useWarehouseOptions} from '@/store/shell';

const SHORTCUTS = [
  {label: 'Stock dashboard', href: '/dashboard/stock'},
  {label: 'Order summary', href: '/dashboard/orders'},
  {label: 'Role home', href: '/dashboard/role'},
  {label: 'Alerts', href: '/alerts'},
] as const;

/** Figma "01 · Warehouse Command Center": physical vs accounting stock, reconciled at day end. */
export default function ReconciliationPage() {
  const {warehouse, setWarehouse} = useScope();
  const whOptions = useWarehouseOptions().filter(w => w.id !== 'all');
  const warehouseId = warehouse === 'all' ? undefined : warehouse;
  const [day, setDay] = useState<DayId>('today');
  const period = dayDates(day);
  const [switching, setSwitching] = useState(false);
  const ref = useClickAway<HTMLDivElement>(switching, () => setSwitching(false));
  const kpis = useLoad(sig => R.accountingKpis({warehouseId}, {signal: sig}), [warehouseId]);
  const recon = useLoad(sig => (warehouseId ? R.reconciliation({warehouseId, date: period.to}, {signal: sig}) : Promise.resolve(null)), [warehouseId, period.to]);
  const movement = useLoad(sig => R.categoryMovement({warehouseId, from: period.from, to: period.to}, {signal: sig}), [warehouseId, period.from, period.to]);
  const velocity = useLoad(sig => R.velocity({warehouseId}, {signal: sig}), [warehouseId]);
  const actions = useLoad(sig => R.actions({warehouseId}, {signal: sig}), [warehouseId]);
  const whName = whOptions.find(w => w.id === warehouseId)?.label ?? 'All warehouses';

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[clamp(1.5rem,2.6vw,2.05rem)] font-semibold tracking-tight text-ink">01 · Warehouse Command Center</h1>
          <p className="mt-1.5 text-[0.95rem] text-ink-2">Physical vs accounting stock · reconcile every warehouse at end of day</p>
        </div>
        <Dropdown value={day} options={dayOptions()} onChange={setDay} align="right" ariaLabel="Day" className="h-9 min-w-36 justify-between rounded-full border-transparent bg-orange-soft px-4 text-[0.82rem] font-semibold text-orange shadow-none" />
      </div>

      <section className="mt-6 rounded-2xl bg-surface p-5 shadow-card">
        <p className="text-[1.05rem] font-semibold">{whName}</p>
        <div className="mt-3.5 flex flex-wrap gap-3">
          {SHORTCUTS.map(s => (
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
                {whOptions.map(w => (
                  <button key={w.id} onClick={() => (setWarehouse(w.id), setSwitching(false))} className={cn('block w-full rounded-xl px-3 py-2 text-left text-[0.86rem] hover:bg-muted', warehouseId === w.id && 'bg-brand-soft font-semibold text-brand')}>
                    {w.label}
                    <span className="block text-[0.74rem] font-normal text-ink-3">{w.hint}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <div className="rise">
        <Block s={kpis} h="h-28" className="mt-6">
          {k => (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {id: 'physical', label: 'Physical stock', value: nf(k.physical), hint: 'Units on hand (bin scans)'},
                {id: 'accounting', label: 'Accounting stock', value: nf(k.accounting), hint: `${nf(k.unposted.pendingGrn)} GRN pending · ${nf(k.unposted.rejected)} rejected`},
                {id: 'variance', label: 'Pending count variance', value: nf(k.pendingCountDelta), hint: 'Counts awaiting approval'},
                {id: 'value', label: 'Stock value', value: money(k.stockValue.amount), hint: `${label(k.stockValue.basis)} basis · traceability ${pctText(k.traceabilityPct)}`},
              ].map((c, i) => (
                <div key={c.id} className={cn('flex gap-4 rounded-2xl bg-surface p-4 shadow-card', i === 0 && 'shadow-[0_8px_24px_-12px_rgba(16,24,40,.25)]')}>
                  {i === 0 ? (
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-surface shadow-[0_4px_14px_-6px_rgba(16,24,40,.3)]">
                      <Box size={22} />
                    </span>
                  ) : null}
                  <div className="min-w-0">
                    <p className="text-[0.82rem] text-ink-3">{c.label}</p>
                    <p className="mt-1.5 text-[1.7rem] leading-tight font-semibold tracking-tight">{c.value}</p>
                    <p className="mt-1.5 text-[0.76rem] text-ink-3">{c.hint}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Block>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <Block s={movement} h="h-56">
            {m => (
              <Panel
                title="Stock movement by category"
                rows={m.items.map(i => ({label: i.name ?? 'Uncategorised', value: `in ${nf(i.inbound)} · out ${nf(i.outbound)}`}))}
                empty="No movement in this period."
                action={{label: 'Open stock dashboard', href: '/dashboard/stock'}}
              />
            )}
          </Block>
          {warehouseId ? (
            <Block s={recon} h="h-56">
              {r =>
                r ? (
                  <Panel
                    title={`End-of-day reconciliation · ${DAY_LABEL[day]}`}
                    rows={[
                      {label: 'Opening', value: nf(r.opening)},
                      {label: 'Inbound / outbound', value: `+${nf(r.inbound)} / −${nf(r.outbound)}`},
                      {label: 'Adjustments', value: nf(r.adjustments)},
                      {label: 'Closing (book)', value: nf(r.closing)},
                      {label: 'Physical vs accounting', value: `${nf(r.physical)} vs ${nf(r.accounting)}`},
                      {label: 'Variance', value: `${nf(r.variance)} · ${r.status === 'NOT_AVAILABLE' ? 'not available' : label(r.status)}`},
                    ]}
                    action={{label: 'Review variance', href: '/in-stock/reconciliation'}}
                  />
                ) : null
              }
            </Block>
          ) : (
            <PickWarehouse what="End-of-day reconciliation" />
          )}
          <Block s={velocity} h="h-56">
            {v => (
              <Panel
                title="Stock velocity"
                rows={[
                  {label: 'Fast moving', value: `${nf(v.fast)} SKUs`},
                  {label: 'Moderate', value: `${nf(v.moderate)} SKUs`},
                  {label: 'Slow moving', value: `${nf(v.slow)} SKUs`},
                  {label: 'Dead stock', value: `${nf(v.dead)} SKUs (no movement ${v.thresholds.deadAfterDays} days)`},
                ]}
              />
            )}
          </Block>
          <Block s={actions} h="h-56">
            {a => <Panel title="Actions requiring attention" rows={a.items.map(x => ({label: x.label, value: nf(x.count), href: panelLink(x.deepLink)}))} action={{label: 'View stock alerts', href: '/alerts'}} />}
          </Block>
        </div>
        <p className="mt-4 text-[0.76rem] text-ink-3">Period {period.from === period.to ? period.from : `${period.from} – ${period.to}`}; reconciliation shows the last day ({period.to}).</p>
      </div>
    </div>
  );
}

function Panel({title, rows, action, empty}: {title: string; rows: {label: string; value: string; href?: string}[]; action?: {label: string; href?: string; onClick?: () => void}; empty?: string}) {
  const btn = 'mt-4 inline-flex h-9 items-center rounded-lg bg-orange-soft px-3 text-[0.84rem] font-semibold text-orange transition hover:brightness-95';
  return (
    <section className="rounded-2xl bg-surface p-4 shadow-card">
      <h2 className="text-[1.3rem] font-semibold tracking-tight">{title}</h2>
      {!rows.length && empty ? <p className="mt-3 text-[0.9rem] text-ink-3">{empty}</p> : null}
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
