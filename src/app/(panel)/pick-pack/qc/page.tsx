'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {ArrowRight, Camera, Check, ShieldCheck, X} from 'lucide-react';
import {label, nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {EvidenceInput, Gate, KV, Notice, NumField, PackSteps, ShipmentPicker, WithIds, areaCls, floorHref, inputCls, refused, toNum, type Evidence, type FloorIds} from '@/components/pickpack/FloorKit';
import {BoxTabs, PackState, PackSummary, usePacking} from '@/components/pickpack/PackKit';
import {PCard, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {EmptyState} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {BOX_CHECKS, pickpackPackingRepository as repo, type BoxCheck, type PackBox, type PackingView} from '@/repositories/pickpack-packing.repository';
import {useCan} from '@/store/shell';

const text = (n: number | null) => (n === null ? '' : String(n));

function BoxQc({v, box, reload}: {v: PackingView; box: PackBox; reload: () => void}) {
  const can = useCan();
  const w = useWrite();
  const [f, setF] = useState({gross: text(box.grossKg), l: text(box.lengthCm), w: text(box.widthCm), h: text(box.heightCm), seal: box.sealNo ?? ''});
  const [checks, setChecks] = useState<Partial<Record<BoxCheck, boolean>>>(() => Object.fromEntries((box.checks ?? []).map(c => [c.key, c.passed])) as Partial<Record<BoxCheck, boolean>>);
  const [photos, setPhotos] = useState<Evidence[]>(() => box.photoKeys.map((key, i) => ({key, name: `Saved photo ${i + 1}`, preview: null})));
  const [note, setNote] = useState(box.issueNote ?? '');
  const set = (k: keyof typeof f) => (x: string) => setF(s => ({...s, [k]: x}));
  const editable = v.shipment.status === 'PACKING' && !v.shipment.holdActive && can('fulfilment.manage');
  const name = (k: BoxCheck) => v.checks.find(c => c.key === k)?.label ?? label(k);

  const gross = toNum(f.gross);
  const dims = [f.l, f.w, f.h].map(toNum);
  const badDims = dims.some(d => d !== undefined && (d < 0.1 || d > 1000));
  const answered = BOX_CHECKS.every(k => checks[k] !== undefined);
  const failed = BOX_CHECKS.filter(k => checks[k] === false);
  const missing = gross === undefined || gross < 0.001 || gross > 5000 ? 'Enter the gross weight.' : badDims ? 'Sides must be 0.1 to 1000 cm.' : !answered ? 'Answer all four checks.' : checks.PHOTO_REVIEWED && !photos.length ? 'Add a photo of the sealed box.' : failed.length && !note.trim() ? 'Say what is wrong with the box.' : null;

  const submit = async () => {
    if (missing || gross === undefined) return;
    const r = await w.run(
      k =>
        repo.verifyBox(
          v.shipment.id,
          box.id,
          {
            expectedVersion: box.version,
            grossKg: gross,
            ...(dims[0] === undefined ? {} : {lengthCm: dims[0]}),
            ...(dims[1] === undefined ? {} : {widthCm: dims[1]}),
            ...(dims[2] === undefined ? {} : {heightCm: dims[2]}),
            sealNo: f.seal.trim(),
            checks: BOX_CHECKS.map(key => ({key, passed: checks[key] === true})),
            photoKeys: photos.map(p => p.key),
            ...(failed.length ? {issueNote: note.trim()} : {}),
          },
          {idempotencyKey: k},
        ),
      {success: failed.length ? `Box ${box.boxNo} marked with an issue` : `Box ${box.boxNo} verified`, onError: refused('Box not saved', reload)},
    );
    if (r) reload();
  };

  return (
    <div className="space-y-5">
      {box.status === 'ISSUE' ? <Notice tone="red">{box.issueNote ?? 'QC found a problem with this box.'} Fix it, then check the box again.</Notice> : null}
      {box.status === 'VERIFIED' ? (
        <Notice tone="green">
          Verified {timeText(box.verifiedAt)}
          {typeof box.verifiedBy === 'object' && box.verifiedBy?.name ? ` by ${box.verifiedBy.name}` : ''}.
        </Notice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <NumField label="Gross weight" value={f.gross} onChange={set('gross')} unit="kg" disabled={!editable} />
        <label className="block min-w-0">
          <span className="text-[0.78rem] font-semibold text-ink-2">Seal number</span>
          <input value={f.seal} onChange={e => set('seal')(e.target.value)} maxLength={40} disabled={!editable} placeholder="Scan or type the seal" className={cn(inputCls, 'mt-1.5')} />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <NumField label="Length" value={f.l} onChange={set('l')} unit="cm" disabled={!editable} />
        <NumField label="Width" value={f.w} onChange={set('w')} unit="cm" disabled={!editable} />
        <NumField label="Height" value={f.h} onChange={set('h')} unit="cm" disabled={!editable} />
      </div>

      <div>
        <p className="mb-2 font-bold">Checklist</p>
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {BOX_CHECKS.map(k => (
            <li key={k} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-[1_1_180px] text-[0.9rem] font-medium">{name(k)}</span>
              <span role="radiogroup" aria-label={name(k)} className="flex gap-2">
                {([true, false] as const).map(pass => {
                  const on = checks[k] === pass;
                  return (
                    <button key={String(pass)} type="button" role="radio" aria-checked={on} disabled={!editable} onClick={() => setChecks(c => ({...c, [k]: pass}))} className={cn('inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition disabled:opacity-60', on ? (pass ? 'border-green bg-green-soft text-[#128a5c] dark:text-green' : 'border-red bg-red-soft text-red') : 'border-line hover:border-brand/50')}>
                      {pass ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
                      {pass ? 'Pass' : 'Fail'}
                    </button>
                  );
                })}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="mb-2 flex items-center gap-2 font-bold">
          <Camera size={16} className="text-brand" /> Photo proof
        </p>
        <EvidenceInput items={photos} onChange={setPhotos} title="Add photo of the sealed box" photoOnly disabled={!editable} />
      </div>

      {failed.length ? (
        <label className="block">
          <span className="text-[0.82rem] font-semibold text-ink-2">What is wrong?</span>
          <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={300} disabled={!editable} className={cn(areaCls, 'mt-1.5')} />
        </label>
      ) : null}

      {editable ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-[1_1_180px] text-[0.84rem] text-ink-2">{missing ?? (failed.length ? 'The box will be held for repacking.' : 'Everything is filled in.')}</p>
          <button type="button" disabled={!!missing || w.busy} onClick={() => void submit()} className={pbtn(failed.length ? 'outline-red' : 'orange', 'min-w-[170px]')}>
            {w.busy ? 'Saving…' : failed.length ? 'Report issue' : box.status === 'VERIFIED' ? 'Verify again' : 'Pass this box'}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Finish({v, reload}: {v: PackingView; reload: () => void}) {
  const router = useRouter();
  const can = useCan();
  const w = useWrite();
  const [note, setNote] = useState('');
  const id = v.shipment.id;
  if (v.shipment.status !== 'PACKING') return null;
  const finish = async () => {
    const r = await w.run(k => repo.complete(id, note.trim() ? {note: note.trim()} : {}, {idempotencyKey: k}), {success: 'Packing completed', onError: refused('Packing is not complete', reload)});
    if (r) router.push(floorHref(PP.handover, {shipment: id}));
  };
  return (
    <PCard title="Finish packing" icon={<ShieldCheck size={17} />}>
      {v.readiness.blockers.length ? (
        <ul className="space-y-2 text-[0.86rem]">
          {v.readiness.blockers.map(b => (
            <li key={b} className="flex items-start gap-2.5">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-amber" />
              <span className="min-w-0">{b}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[0.86rem] text-ink-2">Every item is scanned and every box is verified.</p>
      )}
      <label className="mt-4 block">
        <span className="text-[0.82rem] font-semibold text-ink-2">Inspector note (optional)</span>
        <textarea value={note} onChange={e => setNote(e.target.value)} rows={2} maxLength={300} className={cn(areaCls, 'mt-1.5')} />
      </label>
      {can('fulfilment.manage') ? (
        <button type="button" disabled={!v.readiness.canComplete || v.shipment.holdActive || w.busy} onClick={() => void finish()} className={pbtn('orange', 'mt-3 w-full')}>
          {w.busy ? 'Finishing…' : 'Complete packing'} <ArrowRight size={15} />
        </button>
      ) : null}
      {!v.readiness.allScanned ? (
        <Link href={floorHref(PP.station, {shipment: id})} className={pbtn('white', 'mt-2.5 w-full')}>
          Scan the remaining items
        </Link>
      ) : null}
    </PCard>
  );
}

function Qc({v, ids, reload}: {v: PackingView; ids: FloorIds; reload: () => void}) {
  const [boxNo, setBoxNo] = useState<number | undefined>(undefined);
  const box = v.packages.find(b => b.boxNo === boxNo) ?? v.packages.find(b => b.status !== 'VERIFIED') ?? v.packages[0];
  return (
    <div className="space-y-4">
      <PackState v={v} ids={ids} screen="pack" />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <PCard
          title="Packing QC and seal verification"
          sub="Check every box before it leaves the station."
          action={
            <PTag tone={v.readiness.allVerified ? 'green' : 'orange'} check={v.readiness.allVerified}>
              {nf(v.totals.verified)} of {nf(v.totals.packages)} verified
            </PTag>
          }>
          {box ? (
            <>
              <BoxTabs boxes={v.packages} value={box.boxNo} onChange={setBoxNo} />
              <div className="mt-5">
                <BoxQc key={`${box.id}-${box.version}`} v={v} box={box} reload={reload} />
              </div>
            </>
          ) : (
            <>
              <EmptyState title="No box to check" body="Choose and weigh the box first." />
              <div className="flex justify-center pb-4">
                <Link href={floorHref(PP.station, {shipment: v.shipment.id})} className={pbtn('orange')}>
                  Choose a box <ArrowRight size={15} />
                </Link>
              </div>
            </>
          )}
        </PCard>
        <div className="min-w-0 space-y-4">
          {box ? (
            <PCard title="Box label">
              <p className="text-[1.15rem] font-bold tracking-tight [overflow-wrap:anywhere]">{box.code ?? `Box ${box.boxNo}`}</p>
              <KV
                className="mt-1"
                rows={[
                  ['Box type', box.material?.name ?? label(box.packageType)],
                  ['Seal', box.sealNo ?? '—'],
                  ['Expected weight', box.expectedGrossKg === null ? '—' : `${nf(box.expectedGrossKg, 2)} kg`],
                  ['Temperature', box.tempMinC === null || box.tempMaxC === null ? '—' : `${nf(box.tempMinC, 1)} to ${nf(box.tempMaxC, 1)} °C`],
                  ['Photos', nf(box.photoKeys.length)],
                ]}
              />
            </PCard>
          ) : null}
          <Finish v={v} reload={reload} />
          <PackSummary v={v} />
        </div>
      </div>
    </div>
  );
}

function QcScreen({ids}: {ids: FloorIds}) {
  const pack = usePacking(ids);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Packing QC" title="Packing QC & Seal Verification" subtitle="Weight, seal, contents and photo proof of every box." noToday />
      <PackSteps step={2} ids={ids} />
      <Gate s={pack} has={!!(ids.task || ids.shipment)} chooser={<ShipmentPicker stage="packing" title="Choose a shipment to check" empty="No shipment is being packed" />}>
        {v => <Qc v={v} ids={ids} reload={pack.retry} />}
      </Gate>
    </div>
  );
}

export default function PackingQcPage() {
  return <WithIds>{ids => <QcScreen ids={ids} />}</WithIds>;
}
