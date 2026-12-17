'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {Block, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {MovementDetails, MovementTable} from '@/components/stock/Movements';
import {OutlineBtn, Panel, StatTile, StockHeader, StockTabs, SubTabs, recordHref} from '@/components/stock/StockShell';
import {UnitDialog} from '@/components/stock/UnitDialog';
import {PageNav} from '@/components/stock/PageNav';
import {Button} from '@/components/ui/primitives';
import {movementRepository} from '@/repositories/inventory-batch.repository';
import {resolveVariant, stockRepository as S, type UnitRow} from '@/repositories/stock.repository';

type Tab = 'warehouse' | 'batches' | 'availability' | 'moves';
const head = 'bg-surface-2 text-[0.86rem] font-semibold';

/** W4.03 Product Stock Details (route segment = variantId; a SKU resolves through the product search). */
export default function ProductStockPage() {
  const {sku} = useParams<{sku: string}>();
  const raw = decodeURIComponent(sku);
  const v = useLoad(sig => resolveVariant(raw, {signal: sig}), [raw]);
  return (
    <Block s={v} h="h-96">
      {id => (id ? <ProductView variantId={id} /> : <p className="rounded-xl bg-muted px-4 py-10 text-center text-ink-3">No product found for “{raw}”.</p>)}
    </Block>
  );
}

function ProductView({variantId}: {variantId: string}) {
  const {warehouseId} = useDashScope();
  const [tab, setTab] = useState<Tab>('warehouse');
  const [detail, setDetail] = useState<string | null>(null);
  const [unit, setUnit] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [unitPages, setUnitPages] = useState<(string | undefined)[]>([undefined]);
  const head_ = useLoad(sig => S.product(variantId, {signal: sig}), [variantId]);
  const kpis = useLoad(sig => S.productKpis(variantId, warehouseId, {signal: sig}), [variantId, warehouseId]);
  const whs = useLoad(sig => (tab === 'warehouse' ? S.productWarehouses(variantId, {signal: sig}) : Promise.resolve(null)), [variantId, tab]);
  const batches = useLoad(sig => (tab === 'batches' ? S.productBatches(variantId, warehouseId, {signal: sig}) : Promise.resolve(null)), [variantId, warehouseId, tab]);
  const units = useLoad(
    async sig => {
      if (tab !== 'batches') return null;
      const all: UnitRow[] = [];
      let next: string | undefined;
      for (const c of unitPages) {
        const r = await S.productUnits(variantId, {warehouseId}, c, {signal: sig});
        all.push(...r.items);
        next = r.meta.nextCursor ?? undefined;
      }
      return {items: all, next};
    },
    [variantId, warehouseId, tab, unitPages],
  );
  const avail = useLoad(sig => (tab === 'availability' ? S.availability(variantId, warehouseId, {signal: sig}) : Promise.resolve(null)), [variantId, warehouseId, tab]);
  const moves = useLoad(sig => (tab === 'moves' ? movementRepository.forProduct(variantId, warehouseId, page, limit, {signal: sig}) : Promise.resolve(null)), [variantId, warehouseId, tab, page, limit]);
  const t = kpis.data;
  const v = (n: number | undefined) => (kpis.status === 'loading' ? '…' : nf(n));

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Product Stock Details" title="Product Stock Details" badge="W4.03" subtitle="Review stock across warehouses, batches and movements." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <Panel>
        <Block s={head_} h="h-28" className="m-5">
          {h => (
            <>
              <div className="flex flex-wrap items-start gap-3 px-5 pt-5">
                {h.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={h.imageUrl} alt="" className="size-14 rounded-xl border border-line object-cover" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <h2 className="text-[1.2rem] font-semibold">{h.name}</h2>
                  <p className="text-[0.86rem] text-ink-3">
                    {h.variantName} · {h.packLabel}
                    {h.isActive ? '' : ' · inactive'}
                  </p>
                </div>
                <OutlineBtn href={`/in-stock/physical/${variantId}`}>Physical stock</OutlineBtn>
                <OutlineBtn href="/in-stock/all">Back to stock</OutlineBtn>
              </div>
              <dl className="grid grid-cols-2 gap-4 px-5 pt-3 pb-5 text-[0.9rem] sm:grid-cols-4 lg:grid-cols-6">
                {(
                  [
                    ['SKU', h.sku],
                    ['Brand', h.brand.name ?? '—'],
                    ['Category', h.category.name ?? '—'],
                    ['Vendor', h.vendor?.name ?? '—'],
                    ['Storage', h.temperatureClass],
                    ['Shelf life', h.shelfLifeMonths ? `${h.shelfLifeMonths} months` : '—'],
                  ] as const
                ).map(([k, val]) => (
                  <div key={k}>
                    <dt className="text-[0.8rem] text-ink-3">{k}</dt>
                    <dd className="font-semibold">{val}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </Block>
      </Panel>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatTile label="On-hand stock" value={v(t?.onHand)} hint="Total physical packs" color="green" />
        <StatTile label="Available" value={v(t?.available)} hint="Ready for orders" color="green" />
        <StatTile label="Reserved" value={v(t?.reserved)} hint="Reserved, picked, packed" color="blue" />
        <StatTile label="QC hold" value={v(t?.qcHold)} hint="Awaiting release" color="orange" />
        <StatTile label="Damaged" value={v(t?.damaged)} hint="Not sellable" color="red" />
        <StatTile label="Quarantined" value={v(t?.quarantined)} hint="Blocked stock" color="red" />
      </div>
      <SubTabs
        tabs={[
          {id: 'warehouse', label: 'Warehouse stock'},
          {id: 'batches', label: 'Batches'},
          {id: 'availability', label: 'Availability'},
          {id: 'moves', label: 'Movement history'},
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'warehouse' ? (
        <Panel title="Warehouse stock" className="rise">
          <div className="px-5 pb-5">
            <Block s={whs} h="h-40">
              {rows => (
                <div className="thin-scroll overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-[0.9rem]">
                    <thead className={head}>
                      <tr>
                        {['Warehouse', 'On hand', 'Available', 'Reserved', 'QC hold', 'Blocked'].map(x => (
                          <th key={x} className="px-3 py-3">
                            {x}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {(rows ?? []).map(r => (
                        <tr key={r.warehouse.id}>
                          <td className="px-3 py-3 font-medium">{r.warehouse.name ?? r.warehouse.code}</td>
                          <td className="px-3 py-3">{nf(r.onHand)}</td>
                          <td className="px-3 py-3 font-semibold text-[#0f8a5f] dark:text-green">{nf(r.available)}</td>
                          <td className="px-3 py-3">{nf(r.reserved)}</td>
                          <td className="px-3 py-3">{nf(r.qcHold)}</td>
                          <td className="px-3 py-3 text-red">{nf(r.blocked)}</td>
                        </tr>
                      ))}
                      {rows && !rows.length ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-ink-3">
                            Not stocked in any warehouse.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              )}
            </Block>
          </div>
        </Panel>
      ) : null}

      {tab === 'batches' ? (
        <div className="rise space-y-5">
          <Panel title="Batches" action={<span className="text-[0.8rem] text-ink-3">FEFO order; opening balances last</span>}>
            <div className="px-5 pb-5">
              <Block s={batches} h="h-40">
                {rows => (
                  <div className="thin-scroll overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-[0.9rem]">
                      <thead className={head}>
                        <tr>
                          {['Batch', 'Warehouse', 'Expiry', 'Bin', 'Available', 'Quality', 'Action'].map(x => (
                            <th key={x} className="px-3 py-3">
                              {x}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {(rows ?? []).map(r => (
                          <tr key={`${r.batchId}${r.warehouse.id}`}>
                            <td className="px-3 py-3 font-mono text-[0.84rem]">{r.batchNo}</td>
                            <td className="px-3 py-3">{r.warehouse.code ?? r.warehouse.name}</td>
                            <td className="px-3 py-3">{r.expiryDate ?? (r.isOpening ? 'Opening stock' : '—')}</td>
                            <td className="px-3 py-3">
                              {r.bin?.code ?? '—'}
                              {r.bins.length > 1 ? <span className="text-ink-3"> +{r.bins.length - 1}</span> : null}
                            </td>
                            <td className="px-3 py-3">{nf(r.available)}</td>
                            <td className="px-3 py-3">{r.quality.label}</td>
                            <td className="px-3 py-3">
                              <OutlineBtn href={recordHref(r.batchId)}>Batch details</OutlineBtn>
                            </td>
                          </tr>
                        ))}
                        {rows && !rows.length ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-ink-3">
                              No batches in stock.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                )}
              </Block>
            </div>
          </Panel>
          <Panel title="Unit QR records">
            <div className="px-5 pb-5">
              <Block s={units} h="h-32">
                {d =>
                  d ? (
                    <>
                      <div className="thin-scroll overflow-x-auto">
                        <table className="w-full min-w-[680px] text-left text-[0.9rem]">
                          <thead className={head}>
                            <tr>
                              {['QR identity', 'Batch', 'Bin', 'Status', 'Last event', 'Action'].map(x => (
                                <th key={x} className="px-3 py-3">
                                  {x}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {d.items.map(u => (
                              <tr key={u.qrCode}>
                                <td className="px-3 py-3 font-mono text-[0.86rem]">{u.qrCode}</td>
                                <td className="px-3 py-3">{u.batchNo}</td>
                                <td className="px-3 py-3">{u.bin?.code ?? '—'}</td>
                                <td className="px-3 py-3">
                                  <span className="rounded-full bg-green-soft px-2.5 py-0.5 text-[0.78rem] font-semibold text-green">{u.statusLabel}</span>
                                </td>
                                <td className="px-3 py-3 text-[0.84rem]">{timeText(u.lastEventAt)}</td>
                                <td className="px-3 py-3">
                                  <button onClick={() => setUnit(u.qrCode)} className="font-semibold text-[#0f6b47] hover:underline dark:text-green">
                                    View unit
                                  </button>
                                </td>
                              </tr>
                            ))}
                            {!d.items.length ? (
                              <tr>
                                <td colSpan={6} className="py-8 text-center text-ink-3">
                                  No unit QR labels for this product (only serialized batches have them).
                                </td>
                              </tr>
                            ) : null}
                          </tbody>
                        </table>
                      </div>
                      {d.next ? (
                        <div className="flex justify-center pt-4">
                          <Button variant="soft" onClick={() => setUnitPages(pg => [...pg, d.next])}>
                            Load more
                          </Button>
                        </div>
                      ) : null}
                    </>
                  ) : null
                }
              </Block>
            </div>
          </Panel>
        </div>
      ) : null}

      {tab === 'availability' ? (
        <Panel title="Availability" className="rise">
          <div className="px-5 pb-6">
            <Block s={avail} h="h-32">
              {a =>
                a ? (
                  <>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      {(
                        [
                          ['Available', a.available, 'text-[#0f8a5f]'],
                          ['Reserved', a.reserved, 'text-blue'],
                          ['QC hold', a.qcHold, 'text-[#ea6a0c]'],
                          ['Damaged / quarantined', a.damagedQuarantined, 'text-red'],
                          ['Expired', a.expired, 'text-red'],
                        ] as const
                      ).map(([k, n, c]) => (
                        <div key={k} className="rounded-xl bg-surface-2 p-3">
                          <p className="text-[0.8rem] text-ink-2">{k}</p>
                          <p className={`text-[1.4rem] font-bold ${c}`}>{nf(n)}</p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-4 rounded-xl border border-green/30 bg-green-soft px-4 py-3 text-[0.88rem] text-[#166534] dark:text-green">{a.policy.text}</p>
                    <p className="mt-3 text-[0.84rem] text-ink-2">
                      Minimum and target per warehouse:{' '}
                      <Link href={`/in-stock/physical/${variantId}`} className="font-semibold text-brand">
                        Physical stock detail →
                      </Link>
                    </p>
                  </>
                ) : null
              }
            </Block>
          </div>
        </Panel>
      ) : null}

      {tab === 'moves' ? (
        <Panel title="Product movement history" className="rise">
          <div className="pb-5">
            <Block s={moves} h="h-40" className="mx-5">
              {d =>
                d ? (
                  <>
                    <MovementTable rows={d.items} onDetails={m => setDetail(m.id)} />
                    <div className="px-5">
                      <PageNav meta={d.meta} page={page} limit={limit} rows={d.items.length} onPage={setPage} onLimit={setLimit} />
                    </div>
                  </>
                ) : null
              }
            </Block>
          </div>
        </Panel>
      ) : null}
      <MovementDetails id={detail} onClose={() => setDetail(null)} />
      <UnitDialog code={unit} onClose={() => setUnit(null)} />
    </div>
  );
}
