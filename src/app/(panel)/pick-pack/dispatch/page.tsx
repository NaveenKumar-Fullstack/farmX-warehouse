'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, Check, CheckCircle2, FileText, Truck} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FileButton} from '@/components/fulfilment/FlowScreens';
import {Gate, KV, NumField, PackSteps, ShipmentPicker, WithIds, inputCls, refused, toNum, type FloorIds} from '@/components/pickpack/FloorKit';
import {PackLines, PackState, PackSummary, boxSize, usePacking} from '@/components/pickpack/PackKit';
import {PCard, PCheck, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ComingSoon} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import {pickpackPackingRepository as repo, type PackingView} from '@/repositories/pickpack-packing.repository';
import {useCan} from '@/store/shell';

/** Handover answers stored with the staging step (free keys on the backend). */
const HANDOVER = [
  {key: 'BOXES_COUNTED', label: 'Boxes counted and matching'},
  {key: 'SEALS_INTACT', label: 'Seals intact'},
  {key: 'DOCUMENTS_ATTACHED', label: 'Delivery note attached'},
] as const;
const COLD = {key: 'COLD_CHAIN_KEPT', label: 'Cold boxes closed and logger running'} as const;

function Documents({v}: {v: PackingView}) {
  const docs = useLoad(sig => flow.shipmentDocuments(v.shipment.id, sig), [v.shipment.id]);
  return (
    <PCard title="Documents" icon={<FileText size={17} />}>
      <Block s={docs} h="h-32">
        {d => (
          <KV
            rows={[
              ['Payment', <PTag key="p" tone={d.payment.verified ? 'green' : 'amber'}>{d.payment.label}</PTag>],
              ['Invoice', d.invoice.docNo ?? label(d.invoice.status)],
              ['E-way bill', d.ewayBill.required ? (d.ewayBill.refNo ?? label(d.ewayBill.status)) : 'Not required'],
              ['Delivery note', label(d.deliveryNote.status)],
            ]}
          />
        )}
      </Block>
      <div className="mt-3">
        <FileButton load={() => repo.deliveryNote(v.shipment.id)} fallbackName={`${v.shipment.shipmentNo}.pdf`}>
          Download delivery note
        </FileButton>
      </div>
    </PCard>
  );
}

function Handover({v, reload}: {v: PackingView; reload: () => void}) {
  const can = useCan();
  const w = useWrite();
  const s = v.shipment;
  const wh = s.fulfilFrom?.id;
  const checks: {key: string; label: string}[] = s.coldRequired ? [...HANDOVER, COLD] : [...HANDOVER];
  const [ok, setOk] = useState<string[]>([]);
  const [pallets, setPallets] = useState('');
  const [who, setWho] = useState('');
  const people = useLoad(async sig => (wh ? flow.operators({warehouseId: wh}, sig) : []), [wh]);
  const n = toNum(pallets);
  const badPallets = pallets !== '' && (n === undefined || !Number.isInteger(n) || n < 0 || n > 500);
  const all = checks.every(c => ok.includes(c.key));
  const stage = async () => {
    const r = await w.run(k => repo.stage(s.id, {...(n === undefined ? {} : {palletCount: n}), ...(who ? {dispatcherId: who} : {}), handoverChecks: checks.map(c => ({key: c.key, ok: ok.includes(c.key)}))}, {idempotencyKey: k}), {
      success: 'Ready for dispatch',
      onError: refused('Could not send to dispatch', reload),
    });
    if (r) reload();
  };
  return (
    <PCard title="Send to dispatch" icon={<Truck size={17} />}>
      <ul className="space-y-3">
        {checks.map(c => (
          <li key={c.key}>
            <PCheck checked={ok.includes(c.key)} onChange={x => setOk(l => (x ? [...l, c.key] : l.filter(k => k !== c.key)))}>
              {c.label}
            </PCheck>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-4">
        <NumField label="Pallets (optional)" value={pallets} onChange={setPallets} step={1} error={badPallets ? 'Enter 0 to 500' : undefined} />
        <label className="block">
          <span className="text-[0.78rem] font-semibold text-ink-2">Handed to (optional)</span>
          <select value={who} onChange={e => setWho(e.target.value)} className={cn(inputCls, 'mt-1.5')}>
            <option value="">{people.status === 'loading' ? 'Loading…' : people.status === 'error' ? 'Could not load the team' : 'Not chosen'}</option>
            {people.data?.map(p => (
              <option key={p.userId} value={p.userId}>
                {p.name ?? 'Unnamed'}
                {p.roleLabel ? ` · ${p.roleLabel}` : ''}
              </option>
            ))}
          </select>
        </label>
        <p className="flex items-center justify-between gap-3 text-[0.84rem] text-ink-2">
          Staging bay <ComingSoon />
        </p>
      </div>
      {can('fulfilment.manage') ? (
        <button type="button" disabled={!all || badPallets || s.holdActive || w.busy} onClick={() => void stage()} className={pbtn('orange', 'mt-4 w-full')}>
          {w.busy ? 'Sending…' : 'Mark ready for dispatch'} <ArrowRight size={15} />
        </button>
      ) : (
        <p className="mt-4 text-[0.82rem] text-ink-3">Your role can view this shipment but not hand it over.</p>
      )}
    </PCard>
  );
}

function Dispatch({v, ids, reload}: {v: PackingView; ids: FloorIds; reload: () => void}) {
  const s = v.shipment;
  const ready = s.status === 'READY_TO_DISPATCH';
  const done = ready || s.status === 'QC';
  return (
    <div className="space-y-4">
      <PackState v={v} ids={ids} screen="handover" />
      {done ? (
        <section className="flex flex-wrap items-center gap-4 rounded-[20px] border border-green/30 bg-green-soft/60 p-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-green text-white">
            <CheckCircle2 size={24} />
          </span>
          <div className="min-w-0 flex-[1_1_220px]">
            <h2 className="text-[1.15rem] font-bold">{ready ? 'Ready for dispatch' : 'Packing completed'}</h2>
            <p className="text-[0.88rem] text-ink-2">
              {s.order.orderNo} · {nf(v.totals.packages)} {v.totals.packages === 1 ? 'box' : 'boxes'} · {nf(v.totals.grossKg, 2)} kg
              {s.qcPassedAt ? ` · QC passed ${timeText(s.qcPassedAt)}` : ''}
            </p>
          </div>
          {ready ? (
            <Link href="/dispatch/ready" className={pbtn('orange')}>
              Open dispatch list <ArrowRight size={15} />
            </Link>
          ) : null}
        </section>
      ) : null}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <PCard title="Boxes">
            {v.packages.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-[0.84rem]">
                  <thead>
                    <tr className="border-b border-line text-[0.76rem] text-ink-2">
                      <th className="py-3 pr-3 font-semibold">Box</th>
                      <th className="px-3 font-semibold">Type</th>
                      <th className="px-3 font-semibold">Size</th>
                      <th className="px-3 text-right font-semibold">Gross</th>
                      <th className="px-3 font-semibold">Seal</th>
                      <th className="pl-3 font-semibold">QC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {v.packages.map(b => (
                      <tr key={b.id} className="border-b border-line last:border-0">
                        <td className="py-3 pr-3 font-bold whitespace-nowrap">{b.code ?? `Box ${b.boxNo}`}</td>
                        <td className="max-w-[160px] truncate px-3" title={b.material?.name}>
                          {b.material?.name ?? label(b.packageType)}
                        </td>
                        <td className="px-3 whitespace-nowrap">{boxSize(b)}</td>
                        <td className="px-3 text-right whitespace-nowrap">{b.grossKg === null ? '—' : `${nf(b.grossKg, 2)} kg`}</td>
                        <td className="px-3 whitespace-nowrap">{b.sealNo || '—'}</td>
                        <td className="pl-3">{b.status === 'VERIFIED' ? <Check size={16} strokeWidth={3} className="text-green" aria-label="Verified" /> : <PTag tone={b.status === 'ISSUE' ? 'red' : 'grey'}>{b.status === 'OPEN' ? 'Not checked' : label(b.status)}</PTag>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="py-6 text-center text-[0.86rem] text-ink-3">No box yet.</p>
            )}
          </PCard>
          <PCard title="Products">
            <PackLines v={v} />
          </PCard>
        </div>
        <div className="min-w-0 space-y-4">
          {s.status === 'QC' ? <Handover v={v} reload={reload} /> : null}
          <PackSummary v={v} />
          <Documents v={v} />
          <Link href={PP.packing} className={pbtn('white', 'w-full')}>
            Back to packing list
          </Link>
        </div>
      </div>
    </div>
  );
}

function DispatchScreen({ids}: {ids: FloorIds}) {
  const pack = usePacking(ids);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Ready for Dispatch" title="Ready for Dispatch" subtitle="Hand the packed and sealed shipment over to dispatch." noToday />
      <PackSteps step={3} ids={ids} />
      <Gate
        s={pack}
        has={!!(ids.task || ids.shipment)}
        chooser={
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <ShipmentPicker stage="qc" title="Waiting for handover" empty="No packed shipment is waiting" />
            <ShipmentPicker stage="ready" title="Ready for dispatch" empty="Nothing is ready for dispatch" />
          </div>
        }>
        {v => <Dispatch v={v} ids={ids} reload={pack.retry} />}
      </Gate>
    </div>
  );
}

export default function PackedReadyPage() {
  return <WithIds>{ids => <DispatchScreen ids={ids} />}</WithIds>;
}
