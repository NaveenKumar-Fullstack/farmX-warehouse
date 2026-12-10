'use client';
import Image from 'next/image';
import {useRouter} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {Box, Check, CircleCheck, FileText, ImageIcon, Info, ListChecks, QrCode, RotateCcw, Save, ShieldCheck, SquarePen, Tag, X, ZoomIn} from 'lucide-react';
import {PackStepper, PCard, PCheck, PickHeader, PP, PTag, Thumb, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {pickpackPackingRepository as repo, type QcData} from '@/repositories/pickpack-packing.repository';

export default function PackingQcPage() {
  const {status, data, error, retry} = useResource(repo.qc);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Qc data={data} />;
}

const MAX_NOTES = 500;

function Qc({data}: {data: QcData}) {
  const router = useRouter();
  const [st, setSt] = useState(data.state);
  const [preview, setPreview] = useState<number | null>(null);
  const [busy, setBusy] = useState<'approve' | 'reject' | 'save' | null>(null);

  const checked = st.checks.filter(Boolean).length;
  const allChecked = checked === st.checks.length;
  const labelsOk = st.labels.every(Boolean);
  const sealOk = /^SL-\d{6,}$/i.test(st.seal.trim());
  const set = <K extends keyof typeof st>(k: K, v: (typeof st)[K]) => setSt(s => ({...s, [k]: v}));

  const approve = async () => {
    if (!allChecked) return toast.error('QC checklist incomplete', `${checked} of ${st.checks.length} checks done.`);
    if (!st.seal.trim()) return toast.error('Seal number required', 'Enter or scan the seal number.');
    if (st.status !== 'Pass') return toast.error('QC Status is Fail', 'Select “Pass (Approve Packing)” to approve.');
    setBusy('approve');
    try {
      await repo.approveQc(st);
      toast.success('Packing approved', `${data.header.order} is ready for dispatch.`);
      router.push(PP.handover);
    } catch (e) {
      toast.error('Could not approve', (e as Error).message);
      setBusy(null);
    }
  };
  const reject = async () => {
    setBusy('reject');
    await repo.rejectQc(st);
    toast.info('Sent back for rework', `${data.header.order} returned to the packing station.`);
    router.push(PP.station);
  };
  const saveNotes = async () => {
    setBusy('save');
    try {
      await repo.saveQc(st);
      toast.success('QC notes saved', `${data.header.order} · ${checked} of ${st.checks.length} checked.`);
    } catch (e) {
      toast.error('Could not save', (e as Error).message);
    }
    setBusy(null);
  };

  const headerTone = data.header.status === 'Approved' ? 'green' : data.header.status === 'Rejected' ? 'red' : 'amber';

  return (
    <div className="space-y-5">
      <PickHeader crumb="Packing QC & Seal Verification" title="Packing QC & Seal Verification" subtitle="Review packed order for quality, packaging integrity, seal and label compliance before dispatch." noToday />
      <PackStepper step={2} />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="min-w-0 space-y-5">
          <section className="flex flex-wrap items-center gap-3 rounded-[20px] border border-line bg-surface p-4 shadow-card">
            <span className="grid size-10 place-items-center rounded-xl border border-brand/30 bg-orange-soft text-brand">
              <Box size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.05rem] font-bold">QC Review: {data.header.order}</h2>
              <p className="text-[0.78rem] text-ink-2">
                {data.header.task} · Packed at {data.header.packedAt}
              </p>
            </div>
            <PTag tone={headerTone}>{data.header.status}</PTag>
          </section>

          <div className="grid gap-5 md:grid-cols-2">
            <PCard
              title="QC Checklist"
              icon={<ListChecks size={18} />}
              action={
                <PTag tone={allChecked ? 'green' : 'amber'}>
                  {checked} of {st.checks.length} checked
                </PTag>
              }>
              <ul className="divide-y divide-line">
                {data.checklist.map((c, i) => (
                  <li key={c} className="flex items-center gap-2 py-3">
                    <PCheck checked={st.checks[i]} onChange={v => set('checks', st.checks.map((x, j) => (j === i ? v : x)))} className="flex-1 text-[0.86rem]">
                      {c}
                    </PCheck>
                    <span title={c} className="text-ink-3">
                      <Info size={14} />
                    </span>
                  </li>
                ))}
              </ul>
            </PCard>

            <div className="space-y-5">
              <PCard title="Packaging Integrity" icon={<Box size={17} />} action={<PTag tone="green">Intact</PTag>}>
                <ul className="-mt-1 space-y-2.5 text-[0.86rem]">
                  {data.integrity.map(r => (
                    <li key={r} className="flex items-center justify-between gap-3">
                      <span className="text-ink-2">{r}</span>
                      <PTag tone="green" check>
                        OK
                      </PTag>
                    </li>
                  ))}
                </ul>
              </PCard>

              <PCard title="Seal Verification" icon={<ShieldCheck size={17} />} action={<PTag tone={sealOk ? 'green' : 'amber'}>{sealOk ? 'Verified' : 'Pending'}</PTag>}>
                <label className="-mt-1 block text-[0.78rem] text-ink-2">
                  Seal Number <span className="text-red">*</span>
                  <span className="mt-1.5 flex gap-2">
                    <input value={st.seal} onChange={e => set('seal', e.target.value.toUpperCase())} placeholder="SL-00000000" className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-[0.9rem] font-semibold text-ink outline-none focus:border-brand" />
                    <button
                      type="button"
                      aria-label="Scan seal QR"
                      onClick={() => {
                        set('seal', 'SL-78439261');
                        toast.success('Seal scanned', 'SL-78439261');
                      }}
                      className="grid size-11 shrink-0 place-items-center rounded-xl border border-brand/40 bg-orange-soft text-brand hover:bg-orange-soft/70">
                      <QrCode size={17} />
                    </button>
                  </span>
                </label>
              </PCard>

              <PCard title="Label Confirmation" icon={<Tag size={17} />} action={<PTag tone={labelsOk ? 'green' : 'amber'}>{labelsOk ? 'Confirmed' : 'Pending'}</PTag>}>
                <div className="-mt-1 grid grid-cols-3 gap-2">
                  {data.labels.map((l, i) => (
                    <PCheck key={l} checked={st.labels[i]} onChange={v => set('labels', st.labels.map((x, j) => (j === i ? v : x)))} className="items-center rounded-xl border border-line px-2.5 py-2 text-[0.76rem] leading-tight font-semibold">
                      {l}
                    </PCheck>
                  ))}
                </div>
              </PCard>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <PCard title="Image Proof" note="(Packing, Seal & Label)" icon={<ImageIcon size={16} />} action={<span className="rounded-lg bg-muted px-2 py-1 text-[0.72rem] text-ink-2">{data.images.length} Images</span>}>
              <div className="grid grid-cols-3 gap-2.5">
                {data.images.map((img, i) => (
                  <button key={img.label} type="button" onClick={() => setPreview(i)} className="group text-center" aria-label={`Preview ${img.label}`}>
                    <span className="relative block aspect-[4/3] overflow-hidden rounded-xl border border-line">
                      <Image src={img.src} alt={img.label} fill sizes="120px" className="object-cover transition group-hover:scale-105" />
                      <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-[#0b0d11]/55 text-white">
                        <ZoomIn size={12} />
                      </span>
                    </span>
                    <span className="mt-1.5 block text-[0.7rem] text-ink-2">{img.label}</span>
                  </button>
                ))}
              </div>
            </PCard>

            <PCard title="Inspector Notes" icon={<SquarePen size={16} />}>
              <textarea value={st.notes} onChange={e => set('notes', e.target.value.slice(0, MAX_NOTES))} rows={3} aria-label="Inspector notes" className="w-full resize-none rounded-xl border border-line bg-surface p-3 text-[0.86rem] leading-relaxed outline-none focus:border-brand" />
              <p className="mt-1 text-right text-[0.72rem] text-ink-3">
                {st.notes.length} / {MAX_NOTES}
              </p>
            </PCard>
          </div>

          <section className="flex flex-wrap items-center gap-3 rounded-[20px] border border-line bg-surface p-4 shadow-card">
            <span className="flex items-center gap-2 pr-2 text-[0.92rem] font-bold">
              <CircleCheck size={17} className="text-brand" /> QC Status <span className="text-red">*</span>
            </span>
            <div role="radiogroup" aria-label="QC Status" className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
              <StatusOpt on={st.status === 'Pass'} onClick={() => set('status', 'Pass')} icon={<Check size={15} className="text-green" />} label="Pass (Approve Packing)" />
              <StatusOpt on={st.status === 'Fail'} onClick={() => set('status', 'Fail')} icon={<X size={15} className="text-red" />} label="Fail (Reject & Rework)" />
            </div>
          </section>

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={approve} disabled={!!busy} className={pbtn('orange', 'h-12 min-w-[12rem] flex-1 sm:flex-none')}>
              {busy === 'approve' ? 'Approving…' : 'Approve Packing'} <Check size={16} />
            </button>
            <button type="button" onClick={reject} disabled={!!busy} className={pbtn('outline-orange', 'h-12 min-w-[12rem] flex-1 sm:flex-none')}>
              Reject &amp; Rework <RotateCcw size={15} />
            </button>
            <button type="button" onClick={saveNotes} disabled={!!busy} className={pbtn('white', 'h-12 min-w-[12rem] flex-1 sm:flex-none')}>
              {busy === 'save' ? 'Saving…' : 'Save QC Notes'} <Save size={15} />
            </button>
          </div>
        </div>

        <PCard title="Order Summary" icon={<FileText size={18} />} action={<PTag tone="green">Packed</PTag>}>
          <dl className="space-y-3 text-[0.86rem]">
            {data.summary.map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-3">
                <dt className="text-ink-2">{k}</dt>
                <dd className="text-right font-bold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-3 flex items-center gap-2 text-[0.92rem] font-bold">
              <Box size={15} className="text-brand" /> Products ({data.products.length})
            </p>
            <div className="space-y-2.5">
              {data.products.map(p => (
                <div key={p.sku} className="flex items-center gap-3 rounded-xl border border-line bg-muted/40 p-2.5">
                  <Thumb emoji={p.emoji} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.84rem] leading-tight font-bold">{p.name}</p>
                    <p className="mt-0.5 text-[0.72rem] text-ink-3">{p.sku}</p>
                  </div>
                  <span className="rounded-lg bg-orange-soft px-2.5 py-1 text-[0.74rem] leading-tight font-semibold text-brand">{p.qty}</span>
                </div>
              ))}
            </div>
          </div>
        </PCard>
      </div>

      <Modal open={preview !== null} onClose={() => setPreview(null)} label="Image proof preview" className="max-w-2xl">
        {preview !== null ? (
          <>
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <h2 className="font-bold">
                {data.images[preview].label} <span className="text-[0.84rem] font-normal text-ink-2">· {data.header.order}</span>
              </h2>
              <ModalClose onClick={() => setPreview(null)} />
            </div>
            <div className="relative aspect-[16/10] bg-muted">
              <Image src={data.images[preview].src} alt={data.images[preview].label} fill sizes="672px" className="object-contain" />
            </div>
            <div className="flex justify-center gap-2 p-3">
              {data.images.map((img, i) => (
                <button key={img.label} type="button" onClick={() => setPreview(i)} className={cn('relative h-12 w-16 overflow-hidden rounded-lg border-2', i === preview ? 'border-brand' : 'border-transparent')} aria-label={img.label}>
                  <Image src={img.src} alt="" fill sizes="64px" className="object-cover" />
                </button>
              ))}
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

function StatusOpt({on, onClick, icon, label}: {on: boolean; onClick: () => void; icon: ReactNode; label: string}) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn('flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-[0.88rem] font-semibold transition', on ? 'border-brand bg-orange-soft/50' : 'border-line hover:border-brand/50')}>
      <span className={cn('grid size-4 shrink-0 place-items-center rounded-full border', on ? 'border-brand' : 'border-line-strong')}>{on ? <span className="size-2 rounded-full bg-brand" /> : null}</span>
      {icon}
      {label}
    </button>
  );
}
