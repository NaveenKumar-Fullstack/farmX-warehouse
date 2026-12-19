'use client';
import Link from 'next/link';
import {useState} from 'react';
import {AlertTriangle, ArrowRight, Check, Ruler, Scale, Trash2} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, nf} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {Facts} from '@/components/fulfilment/FlowScreens';
import {FloorTabs, Gate, KV, Notice, NumField, ShipmentPicker, WithIds, floorHref, inputCls, refused, toNum, type FloorIds} from '@/components/pickpack/FloorKit';
import {BoxTabs, PackKpis, PackState, boxSize, toInput, usePacking} from '@/components/pickpack/PackKit';
import {PCard, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ComingSoon, EmptyState} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {pickpackPackingRepository as repo, type PackBox, type PackingView} from '@/repositories/pickpack-packing.repository';
import {useCan} from '@/store/shell';

const text = (n: number | null) => (n === null ? '' : String(n));

/** Weight, size and seal of one open box. Saving sends every open box again, so the others stay as they are. */
function BoxForm({v, box, onSaved}: {v: PackingView; box: PackBox; onSaved: (boxNo?: number) => void}) {
  const can = useCan();
  const w = useWrite();
  const [f, setF] = useState({gross: text(box.grossKg), net: text(box.netKg), l: text(box.lengthCm), w: text(box.widthCm), h: text(box.heightCm), seal: box.sealNo ?? ''});
  const set = (k: keyof typeof f) => (x: string) => setF(s => ({...s, [k]: x}));
  const editable = box.status === 'OPEN' && v.shipment.status === 'PACKING' && !v.shipment.holdActive && can('fulfilment.manage');
  const open = v.packages.filter(b => b.status === 'OPEN');
  const at = open.findIndex(b => b.id === box.id);
  const gross = toNum(f.gross);
  const net = toNum(f.net);
  const dims = [f.l, f.w, f.h].map(toNum);
  const badDims = dims.some(d => d !== undefined && (d < 0.1 || d > 1000)) || (dims.some(d => d !== undefined) && dims.some(d => d === undefined));
  const badNet = net !== undefined && gross !== undefined && net > gross;
  const bad = gross === undefined || gross < 0.001 || gross > 5000 || badDims || badNet;

  const save = async () => {
    const r = await w.run(
      k =>
        repo.setPackages(
          v.shipment.id,
          {packages: open.map(b => (b.id === box.id ? {...toInput(b), grossKg: gross, netKg: net, lengthCm: dims[0], widthCm: dims[1], heightCm: dims[2], sealNo: f.seal.trim() || undefined} : toInput(b)))},
          {idempotencyKey: k},
        ),
      {success: `Box ${box.boxNo} saved`, onError: refused('Box not saved', () => onSaved())},
    );
    if (r) onSaved(r.packages.filter(b => b.status === 'OPEN')[at]?.boxNo);
  };
  const remove = async () => {
    const r = await w.run(k => repo.setPackages(v.shipment.id, {packages: open.filter(b => b.id !== box.id).map(toInput)}, {idempotencyKey: k}), {success: 'Box removed', onError: refused('Box not removed', () => onSaved())});
    if (r) onSaved();
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#f6d2b4] bg-[#fff8f1] p-5 dark:bg-orange-soft/40">
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface text-brand">
            <Scale size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">Weighing station</p>
            <p className="text-[0.82rem] text-ink-2">Put box {box.boxNo} on the scale and enter the reading.</p>
          </div>
          <span className="flex items-center gap-2 text-[0.78rem] text-ink-2">
            Live scale <ComingSoon />
          </span>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <NumField label="Gross weight" value={f.gross} onChange={set('gross')} unit="kg" disabled={!editable} />
          <NumField label="Net weight (contents)" value={f.net} onChange={set('net')} unit="kg" disabled={!editable} error={badNet ? 'Net cannot be more than gross' : undefined} />
        </div>
      </div>
      <div>
        <p className="mb-3 flex items-center gap-2 font-bold">
          <Ruler size={16} className="text-brand" /> Dimensions and seal
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <NumField label="Length" value={f.l} onChange={set('l')} unit="cm" disabled={!editable} />
          <NumField label="Width" value={f.w} onChange={set('w')} unit="cm" disabled={!editable} />
          <NumField label="Height" value={f.h} onChange={set('h')} unit="cm" disabled={!editable} />
        </div>
        {badDims ? <p className="mt-2 text-[0.8rem] text-red">Enter all three sides, 0.1 to 1000 cm.</p> : null}
        <label className="mt-4 block">
          <span className="text-[0.78rem] font-semibold text-ink-2">Seal number</span>
          <input value={f.seal} onChange={e => set('seal')(e.target.value)} maxLength={40} disabled={!editable} placeholder="Scan or type the seal" className={cn(inputCls, 'mt-1.5')} />
        </label>
      </div>
      {editable ? (
        <div className="flex flex-wrap gap-2.5">
          <button type="button" disabled={w.busy} onClick={() => void remove()} className={pbtn('white')}>
            <Trash2 size={15} /> Repack (remove box)
          </button>
          <button type="button" disabled={w.busy || bad} onClick={() => void save()} className={pbtn('orange', 'flex-1')}>
            {w.busy ? 'Saving…' : 'Save measurements'}
          </button>
        </div>
      ) : box.status !== 'OPEN' ? (
        <Notice tone={box.status === 'VERIFIED' ? 'green' : 'red'}>{box.status === 'VERIFIED' ? 'This box is verified. Change its weight in the QC step, which checks it again.' : `QC found a problem: ${box.issueNote ?? 'see the QC step'}. Fix it and check the box again there.`}</Notice>
      ) : null}
    </div>
  );
}

function Weighing({v, reload}: {v: PackingView; reload: () => void}) {
  const id = v.shipment.id;
  const [boxNo, setBoxNo] = useState<number | undefined>(undefined);
  const rec = useLoad(sig => repo.cartonisation(id, sig), [id]);
  const box = v.packages.find(b => b.boxNo === boxNo) ?? v.packages.find(b => b.status === 'OPEN' && b.grossKg === null) ?? v.packages[0];
  const weighed = v.packages.length > 0 && v.packages.every(b => b.grossKg !== null);
  if (!box)
    return (
      <PCard>
        <EmptyState title="No box yet" body="Choose the box at the packing station, then weigh it here." />
        <div className="flex justify-center pb-4">
          <Link href={floorHref(PP.station, {shipment: id})} className={pbtn('orange')}>
            Choose a box <ArrowRight size={15} />
          </Link>
        </div>
      </PCard>
    );
  const weightCheck = box.rangeChecks.find(c => c.key === 'WEIGHT');
  const diff = box.grossKg !== null && box.expectedGrossKg !== null ? box.grossKg - box.expectedGrossKg : null;
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <PCard title="Weigh and measure" sub="One box at a time.">
        <BoxTabs boxes={v.packages} value={box.boxNo} onChange={setBoxNo} />
        <div className="mt-5">
          <BoxForm
            key={`${box.id}-${box.version}`}
            v={v}
            box={box}
            onSaved={n => {
              setBoxNo(n);
              reload();
            }}
          />
        </div>
      </PCard>
      <div className="min-w-0 space-y-4">
        <PCard title="Weight check" action={weightCheck ? weightCheck.ok ? <PTag tone="green" check>In range</PTag> : <PTag tone="red">Out of range</PTag> : <PTag>Not checked</PTag>}>
          <KV
            rows={[
              ['Measured', box.grossKg === null ? '—' : `${nf(box.grossKg, 3)} kg`],
              ['Expected', box.expectedGrossKg === null ? '—' : `${nf(box.expectedGrossKg, 3)} kg`],
              ['Allowed difference', box.toleranceKg === null ? '—' : `± ${nf(box.toleranceKg, 3)} kg`],
              ['Difference', diff === null ? '—' : `${diff > 0 ? '+' : ''}${nf(diff, 3)} kg`],
              ['Volumetric', box.dimWeightKg === null ? '—' : `${nf(box.dimWeightKg, 3)} kg`],
              ['Chargeable', box.chargeableKg === null ? '—' : `${nf(box.chargeableKg, 3)} kg`],
            ]}
          />
          {weightCheck && !weightCheck.ok ? (
            <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl bg-red-soft px-3.5 py-2.5 text-[0.84rem] font-medium text-red">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" /> The weight does not match the contents. Open the box and check the items.
            </p>
          ) : box.expectedGrossKg === null ? (
            <p className="mt-3 text-[0.8rem] text-ink-3">The expected weight appears when the net weight and the box type are known.</p>
          ) : null}
        </PCard>
        <PCard title="Package details">
          <Facts
            rows={[
              ['Label', box.code ?? '—'],
              ['Box type', box.material?.name ?? box.packageType],
              ['Size', boxSize(box)],
              ['Seal', box.sealNo ?? '—'],
              ['Shipper', box.shipperTag ?? '—'],
              ['Temperature', box.tempMinC === null || box.tempMaxC === null ? '—' : `${nf(box.tempMinC, 1)} to ${nf(box.tempMaxC, 1)} °C`],
            ]}
          />
          <div className="mt-4 rounded-xl bg-muted px-3.5 py-2.5 text-[0.82rem] text-ink-2">
            <Block s={rec} h="h-5">{c => <span>{c.recommended ? `Recommended: ${nf(c.recommended.packageCount)} × ${c.recommended.material.name}` : 'No box recommendation for this shipment'}</span>}</Block>
          </div>
        </PCard>
        <PCard title="Shipping readiness">
          <ul className="space-y-2.5 text-[0.86rem]">
            {[
              {t: 'All items scanned', ok: v.readiness.allScanned && v.totals.picked > 0},
              {t: 'Every box weighed', ok: weighed},
              {t: 'Every box verified in QC', ok: v.readiness.allVerified},
            ].map(x => (
              <li key={x.t} className="flex items-center gap-2.5">
                <span className={cn('grid size-5 shrink-0 place-items-center rounded-full', x.ok ? 'bg-green text-white' : 'border border-line-strong')}>{x.ok ? <Check size={12} strokeWidth={3} /> : null}</span>
                <span className={cn(!x.ok && 'text-ink-2')}>{x.t}</span>
              </li>
            ))}
          </ul>
          <Link href={floorHref(PP.qc, {shipment: id})} className={pbtn(weighed ? 'orange' : 'white', 'mt-4 w-full')}>
            Continue to QC <ArrowRight size={15} />
          </Link>
        </PCard>
      </div>
    </div>
  );
}

function WeightScreen({ids}: {ids: FloorIds}) {
  const pack = usePacking(ids);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Weight Check" title="Weight & Dimension Check" subtitle="Weigh and measure every box before sealing it." noToday />
      <FloorTabs ids={ids} />
      <Gate s={pack} has={!!(ids.task || ids.shipment)} chooser={<ShipmentPicker stage="packing" title="Choose a shipment to weigh" empty="No shipment is being packed" />}>
        {v => (
          <div className="space-y-4">
            <PackState v={v} ids={ids} screen="pack" />
            <PackKpis v={v} />
            <Weighing v={v} reload={pack.retry} />
          </div>
        )}
      </Gate>
    </div>
  );
}

export default function WeightCheckPage() {
  return <WithIds>{ids => <WeightScreen ids={ids} />}</WithIds>;
}
