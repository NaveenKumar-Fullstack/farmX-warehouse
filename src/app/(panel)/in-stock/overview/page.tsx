'use client';
import Link from 'next/link';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {ColorDonut} from '@/components/charts';
import {Block, DeltaText, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {OutlineBtn, Panel, StatTile, StockHeader, StockTabs, productHref} from '@/components/stock/StockShell';
import {PageNav} from '@/components/stock/PageNav';
import {Button} from '@/components/ui/primitives';
import {stockRepository as S} from '@/repositories/stock.repository';

const SEG_COLOR: Record<string, string> = {AVAILABLE: '#0f8a5f', RESERVED: '#2563eb', QC_HOLD: '#f59e0b', BLOCKED: '#dc2626'};

/** W4.01 Stock Overview: KPIs (stock/overview/kpis), warehouse table, status donut and the depletion alerts. */
export default function StockOverviewPage() {
  const {warehouseId} = useDashScope();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const kpis = useLoad(sig => S.overviewKpis(warehouseId, {signal: sig}), [warehouseId]);
  const whs = useLoad(sig => S.overviewWarehouses({signal: sig}), []);
  const mix = useLoad(sig => S.overviewMix(warehouseId, {signal: sig}), [warehouseId]);
  const alerts = useLoad(sig => S.alerts({type: 'all', warehouseId}, page, limit, {signal: sig}), [warehouseId, page, limit]);
  const k = kpis.data;
  const v = (n: number | undefined) => (kpis.status === 'loading' ? '…' : nf(n));

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Stock Overview" title="Stock Overview" badge="W4.01" subtitle="View stock by warehouse and stock status." action={<Button href="/in-stock/all">View all stock</Button>} />
      <StockTabs />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatTile label="On-hand stock" value={v(k?.onHand)} hint="Total physical packs" href="/in-stock/all" color="green" />
        <StatTile label="Available" value={v(k?.available)} hint="Ready for orders" href="/in-stock/all?status=AVAILABLE" color="green" />
        <StatTile label="Reserved" value={v(k?.reserved)} hint="Reserved, picked, packed" href="/in-stock/reservations" color="blue" />
        <StatTile label="QC hold" value={v(k?.qcHold)} hint="Awaiting release" href="/in-stock/all?status=QC_HOLD" color="orange" />
        <StatTile label="Damaged" value={v(k?.damaged)} hint="Not sellable" href="/in-stock/all?status=DAMAGED" color="red" />
        <StatTile label="Quarantined" value={v(k?.quarantined)} hint="Blocked stock" href="/quality/quarantine" color="red" />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-[0.84rem] text-ink-2">
        <span>
          Days on hand: <b className="text-ink">{nf(k?.daysOnHand)}</b>
        </span>
        <span>
          Near-expiry batches: <b className="text-ink">{nf(k?.nearExpiryBatches)}</b>
        </span>
        <span>
          SOR share: <b className="text-ink">{pctText(k?.sorPct)}</b> · Outright: <b className="text-ink">{pctText(k?.outrightPct)}</b>
        </span>
        <span>
          On hand <DeltaText pct={k?.delta?.onHand?.changePct} />
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.75fr_1fr]">
        <Panel title="Warehouse stock" action={<OutlineBtn href="/in-stock/all">View all stock</OutlineBtn>}>
          <div className="px-5 pb-5">
            <Block s={whs} h="h-48">
              {d => (
                <div className="thin-scroll overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-[0.9rem]">
                    <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                      <tr>
                        {['Warehouse', 'On hand', 'Available', 'Reserved', 'In / out today', 'Share of stock'].map(h => (
                          <th key={h} className="px-3 py-3">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {d.items.map(w => (
                        <tr key={w.warehouse.id}>
                          <td className="px-3 py-3">
                            <Link href={`/in-stock/all?warehouseId=${w.warehouse.id}`} className="font-semibold text-[#0f8a5f] hover:underline dark:text-green">
                              {w.warehouse.name ?? w.warehouse.code}
                            </Link>
                          </td>
                          <td className="px-3 py-3">{nf(w.onHand)}</td>
                          <td className="px-3 py-3">{nf(w.available)}</td>
                          <td className="px-3 py-3">{nf(w.reserved)}</td>
                          <td className="px-3 py-3">
                            +{nf(w.inToday)} / −{nf(w.outToday)}
                          </td>
                          <td className="w-[26%] px-3 py-3">
                            <div className="flex items-center gap-2">
                              <span className="h-2 flex-1 overflow-hidden rounded-full bg-track">
                                <span className="block h-full rounded-full bg-[#0f8a5f]" style={{width: `${Math.min(100, w.sharePct)}%`}} />
                              </span>
                              <span className="w-12 text-right text-[0.84rem]">{pctText(w.sharePct)}</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!d.items.length ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-ink-3">
                            No stock in your warehouses yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                  <p className="mt-3 text-[0.82rem] text-ink-3">
                    Today: inflow {nf(d.meta.totals?.inflow)} · outflow {nf(d.meta.totals?.outflow)} · net {nf(d.meta.totals?.net)}
                  </p>
                </div>
              )}
            </Block>
          </div>
        </Panel>
        <Panel title="Stock status">
          <Block s={mix} h="h-48" className="mx-5 mb-5">
            {m => {
              const parts = m.segments.map(sg => ({label: sg.label, value: sg.qty, color: SEG_COLOR[sg.key] ?? '#94a3b8'}));
              return (
                <>
                  <div className="flex justify-center">
                    <ColorDonut parts={parts} center={nf(m.onHand)} sub="On hand" size={170} thickness={22} />
                  </div>
                  <ul className="mx-5 mt-4 mb-5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-3 text-[0.86rem]">
                    {parts.map(p => (
                      <li key={p.label} className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{background: p.color}} />
                        {p.label} {nf(p.value)}
                      </li>
                    ))}
                  </ul>
                </>
              );
            }}
          </Block>
        </Panel>
      </div>

      <Panel title="Stock alerts and next actions" action={<OutlineBtn href="/in-stock/low-stock">View depletion alerts</OutlineBtn>}>
        <div className="px-5 pb-5">
          <Block s={alerts} h="h-40">
            {d => (
              <>
                <div className="thin-scroll overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-[0.9rem]">
                    <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                      <tr>
                        {['Product', 'Warehouse', 'Available', 'Minimum', 'Suggested', 'Action'].map(h => (
                          <th key={h} className="px-3 py-3">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {d.items.map(a => (
                        <tr key={`${a.product.variantId}${a.warehouse.id}`}>
                          <td className="px-3 py-3">{a.product.name}</td>
                          <td className="px-3 py-3">{a.warehouse.name ?? a.warehouse.code}</td>
                          <td className={a.state === 'OUT' ? 'px-3 py-3 font-semibold text-red' : 'px-3 py-3 font-semibold text-[#ea6a0c]'}>{nf(a.available)}</td>
                          <td className="px-3 py-3">{nf(a.minimum)}</td>
                          <td className="px-3 py-3">{nf(a.suggested)}</td>
                          <td className="px-3 py-3">
                            <Link href={productHref(a.product.variantId)} className="font-semibold text-[#0f8a5f] hover:underline dark:text-green">
                              View product
                            </Link>
                          </td>
                        </tr>
                      ))}
                      {!d.items.length ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-ink-2">
                            Every warehouse is above its minimum stock.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
                <PageNav meta={d.meta} page={page} limit={limit} rows={d.items.length} onPage={setPage} onLimit={setLimit} />
              </>
            )}
          </Block>
        </div>
      </Panel>
    </div>
  );
}
