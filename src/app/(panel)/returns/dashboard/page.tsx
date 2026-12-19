'use client';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {BarRows, DashKpis, DashPanel, ModuleDashboard} from '@/components/dashboard/ModuleDashboard';
import {Block, DeltaText, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {humanize, paise} from '@/components/returns/ReturnsFlow';
import {returnsRepository as repo} from '@/repositories/returns.repository';

export default function ReturnsDashboardPage() {
  const {warehouseId, period} = useDashScope();
  const [tick, setTick] = useState(0);
  const range = {warehouseId, from: period.from, to: period.to};
  const deps = [warehouseId, period.from, period.to, tick];
  const kpis = useLoad(sig => repo.kpis(range, {signal: sig}), deps);
  const stats = useLoad(sig => repo.analytics(range, {signal: sig}), deps);

  return (
    <ModuleDashboard module="Returns & Reverse Logistics" title="Returns & Reverse Logistics" subtitle="From the return request to refund or vendor return." onRefresh={() => setTick(t => t + 1)}>
      <Block s={kpis} h="h-36">
        {k => (
          <DashKpis
            items={[
              {label: 'Returns', value: nf(k.total), hint: <DeltaText pct={k.delta.changePct.total} vs="previous period" />, icon: 'history', tone: 'orange', href: '/returns'},
              {label: 'In transit', value: nf(k.inTransit), hint: 'On the way back', icon: 'truck', tone: 'blue', href: '/returns/pickup'},
              {label: 'In process', value: nf(k.inProcess), hint: 'Receiving, QC or decision', icon: 'clipboard', tone: 'amber', href: '/returns/qc'},
              {label: 'Closed', value: nf(k.closed), hint: `${nf(k.rejected)} rejected`, icon: 'check', tone: 'green', href: '/returns'},
            ]}
          />
        )}
      </Block>
      <div className="grid gap-5 lg:grid-cols-3">
        <DashPanel title="Return journey" href="/returns">
          <Block s={stats}>{a => <BarRows empty="No returns in this period." rows={a.flow.map(f => ({label: humanize(f.stage), value: f.count, href: '/returns'}))} />}</Block>
        </DashPanel>
        <DashPanel title="Why goods come back">
          <Block s={stats}>{a => <BarRows empty="No return reasons yet." rows={a.reasons.slice(0, 6).map(r => ({label: humanize(r.reason), value: r.count}))} />}</Block>
        </DashPanel>
        <DashPanel title="Key figures">
          <Block s={stats}>
            {a => (
              <dl className="divide-y divide-line text-[0.95rem]">
                {[
                  ['Average cycle', a.insights.avgCycleDays === null ? '—' : `${nf(a.insights.avgCycleDays, 1)} days`],
                  ['Return rate', pctText(a.insights.returnRatePct)],
                  ['Damaged share', pctText(a.insights.damageRatioPct)],
                  ['Value at risk', paise(a.insights.valueAtRiskPaise)],
                ].map(([l, v]) => (
                  <div key={l} className="flex justify-between py-2.5">
                    <dt className="text-ink-2">{l}</dt>
                    <dd className="font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Block>
        </DashPanel>
      </div>
    </ModuleDashboard>
  );
}
