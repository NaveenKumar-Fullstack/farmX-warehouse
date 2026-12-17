'use client';
import {useEffect, useMemo, useState} from 'react';
import {FileUp, Search, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {accountingRepository as A, paise, type GrnRow, type Invoice} from '@/repositories/accounting.repository';
import {toast} from '@/store';

/** ₹ text → integer paise (null when not a valid amount). */
const toPaise = (s: string) => {
  if (!s.trim()) return null;
  const v = Number(s);
  return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) : null;
};

/**
 * N46 capture a supplier invoice against a posted GRN (POST receiving/{id}/supplier-invoice, inventory.receive).
 * Lines come from the receiving's accepted quantities (one per variant); the user enters the invoiced qty and rate.
 * No route lists only the GRNs still without an invoice: the server answers 409 INVOICE_EXISTS.
 */
export function InvoiceCaptureModal({onClose, onDone}: {onClose: () => void; onDone: (inv: Invoice) => void}) {
  const {warehouseId, period} = useDashScope();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [grn, setGrn] = useState<GrnRow | null>(null);
  const [invoiceNo, setNo] = useState('');
  const [invoiceDate, setDate] = useState('');
  const [tax, setTax] = useState('');
  const [rows, setRows] = useState<Record<string, {qty: string; rate: string}>>({});
  const [docs, setDocs] = useState<{name: string; receipt: string}[]>([]);
  const [uploading, setUploading] = useState(false);
  const write = useWrite();
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().length >= 2 ? q.trim() : ''), 300);
    return () => clearTimeout(t);
  }, [q]);
  const grns = useLoad(sig => (!grn ? A.postedGrns({warehouseId, q: query || undefined, from: period.from.slice(0, 10), to: period.to.slice(0, 10)}, 1, {signal: sig}) : Promise.resolve(null)), [grn, warehouseId, query, period.from, period.to]);
  const rcv = useLoad(sig => (grn ? A.receiving(grn.id, {signal: sig}) : Promise.resolve(null)), [grn]);
  // One invoice line per variant: the accepted qty of every receiving line of that variant.
  const variants = useMemo(() => {
    const m = new Map<string, {variantId: string; sku: string | null; name: string | null; packLabel: string | null; accepted: number}>();
    for (const l of rcv.data?.lines ?? []) {
      const v = m.get(l.variantId) ?? {variantId: l.variantId, sku: l.sku, name: l.name, packLabel: l.packLabel, accepted: 0};
      v.accepted += l.acceptedQty;
      m.set(l.variantId, v);
    }
    return [...m.values()].filter(v => v.accepted > 0);
  }, [rcv.data]);
  useEffect(() => setRows(Object.fromEntries(variants.map(v => [v.variantId, {qty: String(v.accepted), rate: ''}]))), [variants]);
  const taxable = variants.reduce((t, v) => t + (Number(rows[v.variantId]?.qty) || 0) * (toPaise(rows[v.variantId]?.rate ?? '') ?? 0), 0);
  const taxP = toPaise(tax) ?? 0;

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const f of Array.from(files).slice(0, 5 - docs.length)) {
        const r = await A.uploadDocument(f);
        setDocs(d => [...d, {name: f.name, receipt: r.receipt}]);
      }
    } catch (e) {
      toast.error('Upload failed', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setUploading(false);
    }
  };
  const save = async () => {
    const errs: Record<string, string> = {};
    if (!grn) errs.receivingId = 'Pick a posted GRN.';
    if (!invoiceNo.trim()) errs.invoiceNo = 'Invoice number is required.';
    if (!invoiceDate) errs.invoiceDate = 'Invoice date is required.';
    if (toPaise(tax) === null && tax.trim()) errs.taxPaise = 'Tax must be an amount.';
    const lines = variants.map(v => ({variantId: v.variantId, qty: Number(rows[v.variantId]?.qty) || 0, ratePaise: toPaise(rows[v.variantId]?.rate ?? '')}));
    if (lines.some(l => l.ratePaise === null)) errs.lines = 'Enter a rate for every line.';
    if (lines.some(l => l.qty <= 0)) errs.qty = 'Every line needs an invoiced quantity.';
    if (!docs.length) errs.documents = 'Attach the invoice copy.';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const r = await write.run(
      key => A.capture(grn!.id, {invoiceNo: invoiceNo.trim(), invoiceDate, taxPaise: taxP, lines: lines.map(l => ({...l, ratePaise: l.ratePaise!})), documents: docs.map(d => d.receipt)}, key),
      {success: 'Invoice captured · waiting for verification'},
    );
    if (r) onDone(r);
  };

  return (
    <FieldModal open title="Capture supplier invoice" sub="Matched against the posted GRN. Another user verifies and posts it." primary="Capture invoice" onPrimary={save} onClose={onClose} busy={write.busy || uploading} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Posted GRN" required>
        {grn ? (
          <div className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[0.9rem]">
            <span className="flex-1">
              <span className="font-mono font-semibold">{grn.grnNo ?? grn.rcvNo}</span> · {grn.vendor?.name ?? '—'}
              {grn.poNo ? <span className="text-ink-3"> · {grn.poNo}</span> : null}
            </span>
            <button type="button" onClick={() => setGrn(null)} className="text-[0.84rem] font-semibold text-brand">
              Change
            </button>
          </div>
        ) : (
          <>
            <label className="flex h-11 items-center gap-2 rounded-lg border border-line px-3">
              <Search size={15} className="text-ink-3" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="GRN, receiving, PO or vendor" aria-label="Find GRN" className="min-w-0 flex-1 bg-transparent outline-none" />
            </label>
            <ul className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-line">
              {(grns.data?.items ?? []).map(g => (
                <li key={g.id}>
                  <button type="button" onClick={() => setGrn(g)} className="w-full px-3 py-2 text-left text-[0.86rem] hover:bg-muted">
                    <span className="font-mono font-semibold">{g.grnNo ?? g.rcvNo}</span> · {g.vendor?.name ?? '—'} · {nf(g.receivedQty)} units
                    <span className="block text-[0.74rem] text-ink-3">{timeText(g.createdAt)}</span>
                  </button>
                </li>
              ))}
              {grns.data && !grns.data.items.length ? <li className="px-3 py-3 text-[0.84rem] text-ink-3">No posted GRNs in the header date range.</li> : null}
              {grns.status === 'loading' ? <li className="px-3 py-3 text-[0.84rem] text-ink-3">Loading…</li> : null}
            </ul>
          </>
        )}
      </FlowField>
      <div className="grid gap-3 sm:grid-cols-3">
        <FlowField label="Invoice number" required>
          <input value={invoiceNo} onChange={e => setNo(e.target.value.slice(0, 60))} className={fieldCls} aria-label="Invoice number" />
        </FlowField>
        <FlowField label="Invoice date" required>
          <input type="date" value={invoiceDate} max={new Date().toISOString().slice(0, 10)} onChange={e => setDate(e.target.value)} className={fieldCls} aria-label="Invoice date" />
        </FlowField>
        <FlowField label="Tax (₹)">
          <input inputMode="decimal" value={tax} onChange={e => setTax(e.target.value.replace(/[^\d.]/g, ''))} className={fieldCls} aria-label="Tax" />
        </FlowField>
      </div>
      {grn ? (
        <div className="thin-scroll overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[560px] text-left text-[0.84rem]">
            <thead className="bg-surface-2 text-[0.74rem] font-semibold text-ink-2 uppercase">
              <tr>
                <th className="px-3 py-2">Product</th>
                <th className="px-3 py-2">GRN qty</th>
                <th className="px-3 py-2">Invoice qty</th>
                <th className="px-3 py-2">Rate (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {variants.map(v => (
                <tr key={v.variantId}>
                  <td className="px-3 py-2">
                    {v.name ?? '—'} <span className="font-mono text-[0.74rem] text-ink-3">{v.sku ?? ''}</span>
                  </td>
                  <td className="px-3 py-2">{nf(v.accepted)}</td>
                  <td className="px-3 py-2">
                    <input inputMode="numeric" value={rows[v.variantId]?.qty ?? ''} onChange={e => setRows(s => ({...s, [v.variantId]: {...s[v.variantId]!, qty: e.target.value.replace(/\D/g, '')}}))} aria-label={`Invoice qty ${v.sku ?? ''}`} className="h-8 w-20 rounded border border-line bg-transparent px-2" />
                  </td>
                  <td className="px-3 py-2">
                    <input inputMode="decimal" value={rows[v.variantId]?.rate ?? ''} onChange={e => setRows(s => ({...s, [v.variantId]: {...s[v.variantId]!, rate: e.target.value.replace(/[^\d.]/g, '')}}))} aria-label={`Rate ${v.sku ?? ''}`} className="h-8 w-24 rounded border border-line bg-transparent px-2" />
                  </td>
                </tr>
              ))}
              {rcv.status === 'loading' ? (
                <tr>
                  <td colSpan={4} className="px-3 py-3 text-ink-3">
                    Loading lines…
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          <p className="px-3 py-2 text-right text-[0.84rem]">
            Taxable {paise(taxable)} · tax {paise(taxP)} · <b>total {paise(taxable + taxP)}</b> <span className="text-ink-3">(the server computes the final figures)</span>
          </p>
        </div>
      ) : null}
      <FlowField label="Invoice copy (first) and other documents" required>
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-line px-3 text-[0.86rem] text-ink-2">
          <FileUp size={16} /> {uploading ? 'Uploading…' : 'Attach PDF or image'}
          <input type="file" accept="application/pdf,image/*" multiple hidden disabled={uploading || docs.length >= 5} onChange={e => (upload(e.target.files), (e.target.value = ''))} />
        </label>
        <ul className="mt-1 space-y-1 text-[0.82rem]">
          {docs.map((d, i) => (
            <li key={d.receipt} className="flex items-center gap-2">
              {i === 0 ? <span className="font-semibold text-brand">Invoice</span> : null} {d.name}
              <button type="button" aria-label={`Remove ${d.name}`} onClick={() => setDocs(s => s.filter(x => x.receipt !== d.receipt))} className="text-ink-3">
                <X size={13} />
              </button>
            </li>
          ))}
        </ul>
      </FlowField>
    </FieldModal>
  );
}
