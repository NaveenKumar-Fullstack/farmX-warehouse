'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {OutlineBtn, Panel, StatTile, StockHeader, StockTabs, SubTabs} from '@/components/stock/StockShell';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';

type Tab = 'all' | 'low' | 'out';

export default function DepletionAlertsPage() {
  const router = useRouter();
  const res = useResource(warehouseRepository.ledger.all);
  const [tab, setTab] = useState<Tab>('all');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const alerts = d.records.filter(r => r.available < r.minimum).sort((a, b) => a.available - b.available || a.product.localeCompare(b.product));
  const low = alerts.filter(r => r.available > 0);
  const out = alerts.filter(r => r.available <= 0);
  const rows = (tab === 'low' ? low : tab === 'out' ? out : alerts).slice().sort((a, b) => b.available - a.available);
  const suggested = (available: number) => Math.max(d.target - available, 0);
  const totalSuggested = alerts.reduce((t, r) => t + suggested(r.available), 0);
  const minimum = alerts[0]?.minimum ?? 50;

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Stock Depletion Alerts" title="Stock Depletion Alerts" badge="W4.06" subtitle="Identify products running low and plan replenishment." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Low stock" value={low.length} hint={`Below ${minimum} packs`} color="orange" />
        <StatTile label="Out of stock" value={out.length} hint="No sellable stock" color="red" />
        <StatTile label="Suggested restock" value={totalSuggested} hint={`Packs · demo target ${d.target}`} color="green" />
      </div>
      <SubTabs
        tabs={[
          {id: 'all', label: 'All alerts'},
          {id: 'low', label: 'Low stock'},
          {id: 'out', label: 'Out of stock'},
        ]}
        value={tab}
        onChange={setTab}
      />
      <Panel title="SKU depletion alerts" action={<Button href="/in-stock/restock">Monthly restock list</Button>}>
        {rows.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[0.92rem]">
              <thead className="bg-surface-2 text-[0.82rem] font-semibold">
                <tr>
                  <th className="px-3 py-3.5 pl-7">Product / SKU</th>
                  <th className="px-3 py-3.5">Warehouse</th>
                  <th className="px-3 py-3.5">Available</th>
                  <th className="px-3 py-3.5">Minimum</th>
                  <th className="w-44 px-3 py-3.5">Stock level</th>
                  <th className="px-3 py-3.5">Suggested qty</th>
                  <th className="px-3 py-3.5 pr-7">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(r => {
                  const plan = d.requests.find(q => q.status !== 'Rejected' && q.lines.some(l => l.recordId === r.id));
                  return (
                    <tr key={r.id}>
                      <td className="px-3 py-4 pl-7">
                        <Link href={`/in-stock/product/${encodeURIComponent(r.sku)}`} className="font-medium hover:text-brand">
                          {r.product}
                        </Link>
                        <span className="block text-[0.8rem] text-ink-3">{r.sku}</span>
                      </td>
                      <td className="px-3 py-4 text-ink-2">{r.warehouse}</td>
                      <td className="px-3 py-4">{fmt(r.available)}</td>
                      <td className="px-3 py-4">{fmt(r.minimum)}</td>
                      <td className="px-3 py-4">
                        <div className="h-1.5 rounded-full bg-muted" role="progressbar" aria-valuenow={r.available} aria-valuemax={r.minimum}>
                          <div className="h-full rounded-full bg-brand" style={{width: `${Math.min((r.available / r.minimum) * 100, 100)}%`}} />
                        </div>
                      </td>
                      <td className="px-3 py-4">{fmt(suggested(r.available))}</td>
                      <td className="px-3 py-4 pr-7">
                        {plan ? (
                          <Link href="/in-stock/restock" className="text-[0.84rem] font-semibold text-green hover:underline">
                            {plan.id} · {plan.status}
                          </Link>
                        ) : (
                          <Button size="sm" onClick={() => router.push(`/in-stock/restock/request?records=${r.id}`)}>
                            Restock
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No alerts in this view" body="Every warehouse is above its minimum here." />
        )}
      </Panel>
    </div>
  );
}
