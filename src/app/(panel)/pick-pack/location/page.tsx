'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, Check, MapPin} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, nf, timeText} from '@/components/dashboard/useDash';
import {StageTag} from '@/components/fulfilment/FlowKit';
import {ExpiryTag, FloorTabs, Gate, KV, Notice, PICKABLE, ProductImg, Progress, TaskPicker, WithIds, dayText, floorHref, nextStep, sbtn, usePickWork, type FloorIds, type PickWork} from '@/components/pickpack/FloorKit';
import {PCard, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {EmptyState} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {pickPackPickingRepository as repo} from '@/repositories/pickpack-picking.repository';
import {useCan} from '@/store/shell';

function Locator({d, ids}: {d: PickWork; ids: FloorIds}) {
  const can = useCan();
  const path = useLoad(sig => repo.pickPath(d.shipmentId, sig), [d.shipmentId]);
  const first = d.lines.find(l => l.allocationId === ids.line) ?? d.lines.find(l => l.remaining > 0) ?? d.lines[0];
  const [sel, setSel] = useState<string | undefined>(first?.allocationId);
  const line = d.lines.find(l => l.allocationId === sel) ?? first;
  const open = PICKABLE.includes(d.shipmentStatus);
  const go = nextStep(d.shipmentStatus);

  if (!line) return <PCard><EmptyState title="No reserved stock on this shipment" body="Allocate the order first; its bins appear here." /></PCard>;
  const here = {task: ids.task, shipment: ids.shipment, line: line.allocationId};

  return (
    <div className="space-y-4">
      {d.holdActive ? <Notice tone="red">This shipment is on hold. It cannot be picked until the hold is released.</Notice> : null}
      {!open ? (
        <Notice
          tone="green"
          action={
            <Link href={floorHref(go.path, ids)} className={sbtn('white')}>
              {go.label}
            </Link>
          }>
          Picking is closed for {d.shipmentNo}.
        </Notice>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <PCard title="Bin locator" sub="Stops in walking order. Only the reserved pallet and batch can be picked." action={<StageTag stage={d.shipmentStatus} />}>
          <div className="mb-4">
            <div className="mb-1.5 flex justify-between text-[0.82rem]">
              <span className="text-ink-2">
                {d.taskNo ?? d.shipmentNo} · due {timeText(d.deadlineAt)}
              </span>
              <b>
                {nf(d.picked)} / {nf(d.units)} units
              </b>
            </div>
            <Progress value={d.picked} max={d.units} label="Units picked" />
          </div>
          <ol className="space-y-2">
            {d.lines.map((l, i) => {
              const on = l.allocationId === line.allocationId;
              const done = l.remaining <= 0;
              return (
                <li key={l.allocationId}>
                  <button type="button" aria-pressed={on} onClick={() => setSel(l.allocationId)} className={cn('flex w-full min-w-0 flex-wrap items-center gap-3 rounded-2xl border p-3 text-left transition', on ? 'border-brand bg-orange-soft/50' : 'border-line hover:border-brand/50')}>
                    <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-[0.8rem] font-bold', done ? 'bg-green text-white' : on ? 'bg-brand text-white' : 'bg-muted text-ink-2')}>{done ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
                    <span className="min-w-0 flex-[1_1_130px]">
                      <span className="flex items-center gap-1.5 font-bold">
                        <MapPin size={14} className="shrink-0 text-brand" />
                        <span className="truncate">{l.bin?.code ?? 'No bin'}</span>
                      </span>
                      <span className="block truncate text-[0.76rem] text-ink-3">{[l.bin?.zone, l.bin?.rack].filter(Boolean).join(' · ') || '—'}</span>
                    </span>
                    <span className="min-w-0 flex-[2_1_180px]">
                      <span className="block truncate text-[0.86rem] font-semibold" title={l.name ?? undefined}>
                        {l.name ?? l.sku ?? '—'}
                      </span>
                      <span className="block truncate text-[0.76rem] text-ink-2">Batch {l.batchNo ?? '—'}</span>
                    </span>
                    <span className="shrink-0 text-[0.84rem]">
                      <b>{nf(l.picked)}</b> <span className="text-ink-3">/ {nf(l.qty)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="mt-4 rounded-2xl bg-muted px-4 py-3 text-[0.84rem]">
            <Block s={path} h="h-5">
              {p => (
                <span className="text-ink-2">
                  Route left: <b className="text-ink">{nf(p.stopCount)} stops</b>, {nf(p.units)} units
                  {p.stops.length ? ` · ${p.stops.map(s => s.binCode ?? 'No bin').join(' → ')}` : ''}
                </span>
              )}
            </Block>
          </div>
        </PCard>

        <PCard title="Selected bin" action={<PTag tone={line.remaining > 0 ? 'orange' : 'green'}>{line.remaining > 0 ? 'Assigned' : 'Picked'}</PTag>}>
          <p className="text-[1.6rem] leading-tight font-bold tracking-tight [overflow-wrap:anywhere]">{line.bin?.code ?? 'No bin'}</p>
          <p className="mt-1 text-[0.84rem] text-ink-2">{[line.bin?.zone, line.bin?.rack].filter(Boolean).join(' · ') || 'Zone not set'}</p>
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-muted/50 p-3">
            <ProductImg src={line.imageUrl} name={line.name} className="size-14" />
            <div className="min-w-0">
              <p className="truncate font-bold" title={line.name ?? undefined}>
                {line.name ?? '—'}
              </p>
              <p className="truncate text-[0.8rem] text-ink-2">
                SKU {line.sku ?? '—'}
                {line.packLabel ? ` · ${line.packLabel}` : ''}
              </p>
            </div>
          </div>
          <KV
            className="mt-2"
            rows={[
              ['Pallet', line.pallet ?? 'Not palletised'],
              ['Batch', line.batchNo ?? '—'],
              [
                'Expiry',
                <span key="e" className="inline-flex flex-wrap items-center justify-end gap-2">
                  {dayText(line.expiryDate)} <ExpiryTag line={line} />
                </span>,
              ],
              ['FEFO', line.isFefo ? 'Earliest expiry' : 'Batch changed by hand'],
              ['To pick', `${nf(line.remaining)} of ${nf(line.qty)} units`],
            ]}
          />
          {open && !d.holdActive ? (
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {can('inventory.pick') ? (
                <Link href={floorHref(PP.scan, here)} className={pbtn('orange', 'w-full')}>
                  Scan this bin <ArrowRight size={15} />
                </Link>
              ) : null}
              <Link href={floorHref(PP.exceptions, here)} className={pbtn('white', 'w-full')}>
                Report a problem
              </Link>
            </div>
          ) : null}
        </PCard>
      </div>
    </div>
  );
}

function Location({ids}: {ids: FloorIds}) {
  const work = usePickWork(ids);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Assigned Pallet & Bin" title="Assigned Pallet & Bin Location" subtitle="Walk to the reserved FEFO pallet, then scan it." noToday />
      <FloorTabs ids={ids} />
      <Gate s={work} has={!!(ids.task || ids.shipment)} chooser={<TaskPicker />}>
        {d => <Locator d={d} ids={ids} />}
      </Gate>
    </div>
  );
}

export default function AssignedBinLocationPage() {
  return <WithIds>{ids => <Location ids={ids} />}</WithIds>;
}
