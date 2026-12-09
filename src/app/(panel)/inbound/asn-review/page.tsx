'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowUpRight, File} from 'lucide-react';
import {Chip} from '@/components/dashboard/DashKit';
import {AsnReviewModal} from '@/components/inbound/AsnReviewModal';
import {FormModal, InboundTabs} from '@/components/inbound/GateKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {gateflowRepository} from '@/repositories/gateflow.repository';
import {toast} from '@/store';

const orangeBtn = 'inline-flex h-10 items-center gap-1.5 rounded-lg bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-5 text-[0.9rem] font-semibold text-white shadow-[0_8px_18px_-10px_#ff5a14] hover:brightness-105';
const smallBtn = 'inline-flex h-8 items-center rounded-md border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-brand hover:text-brand';

/** Figma "Vendor ASN Review" (Vendor ASN & Docs tab). */
export default function VendorAsnReviewPage() {
  const res = useResource(gateflowRepository.asnReview);
  const [ask, setAsk] = useState(false);
  const [timeline, setTimeline] = useState(false);
  const [review, setReview] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);

  const head = (
    <>
      <InboundTabs />
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.5rem,2.6vw,1.85rem)] font-bold tracking-tight">Vendor ASN Review</h1>
          <p className="mt-1 text-[0.86rem] text-ink-2">Vendors submit shipment details; Warehouse Manager verifies them. No warehouse-created ASN.</p>
        </div>
        <Link href="/inbound/expected" className="inline-flex h-11 items-center rounded-xl border border-line bg-surface px-5 text-[0.95rem] font-semibold shadow-card hover:border-brand hover:text-brand">
          View ordered / pending consignments
        </Link>
      </div>
    </>
  );
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <div className="space-y-5">{head}<PageSkeleton /></div>;

  return (
    <div className="space-y-5">
      {head}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rise rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <h2 className="text-[1.05rem] font-semibold">Vendor-created ASN documents</h2>
          <ul className="mt-2">
            {d.docs.map(doc => (
              <li key={doc.name} className="flex flex-wrap items-center gap-3 border-b border-line py-3.5 last:border-0">
                <File size={15} className="shrink-0 fill-ink-3/30 text-ink-3" />
                <div className="min-w-0 flex-1">
                  <p className="text-[0.92rem] font-semibold">{doc.name}</p>
                  <p className="text-[0.8rem] text-ink-2">{doc.sub}</p>
                </div>
                {doc.ok ? (
                  <>
                    <Chip tone="green" className="!text-[0.76rem]">
                      Uploaded
                    </Chip>
                    <button className={smallBtn} onClick={() => toast.info(`Preview · ${doc.name}`, 'Sample data has no file attached (prototype).')}>
                      Preview
                    </button>
                  </>
                ) : (
                  <>
                    <Chip tone={requested ? 'amber' : 'red'} className="!text-[0.76rem]">
                      {requested ? 'Requested' : 'Missing'}
                    </Chip>
                    <button className={smallBtn} onClick={() => setAsk(true)}>
                      Request vendor upload
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
          <button className={`${orangeBtn} mt-3`} onClick={() => setAsk(true)}>
            Request missing LR
          </button>
        </section>

        <section className="rise rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <h2 className="text-[1.05rem] font-semibold">Shipment ownership</h2>
          <dl className="mt-2">
            {d.ownership.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 border-b border-line py-3.5 last:border-0">
                <dt className="text-[0.9rem] text-ink-2">{k}</dt>
                <dd className="text-right text-[0.9rem] font-semibold">
                  {k === 'Consignment' ? (
                    <button onClick={() => setTimeline(true)} className="underline decoration-dotted underline-offset-4 hover:text-brand" title="Open consignment timeline">
                      {v}
                    </button>
                  ) : (
                    v
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <Link href="/gate/documents" className={`${orangeBtn} mt-3`}>
            Gate verification →
          </Link>
        </section>
      </div>

      <section className="rise rounded-[20px] border border-line bg-surface p-5 shadow-card">
        <h2 className="text-[1.05rem] font-semibold">ASN / PO list</h2>
        <div className="thin-scroll mt-3 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="bg-surface-2 text-[0.74rem] font-semibold text-ink-2">
                {['ASN / PO', 'Vendor / Product', 'Quantity', 'Arrival', 'Dock', 'Status', 'Action'].map(h => (
                  <th key={h} className="px-3 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.list.map(r => (
                <tr key={r.asn} className="border-b border-line text-[0.86rem] last:border-0">
                  <td className="px-3 py-3.5 font-semibold">{r.asn}</td>
                  <td className="px-3 py-3.5">
                    <p>{r.vendor}</p>
                    <p className="text-[0.78rem] text-ink-3">{r.product}</p>
                  </td>
                  <td className="px-3 py-3.5">{r.qty}</td>
                  <td className="px-3 py-3.5">{r.arrival}</td>
                  <td className="px-3 py-3.5">{r.dock}</td>
                  <td className="px-3 py-3.5">
                    <Chip tone={r.tone} className="!text-[0.76rem]">
                      {r.status}
                    </Chip>
                  </td>
                  <td className="px-3 py-3.5">
                    <button className={smallBtn} onClick={() => setReview('ASN-26081')} aria-label={`Verify ${r.asn}`}>
                      Verify <ArrowUpRight size={12} className="ml-0.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <FormModal
        open={ask}
        onClose={() => setAsk(false)}
        title="Request missing documents"
        desc="Select missing mandatory documents and notify the vendor."
        fields={[
          {label: 'ASN', value: 'ASN-261126-041'},
          {label: 'Vendor', value: 'ABC Feeds Ltd.'},
          {label: 'Missing document', value: 'Third-party LR copy', required: true, edit: ['Third-party LR copy', 'Vendor delivery challan', 'PO / Proforma', 'COA / Batch certificate']},
          {label: 'Vendor message', value: 'Upload LR against PO-4578 before gate entry.', edit: true},
        ]}
        primary="Send request"
        onPrimary={v => {
          setAsk(false);
          setRequested(true);
          toast.success('Request sent to vendor', `${v[2]} · ABC Feeds Ltd. (prototype)`);
        }}
      />
      <FormModal
        open={timeline}
        onClose={() => setTimeline(false)}
        title="Consignment timeline"
        desc="Trace the vendor-created consignment from ASN to inventory."
        fields={[...d.timeline.map(t => ({label: t.at, value: t.text})), {label: 'Next action', value: 'Await document clearance → Gate'}]}
        primary="Close timeline"
        onPrimary={() => setTimeline(false)}
      />
      <AsnReviewModal id={review} onClose={() => setReview(null)} />
    </div>
  );
}
