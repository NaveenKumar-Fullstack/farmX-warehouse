'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {StorageHeader, outlineBtn, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {binFree, transferTaskRepository, type TransferView} from '@/repositories/storage.repository';

type Scan = {kind: 'source' | 'destination'; value: string; busy: boolean; err: string};
type Failed = {scanned: string; reason: string; status: string};

/** W8.11 Bin-to-bin Transfer: scan the source and destination bins, then move released stock with an audit reference. */
function BinTransfer() {
  const router = useRouter();
  const id = useSearchParams().get('task') ?? undefined;
  const res = useResource(() => transferTaskRepository.get(id), [id]);
  const [scan, setScan] = useState<Scan | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [review, setReview] = useState<{busy: boolean; err: string} | null>(null);
  const [done, setDone] = useState<{transfer: string; destinationStock: number; sourceRemaining: number} | null>(null);
  const [view, setView] = useState<TransferView | null>(null);
  const v: TransferView | null | undefined = view ?? res.data;
  const ok = v?.verified ?? {source: false, destination: false};
  const open = v?.task.status === 'Open';

  const verify = async () => {
    if (!scan || !v) return;
    setScan({...scan, busy: true, err: ''});
    try {
      if (scan.kind === 'source') {
        setView(await transferTaskRepository.verifySource(v.task.id, scan.value));
        setScan(null);
        return;
      }
      const r = await transferTaskRepository.verifyDestination(v.task.id, scan.value);
      setScan(null);
      if (!r.ok) return setFailed(r);
      setView(r.view);
      if (r.view.verified.source) setReview({busy: false, err: ''});
    } catch (e) {
      setScan(s => (s ? {...s, busy: false, err: (e as Error).message} : s));
    }
  };
  const mismatch = async () => {
    if (!scan || !v) return;
    setScan({...scan, busy: true, err: ''});
    try {
      const r = await transferTaskRepository.reportMismatch(v.task.id, scan.value);
      setScan(null);
      setView({...v, verified: {...v.verified, destination: false}});
      if (!r.ok) setFailed(r);
    } catch (e) {
      setScan(s => (s ? {...s, busy: false, err: (e as Error).message} : s));
    }
  };
  const confirm = async () => {
    if (!v) return;
    setReview({busy: true, err: ''});
    try {
      const r = await transferTaskRepository.complete(v.task.id);
      setReview(null);
      setDone(r);
    } catch (e) {
      setReview({busy: false, err: (e as Error).message});
    }
  };
  const status = (b: boolean) => (open ? (b ? 'Verified' : 'Pending') : 'Completed');
  const dest = v?.destination;

  return (
    <div className="space-y-5">
      <StorageHeader page="Bin-to-bin Transfer" title="Bin-to-bin Transfer" sub="Move stock between compatible locations with scan evidence." code="W8.11" />
      {res.status === 'error' && v === undefined ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : v === undefined ? (
        <PageSkeleton />
      ) : v === null ? (
        <section className={storageCard}>
          <EmptyState title="No open transfer tasks" body="Bin-to-bin transfers you create appear here for scanning." />
          <div className="flex justify-center">
            <button onClick={() => router.push('/storage')} className={outlineBtn}>
              Back to grid
            </button>
          </div>
        </section>
      ) : (
        <div className="rise space-y-8">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10 [&>*]:min-w-0">
            <section className={storageCard}>
              <h2 className="mt-1 text-[1.25rem] font-semibold">Transfer task {v.task.id}</h2>
              <div className="mt-5 grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <FlowField label="Product / batch">{`${v.task.product} · ${v.task.batch}`}</FlowField>
                <FlowField label="Quantity">{`${fmt(v.task.qty)} units`}</FlowField>
                <FlowField label="Source bin">{v.task.source}</FlowField>
                <FlowField label="Destination bin">{v.task.destination}</FlowField>
                <FlowField label="Source scan">
                  <div className={cn(fieldCls, (!open || ok.source) && 'text-green')}>{status(ok.source)}</div>
                </FlowField>
                <FlowField label="Destination scan">
                  <div className={cn(fieldCls, (!open || ok.destination) && 'text-green')}>{status(ok.destination)}</div>
                </FlowField>
              </div>
              {open ? (
                <div className="mt-6 flex flex-wrap justify-end gap-4">
                  <button onClick={() => setScan({kind: 'source', value: v.task.source, busy: false, err: ''})} className={cn(primaryBtn, 'min-w-[145px]')}>
                    Scan source
                  </button>
                  <button onClick={() => setScan({kind: 'destination', value: v.task.destination, busy: false, err: ''})} disabled={!ok.source} title={ok.source ? undefined : 'Scan the source bin first'} className={cn(primaryBtn, 'min-w-[180px]')}>
                    Scan destination
                  </button>
                </div>
              ) : (
                <p className="mt-5 text-[0.92rem] text-green">This transfer is completed.</p>
              )}
            </section>
            <aside className={storageCard}>
              <h2 className="text-[1.15rem] font-semibold">Movement audit</h2>
              <dl className="mt-5 space-y-5">
                {[
                  ['Source available', `${fmt(v.batchAvailable)} units`],
                  ['Move quantity', `${fmt(v.task.qty)} units`],
                  ['Destination', `Reserve · ${fmt(v.destination.used)} / ${fmt(v.destination.capacity)}`],
                  ['After movement', `${fmt(open ? v.destination.used + v.task.qty : v.destination.used)} units`],
                  ['Quality', 'Released stock only'],
                ].map(([k, val]) => (
                  <div key={k}>
                    <dt className="text-[0.78rem] text-ink-2">{k}</dt>
                    <dd className="mt-1 text-[1rem] font-semibold">{val}</dd>
                  </div>
                ))}
              </dl>
            </aside>
          </div>
          <div className="flex flex-wrap justify-between gap-3">
            <button onClick={() => router.push('/storage')} className={cn(outlineBtn, 'min-w-[120px]')}>
              Cancel
            </button>
            <button onClick={() => setReview({busy: false, err: ''})} disabled={!open || !ok.source || !ok.destination} title={ok.source && ok.destination ? undefined : 'Scan both bins first'} className={cn(primaryBtn, 'min-w-[210px]')}>
              Review transfer
            </button>
          </div>
        </div>
      )}

      {v ? (
        <>
          <FieldModal
            open={scan?.kind === 'source'}
            title="Scan source bin"
            sub="Verify the source bin and released batch."
            primary="Verify source"
            onPrimary={verify}
            onClose={() => setScan(null)}
            busy={scan?.busy}
            error={scan?.err}
            disabled={!scan?.value.trim()}>
            <FlowField label="Source" required>
              <input autoFocus value={scan?.value ?? ''} onChange={e => setScan(s => (s ? {...s, value: e.target.value.toUpperCase(), err: ''} : s))} placeholder={v.task.source} aria-label="Source" className={cn(fieldCls, 'font-mono')} />
            </FlowField>
            <FlowField label="Batch">{v.task.batch}</FlowField>
            <FlowField label="Requested quantity">{`${fmt(v.task.qty)} units`}</FlowField>
          </FieldModal>

          <FieldModal
            open={scan?.kind === 'destination'}
            title="Scan destination bin"
            sub="Verify destination compatibility."
            primary="Review transfer"
            onPrimary={verify}
            onClose={() => setScan(null)}
            busy={scan?.busy}
            error={scan?.err}
            disabled={!scan?.value.trim()}
            secondary={{label: 'Scan mismatch', onClick: mismatch}}>
            <FlowField label="Destination" required>
              <input autoFocus value={scan?.value ?? ''} onChange={e => setScan(s => (s ? {...s, value: e.target.value.toUpperCase(), err: ''} : s))} placeholder={v.task.destination} aria-label="Destination" className={cn(fieldCls, 'font-mono')} />
            </FlowField>
            <FlowField label="Capacity">{dest ? `${fmt(binFree(dest))} available` : ''}</FlowField>
            <FlowField label="Class">{dest?.storageClass ?? ''}</FlowField>
          </FieldModal>

          <FieldModal
            open={!!failed}
            title="Transfer validation failed"
            sub="Destination is incompatible or insufficient."
            primary="Retry destination"
            onPrimary={() => {
              setFailed(null);
              setScan({kind: 'destination', value: '', busy: false, err: ''});
            }}
            onClose={() => setFailed(null)}>
            <FlowField label="Destination">{failed?.scanned ?? ''}</FlowField>
            <FlowField label="Reason">{failed?.reason ?? ''}</FlowField>
            <FlowField label="Status">{failed?.status ?? ''}</FlowField>
          </FieldModal>

          <FieldModal open={!!review} title="Confirm bin transfer" sub="Both scans verified. Review stock quantities." primary="Confirm transfer" onPrimary={confirm} onClose={() => setReview(null)} busy={review?.busy} error={review?.err}>
            <FlowField label="From">{v.task.source}</FlowField>
            <FlowField label="To">{v.task.destination}</FlowField>
            <FlowField label="Quantity">{`${fmt(v.task.qty)} units`}</FlowField>
            <FlowField label="Audit reference">{v.task.id}</FlowField>
          </FieldModal>

          <FieldModal
            open={!!done}
            title="Transfer complete"
            sub="Inventory location and movement audit updated."
            primary="Back to grid"
            onPrimary={() => router.push('/storage')}
            onClose={() => {
              setDone(null);
              setView(null);
              res.retry();
            }}>
            <FlowField label="Transfer">{done?.transfer ?? ''}</FlowField>
            <FlowField label="Destination stock">{done ? `${fmt(done.destinationStock)} units` : ''}</FlowField>
            <FlowField label="Source batch remaining">{done ? `${fmt(done.sourceRemaining)} units` : ''}</FlowField>
          </FieldModal>
        </>
      ) : null}
    </div>
  );
}

export default function BinTransferPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BinTransfer />
    </Suspense>
  );
}
