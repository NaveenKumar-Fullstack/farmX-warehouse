'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {AlertTriangle, ArrowRight, Check, MapPin, ScanLine} from 'lucide-react';
import {errorMessage, isApiError} from '@/api/errors';
import {Block, ago, label, nf} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {StageTag} from '@/components/fulfilment/FlowKit';
import {FieldModal} from '@/components/gate/FieldModal';
import {ExpiryTag, FloorTabs, Gate, KV, Notice, NumField, PICKABLE, ProductImg, Progress, ScanBox, TaskPicker, WithIds, dayText, floorHref, nextStep, sbtn, refused, toNum, usePickWork, type FloorIds, type PickWork} from '@/components/pickpack/FloorKit';
import {PCard, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {EmptyState} from '@/components/ui/ApiStates';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {pickPackPickingRepository as repo, type PickLine, type ScanRefusal} from '@/repositories/pickpack-picking.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

/** Confirm a quantity without scanning (damaged label, loose units). */
function ConfirmQty({line, shipmentId, onClose, onDone}: {line: PickLine | null; shipmentId: string; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [qty, setQty] = useState(line ? String(line.remaining) : '');
  const n = toNum(qty);
  const bad = !line || n === undefined || !Number.isInteger(n) || n < 1 || n > line.remaining;
  const save = async () => {
    if (!line || bad || n === undefined) return;
    const ok = await w.run(k => repo.pick(shipmentId, [{allocationId: line.allocationId, qty: n}], {idempotencyKey: k}), {success: `${nf(n)} units picked`, onError: refused('Not picked', onDone)});
    if (ok) {
      onClose();
      onDone();
    }
  };
  return (
    <FieldModal open={!!line} title="Confirm quantity" sub={line ? `${line.name ?? line.sku ?? 'Product'} · bin ${line.bin?.code ?? '—'} · batch ${line.batchNo ?? '—'}` : undefined} primary="Confirm pick" onPrimary={() => void save()} onClose={onClose} busy={w.busy} disabled={bad}>
      <NumField label={`Units picked (up to ${nf(line?.remaining)})`} value={qty} onChange={setQty} unit="units" step={1} error={line && bad && qty !== '' ? `Enter 1 to ${line.remaining}` : undefined} />
      <p className="text-[0.86rem] text-ink-2">Scanning is safer: it checks the bin, product and batch for you.</p>
    </FieldModal>
  );
}

function Scanner({d, ids, reload}: {d: PickWork; ids: FloorIds; reload: () => void}) {
  const router = useRouter();
  const can = useCan();
  const w = useWrite();
  const first = d.lines.find(l => l.allocationId === ids.line && l.remaining > 0) ?? d.lines.find(l => l.remaining > 0);
  const [sel, setSel] = useState<string | undefined>(first?.allocationId);
  const [bin, setBin] = useState<string | null>(null);
  const [qty, setQty] = useState('1');
  const [error, setError] = useState<{text: string; expected?: ScanRefusal['expected']} | null>(null);
  const [confirm, setConfirm] = useState<PickLine | null>(null);
  const line = d.lines.find(l => l.allocationId === sel && l.remaining > 0) ?? first;
  const allDone = d.units > 0 && d.picked >= d.units;
  const allowed = can('inventory.pick') && !d.holdActive && PICKABLE.includes(d.shipmentStatus);
  const go = nextStep(d.shipmentStatus);

  const choose = (id: string) => {
    setSel(id);
    setBin(null);
    setError(null);
  };
  const scanItem = async (code: string) => {
    if (!line || !bin) return false;
    setError(null);
    const n = toNum(qty);
    const r = await w.run(k => repo.scan(d.shipmentId, {allocationId: line.allocationId, binCode: bin, code, ...(n !== undefined && Number.isInteger(n) && n > 1 ? {qty: n} : {})}, {idempotencyKey: k}), {
      onError: e => {
        if (!isApiError(e) || e.outcomeUnknown || ![409, 422].includes(e.status)) return false;
        const x = (e.details ?? {}) as ScanRefusal;
        setError({text: e.issues[0]?.message ?? errorMessage(e), expected: x.expected});
        if (x.reason === 'WRONG_BIN') setBin(null);
        return true;
      },
    });
    if (!r) return false;
    setQty('1');
    toast.success(r.lineDone ? 'Line complete' : `${nf(r.qty)} picked`, `${nf(r.picked)} picked, ${nf(r.remaining)} left on this line.`);
    if (r.lineDone) {
      const i = d.lines.findIndex(l => l.allocationId === line.allocationId);
      const next = [...d.lines.slice(i + 1), ...d.lines.slice(0, i)].find(l => l.remaining > 0);
      if (next) setSel(next.allocationId);
      if (next?.binId !== line.binId) setBin(null);
    }
    reload();
    return true;
  };
  const complete = async () => {
    const r = await w.run(k => repo.complete(d.shipmentId, undefined, {idempotencyKey: k}), {success: 'Picking completed', onError: refused('Picking is not complete', reload)});
    if (r) router.push(floorHref(PP.station, {task: ids.task, shipment: d.shipmentId}));
  };

  return (
    <div className="space-y-4">
      {d.holdActive ? <Notice tone="red">This shipment is on hold. It cannot be picked until the hold is released.</Notice> : null}
      {!PICKABLE.includes(d.shipmentStatus) ? (
        <Notice
          tone="green"
          action={
            <Link href={floorHref(go.path, {task: ids.task, shipment: d.shipmentId})} className={sbtn('white')}>
              {go.label}
            </Link>
          }>
          Picking is closed for {d.shipmentNo}.
        </Notice>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <PCard title="Scan the bin, then the product" sub={`${d.taskNo ?? d.shipmentNo} · ${nf(d.picked)} of ${nf(d.units)} units picked`} action={<StageTag stage={d.shipmentStatus} />}>
          <Progress value={d.picked} max={d.units} label="Units picked" />
          {line ? (
            <>
              <div className="mt-5 flex flex-col items-center rounded-2xl border-2 border-dashed border-[#f6b78f] bg-[#fff8f1] px-4 py-8 text-center dark:bg-orange-soft/40">
                <span className="grid size-[84px] place-items-center rounded-2xl border-2 border-brand bg-surface text-brand">{bin ? <ScanLine size={38} /> : <MapPin size={38} />}</span>
                <p className="mt-4 text-[1.1rem] font-bold">{bin ? 'Scan the product' : `Go to bin ${line.bin?.code ?? '—'}`}</p>
                <p className="mt-1 max-w-md text-[0.86rem] text-ink-2">{bin ? 'Unit QR, carton label, GS1 or product barcode.' : 'Scan the bin label or the pallet label.'}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {[
                    {t: 'Bin', on: !!bin},
                    {t: 'Product and batch', on: false},
                  ].map(s => (
                    <span key={s.t} className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[0.78rem] font-medium', s.on ? 'border-green/30 bg-green-soft text-green' : 'border-line bg-surface text-ink-2')}>
                      {s.on ? <Check size={12} strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-ink-3" />}
                      {s.t}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-4 space-y-3">
                {bin ? (
                  <>
                    <div className="flex flex-wrap items-center gap-3 text-[0.86rem]">
                      <span className="min-w-0 flex-1">
                        Scanned bin <b className="[overflow-wrap:anywhere]">{bin}</b>
                      </span>
                      <button type="button" onClick={() => setBin(null)} className="font-semibold text-brand hover:underline">
                        Change bin
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_130px] sm:items-end">
                      <ScanBox key="item" id="pp-item" name="Product" placeholder="Scan or type the product code" busy={w.busy} disabled={!allowed} auto invalid={!!error} onScan={scanItem} />
                      <NumField label="Units per barcode scan" value={qty} onChange={setQty} step={1} disabled={!allowed} />
                    </div>
                  </>
                ) : (
                  <ScanBox
                    key="bin"
                    id="pp-bin"
                    name="Bin"
                    placeholder="Scan or type the bin or pallet code"
                    disabled={!allowed}
                    auto
                    invalid={!!error}
                    button="Next"
                    onScan={async code => {
                      setError(null);
                      setBin(code);
                      return true;
                    }}
                  />
                )}
                {error ? (
                  <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-red/30 bg-red-soft px-4 py-3 text-[0.86rem] text-red">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold">{error.text}</p>
                      {error.expected ? <p className="mt-0.5">Expected {[error.expected.binCode && `bin ${error.expected.binCode}`, error.expected.sku && `SKU ${error.expected.sku}`, error.expected.batchNo && `batch ${error.expected.batchNo}`].filter(Boolean).join(' · ') || 'the reserved stock'}</p> : null}
                      <Link href={floorHref(PP.exceptions, {task: ids.task, shipment: ids.shipment, line: line.allocationId})} className="mt-1 inline-block font-semibold underline">
                        Report a problem
                      </Link>
                    </div>
                  </div>
                ) : null}
                {!can('inventory.pick') ? <p className="text-[0.84rem] text-ink-3">Your role can view this task but not pick it.</p> : null}
              </div>
            </>
          ) : d.lines.length ? (
            <div className="mt-5 flex flex-col items-center rounded-2xl border border-green/30 bg-green-soft/60 px-4 py-10 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-green text-white">
                <Check size={28} strokeWidth={3} />
              </span>
              <p className="mt-4 text-[1.1rem] font-bold">Every unit is picked</p>
              <p className="mt-1 text-[0.86rem] text-ink-2">Review the pick, or send it straight to packing.</p>
            </div>
          ) : (
            <EmptyState title="No reserved stock on this shipment" body="Allocate the order first; its lines appear here." />
          )}
          {d.lines.length ? (
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href={floorHref(PP.review, {task: ids.task, shipment: ids.shipment})} className={pbtn('white', 'flex-1')}>
                Review pick
              </Link>
              {allowed && allDone ? (
                <button type="button" disabled={w.busy} onClick={() => void complete()} className={pbtn('orange', 'flex-1')}>
                  Complete and send to packing <ArrowRight size={15} />
                </button>
              ) : null}
            </div>
          ) : null}
        </PCard>

        <div className="min-w-0 space-y-4">
          {line ? (
            <PCard title="Expected product" action={line.isFefo ? <PTag tone="green">FEFO</PTag> : <PTag tone="amber">Batch changed</PTag>}>
              <div className="flex items-center gap-3 rounded-2xl border border-[#f6d2b4] bg-[#fff8f1] p-3.5 dark:bg-orange-soft/40">
                <ProductImg src={line.imageUrl} name={line.name} className="size-14" />
                <div className="min-w-0">
                  <p className="font-bold [overflow-wrap:anywhere]">{line.name ?? '—'}</p>
                  <p className="truncate text-[0.8rem] text-ink-2">
                    SKU {line.sku ?? '—'}
                    {line.packLabel ? ` · ${line.packLabel}` : ''}
                  </p>
                </div>
              </div>
              <KV
                className="mt-2"
                rows={[
                  ['Bin', line.bin?.code ?? '—'],
                  ['Pallet', line.pallet ?? 'Not palletised'],
                  ['Batch', line.batchNo ?? '—'],
                  [
                    'Expiry',
                    <span key="e" className="inline-flex flex-wrap items-center justify-end gap-2">
                      {dayText(line.expiryDate)} <ExpiryTag line={line} />
                    </span>,
                  ],
                  ['Left to pick', `${nf(line.remaining)} of ${nf(line.qty)} units`],
                ]}
              />
              {allowed ? (
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <button type="button" onClick={() => setConfirm(line)} className={pbtn('outline-orange', 'w-full px-3!')}>
                    Confirm quantity
                  </button>
                  <Link href={floorHref(PP.exceptions, {task: ids.task, shipment: ids.shipment, line: line.allocationId})} className={pbtn('white', 'w-full px-3!')}>
                    Short pick
                  </Link>
                </div>
              ) : null}
            </PCard>
          ) : null}
          <PCard title="Lines">
            <ul className="space-y-1.5">
              {d.lines.map(l => {
                const done = l.remaining <= 0;
                return (
                  <li key={l.allocationId}>
                    <button type="button" disabled={done} aria-pressed={l.allocationId === line?.allocationId} onClick={() => choose(l.allocationId)} className={cn('flex w-full min-w-0 items-center gap-3 rounded-xl px-2.5 py-2 text-left text-[0.84rem] transition', l.allocationId === line?.allocationId ? 'bg-orange-soft' : 'hover:bg-muted')}>
                      <span className={cn('grid size-6 shrink-0 place-items-center rounded-full', done ? 'bg-green text-white' : 'border border-line-strong')}>{done ? <Check size={12} strokeWidth={3} /> : null}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{l.name ?? l.sku ?? '—'}</span>
                        <span className="block truncate text-[0.74rem] text-ink-3">
                          {l.bin?.code ?? 'No bin'} · {l.batchNo ?? '—'}
                        </span>
                      </span>
                      <span className="shrink-0">
                        {nf(l.picked)}/{nf(l.qty)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </PCard>
          <LastScans shipmentId={d.shipmentId} tick={d.picked} />
        </div>
      </div>
      <ConfirmQty key={confirm?.allocationId ?? 'none'} line={confirm} shipmentId={d.shipmentId} onClose={() => setConfirm(null)} onDone={reload} />
    </div>
  );
}

/** Latest pick scans of this shipment, out of the last 50 of the warehouse scope. */
function LastScans({shipmentId, tick}: {shipmentId: string; tick: number}) {
  const s = useLoad(sig => repo.scans({stage: 'PICK', limit: 50}, sig), [tick]);
  return (
    <PCard title="Latest scans">
      <Block s={s} h="h-16">
        {p => {
          const rows = p.items.filter(x => x.shipmentId === shipmentId).slice(0, 5);
          return rows.length ? (
            <ul className="divide-y divide-line text-[0.82rem]">
              {rows.map(x => (
                <li key={x.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate">{x.code ?? '—'}</span>
                  <span className={cn('shrink-0 font-semibold', x.ok ? 'text-green' : 'text-red')}>{x.ok ? 'OK' : label(x.result)}</span>
                  <span className="shrink-0 text-ink-3">{ago(x.at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[0.84rem] text-ink-3">No recent scans for this shipment.</p>
          );
        }}
      </Block>
    </PCard>
  );
}

function ScanScreen({ids}: {ids: FloorIds}) {
  const work = usePickWork(ids);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Scan & Pick" title="Scan Product & Pallet" subtitle="The bin, product and batch must match the reserved stock." noToday />
      <FloorTabs ids={ids} />
      <Gate s={work} has={!!(ids.task || ids.shipment)} chooser={<TaskPicker />}>
        {d => <Scanner d={d} ids={ids} reload={work.retry} />}
      </Gate>
    </div>
  );
}

export default function ScanProductPage() {
  return <WithIds>{ids => <ScanScreen ids={ids} />}</WithIds>;
}
