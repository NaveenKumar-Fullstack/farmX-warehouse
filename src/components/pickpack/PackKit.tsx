'use client';
/** Pieces shared by the packing screens (verify, weight, station, QC, dispatch): data, header card, pack scan, box list. */
import Link from 'next/link';
import {useState} from 'react';
import {AlertTriangle, ArrowRight, Check} from 'lucide-react';
import {errorMessage, isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {StageTag} from '@/components/fulfilment/FlowKit';
import {KpiRow} from '@/components/fulfilment/FlowScreens';
import {cn} from '@/lib/hooks';
import {pickpackPackingRepository as repo, type PackBox, type PackageInput, type PackingView} from '@/repositories/pickpack-packing.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';
import {KV, Notice, NumField, Progress, ScanBox, dayText, floorHref, nextStep, sbtn, toNum, useShipmentId, type FloorIds} from './FloorKit';
import {PCard, PTag} from './PickKit';

/** The packing view of `?shipment=` (or of the task's shipment). */
export function usePacking(ids: FloorIds) {
  const id = useShipmentId(ids);
  const s = useLoad<PackingView | null>(async sig => (id.data ? repo.packing(id.data, sig) : null), [id.data]);
  if (id.status === 'error') return {...s, data: undefined, status: 'error' as const, error: id.error, retry: id.retry};
  return s;
}

export const boxSize = (b: Pick<PackBox, 'lengthCm' | 'widthCm' | 'heightCm'>) => (b.lengthCm && b.widthCm && b.heightCm ? `${nf(b.lengthCm, 1)} × ${nf(b.widthCm, 1)} × ${nf(b.heightCm, 1)} cm` : '—');
/** An OPEN box as the save route takes it (saving replaces every OPEN box, so the others go back unchanged). */
export const toInput = (b: PackBox): PackageInput => ({
  ...(b.material ? {materialId: b.material.id} : {}),
  packageType: b.packageType,
  count: 1,
  ...(b.lengthCm ? {lengthCm: b.lengthCm} : {}),
  ...(b.widthCm ? {widthCm: b.widthCm} : {}),
  ...(b.heightCm ? {heightCm: b.heightCm} : {}),
  ...(b.grossKg ? {grossKg: b.grossKg} : {}),
  ...(b.netKg ? {netKg: b.netKg} : {}),
  ...(b.shipperTag ? {shipperTag: b.shipperTag} : {}),
  ...(b.loggerSerial ? {loggerSerial: b.loggerSerial} : {}),
  ...(b.sealNo ? {sealNo: b.sealNo} : {}),
  ...(b.coolantCount ? {coolantCount: b.coolantCount} : {}),
  ...(b.note ? {note: b.note} : {}),
});

/** Why this shipment cannot be packed now, with the way to the right screen. */
export function PackState({v, ids, screen}: {v: PackingView; ids: FloorIds; screen: 'pack' | 'handover'}) {
  const s = v.shipment;
  const go = nextStep(s.status);
  if (s.holdActive) return <Notice tone="red">This shipment is on hold. It cannot move on until the hold is released.</Notice>;
  if (screen === 'pack' ? s.status === 'PACKING' : s.status === 'QC' || s.status === 'READY_TO_DISPATCH') return null;
  const before = ['ALLOCATED', 'ASSIGNED', 'PICKING'].includes(s.status);
  return (
    <Notice
      tone={before || screen === 'handover' ? 'amber' : 'green'}
      action={
        <Link href={floorHref(go.path, {task: ids.task, shipment: s.id})} className={sbtn('white')}>
          {go.label} <ArrowRight size={13} />
        </Link>
      }>
      {before ? `${s.shipmentNo} is not picked completely yet.` : screen === 'handover' && s.status === 'PACKING' ? `${s.shipmentNo} is still being packed.` : `Packing of ${s.shipmentNo} is finished.`}
    </Notice>
  );
}

export function PackSummary({v}: {v: PackingView}) {
  const s = v.shipment;
  return (
    <PCard title={s.order.orderNo} sub={s.shipmentNo} action={<StageTag stage={s.status} />}>
      <KV
        rows={[
          ['Customer', s.order.farmName ?? s.order.customerName ?? '—'],
          ['Packer', v.shipment.packer?.name ?? 'Not assigned'],
          ['Station', v.station?.name ?? 'Not chosen'],
          ['Due', timeText(s.slaDueAt)],
          ['Storage', s.coldRequired ? 'Cold chain' : 'Normal'],
        ]}
      />
      <div className="mt-3">
        <p className="mb-1.5 flex justify-between text-[0.82rem]">
          <span className="text-ink-2">Items scanned</span>
          <b>
            {nf(v.totals.scanned)} / {nf(v.totals.picked)}
          </b>
        </p>
        <Progress value={v.totals.scanned} max={v.totals.picked} label="Items scanned" />
      </div>
    </PCard>
  );
}

export const PackKpis = ({v}: {v: PackingView}) => (
  <KpiRow
    items={[
      {label: 'Units scanned', value: `${nf(v.totals.scanned)} / ${nf(v.totals.picked)}`, tone: v.readiness.allScanned && v.totals.picked > 0 ? 'green' : undefined},
      {label: 'Boxes', value: nf(v.totals.packages)},
      {label: 'Boxes verified', value: `${nf(v.totals.verified)} / ${nf(v.totals.packages)}`, tone: v.readiness.allVerified ? 'green' : undefined},
      {label: 'Gross weight', value: v.totals.grossKg ? `${nf(v.totals.grossKg, 2)} kg` : '—', hint: v.totals.netKg ? `Net ${nf(v.totals.netKg, 2)} kg` : undefined},
    ]}
  />
);

/** Scan picked items into the box. The backend refuses a wrong product, batch or quantity with its reason. */
export function PackScan({v, reload}: {v: PackingView; reload: () => void}) {
  const can = useCan();
  const w = useWrite();
  const [qty, setQty] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const ok = v.shipment.status === 'PACKING' && !v.shipment.holdActive && can('fulfilment.manage');
  const scan = async (code: string) => {
    setError(null);
    const n = toNum(qty);
    const r = await w.run(k => repo.scan(v.shipment.id, {code, ...(n !== undefined && Number.isInteger(n) && n > 1 ? {qty: n} : {})}, {idempotencyKey: k}), {
      onError: e => {
        if (!isApiError(e) || e.outcomeUnknown || ![409, 422].includes(e.status)) return false;
        setError(e.issues[0]?.message ?? errorMessage(e));
        return true;
      },
    });
    if (!r) return false;
    setQty('1');
    toast.success(r.allScanned ? 'All items scanned' : `${nf(r.qty)} packed`, r.allScanned ? 'Choose the box and weigh it next.' : `${nf(r.remaining)} units left to scan.`);
    reload();
    return true;
  };
  if (v.readiness.allScanned && v.totals.picked > 0) return <Notice tone="green">Every picked item is scanned and matches the order.</Notice>;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_130px] sm:items-end">
        <ScanBox id="pp-pack" name="Item" placeholder="Unit QR, carton label or barcode" busy={w.busy} disabled={!ok} auto invalid={!!error} onScan={scan} />
        <NumField label="Units per barcode scan" value={qty} onChange={setQty} step={1} disabled={!ok} />
      </div>
      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-red/30 bg-red-soft px-3.5 py-2.5 text-[0.86rem] font-medium text-red">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {error}
        </p>
      ) : null}
      {can('fulfilment.manage') ? null : <p className="text-[0.82rem] text-ink-3">Your role can view packing but not scan items.</p>}
    </div>
  );
}

export function PackLines({v}: {v: PackingView}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] text-left text-[0.84rem]">
        <thead>
          <tr className="border-b border-line text-[0.76rem] text-ink-2">
            <th className="py-3 pr-3 font-semibold">Product</th>
            <th className="px-3 font-semibold">Batch / expiry</th>
            <th className="px-3 text-right font-semibold">Picked</th>
            <th className="px-3 text-right font-semibold">Scanned</th>
            <th className="pl-3 font-semibold">Result</th>
          </tr>
        </thead>
        <tbody>
          {v.lines.length ? (
            v.lines.map(l => (
              <tr key={l.allocationId} className="border-b border-line last:border-0">
                <td className="max-w-[240px] py-3 pr-3">
                  <p className="truncate font-semibold" title={l.name ?? undefined}>
                    {l.name ?? '—'}
                  </p>
                  <p className="truncate text-[0.76rem] text-ink-3">{[l.sku, l.packLabel].filter(Boolean).join(' · ') || '—'}</p>
                </td>
                <td className="px-3 whitespace-nowrap">
                  <p>{l.batchNo ?? '—'}</p>
                  <p className="text-[0.76rem] text-ink-3">{dayText(l.expiryDate)}</p>
                </td>
                <td className="px-3 text-right">{nf(l.picked)}</td>
                <td className="px-3 text-right font-bold">{nf(l.scanned)}</td>
                <td className="pl-3">
                  {l.remaining <= 0 ? (
                    <PTag tone="green" check>
                      Matched
                    </PTag>
                  ) : (
                    <PTag tone={l.scanned > 0 ? 'amber' : 'grey'}>{nf(l.remaining)} left</PTag>
                  )}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={5} className="py-10 text-center text-ink-3">
                No picked items yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Box chips; `value` is the box number. */
export function BoxTabs({boxes, value, onChange}: {boxes: PackBox[]; value: number | undefined; onChange: (boxNo: number) => void}) {
  return (
    <div role="tablist" aria-label="Boxes" className="flex flex-wrap gap-2">
      {boxes.map(b => {
        const on = b.boxNo === value;
        return (
          <button key={b.id} type="button" role="tab" aria-selected={on} onClick={() => onChange(b.boxNo)} className={cn('inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-[0.86rem] font-semibold transition', on ? 'border-brand bg-orange-soft text-brand' : 'border-line bg-surface hover:border-brand/50')}>
            {b.status === 'VERIFIED' ? <Check size={14} strokeWidth={3} className="text-green" /> : b.status === 'ISSUE' ? <AlertTriangle size={14} className="text-red" /> : null}
            Box {b.boxNo}
          </button>
        );
      })}
    </div>
  );
}
