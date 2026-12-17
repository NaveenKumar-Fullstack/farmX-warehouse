'use client';
import Link from 'next/link';
import {Suspense, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {useLoad} from '@/api/useOp';
import {Block, label, money, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FlowField, FieldModal, fieldCls} from '@/components/gate/FieldModal';
import {FlowCard, FlowPage, shipmentHref, StageTag} from '@/components/fulfilment/FlowKit';
import {Facts, ReasonDialog} from '@/components/fulfilment/FlowScreens';
import {InvBtn} from '@/components/inventory/InvKit';
import {MiniSelect, RTable, RTd, Tag} from '@/components/refill/RefillKit';
import {PageSkeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {AllocationView, ShipmentPriority} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const EXPIRY_TONE = {GREEN: 'green', AMBER: 'amber', RED: 'red', GREY: 'grey'} as const;
const SORTS = {'FEFO order': 'fefo', 'Most available': 'available', 'Bin order': 'bin'} as const;

function Fefo({id}: {id: string}) {
  const can = useCan();
  const manage = can('fulfilment.manage');
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const head = useLoad(sig => repo.shipment(id, sig), [id, tick]);
  const lines = useLoad(sig => repo.shipmentLines(id, sig), [id, tick]);
  const summary = useLoad(sig => repo.allocationSummary(id, sig), [id, tick]);
  const allocs = useLoad(sig => repo.allocations(id, sig), [id, tick]);
  const plan = useLoad(sig => repo.pickPlan(id, sig), [id, tick]);
  const [lineNo, setLineNo] = useState<number | null>(null);
  const [sort, setSort] = useState<keyof typeof SORTS>('FEFO order');
  const activeLine = lineNo ?? lines.data?.find(l => l.state !== 'ALLOCATED')?.lineNo ?? lines.data?.[0]?.lineNo ?? null;
  const lots = useLoad(sig => (activeLine ? repo.lineLots(id, activeLine, SORTS[sort], sig) : Promise.resolve(null)), [id, activeLine, sort, tick]);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [override, setOverride] = useState('');
  const [swap, setSwap] = useState<AllocationView | null>(null);
  const [swapTo, setSwapTo] = useState('');
  const [releaseLine, setReleaseLine] = useState<number | 'all' | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const w = useWrite();

  const swapLots = useLoad(sig => (swap ? repo.lineLots(id, swap.lineNo, 'fefo', sig) : Promise.resolve(null)), [id, swap?.allocationId]);
  const whId = head.data?.fulfilFrom?.id;

  const reserveAuto = async () => {
    const r = await w.run(key => repo.reserve(id, {}, {idempotencyKey: key}), {reload});
    if (r) {
      toast.success(r.complete ? 'Fully allocated (FEFO)' : 'Allocated what was available', r.short.length ? `${r.short.length} line(s) short` : undefined);
      reload();
    }
  };
  const chosen = Object.entries(picks).filter(([, q]) => q > 0);
  const needsOverride = chosen.some(([pos]) => !lots.data?.lots.find(l => l.positionId === pos)?.recommended);
  const reserveManual = async () => {
    if (!activeLine) return;
    const body = {lines: [{lineNo: activeLine, picks: chosen.map(([positionId, qty]) => ({positionId, qty, ...(needsOverride && !lots.data?.lots.find(l => l.positionId === positionId)?.recommended ? {overrideReason: override.trim()} : {})}))}]};
    const r = await w.run(key => repo.reserve(id, body, {idempotencyKey: key}), {reload});
    if (r) {
      setPicks({});
      setOverride('');
      toast.success('Lots reserved');
      reload();
    }
  };
  const doSwap = async (reason: string) => {
    if (!swap || !swapTo) return;
    const r = await w.run(key => repo.changeBatch(id, {allocationId: swap.allocationId, positionId: swapTo, reason}, {idempotencyKey: key}), {reload});
    if (r) {
      setSwap(null);
      setSwapTo('');
      toast.success('Batch changed');
      reload();
    }
  };
  const doRelease = async (reason: string) => {
    if (releaseLine === null) return;
    const r = await w.run(key => repo.release(id, {lineNo: releaseLine === 'all' ? undefined : releaseLine, reason: reason || undefined}, {idempotencyKey: key}), {reload});
    if (r) {
      setReleaseLine(null);
      toast.success('Allocation released');
      reload();
    }
  };

  return (
    <>
      <Block s={head} h="h-32">
        {h => (
          <FlowCard
            title={`${h.shipmentNo} · ${h.order.orderNo}`}
            action={
              <span className="flex items-center gap-2">
                <StageTag stage={h.status} />
                {h.holdActive ? <Tag tone="amber">On hold</Tag> : null}
                {h.coldRequired ? <Tag tone="sky">Cold chain</Tag> : null}
              </span>
            }>
            <Facts
              className="sm:grid-cols-4"
              rows={[
                ['Customer', h.order.farmName ?? h.order.customerName ?? '—'],
                ['Fulfil from', h.fulfilFrom ? `${h.fulfilFrom.code} · ${h.fulfilFrom.name}` : '—'],
                ['Units', `${nf(h.totals.allocated)}/${nf(h.totals.units)} allocated`],
                ['Weight · value', `${nf(h.totals.weightKg, 1)} kg · ${money(h.totals.value)}`],
                ['Priority', label(h.priority)],
                ['Deadline', timeText(h.slaDueAt)],
                ['Compliance', label(h.order.complianceStatus)],
                ['Mode', h.mode],
              ]}
            />
            {manage ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <InvBtn variant="orange" onClick={reserveAuto} disabled={w.busy || h.totals.toAllocate === 0 || h.holdActive}>
                  Auto-allocate FEFO
                </InvBtn>
                <InvBtn onClick={() => setReleaseLine('all')} disabled={w.busy || h.totals.allocated === 0}>
                  Release all
                </InvBtn>
              </div>
            ) : null}
          </FlowCard>
        )}
      </Block>

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <FlowCard title="Order lines">
          <Block s={lines}>
            {ls => (
              <ul className="space-y-2">
                {ls.map(l => (
                  <li key={l.lineNo}>
                    <button type="button" onClick={() => setLineNo(l.lineNo)} className={cn('flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-[0.8rem]', activeLine === l.lineNo ? 'border-brand bg-orange-soft/40' : 'border-line')}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{l.name ?? l.sku ?? l.variantId}</span>
                        <span className="block text-[0.7rem] text-ink-3">
                          {l.sku ?? '—'} · {l.packLabel ?? '—'} · {l.temperatureClass ?? 'AMB'}
                          {l.locked ? ' · reallocation pending' : ''}
                        </span>
                      </span>
                      <span className="font-semibold">{l.progressLabel}</span>
                      <Tag tone={l.state === 'ALLOCATED' ? 'green' : l.state === 'PARTIAL' ? 'amber' : 'orange'}>{label(l.state)}</Tag>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Block>
        </FlowCard>

        <FlowCard title={`Eligible lots${activeLine ? ` · line ${activeLine}` : ''}`} action={<MiniSelect label="Sort" value={sort} options={Object.keys(SORTS)} onChange={v => setSort(v as keyof typeof SORTS)} className="w-[140px]" />}>
          <Block s={lots}>
            {ll =>
              ll ? (
                <>
                  <p className="mb-2 text-[0.74rem] text-ink-2">
                    {nf(ll.remaining)} to allocate · min shelf life {nf(ll.minShelfLifeDays)} days{ll.shelfLifeRule ? ` (${ll.shelfLifeRule.name})` : ''}
                  </p>
                  <RTable head={['Batch', 'Expiry', 'Bin', 'Available', 'FEFO', manage ? 'Reserve' : '']} minW={620}>
                    {ll.lots.map(l => (
                      <tr key={l.positionId} className={l.eligible ? '' : 'opacity-60'}>
                        <RTd className="font-semibold">{l.batchNo}</RTd>
                        <RTd>
                          {l.expiryDate ?? '—'} <span className={cn('text-[0.7rem]', l.expiryRisk ? 'text-red' : 'text-ink-3')}>{l.daysLeft === null ? '' : `${l.daysLeft} d`}</span>
                        </RTd>
                        <RTd>{l.bin?.code ?? '—'}</RTd>
                        <RTd>{nf(l.available)}</RTd>
                        <RTd>{l.recommended ? <Tag tone="green">Suggest {nf(l.proposedQty)}</Tag> : l.eligible ? <Tag tone="grey">Eligible</Tag> : <Tag tone="red">{label(l.ineligibleReason)}</Tag>}</RTd>
                        <RTd>
                          {manage && l.eligible ? (
                            <input type="number" min={0} max={Math.min(l.available, ll.remaining)} value={picks[l.positionId] ?? ''} onChange={e => setPicks(p => ({...p, [l.positionId]: Math.max(0, Number(e.target.value) || 0)}))} className="h-8 w-20 rounded-lg border border-line bg-surface px-2 text-[0.8rem]" aria-label={`Quantity from ${l.batchNo}`} />
                          ) : null}
                        </RTd>
                      </tr>
                    ))}
                  </RTable>
                  {manage && chosen.length ? (
                    <div className="mt-3 space-y-2">
                      {needsOverride ? <input value={override} onChange={e => setOverride(e.target.value)} placeholder="Reason for picking outside FEFO (5+ characters)" maxLength={300} className={cn(fieldCls, 'min-h-9 text-[0.82rem]')} /> : null}
                      {w.fieldErrors && Object.values(w.fieldErrors)[0] ? <p className="text-[0.76rem] text-red">{Object.values(w.fieldErrors)[0]}</p> : null}
                      <InvBtn variant="orange" onClick={reserveManual} disabled={w.busy || (needsOverride && override.trim().length < 5)}>
                        Reserve {nf(chosen.reduce((a, [, q]) => a + q, 0))} unit(s)
                      </InvBtn>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="py-4 text-center text-[0.84rem] text-ink-3">Pick a line.</p>
              )
            }
          </Block>
        </FlowCard>
      </div>

      <FlowCard title="Reserved lots">
        <Block s={summary}>
          {s => (
            <p className="mb-2 text-[0.78rem] text-ink-2">
              {nf(s.allocated)}/{nf(s.ordered)} allocated · {s.fefoCompliant ? 'FEFO compliant' : `${nf(s.overrides)} FEFO override(s)`} · {nf(s.picked)} picked
            </p>
          )}
        </Block>
        <Block s={allocs}>
          {list => (
            <RTable head={['Line', 'Product', 'Batch', 'Expiry', 'Bin', 'Pallet', 'Qty', 'Status', '']} minW={920}>
              {list.length === 0 ? (
                <tr>
                  <td className="py-6 text-center text-ink-3" colSpan={9}>
                    Nothing reserved yet.
                  </td>
                </tr>
              ) : null}
              {list.map(a => (
                <tr key={a.allocationId}>
                  <RTd>{a.lineNo}</RTd>
                  <RTd className="max-w-[180px] truncate">{a.name ?? a.sku ?? '—'}</RTd>
                  <RTd className="font-semibold">
                    {a.batchNo ?? '—'} {a.isFefo ? null : <Tag tone="amber">Override</Tag>}
                  </RTd>
                  <RTd>
                    <Tag tone={EXPIRY_TONE[a.expiryColour]}>{a.expiryDate ?? 'No expiry'}</Tag>
                  </RTd>
                  <RTd>{a.bin?.code ?? '—'}</RTd>
                  <RTd>{a.pallet ?? '—'}</RTd>
                  <RTd>
                    {nf(a.picked)}/{nf(a.qty)}
                  </RTd>
                  <RTd>{label(a.status)}</RTd>
                  <RTd>
                    {manage && a.status === 'ALLOCATED' && a.picked === 0 ? (
                      <span className="flex gap-1.5">
                        <InvBtn onClick={() => setSwap(a)} disabled={w.busy}>
                          Change batch
                        </InvBtn>
                        <InvBtn onClick={() => setReleaseLine(a.lineNo)} disabled={w.busy}>
                          Release
                        </InvBtn>
                      </span>
                    ) : null}
                  </RTd>
                </tr>
              ))}
            </RTable>
          )}
        </Block>
      </FlowCard>

      <Block s={plan}>
        {p => (
          <FlowCard
            title="Pick plan"
            action={
              manage && p.actions.assign ? (
                <InvBtn variant="orange" onClick={() => setAssignOpen(true)} disabled={w.busy}>
                  Confirm &amp; assign
                </InvBtn>
              ) : p.status === 'ASSIGNED' ? (
                <Link href={shipmentHref('tasks', id)} className="text-[0.8rem] font-semibold text-brand">
                  Open task →
                </Link>
              ) : null
            }>
            <p className="text-[0.8rem] text-ink-2">
              {nf(p.packs)} pack(s) · deadline {timeText(p.deadlineAt)} · suggested picker {p.suggestedPicker ? `${p.suggestedPicker.name ?? '—'} (${p.suggestedPicker.openTasks} open)` : '—'}
            </p>
          </FlowCard>
        )}
      </Block>

      <ReasonDialog open={!!swap} title="Change batch" sub={swap ? `Line ${swap.lineNo} · ${swap.batchNo ?? ''} (${nf(swap.qty)} units)` : undefined} primary="Change batch" busy={w.busy} disabled={!swapTo} fieldErrors={w.fieldErrors} onClose={() => setSwap(null)} onSubmit={doSwap}>
        <FlowField label="Move to lot" required>
          <select value={swapTo} onChange={e => setSwapTo(e.target.value)} className={fieldCls}>
            <option value="">Choose a lot</option>
            {swapLots.data?.lots
              .filter(l => l.eligible && l.batchId !== swap?.batchId)
              .map(l => (
                <option key={l.positionId} value={l.positionId}>
                  {l.batchNo} · exp {l.expiryDate ?? '—'} · {l.bin?.code ?? '—'} · {nf(l.available)} available{l.recommended ? ' · FEFO' : ''}
                </option>
              ))}
          </select>
        </FlowField>
      </ReasonDialog>
      <ReasonDialog open={releaseLine !== null} title={releaseLine === 'all' ? 'Release all allocations' : `Release line ${releaseLine}`} sub="Unpicked lots go back to stock and open tasks are cancelled." primary="Release" tone="red" required={false} busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setReleaseLine(null)} onSubmit={doRelease} />
      {assignOpen && whId ? <AssignDialog shipmentId={id} warehouseId={whId} suggested={plan.data?.suggestedPicker?.userId} onClose={() => setAssignOpen(false)} onDone={reload} /> : null}
    </>
  );
}

function AssignDialog({shipmentId, warehouseId, suggested, onClose, onDone}: {shipmentId: string; warehouseId: string; suggested?: string; onClose: () => void; onDone: () => void}) {
  const ops = useLoad(sig => repo.operators({warehouseId, workArea: 'PICKING'}, sig), [warehouseId]);
  const [picker, setPicker] = useState(suggested ?? '');
  const [priority, setPriority] = useState<ShipmentPriority>('STANDARD');
  const [note, setNote] = useState('');
  const w = useWrite();
  const submit = async () => {
    const r = await w.run(key => repo.confirmAssign(shipmentId, {assigneeUserId: picker || undefined, priority, note: note.trim() || null}, {idempotencyKey: key}), {reload: onDone});
    if (r) {
      toast.success(`Task ${r.task.taskNo} assigned`);
      onDone();
      onClose();
    }
  };
  return (
    <FieldModal open title="Confirm & assign" sub="Creates the pick task and notifies the picker." primary="Confirm & assign" onPrimary={submit} onClose={onClose} busy={w.busy} error={Object.values(w.fieldErrors)[0]}>
      <FlowField label="Picker">
        <select value={picker} onChange={e => setPicker(e.target.value)} className={fieldCls}>
          <option value="">Suggested picker</option>
          {(ops.data ?? []).map(o => (
            <option key={o.userId} value={o.userId}>
              {o.name ?? o.userId} · {o.openTasks} open{o.onShift ? ' · on shift' : ''}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Priority">
        <select value={priority} onChange={e => setPriority(e.target.value as ShipmentPriority)} className={fieldCls}>
          <option value="STANDARD">Standard</option>
          <option value="PRIORITY">Priority</option>
        </select>
      </FlowField>
      <FlowField label="Note">
        <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} className={fieldCls} />
      </FlowField>
    </FieldModal>
  );
}

function ShipmentPicker() {
  const {warehouseId} = useDashScope();
  const s = useLoad(sig => repo.controlSummary({warehouseId}, sig), [warehouseId]);
  return (
    <FlowCard title="Shipments waiting for stock or a picker">
      <Block s={s}>
        {d =>
          d.needsAction.length ? (
            <ul className="divide-y divide-line">
              {d.needsAction.map(n => (
                <li key={n.shipmentId}>
                  <Link href={shipmentHref('fefo', n.shipmentId)} className="flex items-center gap-3 py-2.5 text-[0.84rem] hover:text-brand">
                    <span className="font-bold">{n.shipmentNo}</span>
                    <span className="text-ink-2">{n.orderNo}</span>
                    <span className="flex-1 truncate text-ink-3">{n.customerName ?? '—'}</span>
                    <Tag tone="orange">{n.reason.label}</Tag>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-center text-[0.84rem] text-ink-3">Nothing waiting. Open a shipment from New Orders or Allocation.</p>
          )
        }
      </Block>
    </FlowCard>
  );
}

function Page() {
  const id = useSearchParams().get('shipment');
  return (
    <FlowPage slug="fefo" section="Stock & FEFO Allocation" sectionSub="Reserve the earliest-expiring eligible lots, change a batch or release, then confirm and assign the picker." sectionSmall>
      {id ? <Fefo id={id} /> : <ShipmentPicker />}
    </FlowPage>
  );
}

export default function FefoPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Page />
    </Suspense>
  );
}
