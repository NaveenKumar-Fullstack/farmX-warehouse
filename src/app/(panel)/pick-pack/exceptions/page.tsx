'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, Check, CircleCheck, TriangleAlert} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {CountTabs, ReasonDialog, Rows, useList} from '@/components/fulfilment/FlowScreens';
import {FieldModal, FlowField} from '@/components/gate/FieldModal';
import {EvidenceInput, FloorTabs, Gate, KV, Notice, NumField, PICKABLE, TaskPicker, WithIds, areaCls, dayText, floorHref, inputCls, refused, toNum, usePickWork, type Evidence, type FloorIds, type PickWork} from '@/components/pickpack/FloorKit';
import {PCard, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {cn} from '@/lib/hooks';
import {SHORT_REASONS, pickVerifyRepository as repo, type ShortPick, type ShortReason, type ShortStatus} from '@/repositories/pickpack-verify.repository';
import {useCan, useMe} from '@/store/shell';
import type {StatusTone} from '@/types';

const REASON_LABEL: Record<ShortReason, string> = {NOT_FOUND: 'Not found', DAMAGED: 'Damaged', EXPIRED: 'Expired', WRONG_ITEM: 'Wrong item', QTY_MISMATCH: 'Fewer units', OTHER: 'Other'};
const TONE: Record<ShortStatus, StatusTone> = {OPEN: 'amber', REALLOCATED: 'green', ESCALATED: 'red', CANCELLED: 'grey'};
const STEPS = [
  {title: 'Picker reports', note: 'Line, quantity, reason and photos'},
  {title: 'Supervisor decides', note: 'Not the person who reported it'},
  {title: 'Stock is replaced or the case is escalated', note: 'The next FEFO batch, or an exception case'},
  {title: 'Picking continues', note: 'The shipment can be completed again'},
];

function ReportForm({d, ids, onDone}: {d: PickWork; ids: FloorIds; onDone: () => void}) {
  const can = useCan();
  const w = useWrite();
  const open = d.lines.filter(l => l.remaining > 0);
  const [lineId, setLineId] = useState(open.find(l => l.allocationId === ids.line)?.allocationId ?? open[0]?.allocationId ?? '');
  const [reason, setReason] = useState<ShortReason>('NOT_FOUND');
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<Evidence[]>([]);
  const [last, setLast] = useState<ShortPick | null>(null);
  const line = open.find(l => l.allocationId === lineId) ?? open[0];
  const n = toNum(qty);
  const bad = !line || n === undefined || !Number.isInteger(n) || n < 1 || n > line.remaining;
  const closed = !PICKABLE.includes(d.shipmentStatus);

  const submit = async () => {
    if (!line || bad || n === undefined) return;
    const r = await w.run(k => repo.report(d.shipmentId, {allocationId: line.allocationId, shortQty: n, reasonCode: reason, ...(note.trim() ? {note: note.trim()} : {}), ...(files.length ? {evidenceKeys: files.map(f => f.key)} : {})}, {idempotencyKey: k}), {
      success: 'Short pick reported',
      onError: refused('Could not report the short pick', onDone),
    });
    if (!r) return;
    setLast(r);
    setQty('');
    setNote('');
    setFiles([]);
    onDone();
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <PCard title="Report a short pick" sub={`${d.taskNo ?? d.shipmentNo}${d.taskNo ? ` · ${d.shipmentNo}` : ''}`} icon={<TriangleAlert size={18} />}>
        {closed ? (
          <Notice>This shipment is past picking, so a short pick can no longer be reported on it.</Notice>
        ) : !line ? (
          <Notice tone="green">Every line is picked. There is nothing to report.</Notice>
        ) : !can('inventory.pick') ? (
          <Notice>Your role can view short picks but not report one.</Notice>
        ) : (
          <div className="space-y-5">
            {last ? (
              <Notice tone="green">
                {last.spNo} was sent to the supervisor. Report another line below if needed.
              </Notice>
            ) : null}
            <label className="block">
              <span className="text-[0.82rem] font-semibold text-ink-2">Line</span>
              <select value={line.allocationId} onChange={e => setLineId(e.target.value)} className={cn(inputCls, 'mt-1.5')}>
                {open.map(l => (
                  <option key={l.allocationId} value={l.allocationId}>
                    {l.name ?? l.sku ?? 'Product'} · {l.bin?.code ?? 'no bin'} · batch {l.batchNo ?? '—'}
                  </option>
                ))}
              </select>
            </label>
            <fieldset>
              <legend className="text-[0.82rem] font-semibold text-ink-2">What went wrong?</legend>
              <div role="radiogroup" className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {SHORT_REASONS.map(r => {
                  const on = reason === r;
                  return (
                    <button key={r} type="button" role="radio" aria-checked={on} onClick={() => setReason(r)} className={cn('flex h-11 min-w-0 items-center justify-center gap-2 rounded-xl border px-2 text-[0.86rem] font-semibold transition', on ? 'border-transparent bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)] text-white shadow-[0_10px_22px_-10px_#ff5a14]' : 'border-line bg-surface hover:border-brand/50')}>
                      {on ? <CircleCheck size={15} className="shrink-0" /> : null}
                      <span className="truncate">{REASON_LABEL[r]}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-[0.78rem] font-semibold text-ink-2">Still to pick</p>
                <p className="mt-1.5 flex h-11 items-center rounded-xl border border-line bg-muted px-3.5 font-semibold">{nf(line.remaining)} units</p>
              </div>
              <NumField label="Missing units" value={qty} onChange={setQty} unit="units" step={1} error={qty !== '' && bad ? `Enter 1 to ${line.remaining}` : undefined} />
              <div>
                <p className="text-[0.78rem] font-semibold text-ink-2">Found</p>
                <p className="mt-1.5 flex h-11 items-center rounded-xl border border-brand/30 bg-orange-soft px-3.5 font-semibold text-brand">{bad || n === undefined ? '—' : `${nf(line.remaining - n)} units`}</p>
              </div>
            </div>
            <label className="block">
              <span className="text-[0.82rem] font-semibold text-ink-2">What did you see? (optional)</span>
              <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={500} className={cn(areaCls, 'mt-1.5')} />
            </label>
            <EvidenceInput items={files} onChange={setFiles} title="Attach photo or PDF" />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Link href={floorHref(PP.scan, {task: ids.task, shipment: ids.shipment, line: line.allocationId})} className={pbtn('white')}>
                Back to picking
              </Link>
              <button type="button" disabled={bad || w.busy} onClick={() => void submit()} className={pbtn('orange')}>
                {w.busy ? 'Sending…' : 'Report short pick'} <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}
      </PCard>
      <PCard title="Review and escalation">
        <ol className="space-y-4">
          {STEPS.map((s, i) => {
            const done = !!last && i === 0;
            return (
              <li key={s.title} className="flex items-start gap-3">
                <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-[0.78rem] font-bold', done ? 'bg-green text-white' : 'bg-orange-soft text-brand')}>{done ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
                <div className="min-w-0">
                  <p className="text-[0.88rem] font-semibold">{s.title}</p>
                  <p className="text-[0.8rem] text-ink-2">{s.note}</p>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-5 rounded-2xl border border-red/30 bg-red-soft px-4 py-3 text-[0.82rem] leading-relaxed text-red">Picking cannot be completed while a short pick is open. Never replace a product or batch by hand.</p>
      </PCard>
    </div>
  );
}

/** Supervisor: take the next FEFO batch, or another lot with a reason. */
function ReallocateDialog({id, onClose, onDone}: {id: string | null; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const d = useLoad(async sig => (id ? repo.shortPick(id, sig) : null), [id]);
  const [pos, setPos] = useState('');
  const [why, setWhy] = useState('');
  const sp = d.data && d.data.id === id ? d.data : null;
  const lots = sp?.nextFefo ?? [];
  const chosen = lots.find(l => l.positionId === pos);
  const other = !!chosen && !chosen.recommended;
  const save = async () => {
    if (!sp) return;
    const r = await w.run(k => repo.reallocate(sp.id, {expectedVersion: sp.version, ...(chosen ? {positionId: chosen.positionId} : {}), ...(why.trim() ? {reason: why.trim()} : {})}, {idempotencyKey: k}), {success: 'Replacement reserved', onError: refused('Could not replace the stock', onDone)});
    if (r) {
      onClose();
      onDone();
    }
  };
  return (
    <FieldModal open={!!id} title="Reserve replacement stock" sub={sp ? `${sp.spNo} · ${nf(sp.shortQty)} units of ${sp.variant.name ?? sp.variant.sku ?? 'the product'}` : undefined} primary="Reserve" onPrimary={() => void save()} onClose={onClose} busy={w.busy} disabled={!sp || !lots.length || (other && why.trim().length < 5)}>
      {d.status === 'error' || !sp ? (
        <Block s={{...d, data: undefined}}>{() => null}</Block>
      ) : lots.length ? (
        <div role="radiogroup" aria-label="Replacement batch" className="space-y-2">
          {lots.map(l => {
            const on = chosen ? chosen.positionId === l.positionId : l.recommended;
            return (
              <button key={l.positionId} type="button" role="radio" aria-checked={on} onClick={() => setPos(l.positionId)} className={cn('flex w-full min-w-0 flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border px-4 py-3 text-left text-[0.88rem]', on ? 'border-brand bg-orange-soft' : 'border-line hover:border-brand/50')}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">Batch {l.batchNo}</span>
                  <span className="block truncate text-[0.8rem] text-ink-2">
                    {l.bin?.code ?? 'No bin'} · expires {dayText(l.expiryDate)}
                  </span>
                </span>
                <span>{nf(l.available)} available</span>
                {l.recommended ? <PTag tone="green">Next FEFO</PTag> : null}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-[0.92rem] text-ink-2">No other eligible batch is in stock here. Escalate the case instead.</p>
      )}
      {other ? (
        <FlowField label="Reason for skipping the next FEFO batch" required>
          <textarea value={why} onChange={e => setWhy(e.target.value)} rows={2} maxLength={300} className={areaCls} />
        </FlowField>
      ) : null}
    </FieldModal>
  );
}

const FILTERS: {key: ShortStatus | 'all'; label: string}[] = [
  {key: 'OPEN', label: 'Open'},
  {key: 'REALLOCATED', label: 'Replaced'},
  {key: 'ESCALATED', label: 'Escalated'},
  {key: 'CANCELLED', label: 'Cancelled'},
  {key: 'all', label: 'All'},
];

function ShortPicks({shipmentId, tick, onChanged}: {shipmentId?: string; tick: number; onChanged: () => void}) {
  const can = useCan();
  const me = useMe();
  const w = useWrite();
  const {warehouseId} = useDashScope();
  const [status, setStatus] = useState<ShortStatus | 'all'>('OPEN');
  const [act, setAct] = useState<{kind: 'replace' | 'escalate' | 'cancel'; sp: ShortPick} | null>(null);
  const list = useList((p, sig) => repo.shortPicks({warehouseId: shipmentId ? undefined : warehouseId, shipmentId, status, cursor: p.cursor, limit: 20}, sig), [warehouseId, shipmentId, status, tick], 'cursor');
  const done = () => {
    list.retry();
    onChanged();
  };
  const sup = can('fulfilment.supervise');
  const submit = async (note: string) => {
    if (!act) return;
    const {sp, kind} = act;
    const r = await w.run(k => (kind === 'escalate' ? repo.escalate(sp.id, {note, expectedVersion: sp.version}, {idempotencyKey: k}) : repo.cancel(sp.id, {...(note ? {note} : {}), expectedVersion: sp.version}, {idempotencyKey: k})), {
      success: kind === 'escalate' ? 'Short pick escalated' : 'Short pick cancelled',
      onError: refused(kind === 'escalate' ? 'Could not escalate' : 'Could not cancel', done),
    });
    if (r) {
      setAct(null);
      done();
    }
  };
  return (
    <PCard title={shipmentId ? 'Short picks of this shipment' : 'Short picks'} action={<CountTabs tabs={FILTERS} value={status} onChange={setStatus} />}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-[0.84rem]">
          <thead>
            <tr className="border-b border-line text-[0.76rem] text-ink-2">
              <th className="py-3 pr-3 font-semibold">Short pick</th>
              <th className="px-3 font-semibold">Product</th>
              <th className="px-3 font-semibold">Bin / batch</th>
              <th className="px-3 text-right font-semibold">Missing</th>
              <th className="px-3 font-semibold">Reason</th>
              <th className="px-3 font-semibold">Reported by</th>
              <th className="px-3 font-semibold">Status</th>
              <th className="pl-3 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody>
            <Rows s={list} cols={8} empty={status === 'OPEN' ? 'No open short pick.' : 'No short picks here.'}>
              {rows =>
                rows.map(s => {
                  const mine = !!me && s.reportedBy?.userId === me.user.id;
                  return (
                    <tr key={s.id} className="border-b border-line last:border-0">
                      <td className="py-3 pr-3">
                        <p className="font-bold whitespace-nowrap">{s.spNo}</p>
                        <p className="text-[0.76rem] whitespace-nowrap text-ink-3">{s.shipment.shipmentNo ?? '—'}</p>
                      </td>
                      <td className="max-w-[200px] px-3">
                        <p className="truncate font-medium" title={s.variant.name ?? undefined}>
                          {s.variant.name ?? '—'}
                        </p>
                        <p className="truncate text-[0.76rem] text-ink-3">{s.variant.sku ?? '—'}</p>
                      </td>
                      <td className="px-3 whitespace-nowrap">
                        <p>{s.bin?.code ?? '—'}</p>
                        <p className="text-[0.76rem] text-ink-3">{s.batch.batchNo ?? '—'}</p>
                      </td>
                      <td className="px-3 text-right">
                        <b>{nf(s.shortQty)}</b> <span className="text-ink-3">/ {nf(s.expectedQty)}</span>
                      </td>
                      <td className="max-w-[170px] px-3">
                        <p>{REASON_LABEL[s.reasonCode] ?? label(s.reasonCode)}</p>
                        <p className="truncate text-[0.76rem] text-ink-3" title={s.note ?? undefined}>
                          {s.note || (s.evidenceKeys.length ? `${s.evidenceKeys.length} files` : '')}
                        </p>
                      </td>
                      <td className="px-3">
                        <p className="max-w-[140px] truncate">{s.reportedBy?.name ?? '—'}</p>
                        <p className="text-[0.76rem] whitespace-nowrap text-ink-3">{timeText(s.createdAt)}</p>
                      </td>
                      <td className="px-3">
                        <PTag tone={TONE[s.status] ?? 'grey'}>{label(s.status)}</PTag>
                      </td>
                      <td className="pl-3 text-right whitespace-nowrap">
                        {s.status === 'OPEN' ? (
                          <span className="inline-flex gap-3 text-[0.82rem] font-semibold">
                            {sup && !mine ? (
                              <>
                                <button type="button" onClick={() => setAct({kind: 'replace', sp: s})} className="text-brand hover:underline">
                                  Replace
                                </button>
                                <button type="button" onClick={() => setAct({kind: 'escalate', sp: s})} className="text-red hover:underline">
                                  Escalate
                                </button>
                              </>
                            ) : null}
                            {sup || (mine && can('inventory.pick')) ? (
                              <button type="button" onClick={() => setAct({kind: 'cancel', sp: s})} className="text-ink-2 hover:underline">
                                Cancel
                              </button>
                            ) : null}
                            {!sup && !mine ? <span className="font-normal text-ink-3">Waiting for supervisor</span> : null}
                          </span>
                        ) : (
                          <span className="text-ink-3">{timeText(s.resolvedAt)}</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              }
            </Rows>
          </tbody>
        </table>
      </div>
      {list.pager}
      <ReallocateDialog key={act?.kind === 'replace' ? act.sp.id : 'none'} id={act?.kind === 'replace' ? act.sp.id : null} onClose={() => setAct(null)} onDone={done} />
      <ReasonDialog open={act?.kind === 'escalate'} title="Escalate short pick" sub={act ? `${act.sp.spNo} · an exception case is opened for it.` : undefined} primary="Escalate" tone="red" busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setAct(null)} onSubmit={r => void submit(r)} />
      <ReasonDialog open={act?.kind === 'cancel'} title="Cancel short pick" sub={act ? `${act.sp.spNo} · use this when the stock was found after all.` : undefined} primary="Cancel short pick" required={false} busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setAct(null)} onSubmit={r => void submit(r)} />
      {shipmentId ? null : <KV className="mt-2 border-t border-line" rows={[['Other order problems', <Link key="l" href="/fulfilment/exceptions" className="text-brand hover:underline">Open order exceptions</Link>]]} />}
    </PCard>
  );
}

function ExceptionsScreen({ids}: {ids: FloorIds}) {
  const has = !!(ids.task || ids.shipment);
  const work = usePickWork(ids);
  const [tick, setTick] = useState(0);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Picking Exceptions" title="Picking Exceptions" subtitle="Report missing or damaged stock and get a replacement batch." noToday />
      <FloorTabs ids={ids} />
      {has ? (
        <Gate s={work} has chooser={null}>
          {d => (
            <div className="space-y-5">
              <ReportForm
                d={d}
                ids={ids}
                onDone={() => {
                  work.retry();
                  setTick(t => t + 1);
                }}
              />
              <ShortPicks shipmentId={d.shipmentId} tick={tick} onChanged={work.retry} />
            </div>
          )}
        </Gate>
      ) : (
        <>
          <ShortPicks tick={tick} onChanged={() => undefined} />
          <TaskPicker />
        </>
      )}
    </div>
  );
}

export default function PickingExceptionsPage() {
  return <WithIds>{ids => <ExceptionsScreen ids={ids} />}</WithIds>;
}
