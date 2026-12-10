'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, CheckCircle2, Plus, TriangleAlert, X} from 'lucide-react';
import {RelatedActions} from '@/components/inbound/RecvKit';
import {PhotoThumb} from '@/components/receiving/RecvParts';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {RecvPhoto} from '@/types';

export default function VarianceDetailsPage() {
  const {id} = useParams<{id: string}>();
  const res = useResource(() => warehouseRepository.receiving.variance(id), [id]);
  const [remarks, setRemarks] = useState('');
  const [photos, setPhotos] = useState<RecvPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [zoom, setZoom] = useState<RecvPhoto | null>(null);
  const [approved, setApproved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const v = res.data;

  useEffect(() => {
    if (v) {
      setRemarks(v.remarks);
      setPhotos(v.photos);
    }
  }, [v]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!v) return <PageSkeleton />;
  const dirty = remarks !== v.remarks || photos.length !== v.photos.length;
  const tag = v.kind === 'short' ? `Shortage – ${v.shortage}` : v.kind === 'damaged' ? `Damaged – ${v.damaged}` : v.kind === 'excess' ? `Excess – ${v.excess}` : 'Matched';
  const boxes: [string, number, boolean][] = [
    ['Expected Qty', v.expected, false],
    ['Received Qty', v.received, false],
    ['Shortage', v.shortage, v.shortage > 0],
    ['Excess', v.excess, v.excess > 0],
    ['Damaged', v.damaged, v.damaged > 0],
  ];

  const save = async () => {
    if (remarks.trim().length < 5) return toast.error('Add a remark', 'Describe what was found.');
    setSaving(true);
    try {
      await warehouseRepository.receiving.updateVariance(v.id, {remarks: remarks.trim(), photos});
      toast.success('Variance updated');
      res.retry();
    } catch (e) {
      toast.error('Could not save', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rise space-y-5">
      <Link href="/receiving?tab=variances" className="inline-flex items-center gap-1.5 text-[0.92rem] font-medium text-ink-2 hover:text-brand">
        <ArrowLeft size={17} /> Back to Variances
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-[clamp(1.5rem,2.6vw,1.9rem)] font-semibold tracking-tight">Variance Details</h1>
        <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.88rem] font-semibold', v.kind === 'matched' ? 'border-green/30 bg-green-soft text-green' : 'border-red/30 bg-red-soft text-red')}>
          {v.kind !== 'matched' ? <TriangleAlert size={15} /> : null} {tag}
        </span>
      </div>
      <dl className="grid gap-x-10 gap-y-3 rounded-2xl border border-line bg-surface p-5 shadow-card sm:grid-cols-2 sm:p-6">
        {(
          [
            ['Shipment ID', v.shipmentId],
            ['PO Number', v.po],
            ['Vendor', v.vendor],
            ['SKU / Product', `${v.sku} (${v.skuName})`],
          ] as const
        ).map(([k, val]) => (
          <div key={k} className="grid grid-cols-[130px_12px_1fr] text-[0.92rem]">
            <dt className="text-ink-2">{k}</dt>
            <span className="text-ink-3">:</span>
            <dd className="font-semibold">{val}</dd>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {boxes.map(([k, n, hot]) => (
          <div key={k} className={cn('rounded-2xl border p-4 text-center shadow-card', hot ? 'border-red/30 bg-red-soft' : 'border-line bg-surface')}>
            <p className={cn('text-[0.86rem]', hot ? 'font-semibold text-red' : 'text-ink-2')}>{k}</p>
            <p className={cn('mt-1 text-[1.9rem] leading-tight font-bold', hot && 'text-red')}>{fmt(n)}</p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="mb-3 text-[0.86rem] font-bold tracking-wider uppercase">Photos (Damage / Other)</h2>
        <div className="flex flex-wrap gap-3">
          {photos.map(p => (
            <div key={p.id} className="group relative">
              <button onClick={() => setZoom(p)} className="block overflow-hidden rounded-xl border-4 border-surface shadow-card" aria-label={`Open ${p.name}`}>
                <PhotoThumb p={p} className="size-24 sm:size-28" />
              </button>
              <button onClick={() => setPhotos(l => l.filter(x => x.id !== p.id))} aria-label={`Remove ${p.name}`} className="absolute -top-2 -right-2 hidden size-6 place-items-center rounded-full bg-red text-white group-hover:grid">
                <X size={13} />
              </button>
            </div>
          ))}
          <button onClick={() => fileRef.current?.click()} className="flex size-28 flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue/50 bg-blue-soft/40 text-blue sm:size-32">
            <Plus size={26} />
            <span className="text-[0.86rem] font-semibold">Add Photo</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg"
            multiple
            hidden
            onChange={e => {
              const list = Array.from(e.target.files ?? []).filter(f => f.size <= 10 * 1024 * 1024);
              setPhotos(p => [...p, ...list.map(f => ({id: `ph-${Date.now()}-${f.name}`, name: f.name, url: URL.createObjectURL(f)}))]);
              e.target.value = '';
            }}
          />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-[0.86rem] font-bold tracking-wider uppercase">Remarks</h2>
        <textarea value={remarks} onChange={e => setRemarks(e.target.value.slice(0, 250))} rows={4} aria-label="Remarks" className="w-full resize-none rounded-2xl border border-line bg-surface p-4 text-[0.95rem] shadow-card outline-none focus:border-brand" />
        <div className={cn('mt-3 flex justify-end gap-3', !dirty && 'hidden')}>
          <Button variant="outline" disabled={!dirty || saving} onClick={() => (setRemarks(v.remarks), setPhotos(v.photos))}>
            Discard
          </Button>
          <Button disabled={!dirty} loading={saving} onClick={save}>
            Save changes
          </Button>
        </div>
      </section>

      <div className="-mx-4 border-t border-line pt-5 sm:-mx-6 lg:-mx-8">
        <div className="px-4 sm:px-6 lg:px-8">
          <button
            onClick={() => {
              if (dirty) return toast.error('Save your changes first', 'Remarks or photos have unsaved edits.');
              setApproved(true);
              toast.success('Variance approved', `${v.shipmentId} · ${tag}`);
            }}
            disabled={approved}
            className="inline-flex h-12 w-full max-w-[420px] items-center justify-center gap-2 rounded-xl bg-orange px-6 text-[1rem] font-semibold text-white shadow-[0_8px_20px_-10px_var(--orange)] transition hover:brightness-105 disabled:bg-green disabled:shadow-none">
            {approved ? (
              <>
                <CheckCircle2 size={18} /> Variance approved
              </>
            ) : (
              <>
                Approve variance <ArrowRight size={17} />
              </>
            )}
          </button>
          <RelatedActions
            className="mt-5"
            actions={[
              {label: 'Vendor debit note', href: '/receiving/debit-note'},
              {label: 'Return rejected goods', href: '/returns'},
            ]}
          />
        </div>
      </div>

      <Modal open={!!zoom} onClose={() => setZoom(null)} label="Photo" className="max-w-lg">
        {zoom ? (
          <div>
            <PhotoThumb p={zoom} className="block aspect-square w-full" />
            <p className="p-3 text-center text-[0.88rem] font-medium">{zoom.name}</p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
