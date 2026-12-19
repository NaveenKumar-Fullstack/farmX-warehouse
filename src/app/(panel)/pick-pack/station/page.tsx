'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, Box, History, Monitor, Pencil, Plus, Snowflake, Trash2} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FileButton} from '@/components/fulfilment/FlowScreens';
import {FieldModal, FlowField} from '@/components/gate/FieldModal';
import {Gate, NumField, PackSteps, ShipmentPicker, WithIds, floorHref, inputCls, refused, toNum, type FloorIds} from '@/components/pickpack/FloorKit';
import {PackKpis, PackLines, PackScan, PackState, PackSummary, boxSize, toInput, usePacking} from '@/components/pickpack/PackKit';
import {PCard, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ComingSoon} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {pickpackPackingRepository as repo, type PackBox, type PackageInput, type PackingView} from '@/repositories/pickpack-packing.repository';
import {useCan} from '@/store/shell';

/** Shipper, logger, coolant and note of one open box. */
function BoxDialog({box, busy, onClose, onSave}: {box: PackBox | null; busy: boolean; onClose: () => void; onSave: (p: PackageInput) => void}) {
  const [f, setF] = useState({shipper: box?.shipperTag ?? '', logger: box?.loggerSerial ?? '', coolant: box?.coolantCount ? String(box.coolantCount) : '', note: box?.note ?? ''});
  const cool = toNum(f.coolant);
  const bad = cool !== undefined && (!Number.isInteger(cool) || cool < 0 || cool > 50);
  return (
    <FieldModal
      open={!!box}
      title={`Box ${box?.boxNo ?? ''}`}
      sub="Cold boxes need a registered shipper and a calibrated logger of this warehouse."
      primary="Save box"
      busy={busy}
      disabled={bad}
      onClose={onClose}
      onPrimary={() => box && onSave({...toInput(box), shipperTag: f.shipper.trim() || undefined, loggerSerial: f.logger.trim() || undefined, coolantCount: cool, note: f.note.trim() || undefined})}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Shipper tag">
          <input value={f.shipper} onChange={e => setF({...f, shipper: e.target.value})} maxLength={40} className={inputCls} placeholder="Scan the cold box tag" />
        </FlowField>
        <FlowField label="Logger serial">
          <input value={f.logger} onChange={e => setF({...f, logger: e.target.value})} maxLength={40} className={inputCls} placeholder="Scan the data logger" />
        </FlowField>
      </div>
      <NumField label="Coolant packs" value={f.coolant} onChange={x => setF({...f, coolant: x})} step={1} error={bad ? 'Enter 0 to 50' : undefined} />
      <FlowField label="Note">
        <input value={f.note} onChange={e => setF({...f, note: e.target.value})} maxLength={300} className={inputCls} />
      </FlowField>
    </FieldModal>
  );
}

function Boxes({v, reload}: {v: PackingView; reload: () => void}) {
  const can = useCan();
  const w = useWrite();
  const materials = useLoad(sig => repo.materials(sig), []);
  const [materialId, setMaterialId] = useState('');
  const [count, setCount] = useState('1');
  const [edit, setEdit] = useState<PackBox | null>(null);
  const open = v.packages.filter(b => b.status === 'OPEN');
  const editable = v.shipment.status === 'PACKING' && !v.shipment.holdActive && can('fulfilment.manage');
  const boxes = materials.data?.items.filter(m => m.kind === 'CONTAINER' && m.active) ?? [];
  const n = toNum(count);
  const badCount = n === undefined || !Number.isInteger(n) || n < 1 || n > 50;

  const save = async (packages: PackageInput[], success: string) => {
    const r = await w.run(k => repo.setPackages(v.shipment.id, {packages}, {idempotencyKey: k}), {success, onError: refused('Boxes not saved', reload)});
    if (r) reload();
    return !!r;
  };
  return (
    <PCard title="Boxes" icon={<Box size={17} />} sub="Choose the box, then weigh it in the next step.">
      {v.packages.length ? (
        <ul className="space-y-2">
          {v.packages.map(b => (
            <li key={b.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-line p-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">
                <Box size={17} />
              </span>
              <span className="min-w-0 flex-[1_1_160px]">
                <span className="block truncate text-[0.9rem] font-bold">
                  Box {b.boxNo} · {b.material?.name ?? label(b.packageType)}
                </span>
                <span className="block truncate text-[0.78rem] text-ink-2">{[boxSize(b), b.grossKg === null ? 'not weighed' : `${nf(b.grossKg, 2)} kg`, b.shipperTag && `shipper ${b.shipperTag}`, b.loggerSerial && `logger ${b.loggerSerial}`].filter(Boolean).join(' · ')}</span>
              </span>
              <PTag tone={b.status === 'VERIFIED' ? 'green' : b.status === 'ISSUE' ? 'red' : 'grey'} check={b.status === 'VERIFIED'}>
                {b.status === 'OPEN' ? 'Not checked' : label(b.status)}
              </PTag>
              {editable && b.status === 'OPEN' ? (
                <span className="flex shrink-0 gap-1">
                  <button type="button" aria-label={`Edit box ${b.boxNo}`} onClick={() => setEdit(b)} className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-muted hover:text-brand">
                    <Pencil size={15} />
                  </button>
                  <button type="button" aria-label={`Remove box ${b.boxNo}`} disabled={w.busy} onClick={() => void save(open.filter(x => x.id !== b.id).map(toInput), 'Box removed')} className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-red-soft hover:text-red disabled:opacity-50">
                    <Trash2 size={15} />
                  </button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center text-[0.86rem] text-ink-3">No box yet.</p>
      )}
      {editable ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_110px_auto] sm:items-end">
          <label className="block min-w-0">
            <span className="text-[0.78rem] font-semibold text-ink-2">Box type</span>
            <select value={materialId} onChange={e => setMaterialId(e.target.value)} className={cn(inputCls, 'mt-1.5')}>
              <option value="">{materials.status === 'loading' ? 'Loading…' : materials.status === 'error' ? 'Could not load box types' : boxes.length ? 'Choose a box' : 'No box type is set up'}</option>
              {boxes.map(m => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.maxKg ? ` · up to ${nf(m.maxKg, 1)} kg` : ''}
                  {m.coldCapable ? ' · cold' : ''}
                </option>
              ))}
            </select>
          </label>
          <NumField label="Count" value={count} onChange={setCount} step={1} />
          <button
            type="button"
            disabled={!materialId || badCount || w.busy}
            onClick={() =>
              void save([...open.map(toInput), {materialId, count: n}], 'Boxes added').then(ok => {
                if (ok) {
                  setMaterialId('');
                  setCount('1');
                }
              })
            }
            className={pbtn('outline-orange')}>
            <Plus size={15} /> Add
          </button>
        </div>
      ) : null}
      <p className="mt-3 text-[0.82rem] text-ink-2">
        Not sure which box?{' '}
        <Link href={floorHref(PP.verify, {shipment: v.shipment.id})} className="font-semibold text-brand hover:underline">
          See the recommendation
        </Link>
      </p>
      <BoxDialog
        key={edit?.id ?? 'none'}
        box={edit}
        busy={w.busy}
        onClose={() => setEdit(null)}
        onSave={p =>
          void save(
            open.map(b => (b.id === edit?.id ? p : toInput(b))),
            'Box saved',
          ).then(ok => ok && setEdit(null))
        }
      />
    </PCard>
  );
}

function Station({v, reload}: {v: PackingView; reload: () => void}) {
  const can = useCan();
  const w = useWrite();
  const wh = v.shipment.fulfilFrom?.id;
  const stations = useLoad(sig => repo.stations({warehouseId: wh, active: true}, sig), [wh]);
  const editable = v.shipment.status === 'PACKING' && !v.shipment.holdActive && can('fulfilment.manage');
  const choose = async (stationId: string) => {
    const r = await w.run(k => repo.setPackages(v.shipment.id, {stationId: stationId || null, packages: v.packages.filter(b => b.status === 'OPEN').map(toInput)}, {idempotencyKey: k}), {success: 'Station saved', onError: refused('Station not saved', reload)});
    if (r) reload();
  };
  return (
    <PCard title="Station and tools" icon={<Monitor size={17} />}>
      <Block s={stations} h="h-12">
        {d => (
          <label className="block">
            <span className="text-[0.78rem] font-semibold text-ink-2">Packing station</span>
            <select value={v.station?.id ?? ''} disabled={!editable || w.busy} onChange={e => void choose(e.target.value)} className={cn(inputCls, 'mt-1.5')}>
              <option value="">{d.items.length ? 'Not chosen' : 'No station is set up'}</option>
              {v.station && !d.items.some(s => s.id === v.station?.id) ? <option value={v.station.id}>{v.station.name}</option> : null}
              {d.items.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.coldCapable ? ' · cold' : ''}
                  {s.currentPacker?.name ? ` · ${s.currentPacker.name}` : ''}
                </option>
              ))}
            </select>
          </label>
        )}
      </Block>
      {v.shipment.coldRequired && v.station && !v.station.coldCapable ? (
        <p className="mt-2 flex items-start gap-1.5 text-[0.8rem] text-[#b4570d] dark:text-amber">
          <Snowflake size={14} className="mt-0.5 shrink-0" /> This station is not set up for cold items.
        </p>
      ) : null}
      <div className="mt-4 space-y-2.5">
        <FileButton load={() => repo.deliveryNote(v.shipment.id)} fallbackName={`${v.shipment.shipmentNo}.pdf`}>
          Delivery note (PDF)
        </FileButton>
        <p className="flex flex-wrap items-center gap-2 text-[0.82rem] text-ink-2">
          Shipping label print <ComingSoon />
        </p>
      </div>
    </PCard>
  );
}

function StationScreen({ids}: {ids: FloorIds}) {
  const pack = usePacking(ids);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Packing Station" title="Packing Station" subtitle="Scan the items in, choose the box, then weigh and seal it." noToday />
      <PackSteps step={1} ids={ids} />
      <Gate s={pack} has={!!(ids.task || ids.shipment)} chooser={<ShipmentPicker stage="packing" title="Choose a shipment to pack" empty="No shipment is waiting to be packed" />}>
        {v => {
          const to = {shipment: v.shipment.id};
          const scanned = v.readiness.allScanned && v.totals.picked > 0;
          return (
            <div className="space-y-4">
              <PackState v={v} ids={ids} screen="pack" />
              <PackKpis v={v} />
              <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="min-w-0 space-y-4">
                  <PCard title="Items" sub="Scan each item while it goes into the box.">
                    {v.shipment.status === 'PACKING' ? <PackScan v={v} reload={pack.retry} /> : null}
                    <div className="mt-3">
                      <PackLines v={v} />
                    </div>
                  </PCard>
                  <Boxes v={v} reload={pack.retry} />
                </div>
                <div className="min-w-0 space-y-4">
                  <PackSummary v={v} />
                  <Station v={v} reload={pack.retry} />
                  {v.history.length ? (
                    <PCard title="History" icon={<History size={17} />}>
                      <ul className="space-y-3 text-[0.84rem]">
                        {v.history.slice(0, 6).map((h, i) => (
                          <li key={`${h.at}-${i}`} className="border-l-2 border-brand/40 pl-3">
                            <p className="font-semibold">{label(h.action)}</p>
                            {h.note ? <p className="text-[0.8rem] text-ink-2 [overflow-wrap:anywhere]">{h.note}</p> : null}
                            <p className="text-[0.76rem] text-ink-3">{[h.by?.name, timeText(h.at)].filter(Boolean).join(' · ')}</p>
                          </li>
                        ))}
                      </ul>
                    </PCard>
                  ) : null}
                </div>
              </div>
              {v.shipment.status === 'PACKING' ? (
                <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-[20px] border border-line bg-surface p-3.5 shadow-pop">
                  <p className="min-w-0 flex-[1_1_200px] text-[0.86rem]">
                    <b>{v.shipment.order.orderNo}</b>{' '}
                    <span className="text-ink-2">{!scanned ? `${nf(v.totals.picked - v.totals.scanned)} units left to scan` : v.packages.length ? `${nf(v.packages.length)} ${v.packages.length === 1 ? 'box' : 'boxes'} ready to weigh` : 'Choose a box'}</span>
                  </p>
                  <Link href={floorHref(PP.weight, to)} className={pbtn(v.packages.length ? 'orange' : 'white')}>
                    Weigh boxes
                  </Link>
                  <Link href={floorHref(PP.qc, to)} className={pbtn('white')}>
                    QC and seal <ArrowRight size={15} />
                  </Link>
                </div>
              ) : null}
            </div>
          );
        }}
      </Gate>
    </div>
  );
}

export default function PackingStationPage() {
  return <WithIds>{ids => <StationScreen ids={ids} />}</WithIds>;
}
