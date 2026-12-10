'use client';
import {useParams, useRouter} from 'next/navigation';
import {useState} from 'react';
import {FieldModal, FlowField} from '@/components/gate/FieldModal';
import {RelatedActions} from '@/components/inbound/RecvKit';
import {StorageHeader, TransferModal, outlineBtn, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {Badge, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import type {BinBatch} from '@/mocks/storage.mock';
import {binFree, binState, storageRepository} from '@/repositories/storage.repository';

const STATE_TONE = {Available: 'green', Occupied: 'amber', Full: 'red', Reserved: 'blue'} as const;

export default function BinDetailsPage() {
  const router = useRouter();
  const code = decodeURIComponent(String(useParams<{code: string}>().code ?? ''));
  const res = useResource(() => storageRepository.bin(code), [code]);
  const grid = useResource(() => storageRepository.grid(), []);
  const [batch, setBatch] = useState<BinBatch | null>(null);
  const [history, setHistory] = useState(false);
  const [transfer, setTransfer] = useState(false);
  const b = res.data?.bin;

  return (
    <div className="space-y-5">
      <StorageHeader page="Bin Details" title="Bin Details" sub="Review the inventory and expiry dates for the selected bin." code="W8.07" />
      {res.status === 'error' && !b ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !b ? (
        <PageSkeleton />
      ) : (
        <div className="rise space-y-5">
          <section className={storageCard}>
            <div className="flex flex-wrap items-start gap-3">
              <h2 className="min-w-0 flex-1 text-[clamp(1.4rem,2.6vw,1.75rem)] font-semibold tracking-tight break-all">{b.code}</h2>
              {(() => {
                const s = binState(b) === 'Occupied' ? 'Available' : binState(b);
                return <Badge tone={STATE_TONE[s]}>{s}</Badge>;
              })()}
            </div>
            <p className="mt-2 text-[0.95rem] text-ink-2">
              {b.location} · {b.storageClass.split(' · ')[0]} · {b.temp}
            </p>
            <p className="mt-1 text-[0.98rem] font-semibold">
              {fmt(b.used)} occupied / {fmt(b.capacity)} maximum · {fmt(binFree(b))} free
            </p>
          </section>

          <section className={storageCard}>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="min-w-0 flex-1 text-[1.15rem] font-semibold">Labelled stock queue</h2>
              <button onClick={() => router.push(`/storage/capacity?bin=${encodeURIComponent(b.code)}`)} className={outlineBtn}>
                Capacity
              </button>
              <button onClick={() => setHistory(true)} className={primaryBtn}>
                Audit history
              </button>
            </div>
            {b.batches.length ? (
              <div className="thin-scroll mt-4 overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-[0.9rem]">
                  <thead className="bg-surface-2 text-[0.8rem] font-semibold text-ink-2">
                    <tr>
                      <th className="rounded-l-lg px-4 py-3">Batch</th>
                      <th className="px-4 py-3 text-center">Product</th>
                      <th className="px-4 py-3 text-center">Expiry</th>
                      <th className="px-4 py-3 text-center">Unit</th>
                      <th className="rounded-r-lg px-4 py-3 text-center">Quality</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {b.batches.map(x => (
                      <tr key={x.batch + x.receipt} onClick={() => setBatch(x)} className="cursor-pointer transition hover:bg-surface-2">
                        <td className="px-4 py-3.5 font-semibold">
                          <button className="hover:text-brand" aria-label={`Batch details ${x.batch}`}>
                            {x.batch}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-center">{x.product}</td>
                        <td className="px-4 py-3.5 text-center">{x.expiry}</td>
                        <td className="px-4 py-3.5 text-center">{fmt(x.units)}</td>
                        <td className={cn('px-4 py-3.5 text-center', x.quality === 'Released' ? 'text-green' : 'text-amber')}>{x.quality}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="This bin is empty" body="Stock appears here after put-away or a transfer in." />
            )}
            <div className="mt-6 flex flex-wrap justify-between gap-3">
              <button onClick={() => router.push('/storage')} className={outlineBtn}>
                Back To Grid
              </button>
              <button onClick={() => setTransfer(true)} disabled={!b.used || !grid.data} className={primaryBtn}>
                Transfer Stock
              </button>
            </div>
          </section>
          <RelatedActions
            actions={[
              {label: 'Stored batch details', onClick: () => (b.batches[0] ? setBatch(b.batches[0]) : undefined)},
              {label: 'Movement history', onClick: () => setHistory(true)},
            ]}
          />
        </div>
      )}

      <FieldModal open={!!batch} title="Batch details" sub="View stock traceability and expiry." primary="Close details" onPrimary={() => setBatch(null)} onClose={() => setBatch(null)}>
        <FlowField label="Batch">{batch?.batch ?? ''}</FlowField>
        <FlowField label="Receipt">{batch?.receipt ?? ''}</FlowField>
        <FlowField label="Expiry">{batch?.expiry ?? ''}</FlowField>
        <FlowField label="Available">{batch ? `${fmt(batch.units)} units` : ''}</FlowField>
      </FieldModal>

      <FieldModal open={history && !!b} title="Bin audit history" sub="Review the movements recorded for the selected bin." primary="Close history" onPrimary={() => setHistory(false)} onClose={() => setHistory(false)}>
        {b?.audit.length ? (
          <>
            {b.audit.map((a, i) => (
              <FlowField key={i} label={a.at}>
                {a.text}
              </FlowField>
            ))}
            <FlowField label="Operator">{[...new Set(b.audit.map(a => a.operator))].join(', ')}</FlowField>
          </>
        ) : (
          <p className="text-[0.92rem] text-ink-2">No movements recorded for this bin yet.</p>
        )}
      </FieldModal>

      {transfer && b && grid.data ? (
        <TransferModal
          bins={grid.data.bins}
          initial={b.code}
          onClose={() => setTransfer(false)}
          onDone={() => {
            res.retry();
            grid.retry();
          }}
        />
      ) : null}
    </div>
  );
}
