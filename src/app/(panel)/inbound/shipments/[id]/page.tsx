'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState} from 'react';
import {ArrowLeft} from 'lucide-react';
import {Chip} from '@/components/dashboard/DashKit';
import {ConsignmentCard} from '@/components/inbound/ConsignmentCard';
import {FormModal} from '@/components/inbound/GateKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {gateflowRepository} from '@/repositories/gateflow.repository';
import {toast} from '@/store';

/** Figma "Shipment Detail View" (vendor-created ASN, read-only for the warehouse). */
export default function ShipmentDetailPage() {
  const {id} = useParams<{id: string}>();
  const res = useResource(() => gateflowRepository.shipment(decodeURIComponent(id)), [id]);
  const [ask, setAsk] = useState(false);

  const head = (
    <div>
      <Link href="/gate" className="inline-flex items-center gap-1.5 text-[0.8rem] font-semibold tracking-[0.03em] text-ink-2 uppercase hover:text-brand">
        <ArrowLeft size={13} /> Gate &amp; Weighbridge <span className="text-ink-3">/</span> <span className="normal-case">Shipment Detail View</span>
      </Link>
      <h1 className="mt-3 text-[clamp(1.7rem,3vw,2.3rem)] font-bold tracking-tight">Shipment Detail View</h1>
      <p className="mt-1 text-[1rem] text-ink-2">Track vendor-created shipments, arrival, gate, weighbridge and dock assignment.</p>
    </div>
  );
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const c = res.data;
  if (!c) return <div className="space-y-5">{head}<PageSkeleton /></div>;

  const fields = [
    ['Vendor', c.vendor],
    ['Warehouse', c.warehouse],
    ['Shipment ID', c.id],
    ['PO reference', c.po],
    ['Vehicle', c.vehicle],
    ['Carrier', c.carrier],
    ['Expected delivery', c.expected],
    ['Ownership type', c.ownership],
  ];

  return (
    <div className="space-y-5">
      {head}
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_360px]">
        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-start gap-3">
            <h2 className="min-w-0 flex-1 text-[1.35rem] font-semibold tracking-tight">Vendor-created Advanced Shipment Notice (ASN)</h2>
            <Chip tone="green" className="!rounded-full tracking-wide">
              {c.status}
            </Chip>
          </div>
          <p className="mt-1 max-w-[46rem] text-[0.95rem] text-ink-2">Warehouse Manager reviews vendor-provided shipment information; no Create Shipment button.</p>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            {fields.map(([k, v]) => (
              <div key={k} className="rounded-xl border border-line px-4 py-3.5">
                <dt className="text-[0.88rem] text-ink-2">{k}</dt>
                <dd className="mt-1 text-[1.05rem] font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 rounded-xl border border-[#f6e0c6] bg-blue-soft/70 px-4 py-3 text-[0.95rem] text-ink-2">
            <b className="text-ink">Read-only for Warehouse Manager.</b> Vendor creates and submits ASN. Manager checks validity and can request corrections, but cannot originate vendor shipment.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={() => setAsk(true)} className="h-11 rounded-md border border-line px-5 font-semibold hover:border-brand hover:text-brand">
              Request correction
            </button>
            <Link href="/inbound/asn-review" className="inline-flex h-11 items-center rounded-md bg-[linear-gradient(180deg,#ff5a14,#f04b0a)] px-6 font-semibold text-white hover:brightness-105">
              Review shipment documents →
            </Link>
          </div>
        </section>
        <ConsignmentCard c={c} large className="rise" />
      </div>

      <FormModal
        open={ask}
        onClose={() => setAsk(false)}
        title="Request ASN correction"
        desc="Ask the vendor to correct the shipment notice. Only the vendor can edit the ASN."
        fields={[
          {label: 'Shipment', value: c.id},
          {label: 'Vendor', value: c.vendor},
          {label: 'Correction needed', value: '', required: true, edit: true},
          {label: 'Vendor message', value: `Please correct the ASN against ${c.po}.`, edit: true},
        ]}
        primary="Send request"
        onPrimary={v => {
          setAsk(false);
          toast.success('Correction requested', `${c.vendor}: ${v[2]} (prototype — not sent)`);
        }}
      />
    </div>
  );
}
