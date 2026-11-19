'use client';
import {ArrowDown, ArrowRight, BadgeCheck, Check, CheckCircle2, Clock3, Download, Gauge, Network, ScanLine, Target, TrendingUp, TriangleAlert} from 'lucide-react';
import {LineArea, MiniBars, Ring} from '@/components/charts';
import {DashHero, DashTabs, HeroBadge} from '@/components/dashboard/Hero';
import {Card, CardHeader, ErrorState, PageSkeleton, Progress, Table, Td, Th, TONE_HEX, TONE_TEXT} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';

const KPI_ICON = [Gauge, Clock3, ScanLine, Download];
const ROW_ICON: Record<string, typeof Target> = {target: Target, clock: Clock3, scan: ScanLine, download: Download};

export default function SlaPage() {
  const res = useResource(warehouseRepository.sla);
  const d = res.data;
  return (
    <>
      <DashHero badge={<HeroBadge>Inventory intelligence</HeroBadge>} title="SLA & Performance Dashboard" onRefresh={res.retry} />
      <DashTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {d.kpis.map((k, i) => {
              const I = KPI_ICON[i]!;
              return (
                <Card key={k.title} pad={false} className="overflow-hidden">
                  <div className="card-pad">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">{k.group}</p>
                        <p className="mt-1 flex items-center gap-1.5 text-[1.05rem] font-medium">
                          <span className="size-2.5 rounded-full" style={{background: TONE_HEX[k.tone]}} />
                          {k.title}
                        </p>
                      </div>
                      <span className="grid size-9 place-items-center rounded-lg bg-muted text-ink-2">
                        <I size={17} />
                      </span>
                    </div>
                    <div className="mt-4 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-[2rem] leading-none font-bold">
                          {k.value}
                          <span className="ml-1 text-[1rem] font-medium text-ink-2">{k.unit}</span>
                        </p>
                        <p className={cn('mt-2 flex items-center gap-1 text-[0.78rem]', i === 0 ? 'text-blue' : i === 2 ? 'text-green' : 'text-blue')}>
                          {i === 0 ? <TrendingUp size={13} /> : i === 2 ? <BadgeCheck size={13} /> : <ArrowDown size={13} />} {k.delta}
                        </p>
                      </div>
                      {k.viz === 'ring' ? (
                        <Ring pct={k.pct ?? 0} size={58} stroke={5} tone="green">
                          <foreignObject x="17" y="17" width="24" height="24">
                            <Check size={24} className="text-green" />
                          </foreignObject>
                        </Ring>
                      ) : (
                        <MiniBars values={k.bars ?? []} tone={k.tone} />
                      )}
                    </div>
                  </div>
                  <div className="flex justify-between bg-surface-2 px-5 py-2.5 text-[0.78rem]">
                    <span className="text-ink-2">{k.foot[0]}</span>
                    <b className={cn(i === 3 ? 'text-brand-deep dark:text-brand' : 'text-blue')}>{k.foot[1]}</b>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.8fr_1fr]">
            <Card>
              <CardHeader
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    SLA Trend (OTIF %) <span className="rounded-md bg-muted px-2 py-0.5 text-[0.74rem] font-medium text-ink-2">Benchmark: 90.0%</span>
                  </span>
                }
                subtitle="Tracking on-time fulfillment compliance against historical weekly threshold"
                action={
                  <span className="hidden gap-4 text-[0.76rem] font-medium sm:flex">
                    <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-green" />Actual OTIF</span>
                    <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-red" />Min Threshold (90%)</span>
                  </span>
                }
              />
              <LineArea data={d.trend} yTicks={[90, 92, 94, 96, 98, 100]} format={v => `${v}%`} threshold={90} highlightLast height={260} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2 px-4 py-2.5 text-[0.84rem]">
                <span className="flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-green" /> Weekly compliance strictly sustained above minimum 90% floor.
                </span>
                <button onClick={() => toast.info('Detailed logs', 'Opens once the SLA API is connected.')} className="inline-flex items-center gap-1 font-semibold text-blue hover:underline">
                  Detailed Logs <ArrowRight size={14} />
                </button>
              </div>
            </Card>
            <Card className="flex flex-col">
              <CardHeader title="SLA Breaches" subtitle="Incidents requiring route or station review" action={<span className="grid size-9 place-items-center rounded-lg bg-red-soft text-red"><TriangleAlert size={18} /></span>} />
              <p className="flex items-end gap-2">
                <span className="text-[3rem] leading-none font-extrabold text-red">{d.breaches.count}</span>
                <span className="pb-1 text-[0.8rem] text-ink-2">
                  <b className="text-red">▲ {d.breaches.delta}</b>
                  <br />
                  vs prev. 7 days
                </span>
              </p>
              <div className="mt-6 space-y-4">
                {d.breaches.rows.map(r => (
                  <div key={r.label}>
                    <div className="flex justify-between text-[0.82rem]">
                      <b>{r.label}</b>
                      <span className="text-ink-2">{r.value}</span>
                    </div>
                    <Progress value={r.pct} color={TONE_HEX[r.tone]} className="mt-1.5 h-1.5" />
                  </div>
                ))}
              </div>
              <button onClick={() => toast.success('Triage queue opened', `${d.breaches.count} breaches assigned to station leads.`)} className="mt-auto flex h-11 w-full items-center justify-center rounded-xl bg-blue-soft pt-0 text-[0.9rem] font-semibold transition hover:brightness-95 xl:mt-6">
                Triage Open SLA Breaches ›
              </button>
            </Card>
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.8fr_1fr]">
            <Card pad={false} className="overflow-hidden">
              <div className="flex items-start gap-3 card-pad">
                <div className="flex-1">
                  <h3 className="text-[1.15rem] font-semibold">Key Performance Metrics</h3>
                  <p className="text-[0.86rem] text-ink-3">Target SLA tolerances vs live operational actuals</p>
                </div>
                <span className="rounded-lg bg-muted px-2.5 py-1 text-[0.76rem] text-ink-2">Updated 4 mins ago</span>
              </div>
              <Table
                head={
                  <tr>
                    <Th>Metric</Th>
                    <Th className="text-center">Target SLA</Th>
                    <Th className="text-center">Actual measured</Th>
                    <Th className="text-center">Variance</Th>
                    <Th className="text-center">Status</Th>
                  </tr>
                }>
                {d.table.map(r => {
                  const I = ROW_ICON[r.icon] ?? Target;
                  return (
                    <tr key={r.metric} className="hover:bg-surface-2">
                      <Td>
                        <div className="flex items-start gap-3">
                          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand-deep">
                            <I size={16} />
                          </span>
                          <span>
                            <span className="block font-semibold">{r.metric}</span>
                            <span className="text-[0.8rem] text-ink-3">{r.desc}</span>
                          </span>
                        </div>
                      </Td>
                      <Td className="text-center text-ink-2">{r.target}</Td>
                      <Td className="text-center font-bold">{r.actual}</Td>
                      <Td className="text-center font-semibold text-green">{r.variance}</Td>
                      <Td className="text-center">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-green-soft px-2.5 py-1 text-[0.8rem] font-semibold text-green">
                          <Check size={14} /> Met
                        </span>
                      </Td>
                    </tr>
                  );
                })}
              </Table>
              <div className="flex flex-wrap justify-between gap-2 bg-surface-2 px-5 py-3 text-[0.8rem]">
                <span className="text-ink-2">Audited per ISO-9001 WMS Standards</span>
                <span className="font-semibold text-green">● 100% Core Metrics In Compliance</span>
              </div>
            </Card>
            <Card className="flex flex-col">
              <CardHeader title="Hub Efficiency Matrix" subtitle="Readiness across main fulfillment nodes" action={<Network size={18} className="text-ink-3" />} />
              <div className="space-y-3">
                {d.hubs.map(h => (
                  <div key={h.name} className="rounded-xl bg-surface-2 p-3.5">
                    <div className="flex justify-between text-[0.86rem]">
                      <b>{h.name}</b>
                      <b className={TONE_TEXT[h.tone]}>{h.otif}% OTIF</b>
                    </div>
                    <div className="mt-1 flex justify-between text-[0.78rem] text-ink-2">
                      <span>Cycle: {h.cycle}</span>
                      <span>Active Orders: {h.orders}</span>
                    </div>
                    <Progress value={h.otif} color={h.tone === 'green' ? 'var(--green)' : 'var(--brand-deep)'} className="mt-2.5 h-1.5" />
                  </div>
                ))}
              </div>
              <div className="mt-auto flex items-end justify-between gap-3 pt-6 text-[0.8rem]">
                <span className="text-ink-2">
                  Primary SLA Threshold:
                  <br />
                  95.0%
                </span>
                <button onClick={() => toast.success('Hub loads rebalanced', 'Cold Vault - Kakinada orders shifted to Mother WH.')} className="font-semibold text-blue hover:underline">
                  Reallocate Hub Loads
                </button>
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
