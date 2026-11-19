'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState} from 'react';
import QRCode from 'qrcode';
import {MovementDetails, MovementTable} from '@/components/stock/Movements';
import {OutlineBtn, Panel, StatTile, StockHeader, StockTabs, SubTabs, recordHref} from '@/components/stock/StockShell';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {ledgerTotals} from '@/repositories/ledger.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import type {StockMovement, StockRecord} from '@/types';

type Tab = 'warehouse' | 'batches' | 'availability' | 'moves';
const UNITS_SHOWN = 8;

/** First available units of each batch (QR identity FX-<batch>-0001…). */
const availableUnits = (records: StockRecord[]) =>
  records.flatMap(r => Array.from({length: Math.min(r.available, UNITS_SHOWN)}, (_, i) => ({id: `FX-${r.batch}-${String(i + 1).padStart(4, '0')}`, record: r}))).slice(0, UNITS_SHOWN);

export default function ProductStockPage() {
  const {sku} = useParams<{sku: string}>();
  const code = decodeURIComponent(sku);
  const res = useResource(() => warehouseRepository.ledger.product(code), [code]);
  const [tab, setTab] = useState<Tab>('warehouse');
  const [detail, setDetail] = useState<StockMovement | null>(null);
  const [unit, setUnit] = useState<{id: string; record: StockRecord; svg: string} | null>(null);
  const d = res.data;
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const p = d.records[0]!;
  const t = ledgerTotals(d.records);
  const units = availableUnits(d.records);
  const head = 'bg-surface-2 text-[0.86rem] font-semibold';

  const openUnit = async (u: {id: string; record: StockRecord}) =>
    setUnit({...u, svg: await QRCode.toString(JSON.stringify({qr: u.id, sku: p.sku, batch: u.record.batch, cn: u.record.cn}), {type: 'svg', margin: 1})});

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Product Stock Details" title="Product Stock Details" subtitle="Review stock across warehouses, batches and movements." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <Panel>
        <div className="flex flex-wrap items-start gap-3 px-5 pt-5">
          <h2 className="flex-1 text-[1.2rem] font-semibold">{p.product}</h2>
          <OutlineBtn href="/in-stock/all">Back to stock</OutlineBtn>
        </div>
        <dl className="grid grid-cols-2 gap-4 px-5 pt-3 pb-5 text-[0.9rem] sm:grid-cols-4 lg:w-3/4">
          {(
            [
              ['SKU', p.sku],
              ['Brand', p.brand],
              ['Category', p.category],
              ['Vendor', p.vendor],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-[0.8rem] text-ink-3">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatTile label="On-hand stock" value={t.onHand} hint="Total physical packs" color="green" />
        <StatTile label="Available" value={t.available} hint="Ready for orders" color="green" />
        <StatTile label="Reserved" value={t.reserved} hint="Customer orders" color="blue" />
        <StatTile label="QC hold" value={t.qcHold} hint="Awaiting release" color="orange" />
        <StatTile label="Damaged" value={t.damaged} hint="Not sellable" color="red" />
        <StatTile label="Quarantined" value={t.quarantined} hint="Blocked stock" color="red" />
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
          <div className="thin-scroll overflow-x-auto px-5 pb-5">
            <table className="w-full min-w-[640px] text-left text-[0.9rem]">
              <thead className={head}>
                <tr>
                  <th className="px-3 py-3">Warehouse</th>
                  <th className="px-3 py-3">On hand</th>
                  <th className="px-3 py-3">Available</th>
                  <th className="px-3 py-3">Reserved</th>
                  <th className="px-3 py-3">Blocked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.records.map(r => (
                  <tr key={r.id}>
                    <td className="px-3 py-3 font-medium">{r.warehouse}</td>
                    <td className="px-3 py-3">{fmt(r.onHand)}</td>
                    <td className="px-3 py-3 font-semibold text-[#0f8a5f] dark:text-green">{fmt(r.available)}</td>
                    <td className="px-3 py-3">{fmt(r.reserved)}</td>
                    <td className="px-3 py-3 text-red">{fmt(r.qcHold + r.damaged + r.quarantined)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}

      {tab === 'batches' ? (
        <div className="rise space-y-5">
          <Panel title="Batches">
            <div className="thin-scroll overflow-x-auto px-5 pb-5">
              <table className="w-full min-w-[700px] text-left text-[0.9rem]">
                <thead className={head}>
                  <tr>
                    <th className="px-3 py-3">Batch</th>
                    <th className="px-3 py-3">Warehouse</th>
                    <th className="px-3 py-3">Expiry</th>
                    <th className="px-3 py-3">Bin</th>
                    <th className="px-3 py-3">Available</th>
                    <th className="px-3 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.records.map(r => (
                    <tr key={r.id}>
                      <td className="px-3 py-3">{r.batch}</td>
                      <td className="px-3 py-3">{r.warehouse}</td>
                      <td className="px-3 py-3">{r.expiry}</td>
                      <td className="px-3 py-3">{r.bin}</td>
                      <td className="px-3 py-3">{fmt(r.available)}</td>
                      <td className="px-3 py-3">
                        <OutlineBtn href={recordHref(r.id)}>Batch details</OutlineBtn>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Unit QR records">
            <div className="thin-scroll overflow-x-auto px-5 pb-5">
              <table className="w-full min-w-[640px] text-left text-[0.9rem]">
                <thead className={head}>
                  <tr>
                    <th className="px-5 py-3">QR identity</th>
                    <th className="px-3 py-3">Batch</th>
                    <th className="px-3 py-3">Bin</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {units.map(u => (
                    <tr key={u.id}>
                      <td className="px-5 py-3 font-mono text-[0.86rem]">{u.id}</td>
                      <td className="px-3 py-3">{u.record.batch}</td>
                      <td className="px-3 py-3">{u.record.bin}</td>
                      <td className="px-3 py-3">
                        <span className="rounded-full bg-green-soft px-2.5 py-0.5 text-[0.78rem] font-semibold text-green">Available</span>
                      </td>
                      <td className="px-3 py-3">
                        <button onClick={() => openUnit(u)} className="font-semibold text-[#0f6b47] hover:underline dark:text-green">
                          View unit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-[0.82rem] text-ink-3">
                Showing {units.length} of {fmt(t.available)} available units ·{' '}
                <Link href={recordHref(d.records[0]!.id)} className="font-semibold text-brand">
                  all units per batch →
                </Link>
              </p>
            </div>
          </Panel>
        </div>
      ) : null}

      {tab === 'availability' ? (
        <Panel title="Availability by warehouse" className="rise">
          <div className="space-y-5 px-5 pb-6">
            {d.records.map(r => {
              const low = r.available < r.minimum;
              return (
                <div key={r.id}>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[0.9rem]">
                    <span className="font-semibold">
                      {r.warehouse} <span className="font-normal text-ink-3">· {r.batch}</span>
                    </span>
                    <span>
                      <b className={low ? 'text-red' : 'text-[#0f8a5f] dark:text-green'}>{fmt(r.available)}</b> available · minimum {fmt(r.minimum)}
                      <span className={cn('ml-2 rounded-full px-2 py-0.5 text-[0.74rem] font-semibold', r.available <= 0 ? 'bg-red-soft text-red' : low ? 'bg-amber-soft text-[#b45309] dark:text-amber' : 'bg-green-soft text-green')}>{r.available <= 0 ? 'Out of stock' : low ? 'Low stock' : 'Healthy'}</span>
                    </span>
                  </div>
                  <div className="relative h-3 rounded-full bg-muted">
                    <div className={cn('h-full rounded-full', low ? 'bg-brand' : 'bg-[#0f8a5f]')} style={{width: `${Math.min((r.available / Math.max(r.onHand, 1)) * 100, 100)}%`}} />
                    <span className="absolute -top-1 h-5 w-0.5 bg-ink" style={{left: `${Math.min((r.minimum / Math.max(r.onHand, 1)) * 100, 100)}%`}} title="Minimum" />
                  </div>
                </div>
              );
            })}
            {d.records.some(r => r.available < r.minimum) ? (
              <div className="flex justify-end">
                <Button href={`/in-stock/restock/request?records=${d.records.filter(r => r.available < r.minimum).map(r => r.id).join(',')}`}>Request restock</Button>
              </div>
            ) : null}
          </div>
        </Panel>
      ) : null}

      {tab === 'moves' ? (
        <Panel title="Product movement history" className="rise" action={<OutlineBtn href="/in-stock/movements">All movements</OutlineBtn>}>
          <MovementTable rows={d.movements.slice().sort((a, b) => b.at.localeCompare(a.at))} onDetails={setDetail} />
        </Panel>
      ) : null}

      <MovementDetails m={detail} onClose={() => setDetail(null)} />
      <Modal open={!!unit} onClose={() => setUnit(null)} label="QR unit" className="max-w-xs p-5 text-center">
        {unit ? (
          <>
            <div className="mx-auto size-48 rounded-xl bg-white p-2 [&_svg]:size-full" dangerouslySetInnerHTML={{__html: unit.svg}} role="img" aria-label={`QR for ${unit.id}`} />
            <p className="mt-3 font-mono font-semibold">{unit.id}</p>
            <p className="text-[0.84rem] text-ink-2">
              {unit.record.batch} · {unit.record.bin} · {unit.record.warehouse}
            </p>
            <Button className="mt-4 w-full" onClick={() => setUnit(null)}>
              Close
            </Button>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
