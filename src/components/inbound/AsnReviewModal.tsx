'use client';
import {useState} from 'react';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Button, ErrorState, Skeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {inboundRepository} from '@/repositories/inbound.repository';
import {toast} from '@/store';
import type {AsnReview} from '@/mocks/inbound.mock';

const th = 'px-2 py-2.5 text-left text-[0.86rem] font-semibold sm:px-3';
const td = 'px-2 py-2.5 text-[0.88rem] sm:px-3';

function Body({id, onClose}: {id: string; onClose: () => void}) {
  const res = useResource(() => inboundRepository.asnReview(id), [id]);
  const [data, setData] = useState<AsnReview | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const r = data ?? res.data;
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!r) return <Skeleton className="m-6 h-[60vh]" />;
  const blocking = r.documents.filter(d => d.status !== 'Uploaded');

  const request = async (doc: string) => {
    setBusy(doc);
    try {
      setData(await inboundRepository.requestDocument(r.id, doc));
      toast.success('Request sent to vendor', `${doc.split(' ·')[0]} for ${r.asnRef}`);
    } catch (e) {
      toast.error('Could not send request', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.55rem] font-semibold tracking-tight">Vendor ASN review</h2>
          <p className="mt-0.5 text-[0.88rem] text-ink-2">
            {r.shipment} · {r.asnRef} · Submitted by {r.submittedBy} · {r.submittedAt}
          </p>
        </div>
        <span className="pt-1 text-[0.86rem] font-semibold text-brand">Warehouse · Read-only</span>
        <ModalClose onClick={onClose} className="-mt-1 -mr-2" />
      </div>

      <section className="mt-5 rounded-2xl border border-line p-4">
        <h3 className="text-[1.1rem] font-semibold">Shipment &amp; transport</h3>
        <div className="mt-3 grid gap-4 text-[0.92rem] sm:grid-cols-3">
          {[
            ['Vendor / PO', r.vendor, r.po],
            ['From → To', r.from, r.to],
            ['Vehicle / Driver', r.vehicle, r.driver],
          ].map(([k, a, b]) => (
            <div key={k}>
              <p className="font-medium text-ink-2">{k}</p>
              <p className="mt-1">{a}</p>
              <p>{b}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[0.88rem]">
          Expected arrival: {r.arrival} · Transport: {r.transport} · Carrier: {r.carrier}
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
              {r.items.map(i => (
                <tr key={i.sku}>
                  <td className={td}>
                    {i.sku} · {i.name}
                  </td>
                  <td className={td}>{fmt(i.expected)}</td>
                  <td className={td}>{i.uom}</td>
                  <td className={td}>{i.ownership}</td>
                  <td className={td}>{i.consignment}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-4 rounded-2xl border border-line p-4">
        <h3 className="text-[1.1rem] font-semibold">Shipment documents</h3>
        <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[560px]">
            <thead className="bg-surface-2">
              <tr>
                <th className={th}>Document</th>
                <th className={th}>Submitted by</th>
                <th className={th}>Reference</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {r.documents.map(d => (
                <tr key={d.name}>
                  <td className={td}>{d.name}</td>
                  <td className={td}>{d.by}</td>
                  <td className={td}>{d.ref}</td>
                  <td className={cn(td, d.status === 'Missing' ? 'text-red' : d.status === 'Requested' ? 'font-medium text-amber' : '')}>{d.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {blocking.map(d => (
          <div key={d.name} className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-red-soft/60 px-4 py-3">
            <p className="min-w-0 flex-1 text-[0.88rem] font-medium">
              {d.status === 'Missing' ? `${d.name.split(' ·')[0].replace('receipt', 'copy')} missing · Ask the vendor to upload before gate verification.` : `${d.name.split(' ·')[0]} requested from the vendor · waiting for upload.`}
            </p>
            <Button className="!rounded-full !bg-[#d4380d] !bg-none" loading={busy === d.name} disabled={d.status === 'Requested'} onClick={() => request(d.name)}>
              {d.status === 'Requested' ? 'Requested' : 'Request LR'}
            </Button>
          </div>
        ))}
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 text-[0.86rem] text-ink-2">Only the vendor can create or edit this ASN. Warehouse staff review and request corrections.</p>
        <Button variant="outline" className="!rounded-full" onClick={onClose}>
          Back to queue
        </Button>
        <Button variant="outline" className="!rounded-full" disabled={blocking.length > 0} href={blocking.length ? undefined : '/gate/entry'}>
          {blocking.length ? 'Await LR copy' : 'Proceed to gate'}
        </Button>
      </div>
    </div>
  );
}

/** Figma "Vendor ASN review": read-only ASN with items, documents and LR request. */
export function AsnReviewModal({id, onClose}: {id: string | null; onClose: () => void}) {
  return (
    <Modal open={!!id} onClose={onClose} label="Vendor ASN review" className="max-w-[1000px]">
      {id ? <Body id={id} onClose={onClose} /> : null}
    </Modal>
  );
}
