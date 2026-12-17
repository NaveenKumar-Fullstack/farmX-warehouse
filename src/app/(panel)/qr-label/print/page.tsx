'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {AlertTriangle, Check, FileDown, Loader2, Printer, RefreshCw, Settings2} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage, isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, nf} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FlowSteps} from '@/components/inbound/InboundParts';
import {QrDialog, QrHeader, QrImg, QrSelect, qrBtn, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {ComingSoon} from '@/components/ui/ApiStates';
import {Badge, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {LEVELS, qrRepository as Q, type Consignment, type Level, type PrintFormat, type PrintJob, type PrintSettings} from '@/repositories/qr.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const STEPS = [{label: '1. QR Label Queue', href: '/qr-label/queue'}, {label: 'Label Hierarchy'}, {label: 'Generate QR'}, {label: 'Print Preview'}, {label: 'Validate Labels'}, {label: 'Complete'}];
const PRINT_TONE = {QUEUED: 'amber', PRINTING: 'blue', DONE: 'green', FAILED: 'red', CANCELLED: 'grey'} as const;
const field = 'h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.86rem] outline-none focus:border-[#d9480f]';

function PrintView() {
  const sp = useSearchParams();
  const receiptId = sp.get('receiptId');
  const [tick, setTick] = useState(0);
  const res = useLoad(sig => (receiptId ? Q.consignment(receiptId, {signal: sig}) : Promise.resolve(null)), [receiptId, tick]);
  if (!receiptId) return <p className={cn(qrCard, 'p-8 text-center text-ink-3')}>Open a consignment from the QR Label Queue.</p>;
  return (
    <div className="rise space-y-5">
      <QrHeader icon={Printer} title="Print Preview" subtitle="Pick the label job, level, format and printer, then print and confirm.">
        <span className={cn(qrBtn, 'cursor-default')} title="Printer online/offline status has no backend route yet">
          Printer status <ComingSoon />
        </span>
      </QrHeader>
      <FlowSteps steps={STEPS} current={3} />
      <Block s={res} h="h-96">
        {c => (c ? <Printing c={c} jobId0={sp.get('jobId')} reload={() => setTick(t => t + 1)} /> : null)}
      </Block>
    </div>
  );
}

function Printing({c, jobId0, reload}: {c: Consignment; jobId0: string | null; reload: () => void}) {
  const can = useCan();
  const manage = can('labels.manage');
  const generated = c.jobs.filter(j => j.status === 'GENERATED');
  const [jobId, setJobId] = useState(jobId0 && generated.some(j => j.id === jobId0) ? jobId0 : (generated[0]?.id ?? ''));
  const [level, setLevel] = useState<Level | ''>('');
  const [format, setFormat] = useState<PrintFormat>('PDF');
  const [printerId, setPrinterId] = useState('');
  const [copies, setCopies] = useState(1);
  const [onlyUnsent, setOnlyUnsent] = useState(true);
  const [grnBlock, setGrnBlock] = useState<string[] | null>(null);
  const [pj, setPj] = useState<PrintJob | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const write = useWrite();
  const report = useWrite();
  const settings = useLoad(sig => Q.settings(c.warehouseId, {signal: sig}), [c.warehouseId]);
  const s = settings.data;
  useEffect(() => {
    if (!s) return;
    setFormat(s.print.defaultFormat ?? 'PDF');
    setPrinterId(s.print.defaultPrinterId ?? '');
  }, [s]);
  const job = generated.find(j => j.id === jobId);
  const sample = useLoad(sig => (jobId ? Q.labels({jobId, ...(level ? {level} : {})}, undefined, {signal: sig}) : Promise.resolve(null)), [jobId, level]);
  const first = sample.data?.items[0];

  const create = async () => {
    if (!job) return;
    setGrnBlock(null);
    const r = await write.run(key => Q.createPrint({warehouseId: c.warehouseId, labelJobId: job.id, ...(level ? {level} : {}), onlyUnsent, format, ...(printerId ? {printerId} : {}), copies}, key), {
      reload,
      onError: e => {
        if (isApiError(e) && e.code === 'GRN_NOT_POSTED') {
          const d = e.details as {cnNos?: string[]} | undefined;
          setGrnBlock(d?.cnNos ?? [c.cnNo]);
          return true;
        }
        return false;
      },
    });
    if (r) {
      setPj(r);
      toast.success(`${r.printNo} created`, `${nf(r.total)} labels ready`);
    }
  };
  const getFile = async () => {
    if (!pj) return;
    try {
      saveFile(await Q.printFile(pj.id, pj.format === 'ZPL' ? 'zpl' : 'pdf', pj.printed), `${pj.printNo}.${pj.format === 'ZPL' ? 'zpl' : 'pdf'}`);
      setConfirmOpen(true);
    } catch (e) {
      toast.error('Could not get the print file', errorMessage(e));
    }
  };
  const confirmPrinted = async (ok: boolean) => {
    if (!pj) return;
    const body = ok ? {sent: pj.total, printed: pj.total} : {sent: pj.total, printed: pj.printed, error: 'Printer reported a failure'};
    const r = await report.run(key => Q.printProgress(pj.id, body, key), {success: ok ? 'Marked as printed' : 'Marked as failed', reload});
    if (r) {
      setPj(r);
      setConfirmOpen(false);
      reload();
    }
  };
  const retry = async () => {
    if (!pj) return;
    const r = await write.run(key => Q.retryPrint(pj.id, key), {success: 'Print job queued again', reload});
    if (r) setPj(r);
  };

  if (!generated.length)
    return (
      <div className={cn(qrCard, 'p-8 text-center')}>
        <p className="text-ink-2">No generated label jobs for {c.cnNo} yet.</p>
        <Link href={`/qr-label/generate?receiptId=${c.receiptId}`} className={cn(qrPrimary, 'mt-4')}>
          Go to Generate
        </Link>
      </div>
    );

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_1.1fr] xl:items-start [&>*]:min-w-0">
      <section className={cn(qrCard, 'p-4 sm:p-5')}>
        <h2 className="text-[1.05rem] font-semibold">Label preview</h2>
        <p className="text-[0.8rem] text-ink-2">The first label of the selection, as stored. The print file is rendered by the server.</p>
        <Block s={sample} h="h-40" className="mt-4">
          {() =>
            first ? (
              <div className="flex gap-4 rounded-xl border border-dashed border-line-strong p-4">
                <QrImg value={first.code} className="size-28 shrink-0" />
                <div className="min-w-0 text-[0.84rem] leading-relaxed">
                  <p className="font-semibold">FarmX WAREHOUSE</p>
                  <p>CN {c.cnNo}</p>
                  <p>
                    {first.name ?? '—'} · {first.sku ?? ''}
                  </p>
                  <p>
                    Batch {first.batchNo ?? '—'}
                    {s?.print.content?.batchExpiry !== false && first.expiryDate ? ` · EXP ${first.expiryDate}` : ''}
                  </p>
                  <p className="font-mono text-[0.78rem]">
                    {label(first.level)} · {first.code}
                  </p>
                  {first.gs1 ? <p className="font-mono text-[0.74rem] text-ink-2">{first.gs1}</p> : null}
                </div>
              </div>
            ) : (
              <p className="py-8 text-center text-ink-3">No labels at this level.</p>
            )
          }
        </Block>
        {sample.data?.meta.total !== undefined ? <p className="mt-3 text-[0.84rem] text-ink-2">{nf(sample.data.meta.total)} labels in this selection.</p> : null}
      </section>

      <section className={cn(qrCard, 'space-y-4 p-4 sm:p-5')}>
        <div className="flex items-center gap-2">
          <h2 className="flex-1 text-[1.05rem] font-semibold">Print settings</h2>
          {manage && s ? (
            <button onClick={() => setSettingsOpen(true)} className={cn(qrBtn, 'h-8 px-3 text-[0.82rem]')}>
              <Settings2 size={14} /> Warehouse defaults
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-[0.82rem] text-ink-2">
            Label job
            <QrSelect label="Label job" value={jobId} onChange={setJobId} options={generated.map(j => ({value: j.id, label: `${j.jobNo} · line ${j.lineNo} · ${nf(j.labelCount)}`}))} className="mt-1 w-full" />
          </label>
          <label className="text-[0.82rem] text-ink-2">
            Level
            <QrSelect label="Level" value={level} onChange={v => setLevel(v as Level | '')} options={[{value: '', label: 'All levels'}, ...LEVELS.filter(l => job?.counts[l]).map(l => ({value: l, label: `${label(l)} (${nf(job?.counts[l])})`}))]} className="mt-1 w-full" />
          </label>
          <label className="text-[0.82rem] text-ink-2">
            Format
            <QrSelect label="Format" value={format} onChange={v => setFormat(v as PrintFormat)} options={['PDF', 'ZPL']} className="mt-1 w-full" />
          </label>
          <label className="text-[0.82rem] text-ink-2">
            Printer
            <QrSelect label="Printer" value={printerId} onChange={setPrinterId} options={[{value: '', label: s?.print.printers?.length ? 'Default' : 'Browser print (no printers set)'}, ...(s?.print.printers ?? []).map(p => ({value: p.id, label: `${p.name} (${p.format})`}))]} className="mt-1 w-full" />
          </label>
          <label className="text-[0.82rem] text-ink-2">
            Copies (1–5)
            <input value={copies} onChange={e => setCopies(Math.min(5, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)))} inputMode="numeric" className={cn(field, 'mt-1')} />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-[0.86rem]">
            <input type="checkbox" checked={onlyUnsent} onChange={e => setOnlyUnsent(e.target.checked)} className="size-4 accent-[#d9480f]" /> Only labels not yet sent
          </label>
        </div>
        {Object.keys(write.fieldErrors).length ? <p className="text-[0.84rem] text-red">{Object.values(write.fieldErrors).join(' · ')}</p> : null}

        {grnBlock ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red/30 bg-red-soft/70 px-4 py-3 text-[0.88rem]">
            <AlertTriangle size={18} className="text-red" />
            <p className="min-w-0 flex-1">
              <b className="text-red">Post the GRN first.</b> This warehouse prints labels only after the GRN is posted ({grnBlock.join(', ')}).
            </p>
            <Link href={`/inbound/grn-queue?q=${encodeURIComponent(grnBlock[0] ?? c.cnNo)}`} className="rounded-lg border border-red/40 px-3 py-1 text-[0.84rem] font-semibold text-red hover:bg-red-soft">
              Open GRN
            </Link>
          </div>
        ) : null}

        {pj ? (
          <div className="rounded-xl bg-surface-2 p-3 text-[0.86rem]">
            <p className="flex items-center gap-2 font-semibold">
              {pj.printNo} <Badge tone={PRINT_TONE[pj.status]}>{label(pj.status)}</Badge>
            </p>
            <p className="mt-1 text-ink-2">
              {pj.progressLabel} · sent {nf(pj.sent)} · printed {nf(pj.printed)} of {nf(pj.total)}
            </p>
            {pj.error ? <p className="mt-1 text-red">{pj.error}</p> : null}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2.5">
          {manage && (!pj || pj.status === 'DONE') ? (
            <button onClick={create} disabled={write.busy || !job} className={qrPrimary}>
              {write.busy ? <Loader2 size={15} className="animate-spin" /> : <Printer size={15} />} Create print job
            </button>
          ) : null}
          {manage && pj && (pj.status === 'QUEUED' || pj.status === 'PRINTING') ? (
            <button onClick={getFile} className={qrPrimary}>
              <FileDown size={15} /> Download {pj.format} &amp; print
            </button>
          ) : null}
          {manage && pj?.status === 'FAILED' ? (
            <button onClick={retry} disabled={write.busy} className={qrPrimary}>
              <RefreshCw size={15} /> Retry print
            </button>
          ) : null}
          {pj?.status === 'DONE' ? (
            <Link href={`/qr-label/labels?receiptId=${c.receiptId}`} className={qrBtn}>
              <Check size={15} /> Validate labels
            </Link>
          ) : null}
          <Link href={`/qr-label/printed?receiptId=${c.receiptId}`} className={qrBtn}>
            Print log
          </Link>
        </div>
        {!manage ? <p className="text-[0.82rem] text-ink-3">You can view labels here; printing needs the labels.manage permission in this warehouse.</p> : null}
      </section>

      <QrDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        icon={Printer}
        tone="orange"
        title="Did the labels print?"
        actions={
          <>
            <button onClick={() => confirmPrinted(false)} disabled={report.busy} className={qrBtn}>
              No, it failed
            </button>
            <button onClick={() => confirmPrinted(true)} disabled={report.busy} className={qrPrimary}>
              Yes, all printed
            </button>
          </>
        }>
        Print the downloaded file, then confirm so the labels are marked as printed ({nf(pj?.total ?? null)} labels).
      </QrDialog>

      {settingsOpen && s ? <SettingsDialog warehouseId={c.warehouseId} s={s} onClose={() => setSettingsOpen(false)} onSaved={() => (setSettingsOpen(false), settings.retry())} /> : null}
    </div>
  );
}

function SettingsDialog({warehouseId, s, onClose, onSaved}: {warehouseId: string; s: PrintSettings; onClose: () => void; onSaved: () => void}) {
  const [p, setP] = useState(s.print);
  const [verify, setVerify] = useState(s.verifyRequired);
  const write = useWrite();
  const save = async () => {
    const r = await write.run(key => Q.saveSettings(warehouseId, {print: p, verifyRequired: verify}, key), {success: 'Print settings saved'});
    if (r) onSaved();
  };
  const num = (k: 'widthMm' | 'heightMm') => (
    <label className="text-[0.82rem] text-ink-2">
      {k === 'widthMm' ? 'Width (mm)' : 'Height (mm)'}
      <input value={p[k] ?? ''} onChange={e => setP({...p, [k]: Number(e.target.value.replace(/\D/g, '')) || undefined})} inputMode="numeric" className={cn(field, 'mt-1')} />
      {write.fieldErrors[`print.${k}`] ? <span className="text-red">{write.fieldErrors[`print.${k}`]}</span> : null}
    </label>
  );
  return (
    <QrDialog
      open
      onClose={onClose}
      icon={Settings2}
      tone="orange"
      title="Label print defaults (this warehouse)"
      actions={
        <>
          <button onClick={onClose} className={qrBtn}>
            Cancel
          </button>
          <button onClick={save} disabled={write.busy} className={qrPrimary}>
            Save
          </button>
        </>
      }>
      <div className="grid grid-cols-2 gap-3">
        {num('widthMm')}
        {num('heightMm')}
        <label className="text-[0.82rem] text-ink-2">
          DPI
          <QrSelect label="DPI" value={String(p.dpi ?? 203)} onChange={v => setP({...p, dpi: Number(v) as 203 | 300})} options={['203', '300']} className="mt-1 w-full" />
        </label>
        <label className="text-[0.82rem] text-ink-2">
          Default format
          <QrSelect label="Default format" value={p.defaultFormat ?? 'PDF'} onChange={v => setP({...p, defaultFormat: v as PrintFormat})} options={['PDF', 'ZPL']} className="mt-1 w-full" />
        </label>
      </div>
      <div className="mt-3 space-y-1.5 text-[0.86rem] text-ink">
        {(
          [
            ['batchExpiry', 'Batch & expiry on label'],
            ['coldTag', 'Cold-chain tag'],
            ['vendorGrnRef', 'Vendor / GRN reference'],
          ] as const
        ).map(([k, t]) => (
          <label key={k} className="flex items-center gap-2">
            <input type="checkbox" checked={p.content?.[k] ?? false} onChange={e => setP({...p, content: {...p.content, [k]: e.target.checked}})} className="size-4 accent-[#d9480f]" /> {t}
          </label>
        ))}
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={p.printAfterGrn ?? false} onChange={e => setP({...p, printAfterGrn: e.target.checked})} className="size-4 accent-[#d9480f]" /> Print only after GRN is posted
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={verify} onChange={e => setVerify(e.target.checked)} className="size-4 accent-[#d9480f]" /> Scan-verify every label before completion
        </label>
      </div>
    </QrDialog>
  );
}

/** Figma W7.04 "Print Preview" on labels/print-jobs (+ print-settings). The browser prints the file and reports progress. */
export default function PrintPreviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PrintView />
    </Suspense>
  );
}
