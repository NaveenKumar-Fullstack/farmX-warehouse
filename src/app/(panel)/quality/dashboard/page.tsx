'use client';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {BarRows, DashKpis, DashPanel, ModuleDashboard} from '@/components/dashboard/ModuleDashboard';
import {Block, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {qualityRepository as repo} from '@/repositories/quality.repository';

export default function QualityDashboardPage() {
  const {warehouseId, period} = useDashScope();
  const [tick, setTick] = useState(0);
  const dash = useLoad(sig => repo.dashboard({from: period.from, to: period.to, warehouseId}, {signal: sig}), [warehouseId, period.from, period.to, tick]);
  const holds = useLoad(sig => repo.quarantineKpis(warehouseId, {signal: sig}), [warehouseId, tick]);

  return (
    <ModuleDashboard module="Quality & Compliance" title="Quality & Compliance" subtitle="Samples, holds, expiry and recalls in one place." onRefresh={() => setTick(t => t + 1)}>
      <Block s={dash} h="h-36">
        {d => (
          <DashKpis
            items={[
              {label: 'Under QC', value: nf(d.kpis.underQc), hint: 'Batches being tested', icon: 'flask', tone: 'orange', href: '/quality'},
              {label: 'Approved', value: nf(d.kpis.approved), hint: 'In the selected period', icon: 'badge', tone: 'green', href: '/quality'},
              {label: 'Units in quarantine', value: nf(d.kpis.quarantineUnits), hint: 'Blocked from sale', icon: 'lock', tone: 'amber', href: '/quality/quarantine'},
              {label: 'Documents complete', value: pctText(d.kpis.docsCompletePct), hint: 'COA and licences', icon: 'receipt', tone: 'blue', href: '/quality/registers'},
              {label: 'Open incidents', value: nf(d.kpis.openIncidents), hint: 'Waiting for investigation', icon: 'warning', tone: 'red', href: '/quality/exceptions'},
              {label: 'Recalls this year', value: nf(d.kpis.recallsYtd), hint: 'Batch recalls started', icon: 'alert', tone: 'red', href: '/quality/recall'},
            ]}
          />
        )}
      </Block>
      <div className="grid gap-5 lg:grid-cols-3">
        <DashPanel title="Testing pipeline" href="/quality">
          <Block s={dash}>
            {d => (
              <BarRows
                empty="No samples in progress."
                rows={[
                  {label: 'Received', value: d.workflow.received, href: '/quality'},
                  {label: 'Sampling', value: d.workflow.sampling, href: '/quality'},
                  {label: 'Testing', value: d.workflow.testing, href: '/quality'},
                  {label: 'Review', value: d.workflow.review, href: '/quality'},
                ]}
              />
            )}
          </Block>
        </DashPanel>
        <DashPanel title="Near expiry" note="(units)" href="/quality/quarantine">
          <Block s={holds}>
            {h => (
              <BarRows
                empty="Nothing expires in the next 90 days."
                rows={[
                  {label: 'Expired', value: h.expired.units, href: '/quality/quarantine'},
                  {label: '0–30 days', value: h.nearExpiry['0-30'], href: '/quality/quarantine'},
                  {label: '31–60 days', value: h.nearExpiry['31-60'], href: '/quality/quarantine'},
                  {label: '61–90 days', value: h.nearExpiry['61-90'], href: '/quality/quarantine'},
                ]}
              />
            )}
          </Block>
        </DashPanel>
        <DashPanel title="Waiting for a decision">
          <Block s={holds}>
            {h => (
              <BarRows
                empty="Nothing is waiting."
                rows={[
                  {label: 'Open holds', value: h.holds.open, href: '/quality/quarantine'},
                  {label: 'Investigations', value: h.investigationsOpen, href: '/quality/exceptions'},
                  {label: 'To release', value: h.releasePending, href: '/quality/quarantine'},
                  {label: 'Return to vendor', value: h.rtvPending, href: '/returns/vendor'},
                  {label: 'Disposal', value: h.disposalPending, href: '/quality/quarantine'},
                ]}
              />
            )}
          </Block>
        </DashPanel>
      </div>
    </ModuleDashboard>
  );
}
