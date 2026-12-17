'use client';
import {useRef, useState} from 'react';
import {Loader2, QrCode, ScanLine, X} from 'lucide-react';
import {errorMessage, isApiError} from '@/api/errors';
import {label, nf} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {QrHeader, QrSelect, qrBtn, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {ComingSoon} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {isApprovalAsk, qrRepository as Q, type LabelRow, type PrintJob, type RelabelReason, type ReprintRequest} from '@/repositories/qr.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const field = 'h-11 w-full rounded-lg border border-line bg-surface px-3 text-[0.9rem] outline-none focus:border-[#d9480f]';
const REASONS: {value: RelabelReason; label: string}[] = [
  {value: 'DAMAGED', label: 'Damaged label'},
  {value: 'UNREADABLE', label: 'Unreadable / smudged'},
  {value: 'WRONG_DATA', label: 'Wrong data on label'},
  {value: 'OTHER', label: 'Other'},
];

/**
 * Figma W7.09 "Relabel & Repack" on labels/:code/relabel. WRONG_DATA prints a replacement at once
 * (new code `<old>-R1`); any other reason becomes a request for approval (D4). Repack has no route yet.
 */
export default function RelabelPage() {
  const can = useCan();
  const input = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'relabel' | 'repack'>('relabel');
  const [code, setCode] = useState('');
  const [src, setSrc] = useState<LabelRow | null>(null);
  const [lookErr, setLookErr] = useState('');
  const [looking, setLooking] = useState(false);
  const [reason, setReason] = useState<RelabelReason>('DAMAGED');
  const [remarks, setRemarks] = useState('');
  const [done, setDone] = useState<{job?: PrintJob; request?: ReprintRequest} | null>(null);
  const write = useWrite();

  const lookup = async () => {
    const c = code.trim();
    if (!c) return;
    setLooking(true);
    setLookErr('');
    setDone(null);
    try {
      setSrc(await Q.label(c));
    } catch (e) {
      setSrc(null);
      setLookErr(isApiError(e) && e.status === 404 ? 'No label with this code.' : errorMessage(e));
    } finally {
      setLooking(false);
    }
  };
  const reset = () => {
    setCode('');
    setSrc(null);
    setLookErr('');
    setRemarks('');
    setDone(null);
  };
  const submit = async () => {
    if (!src) return;
    if (remarks.trim().length < 3) return write.setFieldErrors({remarks: 'Add a short remark.'});
    const r = await write.run(key => Q.relabel(src.code, {reasonCode: reason, remarks: remarks.trim()}, key), {
      onError: e => {
        if (isApiError(e) && e.code === 'UNIT_IDENTITY_FIXED') {
          toast.error('Unit labels cannot be replaced', 'A unit keeps its identity; relabel its parent (case, carton or pallet) instead.');
          return true;
        }
        return false;
      },
    });
    if (!r) return;
    if (isApprovalAsk(r)) {
      setDone({request: r.request});
      toast.success('Relabel requested', 'An approver decides the request; the new label prints after approval.');
    } else {
      setDone({job: r});
      toast.success(`${r.printNo} created`, 'The replacement label is ready to print.');
    }
  };

  return (
    <div className="rise space-y-5">
      <QrHeader icon={ScanLine} title="Relabel & Repack" crumb="Relabel & Repack (W7.09)" subtitle="Replace a damaged or wrong parent label. Repacking bulk into retail sizes is coming later.">
        <div role="radiogroup" aria-label="Mode" className="flex rounded-xl border border-line p-1">
          {(
            [
              ['relabel', 'Relabel (Replace Label)'],
              ['repack', 'Repack (Bulk to Retail)'],
            ] as const
          ).map(([m, t]) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={cn('flex h-9 items-center gap-2 rounded-lg px-3 text-[0.88rem] font-medium transition', mode === m ? 'bg-[#d9480f] text-white' : 'text-ink-2 hover:bg-muted')}>
              {t}
            </button>
          ))}
        </div>
      </QrHeader>

      {mode === 'repack' ? (
        <section className={cn(qrCard, 'flex flex-col items-center gap-3 p-10 text-center')}>
          <ComingSoon label="Repack" />
          <p className="max-w-md text-[0.9rem] text-ink-2">Repacking bulk stock into retail packs with new QR labels has no backend route yet.</p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start [&>*]:min-w-0">
          <section className={cn(qrCard, 'p-5 sm:p-6')}>
            <h2 className="text-[1.1rem] font-semibold">Scan Existing Label</h2>
            <button onClick={() => input.current?.focus()} className="mt-4 flex w-full flex-col items-center rounded-xl border-2 border-dashed border-line-strong px-4 py-10 text-center transition hover:border-[#d9480f]">
              <span className="grid size-16 place-items-center rounded-xl border border-[#fed7aa] bg-[#fff7ed] text-[#d9480f]">
                <QrCode size={30} />
              </span>
              <span className="mt-4 font-semibold">Scan the old QR label or enter it</span>
            </button>
            <label className={cn('mt-4 flex h-12 items-center gap-2 rounded-lg border px-3 focus-within:border-[#d9480f]', lookErr ? 'border-red' : 'border-line')}>
              <input ref={input} value={code} onChange={e => (setCode(e.target.value), setLookErr(''))} onKeyDown={e => e.key === 'Enter' && lookup()} placeholder="Label code" aria-label="Old label code" className="min-w-0 flex-1 bg-transparent font-mono outline-none" />
              {looking ? <Loader2 size={16} className="animate-spin text-ink-3" /> : null}
              {code ? (
                <button onClick={reset} aria-label="Clear code" className="text-ink-3 hover:text-ink">
                  <X size={16} />
                </button>
              ) : null}
            </label>
            {lookErr ? <p className="mt-1.5 text-[0.82rem] text-red">{lookErr}</p> : null}
            <button onClick={lookup} disabled={looking || !code.trim()} className={cn(qrBtn, 'mt-3')}>
              Look up label
            </button>
          </section>

          <section className={cn(qrCard, 'p-5 sm:p-6')}>
            <h2 className="text-[1.1rem] font-semibold">Relabel Details</h2>
            {src ? (
              <>
                <div className="mt-4 grid grid-cols-2 gap-4 border-b border-line pb-3 text-[0.9rem]">
                  <div>
                    <p className="text-[0.78rem] text-ink-2">Product</p>
                    <p className="font-semibold">
                      {src.name ?? '—'} <span className="font-mono text-[0.78rem] font-normal">{src.sku ?? ''}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[0.78rem] text-ink-2">Batch</p>
                    <p className="font-mono">{src.batchNo ?? '—'}</p>
                  </div>
                  <div>
                    <p className="text-[0.78rem] text-ink-2">Level</p>
                    <p>
                      {label(src.level)} · {nf(src.qtyPerLabel)} {src.uom ?? ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-[0.78rem] text-ink-2">Status</p>
                    <p>
                      {label(src.status)} · {label(src.printStatus)}
                    </p>
                  </div>
                </div>
                {src.level === 'UNIT' ? <p className="mt-3 rounded-lg bg-amber-soft px-3 py-2 text-[0.84rem]">Unit labels keep their identity; relabel the parent label instead.</p> : null}
                <label className="mt-4 block">
                  <span className="mb-1.5 block text-[0.8rem] font-medium">Reason</span>
                  <QrSelect label="Reason" value={reason} onChange={v => setReason(v as RelabelReason)} options={REASONS} className="h-11 w-full" />
                  <span className="mt-1 block text-[0.76rem] text-ink-2">{reason === 'WRONG_DATA' ? 'Prints a replacement label straight away.' : 'Sent as a request for approval.'}</span>
                </label>
                <label className="mt-4 block">
                  <span className="mb-1.5 block text-[0.8rem] font-medium">Remarks</span>
                  <textarea value={remarks} onChange={e => setRemarks(e.target.value.slice(0, 250))} rows={2} className={cn(field, 'h-auto py-2')} />
                  {write.fieldErrors.remarks ? <span className="text-[0.82rem] text-red">{write.fieldErrors.remarks}</span> : null}
                </label>
                {done?.job ? (
                  <p role="status" className="mt-3 rounded-lg bg-green-soft px-3 py-2 text-[0.86rem] text-green">
                    {done.job.printNo} created ({done.job.progressLabel}). Print it from Print Preview; the old label {src.code} is replaced.
                  </p>
                ) : null}
                {done?.request ? (
                  <p role="status" className="mt-3 rounded-lg bg-amber-soft px-3 py-2 text-[0.86rem]">
                    Request sent — pending approval. Follow it under Printed Label Details → Reprint requests.
                  </p>
                ) : null}
                <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-line pt-4">
                  <button onClick={reset} disabled={write.busy} className={qrBtn}>
                    Cancel
                  </button>
                  {can('labels.manage') ? (
                    <button onClick={submit} disabled={write.busy || !!done || src.level === 'UNIT' || src.status !== 'ACTIVE'} className={qrPrimary}>
                      {write.busy ? <Loader2 size={16} className="animate-spin" /> : <QrCode size={16} />} {reason === 'WRONG_DATA' ? 'Relabel now' : 'Request relabel'}
                    </button>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="mt-4 rounded-xl bg-surface-2 px-4 py-8 text-center text-[0.9rem] text-ink-2">Scan an existing label to load its product, batch and level.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
