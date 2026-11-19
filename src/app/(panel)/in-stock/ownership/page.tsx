'use client';
import Link from 'next/link';
import {ColorDonut} from '@/components/charts';
import {OutlineBtn, Panel, StatTile, StockHeader, StockTabs, recordHref} from '@/components/stock/StockShell';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {ledgerTotals} from '@/repositories/ledger.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';

export default function OwnershipPage() {
  const res = useResource(warehouseRepository.ledger.all);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const sor = d.records.filter(r => r.ownership === 'Vendor-owned (SOR)');
  const own = d.records.filter(r => r.ownership === 'FarmX-owned');
  const ts = ledgerTotals(sor);
  const to = ledgerTotals(own);
  const byVendor = [...new Set(sor.map(r => r.vendor))].map(v => ({v, ...ledgerTotals(sor.filter(r => r.vendor === v))}));

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Ownership" title="Stock Ownership" subtitle="Who owns the stock on our shelves: FarmX-owned or vendor-owned on sale-or-return (SOR)." action={<OutlineBtn href="/dashboard/ownership">Ownership dashboard</OutlineBtn>} />
      <StockTabs />
      <div className="grid gap-5 lg:grid-cols-[1fr_1.6fr]">
        <Panel title="Ownership mix">
          <div className="flex flex-col items-center gap-4 px-5 pb-5">
            <ColorDonut
              parts={[
                {label: 'FarmX-owned', value: to.onHand, color: '#0f8a5f'},
                {label: 'Vendor-owned (SOR)', value: ts.onHand, color: '#ea6a0c'},
              ]}
              center={fmt(to.onHand + ts.onHand)}
              sub="Packs"
              size={170}
            />
            <div className="grid w-full grid-cols-2 gap-3">
              <StatTile label="FarmX-owned" value={to.onHand} hint={`${own.length} batches`} color="green" />
              <StatTile label="Vendor-owned (SOR)" value={ts.onHand} hint={`${sor.length} batches`} color="orange" />
            </div>
          </div>
        </Panel>
        <Panel title="SOR stock by vendor">
          <div className="thin-scroll overflow-x-auto px-5 pb-5">
            <table className="w-full min-w-[520px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-3 py-3">Vendor</th>
                  <th className="px-3 py-3 text-right">On hand</th>
                  <th className="px-3 py-3 text-right">Available</th>
                  <th className="px-3 py-3 text-right">Blocked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {byVendor.map(v => (
                  <tr key={v.v}>
                    <td className="px-3 py-3 font-semibold">{v.v}</td>
                    <td className="px-3 py-3 text-right">{fmt(v.onHand)}</td>
                    <td className="px-3 py-3 text-right">{fmt(v.available)}</td>
                    <td className="px-3 py-3 text-right text-red">{fmt(v.damaged + v.quarantined + v.qcHold)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <Panel title="Batches by ownership">
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[0.9rem]">
            <thead className="bg-surface-2 text-[0.86rem] font-semibold">
              <tr>
                <th className="px-3 py-3 pl-5">Product / batch</th>
                <th className="px-3 py-3">Warehouse</th>
                <th className="px-3 py-3">Owner</th>
                <th className="px-3 py-3">Vendor</th>
                <th className="px-3 py-3 pr-5 text-right">On hand</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {d.records.map(r => (
                <tr key={r.id}>
                  <td className="px-3 py-3 pl-5">
                    <Link href={recordHref(r.id)} className="font-semibold hover:text-brand">
                      {r.product}
                    </Link>
                    <span className="block text-[0.8rem] text-ink-3">{r.batch}</span>
                  </td>
                  <td className="px-3 py-3">{r.warehouse}</td>
                  <td className="px-3 py-3">
                    <span className={cn('rounded-md px-2 py-0.5 text-[0.78rem] font-semibold', r.ownership === 'FarmX-owned' ? 'bg-green-soft text-green' : 'bg-orange-soft text-[#c2410c] dark:text-orange')}>{r.ownership}</span>
                  </td>
                  <td className="px-3 py-3">{r.vendor}</td>
                  <td className="px-3 py-3 pr-5 text-right font-semibold">{fmt(r.onHand)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
