'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState} from 'react';
import {ArrowLeft} from 'lucide-react';
import {isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Chip} from '@/components/dashboard/DashKit';
import {AsnDialog, TimelineList, type AsnDialogState} from '@/components/gate/asn/AsnDialogs';
import {ConsignmentCard} from '@/components/inbound/ConsignmentCard';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {asnTone, dash, dateTime, gateAsnRepository as repo, isOpen, type Asn, type AsnTimeline, type ShipmentRef} from '@/repositories/gate-asn.repository';
import {useCan} from '@/store/shell';

type View = {kind: 'asn'; asn: Asn; timeline: AsnTimeline; shipment: ShipmentRef | null} | {kind: 'shipment'; shipment: ShipmentRef};
const notThere = (e: unknown) => isApiError(e) && (e.status === 404 || e.status === 422);

/** The id is an ASN id (links from the ASN screens); an inbound shipment id is accepted too and shows its ASN when linked. */
async function loadView(id: string, signal: AbortSignal): Promise<View> {
  const asnView = async (asnId: string, shipment: ShipmentRef | null): Promise<View> => {
    const [asn, timeline] = await Promise.all([repo.get(asnId, {signal}), repo.timeline(asnId, {signal})]);
    return {kind: 'asn', asn, timeline, shipment};
  };
  try {
    return await asnView(id, null);
  } catch (e) {
    if (!notThere(e)) throw e;
  }
  const shipment = await repo.shipment(id, {signal});
  return shipment.asnId ? asnView(shipment.asnId, shipment) : {kind: 'shipment', shipment};
}

/** Figma "Shipment Detail View": vendor ASN (read-only for the warehouse) with its N04 consignment timeline. */
export default function ShipmentDetailPage() {
  const {id} = useParams<{id: string}>();
  const can = useCan();
  const res = useLoad(signal => loadView(decodeURIComponent(id), signal), [id]);
  const [dialog, setDialog] = useState<AsnDialogState>(null);

  const head = (
    <div>
      <Link href="/gate" className="inline-flex items-center gap-1.5 text-[0.8rem] font-semibold tracking-[0.03em] text-ink-2 uppercase hover:text-brand">
        <ArrowLeft size={13} /> Gate &amp; Weighbridge <span className="text-ink-3">/</span> <span className="normal-case">Shipment Detail View</span>
      </Link>
      <h1 className="mt-3 text-[clamp(1.7rem,3vw,2.3rem)] font-bold tracking-tight">Shipment Detail View</h1>
      <p className="mt-1 text-[1rem] text-ink-2">Track vendor-created shipments from ASN to arrival, gate and dock.</p>
    </div>
  );
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} title={notThere(res.error) ? 'No ASN or shipment with this id' : undefined} />;
  const v = res.data;
  if (!v)
    return (
      <div className="space-y-5">
        {head}
        <PageSkeleton />
      </div>
    );

  if (v.kind === 'shipment') {
    const s = v.shipment;
    return (
      <div className="space-y-5">
        {head}
        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-start gap-3">
            <h2 className="min-w-0 flex-1 text-[1.35rem] font-semibold tracking-tight">Inbound shipment {s.shipmentNo}</h2>
            <Chip tone="grey" className="!rounded-full tracking-wide">
              {s.stageLabel}
            </Chip>
          </div>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              ['Vendor', dash(s.vendor?.name)],
              ['PO reference', dash(s.poRef)],
              ['Vehicle', dash(s.vehicleDisplay)],
              ['Expected delivery', dateTime(s.etaAt)],
            ].map(([k, val]) => (
              <div key={k} className="rounded-xl border border-line px-4 py-3.5">
                <dt className="text-[0.88rem] text-ink-2">{k}</dt>
                <dd className="mt-1 text-[1.05rem] font-semibold">{val}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 rounded-xl border border-line bg-surface-2 px-4 py-3 text-[0.95rem] text-ink-2">No vendor ASN is linked to this shipment, so there is no consignment timeline.</p>
        </section>
      </div>
    );
  }

  const {asn: a, timeline: t} = v;
  const ownership = [...new Set(a.lines.map(l => l.ownerLabel).filter(Boolean))].join(' / ') || null;
  const fields = [
    ['Vendor', dash(a.vendor.name)],
    ['ASN', a.asnRef],
    ['Shipment', v.shipment ? v.shipment.shipmentNo : a.convertedUnits > 0 ? `${a.convertedUnits} of ${a.expectedUnits} units on shipments` : 'Not created yet'],
    ['PO reference', dash(a.poRef)],
    ['Vehicle', dash(a.vehicleDisplay)],
    ['Carrier', `${dash(a.carrierName)}${a.is3pl ? ' · 3PL' : ''}`],
    ['Expected delivery', a.arrivalLabel],
    ['Ownership type', dash(ownership)],
  ];

  return (
    <div className="space-y-5">
      {head}
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start gap-3">
              <h2 className="min-w-0 flex-1 text-[1.35rem] font-semibold tracking-tight">Vendor Advance Shipment Notice (ASN)</h2>
              <Chip tone={asnTone(a)} className="!rounded-full tracking-wide">
                {a.hold.active ? `On hold · ${dash(a.hold.reasonLabel)}` : a.statusLabel}
              </Chip>
            </div>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              {fields.map(([k, val]) => (
                <div key={k} className="rounded-xl border border-line px-4 py-3.5">
                  <dt className="text-[0.88rem] text-ink-2">{k}</dt>
                  <dd className="mt-1 text-[1.05rem] font-semibold">{val}</dd>
                </div>
              ))}
            </dl>
            {a.correction ? (
              <p className="mt-4 rounded-xl bg-amber-soft/80 px-4 py-3 text-[0.92rem]">
                <b>Correction requested</b> {dateTime(a.correction.requestedAt)}: {dash(a.correction.note)} (recorded — not sent to the vendor yet)
              </p>
            ) : null}
            <p className="mt-4 rounded-xl border border-[#f6e0c6] bg-blue-soft/70 px-4 py-3 text-[0.95rem] text-ink-2">
              <b className="text-ink">Read-only for Warehouse Manager.</b> The vendor creates and submits the ASN. The manager checks it and can request corrections.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              {can('gate.operate') && isOpen(a) ? (
                <button onClick={() => setDialog({kind: 'correction', asn: a})} className="h-11 rounded-md border border-line px-5 font-semibold hover:border-brand hover:text-brand">
                  Request correction
                </button>
              ) : null}
              <Link href="/gate/asn" className="inline-flex h-11 items-center rounded-md border border-line px-5 font-semibold hover:border-brand hover:text-brand">
                Open in ASN queue
              </Link>
              <Link href="/inbound/asn-review" className="inline-flex h-11 items-center rounded-md bg-[linear-gradient(180deg,#ff5a14,#f04b0a)] px-6 font-semibold text-white hover:brightness-105">
                Review shipment documents →
              </Link>
            </div>
          </section>

          <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6">
            <h2 className="mb-4 text-[1.2rem] font-semibold tracking-tight">Consignment timeline</h2>
            <TimelineList t={t} />
          </section>
        </div>
        <ConsignmentCard
          large
          className="rise"
          c={{id: a.asnRef, summary: `${dash(a.vendor.name)} · ${a.expectedUnitsLabel}`, status: a.statusLabel, vehicle: a.vehicleDisplay, ownership, carrier: a.carrierName, expected: a.arrivalLabel}}
        />
      </div>
      <AsnDialog state={dialog} onClose={() => setDialog(null)} onDone={res.retry} />
    </div>
  );
}
