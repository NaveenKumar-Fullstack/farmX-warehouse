'use client';
import {useEffect, useRef, useState} from 'react';
import {Loader2, QrCode, ScanLine, X} from 'lucide-react';
import {SampleFooter} from '@/components/inbound/InboundParts';
import {QR_FOOTER, QrHeader, QrSelect, qrBtn, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {cn, fmt} from '@/lib/hooks';
import type {RelabelSource} from '@/mocks/qr.mock';
import {qrRepository} from '@/repositories/qr.repository';
import {toast} from '@/store';

type Mode = 'relabel' | 'repack';
const field = 'h-11 w-full rounded-lg border border-line bg-surface px-3 text-[0.95rem] outline-none focus:border-[#d9480f]';

/** Figma W7.09 "Relabel & Repack": replace a damaged label or split bulk into retail packs with new QR. */
export default function RelabelPage() {
  const opts = qrRepository.relabelOptions();
  const [mode, setMode] = useState<Mode>('relabel');
  const [code, setCode] = useState('FX-QR-00048291');
  const [src, setSrc] = useState<RelabelSource | null>(null);
  const [lookErr, setLookErr] = useState('');
  const [looking, setLooking] = useState(false);
  const [count, setCount] = useState('');
  const [reason, setReason] = useState(opts.reasons[0]!);
  const [pack, setPack] = useState(String(opts.sizes[0]));
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{first: string; last: string; count: number} | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const repackCount = (s: RelabelSource) => Math.floor((s.qty * s.kgPerUnit) / Number(pack));
  const lookup = async (value = code) => {
    if (!value.trim()) return setLookErr('Scan or type the old label code.');
    setLooking(true);
    setLookErr('');
    setDone(null);
    try {
      const s = await qrRepository.lookupLabel(value);
      setSrc(s);
      setCount(String(mode === 'repack' ? repackCount(s) : s.qty));
    } catch (e) {
      setSrc(null);
      setLookErr((e as Error).message);
    } finally {
      setLooking(false);
    }
  };
  // load the pre-filled demo code on first render, as the Figma shows it scanned
  useEffect(() => {
    lookup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const switchMode = (m: Mode) => {
    setMode(m);
    if (src) setCount(String(m === 'repack' ? Math.floor((src.qty * src.kgPerUnit) / Number(pack)) : src.qty));
  };
  const reset = () => {
    setSrc(null);
    setCode('');
    setCount('');
    setRemarks('');
    setLookErr('');
    setDone(null);
    input.current?.focus();
  };
  const submit = async () => {
    if (!src) return setLookErr('Scan an existing label first.');
    setBusy(true);
    try {
      const r = await qrRepository.relabel({mode, code: src.code, count: Number(count), reason: mode === 'relabel' ? reason : `Repack to ${pack} kg`, remarks: remarks.trim(), packKg: mode === 'repack' ? Number(pack) : undefined});
      setDone(r);
      toast.success(mode === 'relabel' ? 'New labels generated' : 'Repack labels generated', `${fmt(r.count)} labels · ${r.first} – ${r.last}`);
    } catch (e) {
      toast.error('Labels not generated', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rise space-y-5">
      <QrHeader icon={ScanLine} title="Relabel & Repack" crumb="Relabel & Repack (W7.09)" subtitle="Relabel damaged labels or repack bulk units into retail sizes with new QR.">
        <div role="radiogroup" aria-label="Mode" className="flex rounded-xl border border-line p-1">
          {(
            [
              ['relabel', 'Relabel (Replace Label)'],
              ['repack', 'Repack (Bulk to Retail)'],
            ] as const
          ).map(([m, label]) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => switchMode(m)} className={cn('flex h-9 items-center gap-2 rounded-lg px-3 text-[0.88rem] font-medium transition', mode === m ? 'bg-[#d9480f] text-white' : 'text-ink-2 hover:text-ink')}>
              <span className={cn('size-4 rounded-full border-2', mode === m ? 'border-white bg-white' : 'border-ink-3')} />
              {label}
            </button>
          ))}
        </div>
      </QrHeader>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start [&>*]:min-w-0">
        <section className={cn(qrCard, 'p-5 sm:p-6')}>
          <h2 className="text-[1.1rem] font-semibold">Scan Existing Label</h2>
          <button onClick={() => input.current?.focus()} className="mt-4 flex w-full flex-col items-center rounded-xl border-2 border-dashed border-line-strong px-4 py-10 text-center transition hover:border-[#d9480f]">
            <span className="grid size-16 place-items-center rounded-xl border border-[#fed7aa] bg-[#fff7ed] text-[#d9480f]">
              <QrCode size={30} />
            </span>
            <span className="mt-4 font-semibold">Scan old QR label or enter manually</span>
            <span className="mt-1 text-[0.82rem] text-ink-2">Align barcode or QR code with scanner</span>
          </button>
          <label className={cn('mt-4 flex h-12 items-center gap-2 rounded-lg border px-3 focus-within:border-[#d9480f]', lookErr ? 'border-red' : 'border-line')}>
            <input ref={input} value={code} onChange={e => {
                setCode(e.target.value);
                setLookErr('');
              }} onKeyDown={e => e.key === 'Enter' && lookup()} onBlur={() => code.trim() && code.trim().toUpperCase() !== src?.code && lookup()} placeholder="FX-QR-00048291" aria-label="Old label code" className="min-w-0 flex-1 bg-transparent font-mono text-[0.95rem] outline-none" />
            {looking ? <Loader2 size={16} className="animate-spin text-ink-3" /> : null}
            {code ? (
              <button onClick={reset} aria-label="Clear code" className="text-ink-3 hover:text-ink">
                <X size={16} />
              </button>
            ) : null}
          </label>
          {lookErr ? <p className="mt-1.5 text-[0.82rem] text-red">{lookErr}</p> : null}
          {!src && !lookErr ? (
            <button onClick={() => lookup()} disabled={looking} className={cn(qrBtn, 'mt-3')}>
              Look up label
            </button>
          ) : null}
        </section>

        <section className={cn(qrCard, 'p-5 sm:p-6')}>
          <h2 className="text-[1.1rem] font-semibold">{mode === 'relabel' ? 'Relabel Details' : 'Repack Details'}</h2>
          {src ? (
            <>
              <div className="mt-4 grid grid-cols-2 gap-4 border-b border-line pb-3">
                <div>
                  <p className="text-[0.78rem] text-ink-2">Product</p>
                  <p className="font-semibold">
                    {src.product} ({src.sku})
                  </p>
                </div>
                <div>
                  <p className="text-[0.78rem] text-ink-2">Batch</p>
                  <p className="font-mono">{src.batch}</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-[0.8rem] font-medium">Current Qty</span>
                  <span className={cn(field, 'flex items-center bg-surface-2')}>
                    {fmt(src.qty)} {src.uom}
                  </span>
                </label>
                {mode === 'repack' ? (
                  <label className="block">
                    <span className="mb-1.5 block text-[0.8rem] font-medium">Retail pack size</span>
                    <QrSelect
                      label="Retail pack size"
                      value={pack}
                      onChange={v => {
                        setPack(v);
                        setCount(String(Math.floor((src.qty * src.kgPerUnit) / Number(v))));
                      }}
                      options={opts.sizes.map(s => ({value: String(s), label: `${s} kg pack`}))}
                      className="h-11 w-full"
                    />
                  </label>
                ) : null}
                <label className="block">
                  <span className="mb-1.5 block text-[0.8rem] font-medium">New Label Count</span>
                  <input value={count} onChange={e => setCount(e.target.value.replace(/\D/g, ''))} inputMode="numeric" aria-label="New label count" className={field} />
                  {mode === 'repack' ? (
                    <span className="mt-1 block text-[0.76rem] text-ink-2">
                      {fmt(src.qty)} × {src.kgPerUnit} kg ÷ {pack} kg = {fmt(repackCount(src))} packs
                    </span>
                  ) : null}
                </label>
              </div>
              {mode === 'relabel' ? (
                <label className="mt-4 block">
                  <span className="mb-1.5 block text-[0.8rem] font-medium">Reason</span>
                  <QrSelect label="Reason" value={reason} onChange={setReason} options={opts.reasons} className="h-11 w-full" />
                </label>
              ) : null}
              <label className="mt-4 block">
                <span className="mb-1.5 block text-[0.8rem] font-medium">Remarks</span>
                <textarea value={remarks} onChange={e => setRemarks(e.target.value.slice(0, 250))} rows={2} placeholder={`Optional notes regarding the ${mode === 'relabel' ? 'relabeling' : 'repacking'} request`} aria-label="Remarks" className="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2.5 text-[0.95rem] outline-none focus:border-[#d9480f]" />
              </label>
              {done ? (
                <p role="status" className="mt-3 rounded-lg bg-green-soft px-3 py-2 text-[0.86rem] text-green">
                  {fmt(done.count)} new labels queued for print: <span className="font-mono">{done.first}</span> – <span className="font-mono">{done.last}</span>. Old label {src.code} will be deactivated after the new labels are applied.
                </p>
              ) : null}
              <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-line pt-4">
                <button onClick={reset} disabled={busy} className={qrBtn}>
                  Cancel
                </button>
                <button onClick={submit} disabled={busy || !count} className={qrPrimary}>
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <QrCode size={16} />} Generate New Labels
                </button>
              </div>
            </>
          ) : (
            <p className="mt-4 rounded-xl bg-surface-2 px-4 py-8 text-center text-[0.9rem] text-ink-2">Scan an existing label to load its product, batch and quantity.</p>
          )}
        </section>
      </div>
      <SampleFooter text={QR_FOOTER} />
    </div>
  );
}
