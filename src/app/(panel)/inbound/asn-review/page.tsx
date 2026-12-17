'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowUpRight, File} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Chip} from '@/components/dashboard/DashKit';
import {AsnDialog, AsnTimelineView, type AsnDialogState} from '@/components/gate/asn/AsnDialogs';
import {AsnReviewModal, previewDocument} from '@/components/inbound/AsnReviewModal';
import {InboundTabs} from '@/components/inbound/GateKit';
import {ApiErrorState, EmptyState, Pager, PageSkeleton, Skeleton} from '@/components/ui/ApiStates';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {asnTone, dash, gateAsnRepository as repo, isOpen} from '@/repositories/gate-asn.repository';
import {useScope} from '@/store';
import {useCan} from '@/store/shell';

const orangeBtn = 'inline-flex h-10 items-center gap-1.5 rounded-lg bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-5 text-[0.9rem] font-semibold text-white shadow-[0_8px_18px_-10px_#ff5a14] hover:brightness-105';
const smallBtn = 'inline-flex h-8 items-center rounded-md border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-brand hover:text-brand';
const LIMIT = 10;

/** Figma "Vendor ASN Review" (Vendor ASN & Docs tab). */
export default function VendorAsnReviewPage() {
  const can = useCan();
  const scoped = useScope(s => s.warehouse);
  const wid = scoped && scoped !== 'all' ? scoped : '';
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<string | null>(null);
  const [review, setReview] = useState<string | null>(null);
  const [dialog, setDialog] = useState<AsnDialogState>(null);

  const list = useLoad(signal => (wid ? repo.list({warehouseId: wid, page, limit: LIMIT}, {signal}) : Promise.resolve(null)), [wid, page]);
  const rows = list.data?.items ?? [];
  const a = rows.find(r => r.id === sel) ?? rows[0];
  const docs = useLoad(signal => (a ? repo.documents(a.id, {signal}) : Promise.resolve([])), [a?.id]);
  const operate = can('gate.operate') && !!a && isOpen(a);
  const reload = () => (list.retry(), docs.retry());

  const head = (
    <>
      <InboundTabs />
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.5rem,2.6vw,1.85rem)] font-bold tracking-tight">Vendor ASN Review</h1>
          <p className="mt-1 text-[0.86rem] text-ink-2">Vendors submit shipment details; Warehouse Manager verifies them.</p>
        </div>
        <Link href="/inbound/expected" className="inline-flex h-11 items-center rounded-xl border border-line bg-surface px-5 text-[0.95rem] font-semibold shadow-card hover:border-brand hover:text-brand">
          View ordered / pending consignments
        </Link>
      </div>
    </>
  );
  if (!wid)
    return (
      <div className="space-y-5">
        {head}
        <EmptyState title="Select a warehouse" body="Choose a warehouse in the top bar to review its vendor ASNs." />
      </div>
    );
  if (list.status === 'error' && !list.data) return <ApiErrorState error={list.error} onRetry={list.retry} />;
  if (!list.data)
    return (
      <div className="space-y-5">
        {head}
        <PageSkeleton />
      </div>
    );

  return (
    <div className="space-y-5">
      {head}
      {a ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rise rounded-[20px] border border-line bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="min-w-0 flex-1 text-[1.05rem] font-semibold">Vendor-created ASN documents · {a.asnRef}</h2>
              {operate ? (
                <button className={smallBtn} onClick={() => setDialog({kind: 'attachDoc', asn: a})}>
                  Attach document
                </button>
              ) : null}
            </div>
            {docs.status === 'error' ? (
              <ApiErrorState error={docs.error} onRetry={docs.retry} />
            ) : !docs.data ? (
              <Skeleton className="mt-3 h-32" />
            ) : (
              <ul className="mt-2">
                {docs.data.length === 0 ? <li className="py-3.5 text-[0.9rem] text-ink-2">No documents on this ASN yet.</li> : null}
                {docs.data.map(doc => (
                  <li key={doc.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3.5 last:border-0">
                    <File size={15} className="shrink-0 fill-ink-3/30 text-ink-3" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.92rem] font-semibold">{doc.label}</p>
                      <p className="text-[0.8rem] text-ink-2">{[doc.refNo, doc.sizeLabel, doc.note].filter(Boolean).join(' · ') || '—'}</p>
                    </div>
                    <Chip tone={doc.status === 'VERIFIED' ? 'green' : doc.status === 'REJECTED' || doc.expired ? 'red' : 'amber'} className="!text-[0.76rem]">
                      {doc.expired ? 'Expired' : doc.status === 'PENDING' ? 'Uploaded' : doc.status.charAt(0) + doc.status.slice(1).toLowerCase()}
                    </Chip>
                    {doc.hasFile ? (
                      <button className={smallBtn} onClick={() => previewDocument(doc)}>
                        Preview
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {a.awaitingDocuments ? <p className="mt-2 text-[0.84rem] font-medium text-amber">Documents requested · waiting for the vendor (request recorded — not sent to the vendor yet).</p> : null}
            {operate ? (
              <button className={`${orangeBtn} mt-3`} onClick={() => setDialog({kind: 'requestDoc', asn: a})}>
                {a.documentState === 'LR_PENDING' ? 'Request missing LR' : 'Request missing document'}
              </button>
            ) : null}
          </section>

          <section className="rise rounded-[20px] border border-line bg-surface p-5 shadow-card">
            <h2 className="text-[1.05rem] font-semibold">Shipment ownership</h2>
            <dl className="mt-2">
              {(
                [
                  ['Vendor', dash(a.vendor.name)],
                  ['Purchase order', dash(a.poRef)],
                  ['Consignment', a.asnRef],
                  ['Ownership', [...new Set(a.lines.map(l => l.ownerLabel).filter(Boolean))].join(' / ') || '—'],
                  ['Transport', `${dash(a.transportType)}${a.is3pl ? ' · 3PL' : ''}`],
                  ['Carrier', dash(a.carrierName)],
                  ['Documents', a.documentStateLabel],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 border-b border-line py-3.5 last:border-0">
                  <dt className="text-[0.9rem] text-ink-2">{k}</dt>
                  <dd className="text-right text-[0.9rem] font-semibold">
                    {k === 'Consignment' ? (
                      <button onClick={() => setTimeline(a.id)} className="underline decoration-dotted underline-offset-4 hover:text-brand" title="Open consignment timeline">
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
      ) : null}

      <section className="rise rounded-[20px] border border-line bg-surface p-5 shadow-card">
        <h2 className="text-[1.05rem] font-semibold">ASN / PO list</h2>
        {rows.length === 0 ? (
          <EmptyState title="No vendor ASNs" body="No advance shipping notice has been received for this warehouse." />
        ) : (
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
                {rows.map(r => (
                  <tr key={r.id} onClick={() => setSel(r.id)} aria-selected={a?.id === r.id} className={`cursor-pointer border-b border-line text-[0.86rem] last:border-0 ${a?.id === r.id ? 'bg-brand/5' : ''}`}>
                    <td className="px-3 py-3.5 font-semibold">
                      <p>{r.asnRef}</p>
                      <p className="text-[0.78rem] font-normal text-ink-3">{dash(r.poRef)}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <p>{dash(r.vendor.name)}</p>
                      <p className="text-[0.78rem] text-ink-3">{r.lines.length ? `${dash(r.lines[0]?.name)}${r.lines.length > 1 ? ` +${r.lines.length - 1}` : ''}` : '—'}</p>
                    </td>
                    <td className="px-3 py-3.5">{r.expectedUnitsLabel}</td>
                    <td className="px-3 py-3.5">{r.arrivalLabel}</td>
                    <td className="px-3 py-3.5">{dash(r.dock.code ?? (r.dock.bookingId ? 'Booked' : null))}</td>
                    <td className="px-3 py-3.5">
                      <Chip tone={asnTone(r)} className="!text-[0.76rem]">
                        {r.hold.active ? 'On hold' : r.statusLabel}
                      </Chip>
                    </td>
                    <td className="px-3 py-3.5">
                      <button className={smallBtn} onClick={e => (e.stopPropagation(), setReview(r.id))} aria-label={`Verify ${r.asnRef}`}>
                        Verify <ArrowUpRight size={12} className="ml-0.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager meta={list.data.meta} page={page} limit={LIMIT} onPage={setPage} rowsShown={rows.length} loading={list.status === 'loading'} />
      </section>

      <Modal open={!!timeline} onClose={() => setTimeline(null)} label="Consignment timeline" className="max-w-[560px]">
        {timeline ? (
          <div className="thin-scroll max-h-[90vh] overflow-y-auto p-5 sm:p-6">
            <div className="mb-4 flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-[1.4rem] font-semibold tracking-tight">Consignment timeline</h2>
                <p className="mt-1 text-[0.9rem] text-ink-2">Trace the vendor consignment from ASN to the gate.</p>
              </div>
              <ModalClose onClick={() => setTimeline(null)} />
            </div>
            <AsnTimelineView id={timeline} />
            <Link href={`/inbound/shipments/${encodeURIComponent(timeline)}`} className="mt-4 inline-block text-[0.88rem] font-semibold underline hover:text-brand">
              Open the full consignment view
            </Link>
          </div>
        ) : null}
      </Modal>
      <AsnDialog state={dialog} onClose={() => setDialog(null)} onDone={reload} />
      <AsnReviewModal id={review} onClose={() => setReview(null)} onChanged={reload} />
    </div>
  );
}
