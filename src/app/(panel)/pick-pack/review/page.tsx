'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {ArrowRight, Check, ClipboardCheck, ScanLine, TriangleAlert} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {StageTag} from '@/components/fulfilment/FlowKit';
import {CountTabs, KpiRow} from '@/components/fulfilment/FlowScreens';
import {ExpiryTag, FloorTabs, Gate, KV, Notice, PICKABLE, ProductImg, TaskPicker, WithIds, areaCls, dayText, floorHref, nextStep, refused, sbtn, usePickWork, type FloorIds, type PickWork} from '@/components/pickpack/FloorKit';
import {PCard, PCheck, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import {pickPackPickingRepository as repo} from '@/repositories/pickpack-picking.repository';
import {pickVerifyRepository} from '@/repositories/pickpack-verify.repository';
import {useCan, useMe} from '@/store/shell';

type Filter = 'all' | 'done' | 'partial' | 'todo';

function Checklist({taskId, assignee}: {taskId: string; assignee: string | null}) {
  const can = useCan();
  const me = useMe();
  const w = useWrite();
  const task = useLoad(sig => flow.task(taskId, sig), [taskId]);
  const allowed = can('fulfilment.manage') || (!!me && me.user.id === assignee);
  return (
    <PCard title="Completion checklist" icon={<ClipboardCheck size={17} />}>
      <Block s={task} h="h-28">
        {t =>
          t.checklist.length ? (
            <ul className="space-y-3">
              {t.checklist.map(c => (
                <li key={c.key} className={cn(!allowed && 'pointer-events-none')}>
                  <PCheck
                    checked={c.done}
                    onChange={v => {
                      if (!allowed || w.busy || t.status === 'DONE' || t.status === 'CANCELLED') return;
                      void w.run(k => repo.tick(taskId, c.key, v, {idempotencyKey: k}), {onError: refused('Checklist not updated', task.retry)}).then(r => r && task.retry());
                    }}>
                    <span className={cn(c.done ? 'font-medium' : 'text-ink-2')}>{c.label}</span>
                    {c.doneAt ? <span className="block text-[0.74rem] text-ink-3">{timeText(c.doneAt)}</span> : null}
                  </PCheck>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[0.86rem] text-ink-3">No checklist is set up for this task.</p>
          )
        }
      </Block>
      {allowed ? null : <p className="mt-3 text-[0.78rem] text-ink-3">The assigned picker or a supervisor ticks this list.</p>}
    </PCard>
  );
}

function Review({d, ids, reload}: {d: PickWork; ids: FloorIds; reload: () => void}) {
  const router = useRouter();
  const can = useCan();
  const w = useWrite();
  const [filter, setFilter] = useState<Filter>('all');
  const [note, setNote] = useState('');
  const plan = useLoad(sig => flow.pickPlan(d.shipmentId, sig), [d.shipmentId]);
  const task = useLoad(async sig => (d.taskId ? flow.task(d.taskId, sig) : null), [d.taskId, d.picked]);
  const shorts = useLoad(sig => pickVerifyRepository.shortPicks({shipmentId: d.shipmentId, status: 'all', limit: 50}, sig), [d.shipmentId]);
  const people = useLoad(async sig => {
    const wh = (await flow.shipment(d.shipmentId, sig)).fulfilFrom?.id;
    return d.assigneeUserId && wh ? flow.operators({warehouseId: wh}, sig) : [];
  }, [d.shipmentId, d.assigneeUserId]);
  const picker = people.data?.find(p => p.userId === d.assigneeUserId)?.name;

  const state = (l: PickWork['lines'][number]): Exclude<Filter, 'all'> => (l.remaining <= 0 ? 'done' : l.picked > 0 ? 'partial' : 'todo');
  const count = (f: Filter) => (f === 'all' ? d.lines.length : d.lines.filter(l => state(l) === f).length);
  const rows = d.lines.filter(l => filter === 'all' || state(l) === filter);
  const left = Math.max(0, d.units - d.picked);
  const pickable = PICKABLE.includes(d.shipmentStatus);
  const go = nextStep(d.shipmentStatus);
  const here = {task: ids.task, shipment: ids.shipment};

  const complete = async () => {
    const r = await w.run(k => repo.complete(d.shipmentId, note.trim() || undefined, {idempotencyKey: k}), {
      success: 'Sent to packing',
      onError: refused('Picking is not complete', () => {
        reload();
        shorts.retry();
      }),
    });
    if (r) router.push(floorHref(PP.station, {task: ids.task, shipment: d.shipmentId}));
  };

  return (
    <div className="space-y-4">
      {d.holdActive ? <Notice tone="red">This shipment is on hold. It cannot move to packing until the hold is released.</Notice> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <PCard title={d.taskNo ?? d.shipmentNo} sub={d.taskNo ? d.shipmentNo : undefined} action={<StageTag stage={d.shipmentStatus} />}>
          <Block s={plan} h="h-24">
            {p => (
              <KV
                rows={[
                  ['Order', p.order.orderNo],
                  ['Customer', p.order.farmName ?? p.order.customerName ?? '—'],
                  ['Placed', timeText(p.order.placedAt)],
                  ['Due', timeText(d.deadlineAt)],
                ]}
              />
            )}
          </Block>
        </PCard>
        <PCard title="Picker">
          <div className="flex items-center gap-3">
            <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#2f3a4f,#5b6b86)] text-[0.95rem] font-bold text-white">
              {(picker ?? '?')
                .split(' ')
                .map(x => x[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate font-bold">{picker ?? (d.assigneeUserId ? 'Assigned picker' : 'No picker assigned')}</p>
              <p className="text-[0.8rem] text-ink-2">{d.taskStatus ? label(d.taskStatus) : '—'}</p>
            </div>
          </div>
          <KV
            className="mt-2"
            rows={[
              ['Started', timeText(task.data?.startedAt)],
              ['Finished', timeText(task.data?.completedAt)],
            ]}
          />
        </PCard>
      </div>

      <KpiRow
        items={[
          {label: 'Lines', value: nf(d.lines.length)},
          {label: 'Units to pick', value: nf(d.units)},
          {label: 'Units picked', value: nf(d.picked), tone: left === 0 && d.units > 0 ? 'green' : undefined},
          {label: 'Units left', value: nf(left), tone: left > 0 ? 'orange' : undefined},
        ]}
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-w-0 overflow-hidden rounded-[20px] border border-line bg-surface shadow-card">
          <div className="space-y-3 p-5 pb-4">
            <div>
              <h2 className="text-[1.05rem] font-bold tracking-tight">Picked items</h2>
              <p className="mt-0.5 text-[0.86rem] text-ink-2">Compare reserved and picked quantities before packing.</p>
            </div>
            <CountTabs
              tabs={(
                [
                  ['all', 'All'],
                  ['done', 'Picked'],
                  ['partial', 'Partly picked'],
                  ['todo', 'Not picked'],
                ] as const
              ).map(([key, l]) => ({key, label: l, count: count(key)}))}
              value={filter}
              onChange={setFilter}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[0.84rem]">
              <thead>
                <tr className="border-y border-line bg-muted/50 text-[0.76rem] text-ink-2">
                  <th className="py-3 pl-5 font-semibold">Product</th>
                  <th className="px-3 font-semibold">Bin</th>
                  <th className="px-3 font-semibold">Batch / expiry</th>
                  <th className="px-3 text-right font-semibold">Reserved</th>
                  <th className="px-3 text-right font-semibold">Picked</th>
                  <th className="px-5 font-semibold">Result</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map(l => {
                    const s = state(l);
                    return (
                      <tr key={l.allocationId} className="border-b border-line last:border-0">
                        <td className="py-3 pl-5">
                          <span className="flex items-center gap-3">
                            <ProductImg src={l.imageUrl} name={l.name} />
                            <span className="block max-w-[220px] min-w-0">
                              <span className="block truncate font-semibold" title={l.name ?? undefined}>
                                {l.name ?? '—'}
                              </span>
                              <span className="block truncate text-[0.76rem] text-ink-3">{l.sku ?? '—'}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-3 whitespace-nowrap">{l.bin?.code ?? '—'}</td>
                        <td className="px-3">
                          <p className="whitespace-nowrap">{l.batchNo ?? '—'}</p>
                          <p className="flex items-center gap-2 text-[0.76rem] whitespace-nowrap text-ink-3">
                            {dayText(l.expiryDate)} <ExpiryTag line={l} />
                          </p>
                        </td>
                        <td className="px-3 text-right">{nf(l.qty)}</td>
                        <td className="px-3 text-right font-bold">{nf(l.picked)}</td>
                        <td className="px-5">
                          {s === 'done' ? (
                            <PTag tone="green" check>
                              Picked
                            </PTag>
                          ) : pickable ? (
                            <Link href={floorHref(PP.scan, {...here, line: l.allocationId})} className="text-[0.82rem] font-semibold whitespace-nowrap text-brand hover:underline">
                              {nf(l.remaining)} left, scan
                            </Link>
                          ) : (
                            <PTag tone="amber">{nf(l.remaining)} short</PTag>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-ink-3">
                      No lines here.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="min-w-0 space-y-4">
          <PCard title="Short picks" icon={<TriangleAlert size={17} />}>
            <Block s={shorts} h="h-16">
              {p =>
                p.items.length ? (
                  <ul className="divide-y divide-line text-[0.84rem]">
                    {p.items.map(s => (
                      <li key={s.id} className="flex items-center gap-3 py-2.5">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">
                            {s.spNo} · {nf(s.shortQty)} units
                          </span>
                          <span className="block truncate text-[0.76rem] text-ink-3">{[label(s.reasonCode), s.variant.sku].filter(Boolean).join(' · ')}</span>
                        </span>
                        <PTag tone={s.status === 'OPEN' ? 'amber' : s.status === 'ESCALATED' ? 'red' : 'green'}>{label(s.status)}</PTag>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[0.86rem] text-ink-3">No short pick on this shipment.</p>
                )
              }
            </Block>
            <Link href={floorHref(PP.exceptions, here)} className={sbtn('white', 'mt-3 w-full')}>
              {pickable ? 'Report a short pick' : 'Open exceptions'}
            </Link>
          </PCard>

          {d.taskId ? <Checklist taskId={d.taskId} assignee={d.assigneeUserId} /> : null}

          {pickable ? (
            <PCard title="Send to packing">
              <label className="block text-[0.82rem] font-semibold text-ink-2" htmlFor="pp-note">
                Note for the packer (optional)
              </label>
              <textarea id="pp-note" value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={300} className={cn(areaCls, 'mt-2')} />
              {left > 0 ? (
                <p className="mt-3 text-[0.84rem] text-ink-2">
                  {nf(left)} units are still to pick.{' '}
                  <Link href={floorHref(PP.scan, here)} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                    <ScanLine size={13} /> Continue scanning
                  </Link>
                </p>
              ) : null}
              {can('inventory.pick') ? (
                <button type="button" disabled={w.busy || left > 0 || d.units === 0 || d.holdActive} onClick={() => void complete()} className={pbtn('orange', 'mt-4 w-full')}>
                  {w.busy ? 'Sending…' : 'Complete picking'} <ArrowRight size={15} />
                </button>
              ) : null}
            </PCard>
          ) : (
            <PCard>
              <p className="flex items-center gap-2 text-[0.9rem] font-semibold">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-green text-white">
                  <Check size={13} strokeWidth={3} />
                </span>
                Picking is closed
              </p>
              {go.path === PP.review ? null : (
                <Link href={floorHref(go.path, {task: ids.task, shipment: d.shipmentId})} className={pbtn('orange', 'mt-4 w-full')}>
                  {go.label} <ArrowRight size={15} />
                </Link>
              )}
            </PCard>
          )}
        </div>
      </div>
    </div>
  );
}

function ReviewScreen({ids}: {ids: FloorIds}) {
  const work = usePickWork(ids);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Picking Review" title="Picking Review" subtitle="Check what was picked, then send the shipment to packing." noToday />
      <FloorTabs ids={ids} />
      <Gate s={work} has={!!(ids.task || ids.shipment)} chooser={<TaskPicker />}>
        {d => <Review d={d} ids={ids} reload={work.retry} />}
      </Gate>
    </div>
  );
}

export default function PickingReviewPage() {
  return <WithIds>{ids => <ReviewScreen ids={ids} />}</WithIds>;
}
