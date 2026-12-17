'use client';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {Chip, FLink, IconStat, Panel} from '@/components/dashboard/DashKit';
import {Block, label, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {ComingSoon} from '@/components/ui/ApiStates';
import {Dropdown} from '@/components/ui/Dropdown';
import {addDays, istToday} from '@/lib/dateRange';
import {dashboardRepository as R, type SlaMetric} from '@/repositories/dashboard.repository';
import type {StatusTone} from '@/types';

const PERIODS = [
  {id: '7d', label: 'Last 7 Days', days: 7},
  {id: '30d', label: 'Last 30 Days', days: 30},
  {id: '90d', label: 'Last 90 Days', days: 90},
] as const;
type Period = (typeof PERIODS)[number]['id'];
const STATUS_TONE: Record<SlaMetric['status'], StatusTone> = {MET: 'green', BREACH: 'red', NO_DATA: 'grey'};
const ICON: Record<SlaMetric['key'], string> = {OTIF: 'clipboard', ORDER_CYCLE: 'timer', ON_TIME_DISPATCH: 'truck', DOCK_TO_STOCK: 'check'};
const metricText = (v: number | null, unit: '%' | 'h') => (v === null ? '—' : unit === '%' ? pctText(v) : `${nf(v, 1)} h`);

export default function SlaPage() {
  const {warehouseId} = useDashScope();
  const [period, setPeriod] = useState<Period>('30d');
  const [tick, setTick] = useState(0);
  const days = PERIODS.find(p => p.id === period)!.days;
  const to = istToday();
  const from = addDays(to, -(days - 1));
  const sla = useLoad(sig => R.sla({warehouseId, from, to}, {signal: sig}), [warehouseId, from, to, tick]);
  const breaches = useLoad(sig => R.slaBreaches({warehouseId, from, to}, {signal: sig}), [warehouseId, from, to, tick]);
  const perf = useLoad(sig => R.warehousePerformance({from, to}, {signal: sig}), [from, to, tick]);
  const velocity = useLoad(sig => R.velocity({warehouseId}, {signal: sig}), [warehouseId, tick]);
  const movers = useLoad(sig => R.topMovers({warehouseId, limit: 5}, {signal: sig}), [warehouseId, tick]);

  return (
    <>
      <DashHero title="SLA & Performance" subtitle="Monitor inbound, warehouse/C&F performance and logistics service levels." onRefresh={() => setTick(t => t + 1)} />
      <DashTabs />
      <div className="rise space-y-6">
        <div className="flex justify-end">
          <Dropdown value={period} onChange={setPeriod} options={PERIODS} ariaLabel="Period" align="right" className="h-[38px] rounded-[10px] px-3 text-[0.95rem] font-normal" />
        </div>
        <Block s={sla} h="h-28">
          {d => (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              {d.metrics.map(m => (
                <IconStat key={m.key} label={m.label} value={metricText(m.actual, m.unit)} hint={`Target ${metricText(m.target, m.unit)} · ${m.status === 'NO_DATA' ? 'no data' : label(m.status)}`} icon={ICON[m.key]} color={m.status === 'BREACH' ? 'maroon' : 'ink'} />
              ))}
            </div>
          )}
        </Block>

        <div className="grid gap-5 xl:grid-cols-[1fr_1.03fr]">
          <Panel className="p-3.5">
            <h3 className="text-[1.1rem] font-semibold tracking-tight">Daily trend against target</h3>
            <Block s={sla} h="h-56" className="mt-4">
              {d => (
                <div className="mt-4 space-y-5">
                  {d.metrics.map(m => {
                    const max = Math.max(m.target, ...m.trend.map(t => t.value ?? 0), 1);
                    return (
                      <div key={m.key}>
                        <div className="flex items-center justify-between text-[0.86rem]">
                          <span className="font-semibold">{m.label}</span>
                          <Chip tone={STATUS_TONE[m.status]} className="text-[0.72rem]">
                            {m.status === 'NO_DATA' ? 'No data' : label(m.status)}
                          </Chip>
                        </div>
                        <div className="mt-2 flex h-[54px] items-end gap-[3px]" role="img" aria-label={`${m.label} by day`}>
                          {m.trend.map(t => (
                            <span
                              key={t.day}
                              title={`${t.day}: ${metricText(t.value, m.unit)}`}
                              className="flex-1 rounded-t-[3px]"
                              style={{height: `${t.value === null ? 4 : Math.max(4, (t.value / max) * 54)}px`, background: t.value === null ? 'var(--color-track, #e5e7eb)' : 'linear-gradient(180deg,#ff6a1f,#ffa564)'}}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Block>
          </Panel>

          <Panel className="p-4">
            <h3 className="text-[1.1rem] font-semibold tracking-tight">Breaches in period</h3>
            <Block s={breaches} h="h-40" className="mt-3">
              {d => (
                <ul className="mt-3">
                  {d.items.map(b => (
                    <li key={b.key} className="flex items-center justify-between border-b border-line py-3.5 text-[1.03rem] last:border-0">
                      <span>{b.label}</span>
                      <Chip tone={b.count > 0 ? 'red' : 'green'} className="rounded-full text-[0.76rem]">
                        {nf(b.count)}
                      </Chip>
                    </li>
                  ))}
                </ul>
              )}
            </Block>
            <h3 className="mt-6 text-[1.1rem] font-semibold tracking-tight">Stock movement classes</h3>
            <Block s={velocity} h="h-32" className="mt-3">
              {v => (
                <ul className="mt-3">
                  {[
                    ['Fast moving', v.fast, 'green'],
                    ['Moderate', v.moderate, 'grey'],
                    ['Slow moving', v.slow, 'amber'],
                    ['Dead stock', v.dead, 'red'],
                  ].map(([k, n, tone]) => (
                    <li key={k as string} className="flex items-center justify-between border-b border-line py-3 text-[1.03rem] last:border-0">
                      <span>{k}</span>
                      <Chip tone={tone as StatusTone} className="rounded-full text-[0.76rem]">
                        {nf(n as number)} SKUs
                      </Chip>
                    </li>
                  ))}
                </ul>
              )}
            </Block>
            <p className="mt-3 flex items-center gap-2 text-[0.82rem] text-ink-3">
              SKU demand forecast <ComingSoon />
            </p>
            <FLink href="/dashboard/stock" variant="orange" className="mt-3 h-[38px] rounded-[10px] text-[0.88rem]">
              Open Actual Item Lists
            </FLink>
          </Panel>
        </div>

        <Panel className="p-4">
          <h3 className="text-[1.07rem] font-semibold">Top movers (last {movers.data?.days ?? 30} days)</h3>
          <Block s={movers} h="h-32" className="mt-3">
            {d => (
              <ul className="mt-3 divide-y divide-line text-[0.9rem]">
                {d.items.map(m => (
                  <li key={`${m.variant.id}-${m.warehouseId}`} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{m.variant.name ?? '—'}</span> <span className="text-ink-3">{m.variant.sku ?? ''}</span>
                    </span>
                    <span className="text-ink-2">{nf(m.issued)} issued</span>
                    <span className="w-24 text-right text-ink-2">{nf(m.onHand)} on hand</span>
                  </li>
                ))}
                {!d.items.length ? <li className="py-4 text-center text-ink-3">No movement in this period.</li> : null}
              </ul>
            )}
          </Block>
        </Panel>

        <Panel className="p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[1.07rem] font-semibold">Warehouse, C&amp;F &amp; logistics comparison</h3>
            <FLink href="/reports" className="h-8 rounded-[10px] px-3 text-[0.8rem]">
              Reports
            </FLink>
          </div>
          <Block s={perf} h="h-40" className="mt-4">
            {d => (
              <div className="thin-scroll mt-4 overflow-x-auto">
                <table className="w-full min-w-[860px] text-left">
                  <thead className="bg-table-head text-[0.72rem] font-semibold text-ink-2">
                    <tr>
                      <th className="px-2.5 py-3">Location</th>
                      <th className="px-2.5 py-3">On-time</th>
                      <th className="px-2.5 py-3">OTIF</th>
                      <th className="px-2.5 py-3">Cycle</th>
                      <th className="px-2.5 py-3">Active orders</th>
                      <th className="px-2.5 py-3">Open exceptions</th>
                      <th className="px-2.5 py-3">Pick accuracy</th>
                      <th className="px-2.5 py-3">Cold-chain pass</th>
                    </tr>
                  </thead>
                  <tbody className="text-[0.8rem] text-ink-2 [&>tr]:border-b [&>tr]:border-line">
                    {d.items.map(c => (
                      <tr key={c.warehouseId}>
                        <td className="px-2.5 py-3.5 font-semibold text-ink">{c.name ?? c.code ?? '—'}</td>
                        <td className="px-2.5 py-3.5">{pctText(c.onTimePct)}</td>
                        <td className="px-2.5 py-3.5">{pctText(c.otifPct)}</td>
                        <td className="px-2.5 py-3.5">{c.cycleHours === null ? '—' : `${nf(c.cycleHours, 1)} h`}</td>
                        <td className="px-2.5 py-3.5">{nf(c.activeOrders)}</td>
                        <td className="px-2.5 py-3.5">{nf(c.openExceptions)}</td>
                        <td className="px-2.5 py-3.5">
                          <ComingSoon />
                        </td>
                        <td className="px-2.5 py-3.5">
                          <ComingSoon />
                        </td>
                      </tr>
                    ))}
                    {!d.items.length ? (
                      <tr>
                        <td colSpan={8} className="px-2.5 py-8 text-center text-ink-3">
                          No warehouses in scope.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            )}
          </Block>
        </Panel>
      </div>
    </>
  );
}
