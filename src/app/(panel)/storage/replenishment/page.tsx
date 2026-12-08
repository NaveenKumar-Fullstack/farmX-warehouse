'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {StorageHeader, outlineBtn, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {storageRepository, type ReplenishView} from '@/repositories/storage.repository';

type Scan = {kind: 'source' | 'destination'; value: string; busy: boolean; err: string};

function Replenishment() {
  const router = useRouter();
  const id = useSearchParams().get('task') ?? undefined;
  const res = useResource(() => storageRepository.replenishment(id), [id]);
  const open = useResource(() => storageRepository.openReplenishments(), []);
  const [ok, setOk] = useState<{source: boolean; destination: boolean}>({source: false, destination: false});
  const [scan, setScan] = useState<Scan | null>(null);
  const [review, setReview] = useState<{busy: boolean; err: string} | null>(null);
  const [done, setDone] = useState<{movement: string; pickStock: number; reserveRemaining: number} | null>(null);
  const v: ReplenishView | null | undefined = res.data;

  const verify = async () => {
    if (!scan || !v) return;
    setScan({...scan, busy: true, err: ''});
    try {
      if (scan.kind === 'source') await storageRepository.verifyReplenishSource(v.task.id, scan.value);
      else await storageRepository.verifyReplenishDestination(v.task.id, scan.value);
      const next = {...ok, [scan.kind]: true};
      setOk(next);
      setScan(null);
      if (scan.kind === 'destination' && next.source) setReview({busy: false, err: ''});
    } catch (e) {
      setScan(s => (s ? {...s, busy: false, err: (e as Error).message} : s));
    }
  };
  const confirm = async () => {
    if (!v) return;
    setReview({busy: true, err: ''});
    try {
      const r = await storageRepository.completeReplenishment(v.task.id);
      setReview(null);
      setDone(r);
    } catch (e) {
      setReview({busy: false, err: (e as Error).message});
    }
  };
  const status = (b: boolean) => (b ? 'Verified' : 'Pending');
  const after = v ? v.face.used + v.task.qty : 0;
  const switchTask = (t: string) => {
    setOk({source: false, destination: false});
    router.replace(`/storage/replenishment?task=${encodeURIComponent(t)}`);
  };

  return (
    <div className="space-y-5">
      <StorageHeader page="Replenishment Move" title="Replenishment Move" sub="Replenish the pick face from reserve stock." code="W8.10" />
      {res.status === 'error' && v === undefined ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : v === undefined ? (
        <PageSkeleton />
      ) : v === null ? (
        <section className={storageCard}>
          <EmptyState title="No open replenishment tasks" body="Every pick face is above its minimum level." />
          <div className="flex justify-center">
            <button onClick={() => router.push('/storage')} className={outlineBtn}>
              Back to grid
            </button>
          </div>
        </section>
      ) : (
        <div className="rise space-y-5">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] [&>*]:min-w-0">
            <section className={storageCard}>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="min-w-0 flex-1 text-[1.2rem] font-semibold">Replenishment task {v.task.id}</h2>
                {(open.data?.length ?? 0) > 1 ? (
                  <select value={v.task.id} onChange={e => switchTask(e.target.value)} aria-label="Replenishment task" className="h-10 rounded-lg border border-line bg-surface px-3 text-[0.88rem]">
                    {open.data!.map(t => (
                      <option key={t.id}>{t.id}</option>
                    ))}
                  </select>
                ) : null}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <FlowField label="Product / batch">{`${v.task.product} · ${v.task.batch}`}</FlowField>
                <FlowField label="Quantity">{`${fmt(v.task.qty)} units`}</FlowField>
                <FlowField label="Source bin">{v.task.source}</FlowField>
                <FlowField label="Destination bin">{v.task.destination}</FlowField>
                <FlowField label="Source scan">
                  <div className={cn(fieldCls, v.task.status === 'Completed' || ok.source ? 'text-green' : '')}>{v.task.status === 'Completed' ? 'Completed' : status(ok.source)}</div>
                </FlowField>
                <FlowField label="Destination scan">
                  <div className={cn(fieldCls, v.task.status === 'Completed' || ok.destination ? 'text-green' : '')}>{v.task.status === 'Completed' ? 'Completed' : status(ok.destination)}</div>
                </FlowField>
              </div>
              {v.task.status === 'Open' ? (
                <div className="mt-6 flex flex-wrap gap-3">
                  <button onClick={() => setScan({kind: 'source', value: v.task.source, busy: false, err: ''})} className={`${primaryBtn} min-w-[150px]`}>
                    Scan source
                  </button>
                  <button onClick={() => setScan({kind: 'destination', value: v.task.destination, busy: false, err: ''})} disabled={!ok.source} title={ok.source ? undefined : 'Scan the source bin first'} className={`${primaryBtn} min-w-[180px]`}>
                    Scan destination
                  </button>
                </div>
              ) : (
                <p className="mt-5 text-[0.92rem] text-green">This task is completed.</p>
              )}
            </section>
            <section className={storageCard}>
              <h2 className="text-[1.2rem] font-semibold">Min-max trigger</h2>
              <dl className="mt-4 space-y-4">
                {[
                  ['Source available', `${fmt(v.batchAvailable)} units`],
                  ['Move quantity', `${fmt(v.task.qty)} units`],
                  ['Destination', `Pick face · ${v.face.used} / ${v.face.max}`],
                  ['After movement', `${fmt(v.task.status === 'Open' ? after : v.face.used)} units`],
                  ['Quality', 'Released stock only'],
                ].map(([k, val]) => (
                  <div key={k}>
                    <dt className="text-[0.8rem] text-ink-2">{k}</dt>
                    <dd className="text-[1rem] font-semibold">{val}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
          <div className="flex flex-wrap justify-between gap-3">
            <button onClick={() => router.push('/storage')} className={`${outlineBtn} min-w-[120px]`}>
              Cancel
            </button>
            <button onClick={() => setReview({busy: false, err: ''})} disabled={!ok.source || !ok.destination || v.task.status !== 'Open'} className={`${primaryBtn} min-w-[210px]`}>
              Review replenishment
            </button>
          </div>
        </div>
      )}

      {v ? (
        <>
          <FieldModal
            open={scan?.kind === 'source'}
            title="Scan reserve source"
            sub="Verify the source stock before replenishment."
            primary="Verify source"
            onPrimary={verify}
            onClose={() => setScan(null)}
            busy={scan?.busy}
            error={scan?.err}
            disabled={!scan?.value.trim()}>
            <FlowField label="Expected source">{v.task.source}</FlowField>
            <FlowField label="Scanned source">
              <input value={scan?.value ?? ''} onChange={e => setScan(s => (s ? {...s, value: e.target.value, err: ''} : s))} placeholder="Scan or type the bin code" aria-label="Scanned source" className={fieldCls} />
            </FlowField>
            <FlowField label="Available batch stock">{`${fmt(v.batchAvailable)} units`}</FlowField>
          </FieldModal>
          <FieldModal
            open={scan?.kind === 'destination'}
            title="Scan pick destination"
            sub="Validate pick-face compatibility and space."
            primary="Review replenishment"
            onPrimary={verify}
            onClose={() => setScan(null)}
            busy={scan?.busy}
            error={scan?.err}
            disabled={!scan?.value.trim()}>
            <FlowField label="Destination">
              <input value={scan?.value ?? ''} onChange={e => setScan(s => (s ? {...s, value: e.target.value, err: ''} : s))} placeholder="Scan or type the pick-face code" aria-label="Destination" className={fieldCls} />
            </FlowField>
            <FlowField label="Current stock">{`${fmt(v.face.used)} units`}</FlowField>
            <FlowField label="After move">{`${fmt(after)} units · max ${fmt(v.face.max)}`}</FlowField>
          </FieldModal>
          <FieldModal open={!!review} title="Confirm replenishment" sub="Both source and destination scans are verified." primary="Confirm move" onPrimary={confirm} onClose={() => setReview(null)} busy={review?.busy} error={review?.err}>
            <FlowField label="Source">{v.task.source}</FlowField>
            <FlowField label="Destination">{v.task.destination}</FlowField>
            <FlowField label="Move quantity">{`${fmt(v.task.qty)} units`}</FlowField>
            <FlowField label="Source batch remaining">{`${fmt(Math.max(0, v.batchAvailable - v.task.qty))} units`}</FlowField>
          </FieldModal>
          <FieldModal
            open={!!done}
            title="Replenishment complete"
            sub="Reserve and pick-face balances have been updated."
            primary="Back to grid"
            onPrimary={() => router.push('/storage')}
            onClose={() => {
              setDone(null);
              setOk({source: false, destination: false});
              res.retry();
              open.retry();
            }}>
            <FlowField label="Movement">{done?.movement ?? ''}</FlowField>
            <FlowField label="Pick stock">{done ? `${fmt(done.pickStock)} units` : ''}</FlowField>
            <FlowField label="Reserve batch remaining">{done ? `${fmt(done.reserveRemaining)} units` : ''}</FlowField>
          </FieldModal>
        </>
      ) : null}
    </div>
  );
}

export default function ReplenishmentPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Replenishment />
    </Suspense>
  );
}
