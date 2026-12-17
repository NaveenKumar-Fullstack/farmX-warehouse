'use client';
import Link from 'next/link';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {Block, label, minutesText, nf, pctText, PickWarehouse, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {FlowCard, FlowPage, shipmentHref, StageTag} from '@/components/fulfilment/FlowKit';
import {CountTabs, KpiRow, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {InvBtn} from '@/components/inventory/InvKit';
import {MiniSelect, RTable, RTd, Tag} from '@/components/refill/RefillKit';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {ProcessingFilter, ProcessingStage, ShipmentPriority} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const STAGE_LABEL: Record<ProcessingStage, string> = {all: 'All', allocated: 'Allocated', picking: 'Picking', picked: 'Picked', packing: 'Packing', qc: 'QC', ready: 'Ready'};
const TYPE = {'All goods': undefined, Cold: 'cold', Normal: 'normal'} as const;
const PRIO = {'All priorities': undefined, Priority: 'PRIORITY', Standard: 'STANDARD'} as const;
const BAND_TONE = {URGENT: 'red', HIGH: 'orange', STANDARD: 'grey'} as const;

export default function ProcessingPage() {
  const can = useCan();
  const manage = can('fulfilment.manage');
  const {warehouseId} = useDashScope();
  const [stage, setStage] = useState<ProcessingStage>('all');
  const [type, setType] = useState<keyof typeof TYPE>('All goods');
  const [prio, setPrio] = useState<keyof typeof PRIO>('All priorities');
  const [q, setQ] = useState('');
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const [sel, setSel] = useState<string[]>([]);
  const [bulk, setBulk] = useState<'ASSIGN' | 'PRIORITY' | null>(null);

  const counts = useLoad(sig => repo.processingCounts({warehouseId}, sig), [warehouseId, tick]);
  const kpis = useLoad(sig => repo.processingKpis({warehouseId}, sig), [warehouseId, tick]);
  const zones = useLoad(sig => repo.processingByZone({warehouseId}, sig), [warehouseId, tick]);
  const filter: ProcessingFilter = {stage, warehouseId, type: TYPE[type], priority: PRIO[prio], q: q || undefined};
  const list = useList((p, sig) => repo.processing(filter, p, sig), [JSON.stringify(filter), tick]);
  const countOf = (k: ProcessingStage) => counts.data?.tabs.find(t => t.key === k)?.count;

  return (
    <FlowPage slug="processing" section="Processing Orders" sectionSub="Live queue from allocation to dispatch-ready. Floor actions (pick, pack, QC, stage) live in Pick & Pack." sectionSmall>
      <Block s={kpis} h="h-24">
        {k => (
          <KpiRow
            items={[
              {label: 'Picking velocity', value: minutesText(k.pickingVelocity.avgMinutes), hint: `Target ${k.pickingVelocity.targetMinutes} min`, tone: k.pickingVelocity.onTarget === false ? 'red' : undefined},
              {label: 'Staging bay load', value: pctText(k.stagingBayLoad.pct), hint: `${nf(k.stagingBayLoad.stagedPallets)}/${nf(k.stagingBayLoad.capacityPallets)} pallets`},
              {label: 'QC first pass', value: pctText(k.qcFirstPass.pct), hint: `${nf(k.qcFirstPass.holds)} on hold`},
              {label: 'Assigned queue', value: nf(k.queue.assigned), hint: `${nf(k.queue.priorityDueToday)} priority due today`},
              {label: 'Awaiting packing', value: nf(k.packing.awaiting), hint: `${nf(k.packing.cold)} cold · ${nf(k.packing.normal)} normal`},
              {label: 'Ready', value: nf(k.queue.ready), hint: counts.data?.liveBatch ? `Live batch ${counts.data.liveBatch.batchNo}` : 'No open batch'},
            ]}
          />
        )}
      </Block>

      <FlowCard
        title="Processing queue"
        action={
          <span className="flex flex-wrap items-center gap-2">
            <MiniSelect label="Goods" value={type} options={Object.keys(TYPE)} onChange={v => setType(v as keyof typeof TYPE)} className="w-[120px]" />
            <MiniSelect label="Priority" value={prio} options={Object.keys(PRIO)} onChange={v => setPrio(v as keyof typeof PRIO)} className="w-[130px]" />
            <SearchBox value={q} onChange={setQ} placeholder="Shipment, order, customer" className="w-[220px]" />
          </span>
        }>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <CountTabs tabs={(Object.keys(STAGE_LABEL) as ProcessingStage[]).map(k => ({key: k, label: STAGE_LABEL[k], count: countOf(k)}))} value={stage} onChange={setStage} />
          {manage && sel.length ? (
            <span className="ml-auto flex gap-2">
              <InvBtn onClick={() => setBulk('PRIORITY')}>Mark priority ({sel.length})</InvBtn>
              <InvBtn variant="orange" onClick={() => setBulk('ASSIGN')}>
                Assign picker ({sel.length})
              </InvBtn>
            </span>
          ) : null}
        </div>
        <RTable head={[manage ? '' : ' ', 'Shipment', 'Customer', 'Progress', 'Picker / packer', 'Zones', 'Priority', 'Due', 'Status', '']} minW={1120}>
          <Rows s={list} cols={10} empty="Nothing in this stage.">
            {rows =>
              rows.map(r => (
                <tr key={r.shipmentId}>
                  <RTd>{manage ? <input type="checkbox" aria-label={`Select ${r.shipmentNo}`} checked={sel.includes(r.shipmentId)} onChange={e => setSel(s => (e.target.checked ? [...s, r.shipmentId].slice(0, 100) : s.filter(x => x !== r.shipmentId)))} /> : null}</RTd>
                  <RTd>
                    <p className="font-bold">{r.shipmentNo}</p>
                    <p className="text-[0.72rem] text-ink-3">
                      {r.orderNo} · {r.warehouse.code ?? '—'}
                    </p>
                  </RTd>
                  <RTd>
                    <p>{r.customer.name ?? '—'}</p>
                    <p className="text-[0.72rem] text-ink-3">
                      {nf(r.skuCount)} SKU · {nf(r.units)} units · {nf(r.weightKg, 1)} kg{r.coldRequired ? ' · cold' : ''}
                    </p>
                  </RTd>
                  <RTd className="text-[0.76rem]">
                    {nf(r.progress.picked)}/{nf(r.progress.ordered)} picked · {nf(r.progress.packed)} packed
                    <p className="text-[0.7rem] text-ink-3">{label(r.packReadiness)}</p>
                  </RTd>
                  <RTd className="text-[0.78rem]">
                    {r.assigneeName ?? '—'}
                    <p className="text-[0.7rem] text-ink-3">{r.packer?.name ?? ''}</p>
                  </RTd>
                  <RTd>{r.zoneCodes.join(', ') || '—'}</RTd>
                  <RTd>
                    <Tag tone={BAND_TONE[r.priorityBand]}>{label(r.priorityBand)}</Tag>
                  </RTd>
                  <RTd className="whitespace-nowrap">{timeText(r.slaDueAt)}</RTd>
                  <RTd>
                    <StageTag stage={r.status} />
                    {r.holdActive ? <Tag tone="amber">Hold</Tag> : null}
                  </RTd>
                  <RTd>
                    <Link href={shipmentHref(r.status === 'ALLOCATED' ? 'tasks' : 'fefo', r.shipmentId)} className="text-[0.76rem] font-semibold whitespace-nowrap text-brand">
                      Open →
                    </Link>
                  </RTd>
                </tr>
              ))
            }
          </Rows>
        </RTable>
        {list.pager}
      </FlowCard>

      <FlowCard title="Open pick lines by zone">
        <Block s={zones}>
          {z =>
            z.items.length ? (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {z.items.map(i => (
                  <li key={i.zoneId ?? 'none'} className="rounded-xl border border-line px-3 py-2 text-[0.8rem]">
                    <p className="font-semibold">{i.zoneCode ?? i.zoneName ?? 'Unbinned'}</p>
                    <p className="text-[0.72rem] text-ink-3">
                      {nf(i.lines)} lines · {nf(i.units)} units · {nf(i.bins)} bins · {nf(i.orders)} orders
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-3 text-center text-[0.84rem] text-ink-3">No open pick lines.</p>
            )
          }
        </Block>
      </FlowCard>

      {bulk ? (
        <BulkDialog
          action={bulk}
          ids={sel}
          warehouseId={warehouseId}
          onClose={() => setBulk(null)}
          onDone={() => {
            setSel([]);
            reload();
          }}
        />
      ) : null}
    </FlowPage>
  );
}

function BulkDialog({action, ids, warehouseId, onClose, onDone}: {action: 'ASSIGN' | 'PRIORITY'; ids: string[]; warehouseId?: string; onClose: () => void; onDone: () => void}) {
  const ops = useLoad(sig => (warehouseId && action === 'ASSIGN' ? repo.operators({warehouseId, workArea: 'PICKING'}, sig) : Promise.resolve([])), [warehouseId, action]);
  const [picker, setPicker] = useState('');
  const [priority, setPriority] = useState<ShipmentPriority>('PRIORITY');
  const w = useWrite();
  const submit = async () => {
    const r = await w.run(key => repo.processingBulk({ids, action, ...(action === 'ASSIGN' ? {assigneeUserId: picker} : {priority})}, {idempotencyKey: key}), {reload: onDone});
    if (!r) return;
    const failed = r.results.filter(x => !x.ok);
    if (failed.length) toast.error(`${r.done} done, ${failed.length} not changed`, failed.slice(0, 3).map(f => label(f.reason)).join(' · '));
    else toast.success(`${r.done} shipment(s) updated`);
    onDone();
    onClose();
  };
  return (
    <FieldModal open title={action === 'ASSIGN' ? `Assign ${ids.length} shipment(s)` : `Set priority on ${ids.length} shipment(s)`} sub="Each shipment is updated on its own; any that cannot change are listed afterwards." primary="Apply" onPrimary={submit} onClose={onClose} busy={w.busy} disabled={action === 'ASSIGN' && !picker}>
      {action === 'ASSIGN' ? (
        <FlowField label="Picker" required>
          {warehouseId ? (
            <select value={picker} onChange={e => setPicker(e.target.value)} className={fieldCls}>
              <option value="">Choose a picker</option>
              {(ops.data ?? []).map(o => (
                <option key={o.userId} value={o.userId}>
                  {o.name ?? o.userId} · {o.openTasks} open
                </option>
              ))}
            </select>
          ) : (
            <PickWarehouse what="pickers" />
          )}
        </FlowField>
      ) : (
        <FlowField label="Priority">
          <select value={priority} onChange={e => setPriority(e.target.value as ShipmentPriority)} className={fieldCls}>
            <option value="PRIORITY">Priority</option>
            <option value="STANDARD">Standard</option>
          </select>
        </FlowField>
      )}
    </FieldModal>
  );
}
