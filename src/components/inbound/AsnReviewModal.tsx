'use client';
import Link from 'next/link';
import {useState} from 'react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {AsnDialog, type AsnDialogState} from '@/components/gate/asn/AsnDialogs';
import {ApiErrorState, Skeleton} from '@/components/ui/ApiStates';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {dash, dateTime, gateAsnRepository as repo, isOpen, type GateDocument} from '@/repositories/gate-asn.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const th = 'px-2 py-2.5 text-left text-[0.86rem] font-semibold sm:px-3';
const td = 'px-2 py-2.5 text-[0.88rem] sm:px-3';
const DOC_STATUS: Record<GateDocument['status'], string> = {PENDING: 'Pending verification', VERIFIED: 'Verified', REJECTED: 'Rejected', EXEMPTED: 'Exempted'};

/** Opens a document's 5-minute signed URL in a new tab. */
export async function previewDocument(doc: Pick<GateDocument, 'id' | 'label'>) {
  try {
    const p = await repo.preview(doc.id);
    if (p.url) window.open(p.url, '_blank', 'noopener');
    else toast.info(`Preview · ${doc.label}`, `${p.statusText} · no file attached (reference only).`);
  } catch (e) {
    toast.error('Could not open the preview', errorMessage(e));
  }
}

function Body({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged?: () => void}) {
  const can = useCan();
  const res = useLoad(signal => Promise.all([repo.get(id, {signal}), repo.documents(id, {signal})]), [id]);
  const [dialog, setDialog] = useState<AsnDialogState>(null);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <Skeleton className="m-6 h-[60vh]" />;
  const [r, docs] = res.data;
  const operate = can('gate.operate') && isOpen(r);
  const blocked = r.awaitingDocuments || r.documentState === 'LR_PENDING';
  const toGate = r.convertedUnits > 0;

  return (
    <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.55rem] font-semibold tracking-tight">Vendor ASN review</h2>
          <p className="mt-0.5 text-[0.88rem] text-ink-2">
            {r.asnRef} · {r.statusLabel} · {r.source === 'VENDOR_API' ? 'Submitted by the vendor' : 'Recorded by the warehouse'} · {dateTime(r.submittedAt)}
          </p>
        </div>
        <span className="pt-1 text-[0.86rem] font-semibold text-brand">Warehouse · Read-only</span>
        <ModalClose onClick={onClose} className="-mt-1 -mr-2" />
      </div>

      <section className="mt-5 rounded-2xl border border-line p-4">
        <h3 className="text-[1.1rem] font-semibold">Shipment &amp; transport</h3>
        <div className="mt-3 grid gap-4 text-[0.92rem] sm:grid-cols-3">
          {[
            ['Vendor / PO', dash(r.vendor.name), dash(r.poRef)],
            ['From → To', dash(r.sourceLocation), 'This warehouse'],
            ['Vehicle / Driver', dash(r.vehicleDisplay), [r.driverName, r.driverMobileMasked].filter(Boolean).join(' · ') || '—'],
          ].map(([k, a, b]) => (
            <div key={k}>
              <p className="font-medium text-ink-2">{k}</p>
              <p className="mt-1">{a}</p>
              <p>{b}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[0.88rem]">
          Expected arrival: {r.arrivalLabel} · Transport: {dash(r.transportType)} · Carrier: {dash(r.carrierName)}
          {r.is3pl ? ' (3PL)' : ''}
        </p>
      </section>

      <section className="mt-4 rounded-2xl border border-line p-4">
        <h3 className="text-[1.1rem] font-semibold">Vendor-declared items</h3>
        <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[560px]">
            <thead className="bg-surface-2">
              <tr>
                <th className={th}>SKU / Product</th>
                <th className={th}>Expected</th>
                <th className={th}>UoM</th>
                <th className={th}>Ownership</th>
                <th className={th}>Consignment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {r.lines.map(i => (
                <tr key={i.lineNo}>
                  <td className={td}>
                    {dash(i.sku)} · {dash(i.name)}
                  </td>
                  <td className={td}>{fmt(i.qty)}</td>
                  <td className={td}>{dash(i.uom ?? i.packLabel)}</td>
                  <td className={td}>{dash(i.ownerLabel)}</td>
                  <td className={td}>{dash(i.consignmentNo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-4 rounded-2xl border border-line p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="min-w-0 flex-1 text-[1.1rem] font-semibold">Shipment documents</h3>
          {operate ? (
            <Button variant="outline" size="sm" onClick={() => setDialog({kind: 'attachDoc', asn: r})}>
              Attach document
            </Button>
          ) : null}
        </div>
        <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[560px]">
            <thead className="bg-surface-2">
              <tr>
                <th className={th}>Document</th>
                <th className={th}>Note</th>
                <th className={th}>Reference</th>
                <th className={th}>Status</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {docs.length === 0 ? (
                <tr>
                  <td className={cn(td, 'text-ink-2')} colSpan={5}>
                    No documents on this ASN yet.
                  </td>
                </tr>
              ) : (
                docs.map(d => (
                  <tr key={d.id}>
                    <td className={td}>
                      {d.label}
                      {d.sizeLabel ? <span className="text-ink-3"> · {d.sizeLabel}</span> : null}
                    </td>
                    <td className={td}>{dash(d.note)}</td>
                    <td className={td}>{dash(d.refNo)}</td>
                    <td className={cn(td, d.status === 'REJECTED' || d.expired ? 'text-red' : d.status === 'PENDING' ? 'font-medium text-amber' : '')}>{d.expired ? 'Expired' : DOC_STATUS[d.status]}</td>
                    <td className={td}>
                      {d.hasFile ? (
                        <button className="text-[0.84rem] font-semibold text-brand hover:underline" onClick={() => previewDocument(d)}>
                          Preview
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {blocked ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-red-soft/60 px-4 py-3">
            <p className="min-w-0 flex-1 text-[0.88rem] font-medium">
              {r.awaitingDocuments ? 'Documents requested from the vendor · waiting for upload (request recorded — not sent to the vendor yet).' : 'Third-party LR copy missing · Ask the vendor to upload before gate verification.'}
            </p>
            {operate ? (
              <Button className="!rounded-full !bg-[#d4380d] !bg-none" onClick={() => setDialog({kind: 'requestDoc', asn: r})}>
                {r.awaitingDocuments ? 'Request another' : 'Request LR'}
              </Button>
            ) : null}
          </div>
        ) : null}
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 text-[0.86rem] text-ink-2">Only the vendor can create or edit this ASN. Warehouse staff review and request corrections.</p>
        <Link href={`/inbound/shipments/${encodeURIComponent(r.id)}`} className="text-[0.88rem] font-semibold underline hover:text-brand">
          Consignment timeline
        </Link>
        {operate ? (
          <Button variant="outline" className="!rounded-full" onClick={() => setDialog({kind: 'correction', asn: r})}>
            Request correction
          </Button>
        ) : null}
        <Button variant="outline" className="!rounded-full" onClick={onClose}>
          Back to queue
        </Button>
        <Button variant="outline" className="!rounded-full" disabled={!toGate} href={toGate ? `/gate/entry?asn=${encodeURIComponent(r.id)}` : undefined}>
          {toGate ? 'Proceed to gate' : blocked ? 'Await documents' : 'Create the shipment first'}
        </Button>
      </div>
      <AsnDialog state={dialog} onClose={() => setDialog(null)} onDone={() => (res.retry(), onChanged?.())} />
    </div>
  );
}

/** Figma "Vendor ASN review": read-only ASN with items, documents and document request. */
export function AsnReviewModal({id, onClose, onChanged}: {id: string | null; onClose: () => void; onChanged?: () => void}) {
  return (
    <Modal open={!!id} onClose={onClose} label="Vendor ASN review" className="max-w-[1000px]">
      {id ? <Body id={id} onClose={onClose} onChanged={onChanged} /> : null}
    </Modal>
  );
}
