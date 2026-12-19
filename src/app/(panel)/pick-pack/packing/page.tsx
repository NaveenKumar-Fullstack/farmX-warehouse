'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, Boxes, ClipboardCheck, Monitor, Package, ScanLine, Snowflake, Truck, Zap} from 'lucide-react';
import {isForbidden} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {CountTabs, FileButton, KpiRow, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {BandTag, floorHref, nextStep, refused, sbtn} from '@/components/pickpack/FloorKit';
import {PCard, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import type {ProcessingRow, ProcessingStage, ShipmentPriority} from '@/repositories/fulfilment-flow.types';
import {pickpackPackingRepository as repo} from '@/repositories/pickpack-packing.repository';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

const STAGES: {key: ProcessingStage; label: string}[] = [
  {key: 'packing', label: 'To pack'},
  {key: 'qc', label: 'In QC'},
  {key: 'ready', label: 'Dispatch ready'},
];
const READY: Record<ProcessingRow['packReadiness'], [string, StatusTone]> = {
  HOLD: ['On hold', 'red'],
  PACKING: ['Packing', 'orange'],
  READY_TO_PACK: ['Ready to pack', 'green'],
  IN_QC: ['In QC', 'purple'],
  WAITING_PICK: ['Waiting for pick', 'amber'],
  PACKED: ['Packed', 'green'],
};
const selectCls = 'h-9 rounded-lg border border-line bg-surface px-2.5 text-[0.82rem] font-medium outline-none focus:border-brand';

/** The packer is the person on the shipment's open task (fulfilment.manage). */
function AssignPacker({row, onClose, onDone}: {row: ProcessingRow | null; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [who, setWho] = useState(row?.operator?.userId ?? '');
  const people = useLoad(async sig => (row ? flow.operators({warehouseId: row.warehouse.id}, sig) : []), [row?.warehouse.id]);
  const save = async () => {
    const taskId = row?.taskId;
    if (!taskId) return;
    const r = await w.run(async k => flow.patchTask(taskId, {assigneeUserId: who, expectedVersion: (await flow.task(taskId)).version}, {idempotencyKey: k}), {success: 'Packer assigned', onError: refused('Could not assign the packer', onDone)});
    if (r) {
      onClose();
      onDone();
    }
  };
  return (
    <FieldModal open={!!row} title="Assign packer" sub={row ? `${row.orderNo} · ${row.shipmentNo}` : undefined} primary="Assign" onPrimary={() => void save()} onClose={onClose} busy={w.busy} disabled={!who || who === row?.operator?.userId}>
      <FlowField label="Packer" required>
        <select aria-label="Packer" value={who} onChange={e => setWho(e.target.value)} className={fieldCls}>
          <option value="">{people.status === 'loading' ? 'Loading…' : people.status === 'error' ? 'Could not load the team' : 'Choose a packer'}</option>
          {people.data?.map(p => (
            <option key={p.userId} value={p.userId}>
              {p.name ?? 'Unnamed'} · {p.openTasks} open{p.onShift ? ' · on shift' : ''}
            </option>
          ))}
        </select>
      </FlowField>
    </FieldModal>
  );
}

export default function PackingListPage() {
  const can = useCan();
  const {warehouseId} = useDashScope();
  const [stage, setStage] = useState<ProcessingStage>('packing');
  const [type, setType] = useState<'' | 'cold' | 'normal'>('');
  const [priority, setPriority] = useState<'' | ShipmentPriority>('');
  const [q, setQ] = useState('');
  const [assign, setAssign] = useState<ProcessingRow | null>(null);
  const list = useList((p, sig) => flow.processing({stage, warehouseId, type: type || undefined, priority: priority || undefined, q: q || undefined}, p, sig), [stage, warehouseId, type, priority, q]);
  const counts = useLoad(sig => flow.processingCounts({warehouseId}, sig), [warehouseId]);
  const kpis = useLoad(sig => flow.processingKpis({warehouseId}, sig), [warehouseId]);
  const stations = useLoad(sig => repo.stations({warehouseId, active: true}, sig), [warehouseId]);
  const stock = useLoad(async sig => (warehouseId ? (await repo.materialStock(warehouseId, sig)).items : null), [warehouseId]);
  const manage = can('fulfilment.manage');
  const first = stage === 'packing' ? list.rows?.find(r => !r.holdActive) : undefined;

  return (
    <div className="space-y-5">
      <PickHeader crumb="Packing List" title="Packing List" subtitle="Picked shipments waiting for a box, a weight and a seal." noToday />

      <Block s={kpis} h="h-20">
        {k => (
          <KpiRow
            items={[
              {label: 'Waiting to pack', value: nf(k.packing.awaiting), tone: 'orange'},
              {label: 'Due today', value: nf(k.packing.dueToday)},
              {label: 'Cold chain', value: nf(k.packing.cold)},
              {label: 'Normal', value: nf(k.packing.normal)},
            ]}
          />
        )}
      </Block>

      {list.status === 'error' && !list.rows && isForbidden(list.error) ? (
        <ApiErrorState error={list.error} />
      ) : (
        <section className="min-w-0 overflow-hidden rounded-[20px] border border-line bg-surface shadow-card">
          <div className="flex flex-wrap items-center gap-2.5 p-4">
            <div className="min-w-0 flex-[1_1_260px]">
              <CountTabs tabs={STAGES.map(t => ({...t, count: counts.data?.tabs.find(c => c.key === t.key)?.count}))} value={stage} onChange={setStage} />
            </div>
            <SearchBox value={q} onChange={setQ} placeholder="Order or shipment no" className="min-w-[180px] flex-[1_1_180px] lg:max-w-[260px]" />
            <select aria-label="Temperature" value={type} onChange={e => setType(e.target.value as '' | 'cold' | 'normal')} className={selectCls}>
              <option value="">All types</option>
              <option value="cold">Cold chain</option>
              <option value="normal">Normal</option>
            </select>
            <select aria-label="Priority" value={priority} onChange={e => setPriority(e.target.value as '' | ShipmentPriority)} className={selectCls}>
              <option value="">All priorities</option>
              <option value="PRIORITY">Priority</option>
              <option value="STANDARD">Standard</option>
            </select>
            <FileButton load={() => flow.ordersCsv({warehouseId})} fallbackName="orders.csv">
              Export orders
            </FileButton>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-[0.84rem]">
              <thead>
                <tr className="border-y border-line bg-muted/50 text-[0.76rem] text-ink-2">
                  <th className="py-3 pl-5 font-semibold">Order</th>
                  <th className="px-3 font-semibold">Customer / route</th>
                  <th className="px-3 font-semibold">Units</th>
                  <th className="px-3 font-semibold">Packed</th>
                  <th className="px-3 font-semibold">Packer</th>
                  <th className="px-3 font-semibold">Due</th>
                  <th className="px-3 font-semibold">Priority</th>
                  <th className="px-3 font-semibold">Readiness</th>
                  <th className="px-5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                <Rows s={list} cols={9} empty="No shipment at this step.">
                  {rows =>
                    rows.map(r => {
                      const n = nextStep(r.status);
                      const [rt, tone] = READY[r.packReadiness] ?? [label(r.packReadiness), 'grey' as StatusTone];
                      return (
                        <tr key={r.shipmentId} className="border-b border-line last:border-0 hover:bg-muted/40">
                          <td className="py-3.5 pl-5">
                            <p className="font-bold whitespace-nowrap">{r.orderNo}</p>
                            <p className="text-[0.76rem] whitespace-nowrap text-ink-3">{r.shipmentNo}</p>
                          </td>
                          <td className="max-w-[190px] px-3">
                            <p className="truncate" title={r.customer.name ?? undefined}>
                              {r.customer.name ?? '—'}
                            </p>
                            <p className="truncate text-[0.76rem] text-ink-3">{r.routeName ?? 'No route yet'}</p>
                          </td>
                          <td className="px-3 whitespace-nowrap">
                            <p className="flex items-center gap-1.5">
                              {nf(r.units)} {r.coldRequired ? <Snowflake size={13} className="text-sky" aria-label="Cold chain" /> : null}
                            </p>
                            <p className="text-[0.76rem] text-ink-3">
                              {nf(r.skuCount)} SKU · {nf(r.weightKg, 2)} kg
                            </p>
                          </td>
                          <td className="px-3 whitespace-nowrap">
                            <b>{nf(r.progress.packed)}</b> <span className="text-ink-3">/ {nf(r.progress.picked)}</span>
                          </td>
                          <td className="max-w-[150px] px-3">
                            <p className="truncate">{r.packer?.name ?? r.assigneeName ?? <span className="text-ink-3">Unassigned</span>}</p>
                            {manage && r.taskId && stage === 'packing' ? (
                              <button type="button" onClick={() => setAssign(r)} className="text-[0.78rem] font-semibold text-brand hover:underline">
                                {r.operator ? 'Change' : 'Assign'}
                              </button>
                            ) : null}
                          </td>
                          <td className={cn('px-3 whitespace-nowrap', r.atRisk && 'font-semibold text-red')}>{timeText(r.slaDueAt)}</td>
                          <td className="px-3">
                            <BandTag band={r.priorityBand} />
                          </td>
                          <td className="px-3">
                            <PTag tone={tone}>{rt}</PTag>
                          </td>
                          <td className="px-5 text-right">
                            <Link href={floorHref(n.path, {shipment: r.shipmentId})} className={sbtn('outline-orange')}>
                              {r.status === 'PACKING' ? 'Open' : r.status === 'QC' ? 'Hand over' : 'View'} <ArrowRight size={13} />
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  }
                </Rows>
              </tbody>
            </table>
          </div>
          {list.rows?.length ? <div className="border-t border-line px-5 py-1">{list.pager}</div> : null}
        </section>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <PCard title="Packing stations" icon={<Monitor size={17} />}>
          <Block s={stations} h="h-32">
            {d =>
              d.items.length ? (
                <ul className="divide-y divide-line">
                  {d.items.map(s => (
                    <li key={s.id} className="flex items-center gap-3 py-2.5 text-[0.84rem]">
                      <span className={cn('size-2 shrink-0 rounded-full', s.state === 'ACTIVE' ? 'bg-green' : 'bg-line-strong')} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 font-semibold">
                          <span className="truncate">{s.name}</span>
                          {s.coldCapable ? <Snowflake size={12} className="shrink-0 text-sky" aria-label="Cold capable" /> : null}
                        </span>
                        <span className="block truncate text-[0.76rem] text-ink-3">{s.currentPacker?.name ?? s.code}</span>
                      </span>
                      <span className="shrink-0 text-[0.8rem] text-ink-2">{s.state === 'ACTIVE' ? `${nf(s.packing)} packing` : 'Idle'}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-[0.86rem] text-ink-3">No packing station is set up for this warehouse.</p>
              )
            }
          </Block>
        </PCard>

        <PCard title="Packing material" icon={<Boxes size={17} />}>
          {warehouseId ? (
            <Block s={{...stock, data: stock.data ?? undefined}} h="h-32">
              {items =>
                items.length ? (
                  <ul className="divide-y divide-line">
                    {[...items]
                      .sort((a, b) => Number(a.status === 'IN_STOCK') - Number(b.status === 'IN_STOCK'))
                      .slice(0, 6)
                      .map(m => (
                        <li key={m.materialId} className="flex items-center gap-3 py-2.5 text-[0.84rem]">
                          <span className="min-w-0 flex-1 truncate font-medium" title={m.name}>
                            {m.name}
                          </span>
                          <span className="shrink-0">{nf(m.onHand)}</span>
                          <PTag tone={m.status === 'IN_STOCK' ? 'green' : m.status === 'LOW' ? 'amber' : 'red'}>{label(m.status)}</PTag>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="py-6 text-center text-[0.86rem] text-ink-3">No packing material is set up yet.</p>
                )
              }
            </Block>
          ) : (
            <p className="py-6 text-center text-[0.86rem] text-ink-3">Choose one warehouse in the top bar to see its material stock.</p>
          )}
        </PCard>

        <PCard title="Quick actions" icon={<Zap size={17} />} className="lg:col-span-2 xl:col-span-1">
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
            <Link href={first ? floorHref(PP.station, {shipment: first.shipmentId}) : PP.station} className={pbtn('orange', 'w-full')}>
              <Package size={16} /> {first ? 'Pack the next order' : 'Open packing station'}
            </Link>
            {[
              {t: 'Scan and match items', href: PP.verify, icon: ScanLine},
              {t: 'QC and seal check', href: PP.qc, icon: ClipboardCheck},
              {t: 'Ready for dispatch', href: PP.handover, icon: Truck},
            ].map(a => (
              <Link key={a.href} href={a.href} className={pbtn('white', 'w-full')}>
                <a.icon size={16} className="text-ink-2" /> {a.t}
              </Link>
            ))}
          </div>
        </PCard>
      </div>

      <AssignPacker key={assign?.shipmentId ?? 'none'} row={assign} onClose={() => setAssign(null)} onDone={list.retry} />
    </div>
  );
}
