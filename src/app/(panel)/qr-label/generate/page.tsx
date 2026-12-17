'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {Download, Loader2, Printer, QrCode, RotateCcw, Truck, X} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FlowSteps} from '@/components/inbound/InboundParts';
import {QrDialog, QrHeader, qrBtn, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {Badge, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {LEVELS, qrRepository as Q, type Consignment, type JobPreview, type LabelJob, type QueueLine} from '@/repositories/qr.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const STEPS = [{label: '1. QR Label Queue', href: '/qr-label/queue'}, {label: 'Label Hierarchy'}, {label: 'Generate QR'}, {label: 'Print Preview'}, {label: 'Validate Labels'}, {label: 'Complete'}];
const JOB_TONE = {GENERATING: 'blue', GENERATED: 'green', FAILED: 'red', CANCELLED: 'grey'} as const;

function GenerateView() {
  const receiptId = useSearchParams().get('receiptId');
  const [tick, setTick] = useState(0);
  const res = useLoad(sig => (receiptId ? Q.consignment(receiptId, {signal: sig}) : Promise.resolve(null)), [receiptId, tick]);
  if (!receiptId) return <p className={cn(qrCard, 'p-8 text-center text-ink-3')}>Open a consignment from the QR Label Queue.</p>;
  return (
    <div className="rise space-y-5">
      <QrHeader icon={QrCode} title="Generate QR" subtitle="Create unique QR labels linked to SKU, batch, CN and expiry — one label job per consignment line." />
      <FlowSteps steps={STEPS} current={2} />
      <Block s={res} h="h-80">
        {c => (c ? <Lines c={c} reload={() => setTick(t => t + 1)} /> : null)}
      </Block>
    </div>
  );
}

function Lines({c, reload}: {c: Consignment; reload: () => void}) {
  const router = useRouter();
  const can = useCan();
  const [lineNo, setLineNo] = useState(c.lines[0]?.lineNo ?? 1);
  const line = c.lines.find(l => l.lineNo === lineNo) ?? c.lines[0];
  const jobFor = (l: QueueLine) => c.jobs.filter(j => j.lineNo === l.lineNo && j.status !== 'CANCELLED').at(-1) ?? null;
  const ready = c.lines.length > 0 && c.lines.every(l => jobFor(l)?.status === 'GENERATED');
  return (
    <div className="space-y-5">
      <div className={cn(qrCard, 'flex flex-wrap items-center gap-x-10 gap-y-3 px-4 py-4')}>
        <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
          <Truck size={18} />
        </span>
        {(
          [
            ['Consignment (CN)', c.cnNo, true],
            ['PO No.', c.poNo ?? '—', true],
            ['Vendor', c.vendor?.name ?? '—'],
            ['Received On', timeText(c.createdAt)],
          ] as const
        ).map(([k, v, mono]) => (
          <div key={k}>
            <p className="text-[0.76rem] text-ink-2">{k}</p>
            <p className={cn('font-semibold', mono && 'font-mono text-[0.92rem]')}>{v}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.2fr_1fr] xl:items-start [&>*]:min-w-0">
        <section className={cn(qrCard, 'overflow-hidden')}>
          <table className="w-full text-left text-[0.88rem]">
            <thead className="bg-surface-2 text-[0.84rem] font-semibold">
              <tr>
                <th className="px-4 py-3">Line / Product</th>
                <th className="px-3 py-3">Batch</th>
                <th className="px-3 py-3">Qty</th>
                <th className="px-3 py-3">Label job</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {c.lines.map(l => {
                const j = jobFor(l);
                return (
                  <tr key={l.lineNo} onClick={() => setLineNo(l.lineNo)} className={cn('cursor-pointer', l.lineNo === line?.lineNo ? 'bg-orange-soft/40' : 'hover:bg-surface-2')}>
                    <td className="px-4 py-3.5">
                      <span className="block font-semibold">
                        {l.lineNo}. {l.name ?? '—'}
                      </span>
                      <span className="font-mono text-[0.76rem] text-ink-2">{l.sku ?? ''}</span>
                    </td>
                    <td className="px-3 py-3.5 font-mono text-[0.82rem]">
                      {l.batchNo ?? '—'}
                      <span className="block text-[0.74rem] text-ink-3">{l.expiryDate ? `exp ${l.expiryDate}` : ''}</span>
                    </td>
                    <td className="px-3 py-3.5">
                      {nf(l.qty)} {l.uom ?? ''}
                    </td>
                    <td className="px-3 py-3.5">{j ? <Badge tone={JOB_TONE[j.status]}>{`${j.jobNo} · ${label(j.status)}`}</Badge> : <span className="text-ink-3">Not generated</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        {line ? <LineJob key={line.lineNo} c={c} line={line} job={jobFor(line)} canManage={can('labels.manage')} reload={reload} /> : null}
      </div>

      <div className="flex flex-wrap justify-between gap-3">
        <Link href={`/qr-label/hierarchy?receiptId=${c.receiptId}`} className={qrBtn}>
          Back to Hierarchy
        </Link>
        <button onClick={() => router.push(`/qr-label/print?receiptId=${c.receiptId}`)} disabled={!c.jobs.some(j => j.status === 'GENERATED')} className={qrPrimary} title={ready ? undefined : 'Some lines have no labels yet'}>
          <Printer size={16} /> Continue to Print
        </button>
      </div>
    </div>
  );
}

function LineJob({c, line, job: initial, canManage, reload}: {c: Consignment; line: QueueLine; job: LabelJob | null; canManage: boolean; reload: () => void}) {
  const [job, setJob] = useState<LabelJob | null>(initial);
  const [preview, setPreview] = useState<JobPreview | null>(null);
  const [previewErr, setPreviewErr] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const write = useWrite();

  // Counts per level from the server (only while the line has no live job).
  useEffect(() => {
    if (job) return;
    let alive = true;
    Q.preview({receiptId: c.receiptId, lineNo: line.lineNo})
      .then(p => alive && setPreview(p))
      .catch(e => alive && setPreviewErr(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [c.receiptId, line.lineNo, job]);

  // > 500 labels run on the job queue: poll until it settles.
  useEffect(() => {
    if (job?.status !== 'GENERATING') return;
    const t = setInterval(() => {
      Q.job(job.id)
        .then(j => {
          setJob(j);
          if (j.status !== 'GENERATING') reload();
        })
        .catch(() => undefined);
    }, 3000);
    return () => clearInterval(t);
  }, [job, reload]);

  const generate = async () => {
    const j = await write.run(key => Q.createJob({receiptId: c.receiptId, lineNo: line.lineNo}, key), {reload});
    if (!j) return;
    setJob(j);
    toast.success(j.status === 'GENERATING' ? `${j.jobNo} is generating` : `${j.jobNo} generated`, `${nf(j.labelCount)} labels for line ${line.lineNo}`);
    if (j.status !== 'GENERATING') reload();
  };
  const retry = async () => {
    if (!job) return;
    const j = await write.run(key => Q.retryJob(job.id, key), {success: 'Retrying label job', reload});
    if (j) setJob(j);
  };
  const cancel = async () => {
    if (!job) return;
    if (reason.trim().length < 3) return write.setFieldErrors({reason: 'Give a reason.'});
    const j = await write.run(key => Q.cancelJob(job.id, reason.trim(), key), {success: 'Label job cancelled', reload});
    if (j) {
      setCancelOpen(false);
      setJob(null);
      reload();
    }
  };
  const manifest = async () => {
    if (!job) return;
    try {
      saveFile(await Q.manifestCsv(job.id), `labels-${job.jobNo}.csv`);
    } catch (e) {
      toast.error('Download failed', errorMessage(e));
    }
  };

  const counts = job?.counts ?? preview?.counts ?? {};
  return (
    <section className={cn(qrCard, 'p-4 sm:p-5')}>
      <h2 className="text-[1.05rem] font-semibold">
        Line {line.lineNo} · {line.name ?? line.sku ?? ''}
      </h2>
      <p className="text-[0.8rem] text-ink-2">{line.levels.length ? line.levels.map(l => l.level.charAt(0) + l.level.slice(1).toLowerCase()).join(' › ') : 'Units only (no hierarchy set)'}</p>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {LEVELS.map(l => (
          <div key={l} className="rounded-xl border border-line px-2 py-3 text-center">
            <p className="text-[1.2rem] font-semibold">{counts[l] === undefined ? '—' : nf(counts[l])}</p>
            <p className="text-[0.74rem] text-ink-2">{l.charAt(0) + l.slice(1).toLowerCase()}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[0.86rem]">
        Total labels: <b>{nf(job?.labelCount ?? preview?.labelCount ?? null)}</b>
        {!job && preview?.async ? <span className="ml-2 text-ink-3">(over 500: generated in the background)</span> : null}
      </p>
      {previewErr && !job ? <p className="mt-2 text-[0.84rem] text-red">{previewErr}</p> : null}

      {job ? (
        <div className="mt-4 rounded-xl bg-surface-2 p-3 text-[0.86rem]">
          <p className="flex items-center gap-2 font-semibold">
            {job.jobNo} <Badge tone={JOB_TONE[job.status]}>{label(job.status)}</Badge>
            {job.status === 'GENERATING' ? <Loader2 size={14} className="animate-spin" /> : null}
          </p>
          <p className="mt-1 text-ink-2">
            Printed {nf(job.progress.printed)} · verified {nf(job.progress.verified)} of {nf(job.progress.labels)}
          </p>
          {job.lastError ? <p className="mt-1 text-red">{job.lastError}</p> : null}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2.5">
        {canManage && !job ? (
          <button onClick={generate} disabled={write.busy || !!previewErr} className={qrPrimary}>
            {write.busy ? <Loader2 size={15} className="animate-spin" /> : <QrCode size={15} />} Generate labels
          </button>
        ) : null}
        {canManage && job?.status === 'FAILED' ? (
          <button onClick={retry} disabled={write.busy} className={qrPrimary}>
            <RotateCcw size={15} /> Retry
          </button>
        ) : null}
        {job?.status === 'GENERATED' ? (
          <>
            <Link href={`/qr-label/print?receiptId=${c.receiptId}&jobId=${job.id}`} className={qrPrimary}>
              <Printer size={15} /> Print
            </Link>
            <button onClick={manifest} className={qrBtn}>
              <Download size={15} /> Manifest CSV
            </button>
          </>
        ) : null}
        {canManage && job && job.status !== 'CANCELLED' && job.progress.printed === 0 ? (
          <button onClick={() => (setReason(''), setCancelOpen(true))} className={qrBtn}>
            <X size={15} /> Cancel job
          </button>
        ) : null}
      </div>

      <QrDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        icon={X}
        tone="red"
        title={`Cancel ${job?.jobNo ?? ''}?`}
        actions={
          <>
            <button onClick={() => setCancelOpen(false)} className={qrBtn}>
              Keep
            </button>
            <button onClick={cancel} disabled={write.busy} className={qrPrimary}>
              Cancel job
            </button>
          </>
        }>
        <p>Only possible before any label is sent to a printer. Units go back to unlabelled and the line can get a new job.</p>
        <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason" aria-label="Reason" className="mt-3 h-10 w-full rounded-lg border border-line px-3 outline-none focus:border-[#d9480f]" />
        {write.fieldErrors.reason ? <p className="mt-1 text-[0.82rem] text-red">{write.fieldErrors.reason}</p> : null}
      </QrDialog>
    </section>
  );
}

/** Figma W7.03 "Generate QR" on labels/jobs (preview, create, poll, retry, cancel, manifest). */
export default function GenerateQrPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GenerateView />
    </Suspense>
  );
}
