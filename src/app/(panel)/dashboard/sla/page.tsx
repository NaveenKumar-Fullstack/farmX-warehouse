'use client';
import {useState} from 'react';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {Chip, FLink, IconStat, Panel} from '@/components/dashboard/DashKit';
import {Dropdown} from '@/components/ui/Dropdown';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {STOCK_STATUS_TONE} from '@/mocks/command.mock';
import {commandRepository} from '@/repositories/command.repository';

const PERIODS = [
  {id: '7d', label: 'Last 7 Days'},
  {id: '30d', label: 'Last 30 Days'},
  {id: '90d', label: 'Last 90 Days'},
] as const;
type Period = (typeof PERIODS)[number]['id'];

export default function SlaPage() {
  const res = useResource(commandRepository.sla);
  const [period, setPeriod] = useState<Period>('30d');
  const [sku, setSku] = useState('lasota');
  const d = res.data;
  const bars = d ? d.perf[period].flatMap(p => [{v: p.a, kind: 'a' as const}, {v: p.b, kind: 'b' as const}]) : [];

  return (
    <>
      <DashHero title="SLA & Performance" subtitle="Monitor inbound, warehouse/C&F performance and logistics service levels." onRefresh={res.retry} />
      <DashTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {d.kpis.map(k => (
              <IconStat key={k.id} label={k.label} value={k.value} hint={k.hint} icon={k.icon} color={k.color} />
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-[1fr_1.03fr]">
            <Panel className="p-3.5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[1.1rem] font-semibold tracking-tight">Warehouse / C&amp;F / Logistics Performance</h3>
                <Dropdown value={period} onChange={setPeriod} options={PERIODS} ariaLabel="Performance period" align="right" className="h-[38px] rounded-[10px] px-3 text-[0.95rem] font-normal" />
              </div>
              <div className="mt-6 flex h-[230px] items-end justify-between gap-1.5" role="img" aria-label="Warehouse and logistics performance bars">
                {bars.map((b, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-2">
                    <span className="w-full max-w-[26px] rounded-[6px]" style={{height: `${b.v * 2}px`, background: b.kind === 'a' ? 'linear-gradient(180deg,#ff6a1f,#ffa564)' : 'linear-gradient(180deg,#6cc79e,#a6dcc2)'}} />
                    <span className="text-[0.62rem] text-ink-3">{i + 1}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[0.8rem] text-ink-3">Warehouse performance · C&amp;F throughput · Delivery SLA · Logistics performance</p>
            </Panel>

            <Panel className="p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[1.1rem] font-semibold tracking-tight">SKU-Specific Forecast &amp; Movement</h3>
                <Dropdown value={sku} onChange={setSku} options={d.skus} ariaLabel="SKU" align="right" className="h-[38px] rounded-[10px] px-3 text-[0.88rem] font-normal" />
              </div>
              <ul className="mt-3">
                {(d.forecast[sku] ?? []).map(f => (
                  <li key={f.label} className="flex items-center justify-between border-b border-line py-3.5 text-[1.03rem] last:border-0">
                    <span>{f.label === 'Low Stock' ? 'Low stock' : f.label}</span>
                    <Chip tone={f.label === 'Moderate' ? 'grey' : STOCK_STATUS_TONE[f.label]} className="rounded-full text-[0.76rem]">
                      {f.count} SKUs
                    </Chip>
                  </li>
                ))}
              </ul>
              <FLink href="/dashboard/stock" variant="orange" className="mt-3 h-[38px] rounded-[10px] text-[0.88rem]">
                Open Actual Item Lists
              </FLink>
            </Panel>
          </div>

          <Panel className="p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[1.07rem] font-semibold">Warehouse, C&amp;F &amp; logistics comparison</h3>
              <FLink href="/reports" className="h-8 rounded-[10px] px-3 text-[0.8rem]">
                Reports
              </FLink>
            </div>
            <div className="thin-scroll mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-table-head text-[0.72rem] font-semibold text-ink-2">
                  <tr>
                    <th className="px-2.5 py-3">Location</th>
                    <th className="px-2.5 py-3">On-time</th>
                    <th className="px-2.5 py-3">Pick accuracy</th>
                    <th className="px-2.5 py-3">Cold-chain pass</th>
                    <th className="px-2.5 py-3">SLA review</th>
                  </tr>
                </thead>
                <tbody className="text-[0.8rem] text-ink-2 [&>tr]:border-b [&>tr]:border-line">
                  {d.compare.map(c => (
                    <tr key={c.location}>
                      <td className="px-2.5 py-3.5">{c.location}</td>
                      <td className="px-2.5 py-3.5">{c.ontime}</td>
                      <td className="px-2.5 py-3.5">{c.accuracy}</td>
                      <td className="px-2.5 py-3.5">{c.cold}</td>
                      <td className="px-2.5 py-3.5">
                        <Chip tone="blue" className="text-[0.74rem]">
                          {c.review}
                        </Chip>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
