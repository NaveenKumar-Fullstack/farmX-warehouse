'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {Loader2} from 'lucide-react';
import {InfoBox, Panel, RecvHeader, outlineBtn} from '@/components/inbound/InboundParts';
import {Badge, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {inboundRepository, type DebitNote} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const inr = (n: number) => `₹${fmt(n)}`;

/** Figma W6.12 "Vendor Debit Note". */
export default function DebitNotePage() {
  const res = useResource(inboundRepository.debitNote);
  const [lines, setLines] = useState<DebitNote['lines']>([]);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState<'' | 'draft' | 'submit'>('');
  const d = res.data;
  useEffect(() => {
    if (d) {
      setLines(d.lines);
      setRemarks(d.remarks);
    }
  }, [d]);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const locked = d.status !== 'Draft';
  const subtotal = lines.reduce((t, l) => t + (l.qty || 0) * (l.rate || 0), 0);
  const dirty = JSON.stringify(lines) !== JSON.stringify(d.lines) || remarks !== d.remarks;
  const setLine = (i: number, k: 'qty' | 'rate', v: string) => setLines(ls => ls.map((l, j) => (j === i ? {...l, [k]: v === '' ? 0 : Number(v.replace(/[^\d.]/g, ''))} : l)));

  const save = async (submit: boolean) => {
    setBusy(submit ? 'submit' : 'draft');
    try {
      const n = await inboundRepository.saveDebitNote({lines, remarks}, submit);
      res.retry();
      toast.success(submit ? 'Submitted for finance approval' : 'Draft saved', `${n.id} · ${inr(n.lines.reduce((t, l) => t + l.qty * l.rate, 0))}`);
    } catch (e) {
      toast.error('Not saved', (e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const numCls = 'w-20 rounded-md border border-transparent bg-transparent px-1.5 py-1 outline-none focus:border-brand enabled:hover:border-line';

  return (
    <div className="rise space-y-5">
      <RecvHeader code="W6.12" title="Vendor Debit Note" subtitle="Prepare a financial adjustment against verified inbound discrepancies." />

      <div className="grid gap-3 sm:grid-cols-3 xl:pr-[3%]">
        <InfoBox label="Vendor">{d.vendor}</InfoBox>
        <InfoBox label="Shipment / PO">
          {d.shipment} / {d.po}
        </InfoBox>
        <InfoBox label="Reason">{d.reason}</InfoBox>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr] lg:items-start [&>*]:min-w-0">
        <Panel>
          <h2 className="text-[1.3rem] font-semibold tracking-tight">Adjustment details</h2>
          <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[440px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
                <tr>
                  <th className="px-3 py-3">Item</th>
                  <th className="px-3 py-3">Qty</th>
                  <th className="px-3 py-3">Rate</th>
                  <th className="px-3 py-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {lines.map((l, i) => (
                  <tr key={l.item}>
                    <td className="px-3 py-2.5">{l.item}</td>
                    <td className="px-1.5 py-2.5">
                      <input value={l.qty} onChange={e => setLine(i, 'qty', e.target.value)} disabled={locked} inputMode="numeric" aria-label={`${l.item} quantity`} className={numCls} />
                    </td>
                    <td className="px-1.5 py-2.5">
                      <span className="inline-flex items-center">
                        ₹<input value={l.rate} onChange={e => setLine(i, 'rate', e.target.value)} disabled={locked} inputMode="numeric" aria-label={`${l.item} rate`} className={numCls} />
                      </span>
                    </td>
                    <td className="px-3 py-2.5">{inr(l.qty * l.rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 rounded-lg border border-line px-4 py-3">
            <p className="text-[0.84rem] text-ink-2">Evidence</p>
            <Link href={`/receiving/variances/${d.variance}`} className="mt-0.5 block text-[1rem] hover:text-brand">
              {d.evidence}
            </Link>
          </div>
          <label className="mt-3 block rounded-lg border border-line px-4 py-3 focus-within:border-brand">
            <span className="block text-[0.84rem] text-ink-2">Remarks</span>
            <input value={remarks} onChange={e => setRemarks(e.target.value)} disabled={locked} aria-label="Remarks" className="mt-0.5 w-full bg-transparent text-[1rem] outline-none" />
          </label>
        </Panel>

        <Panel>
          <h2 className="text-[1.3rem] font-semibold tracking-tight">Debit note summary</h2>
          <p className="mt-2 text-[1.05rem]">
            Subtotal <span className="ml-1">{inr(subtotal)}</span>
          </p>
          <p className="mt-2 text-[0.95rem] text-ink-2">Tax adjustment: as applicable</p>
          <p className="mt-3 text-[clamp(1.9rem,3vw,2.3rem)] font-semibold tracking-tight">{inr(subtotal)}</p>
          <Badge tone={locked ? 'orange' : 'amber'} className="mt-3">
            {locked ? 'Pending finance approval' : 'Draft · finance approval required'}
          </Badge>
          <p className="mt-3 text-[1rem]">{d.id}</p>
          <p className="mt-2 text-[0.95rem] text-ink-2">Deduct from vendor payable only after approval.</p>
          {d.savedAt ? <p className="mt-2 text-[0.82rem] text-ink-3">Last saved {d.savedAt}</p> : null}
        </Panel>
      </div>

      <div className="px-4">
        <p className="font-semibold text-ink-2">Finance approval required</p>
        <p className="mt-0.5 text-[0.92rem] text-ink-2">Link the claim and supporting evidence before posting any financial adjustment.</p>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <Link href={`/receiving/variances/${d.variance}`} className={outlineBtn}>
          Back to variance
        </Link>
        <button onClick={() => save(false)} disabled={locked || busy !== '' || !dirty} className={outlineBtn}>
          {busy === 'draft' ? <Loader2 size={15} className="animate-spin" /> : null} Save draft
        </button>
        <button onClick={() => save(true)} disabled={locked || busy !== ''} className={cn('brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-5 text-[0.92rem] font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)] disabled:opacity-60')}>
          {busy === 'submit' ? <Loader2 size={15} className="animate-spin" /> : null}
          {locked ? 'Submitted' : 'Submit for approval'}
        </button>
      </div>
    </div>
  );
}
