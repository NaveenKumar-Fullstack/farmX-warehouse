'use client';
import Link from 'next/link';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {DashKpis, DashPanel, ModuleDashboard} from '@/components/dashboard/ModuleDashboard';
import {Block, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {humanize} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import {setupFlowRepository as repo} from '@/repositories/setup-flow.repository';
import {useWarehouses} from '@/store/shell';

const STATE: Record<string, string> = {CONNECTED: 'bg-green-soft text-green', DEGRADED: 'bg-amber-soft text-amber'};

export default function SetupDashboardPage() {
  const {warehouseId} = useDashScope();
  const [tick, setTick] = useState(0);
  const links = useLoad(sig => repo.integrations(warehouseId, {signal: sig}), [warehouseId, tick]);
  const sync = useLoad(sig => repo.sync({signal: sig}), [tick]);
  const warehouses = useWarehouses();

  return (
    <ModuleDashboard module="Warehouse Setup" title="Warehouse Setup" subtitle="Storage, masters, devices, people and system health." onRefresh={() => setTick(t => t + 1)}>
      <Block s={sync} h="h-36">
        {s => (
          <DashKpis
            items={[
              {label: 'My warehouses', value: nf(warehouses.length), hint: 'You can open', icon: 'gridFill', tone: 'orange', href: '/setup'},
              {label: 'Data sync', value: s.healthy ? 'Healthy' : 'Delayed', hint: `Checked ${timeText(s.asOf)}`, icon: 'refresh', tone: s.healthy ? 'green' : 'red', href: '/setup/system'},
              {label: 'Updates waiting', value: nf(s.eventsPending), hint: 'To reach other services', icon: 'clock', tone: s.eventsPending ? 'amber' : 'green', href: '/setup/system'},
              {label: 'Integrations', value: links.data ? `${nf(links.data.filter(x => x.state === 'CONNECTED').length)} / ${nf(links.data.length)}` : '—', hint: 'Connected', icon: 'layers', tone: 'blue', href: '/setup/integrations'},
            ]}
          />
        )}
      </Block>
      <DashPanel title="Integrations" href="/setup/integrations">
        <Block s={links}>
          {rows => (
            <ul className="grid gap-x-8 sm:grid-cols-2">
              {rows.map(r => (
                <li key={r.key} className="border-b border-line">
                  <Link href="/setup/integrations" className="flex min-h-12 items-center gap-3 py-2 hover:text-brand">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.98rem] font-medium">{r.label}</span>
                      <span className="block truncate text-[0.85rem] text-ink-3">{r.purpose}</span>
                    </span>
                    <span className={cn('rounded-full px-2.5 py-1 text-[0.8rem] font-semibold', STATE[r.state] ?? 'bg-muted text-ink-2')}>{humanize(r.state)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Block>
      </DashPanel>
    </ModuleDashboard>
  );
}
