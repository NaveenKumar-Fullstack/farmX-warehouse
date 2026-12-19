'use client';
import Link from 'next/link';
import {useParams, useRouter} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {Check, Clock3, Download, IndianRupee, MapPin, MessageSquare, Printer, QrCode, Send, Warehouse} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FormModal} from '@/components/inbound/GateKit';
import {InboundMap} from '@/components/maps/PanelMaps';
import {BackLink} from '@/components/receiving/RecvParts';
import {ApiErrorState, EmptyState, PageSkeleton, Skeleton} from '@/components/ui/ApiStates';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {downloadBlob, makePdf, printHtml} from '@/lib/pdf';
import {
  BLOCKER_LABEL,
  CHARGE_KINDS,
  fmtDate,
  fmtDateTime,
  isEditable,
  receivingCore,
  rupees,
  type ChargeKind,
  type ReceivingDetail,
} from '@/repositories/receiving-core.repository';
import {gateShipmentsRepository} from '@/repositories/gate-shipments.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const esc = (s: string | number | null | undefined) => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c] ?? c);

function Card({title, icon, action, children, className}: {title: string; icon: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5', className)}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-brand">{icon}</span>
        <h2 className="min-w-0 flex-1 text-[1.02rem] font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Timeline({id}: {id: string}) {
  const res = useLoad(signal => receivingCore.timeline(id, {signal}), [id]);
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <Skeleton className="h-40" />;
  const t = res.data;
  return (
    <>
      {t.next ? <p className="mb-3 rounded-xl bg-orange-soft px-3 py-2 text-[0.84rem] font-semibold break-words text-[#b4430d] dark:text-orange">Next: {t.next.label}</p> : null}
      {t.items.length ? (
        <ol className="thin-scroll max-h-80 overflow-y-auto pr-2">
          {t.items.map((x, i) => (
            <li key={x.id} className="relative min-w-0 pb-4 pl-6">
              {i < t.items.length - 1 ? <span aria-hidden className="absolute top-3 -bottom-1.5 left-[5px] w-px bg-line-strong" /> : null}
              <span className={cn('absolute top-1.5 left-0 size-[11px] rounded-full ring-2 ring-surface', x.source === 'GATE' ? 'bg-blue' : 'bg-brand')} />
              <p className="text-[0.88rem] font-semibold break-words">{x.label}</p>
              <p className="text-[0.78rem] break-words text-ink-2">
                {fmtDateTime(x.at)} · {x.by?.name ?? (x.by ? 'Staff' : 'System')} · {x.source === 'GATE' ? 'Gate' : 'Receiving'}
              </p>
              {x.note ? <p className="text-[0.8rem] break-words text-ink-2">{x.note}</p> : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[0.86rem] text-ink-2">No events yet.</p>
      )}
    </>
  );
}

/** Where the goods came from: the gate shipment of this receiving, when the role may open it. */
function Route({shipmentId}: {shipmentId: string}) {
  const res = useLoad(signal => gateShipmentsRepository.get(shipmentId, {signal}), [shipmentId]);
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} />;
  const s = res.data;
  if (!s) return <Skeleton className="h-[420px]" />;
  return <InboundMap warehouseId={s.warehouse.id} vendorName={s.vendor.name} source={s.sourceLocation} arrived={s.stage !== 'EXPECTED' && s.stage !== 'CANCELLED'} />;
}

function Comments({id, closed}: {id: string; closed: boolean}) {
  const can = useCan();
  const res = useLoad(signal => receivingCore.comments(id, {signal}), [id]);
  const [body, setBody] = useState('');
  const w = useWrite();
  const allowed = can(['inventory.receive', 'receiving.inspect', 'receiving.grn']) && !closed;
  const send = async () => {
    const text = body.trim();
    if (!text) return;
    const r = await w.run(key => receivingCore.addComment(id, text, key), {reload: res.retry});
    if (r) {
      setBody('');
      res.retry();
    }
  };
  return (
    <>
      {res.status === 'error' && !res.data ? (
        <ApiErrorState error={res.error} onRetry={res.retry} />
      ) : !res.data ? (
        <Skeleton className="h-24" />
      ) : res.data.length ? (
        <ul className="thin-scroll max-h-72 space-y-2 overflow-y-auto">
          {res.data.map(c => (
            <li key={c.id} className={cn('min-w-0 rounded-xl px-3 py-2 text-[0.86rem]', c.mine ? 'bg-orange-soft/60' : 'bg-surface-2')}>
              <p className="break-words whitespace-pre-wrap">{c.body}</p>
              <p className="mt-1 text-[0.74rem] text-ink-3">
                {c.by.name ?? 'Staff'} · {fmtDateTime(c.at)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[0.86rem] text-ink-2">No comments yet.</p>
      )}
      {allowed ? (
        <form
          className="mt-3 flex min-w-0 gap-2"
          onSubmit={e => {
            e.preventDefault();
            void send();
          }}>
          <input value={body} onChange={e => setBody(e.target.value.slice(0, 1000))} placeholder="Add a comment for the team…" aria-label="Comment" className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface-2 px-3 text-[0.86rem] outline-none focus:border-brand" />
          <Button type="submit" size="md" loading={w.busy} disabled={!body.trim()} aria-label="Send comment">
            <Send size={15} />
          </Button>
        </form>
      ) : null}
    </>
  );
}

function Charges({id, open}: {id: string; open: boolean}) {
  const can = useCan();
  const res = useLoad(signal => receivingCore.charges(id, {signal}), [id]);
  const [adding, setAdding] = useState(false);
  const w = useWrite();
  const total = res.data?.reduce((t, c) => t + c.amount, 0) ?? 0;
  return (
    <>
      {res.status === 'error' && !res.data ? (
        <ApiErrorState error={res.error} onRetry={res.retry} />
      ) : !res.data ? (
        <Skeleton className="h-20" />
      ) : res.data.length ? (
        <ul className="divide-y divide-line text-[0.86rem]">
          {res.data.map(c => (
            <li key={c.id} className="flex min-w-0 items-start justify-between gap-3 py-2">
              <span className="min-w-0">
                <b className="block">{c.kind}</b>
                {c.note ? <span className="block text-[0.78rem] break-words text-ink-2">{c.note}</span> : null}
              </span>
              <span className="shrink-0 font-semibold">{rupees(c.amount)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-3 py-2 font-semibold">
            <span>Total</span>
            <span>{rupees(total)}</span>
          </li>
        </ul>
      ) : (
        <p className="text-[0.86rem] text-ink-2">No landed charges recorded.</p>
      )}
      {open && can('inventory.receive') ? (
        <Button variant="outline" size="sm" className="mt-3" onClick={() => setAdding(true)}>
          Add charge
        </Button>
      ) : null}
      <FormModal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add a landed charge"
        desc="Freight, handling, insurance or other cost of this delivery. It is split over the PO lines by value in the valuation. Charges go in before the GRN is posted."
        primary={w.busy ? 'Saving…' : 'Add charge'}
        fields={[
          {label: 'Kind', value: 'FREIGHT', edit: [...CHARGE_KINDS]},
          {label: 'Amount (₹)', value: '', edit: true, required: true},
          {label: 'Note', value: '', edit: true},
        ]}
        onPrimary={async v => {
          const rupee = Number((v[1] ?? '').replace(/[^0-9.]/g, ''));
          const amountPaise = Math.round(rupee * 100);
          if (!amountPaise || amountPaise < 1) return toast.error('Enter an amount', 'The amount must be more than ₹0.');
          const r = await w.run(key => receivingCore.addCharge(id, {kind: (v[0] ?? 'OTHER') as ChargeKind, amountPaise, note: v[2]?.trim() || null}, key), {success: 'Charge added', reload: res.retry});
          if (r) {
            setAdding(false);
            res.retry();
          }
        }}
      />
    </>
  );
}

/** Supplier invoice capture after the GRN (lines prefilled from the accepted quantities). */
function InvoiceModal({d, onClose}: {d: ReceivingDetail; onClose: () => void}) {
  const [no, setNo] = useState('');
  const [date, setDate] = useState(new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10));
  const [tax, setTax] = useState('');
  const [rates, setRates] = useState<Record<string, string>>({});
  const [qtys, setQtys] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const w = useWrite();
  const byVariant = [...new Map(d.lines.map(l => [l.variantId, l])).values()];
  const accepted = (variantId: string) => d.lines.filter(l => l.variantId === variantId).reduce((t, l) => t + l.acceptedQty, 0);
  const submit = async () => {
    if (!no.trim()) return toast.error('Invoice number required');
    if (!file) return toast.error('Attach the invoice copy');
    const lines = byVariant.map(l => ({variantId: l.variantId, qty: Math.max(0, Math.floor(Number(qtys[l.variantId] ?? accepted(l.variantId)) || 0)), ratePaise: Math.round((Number(rates[l.variantId] ?? '') || 0) * 100)}));
    setUploading(true);
    let receipt: string;
    try {
      receipt = await receivingCore.uploadInvoiceCopy(file);
    } catch {
      setUploading(false);
      return toast.error('Upload failed', 'The invoice copy could not be uploaded.');
    }
    setUploading(false);
    const r = await w.run(key => receivingCore.supplierInvoice(d.id, {invoiceNo: no.trim(), invoiceDate: date, taxPaise: Math.round((Number(tax) || 0) * 100), lines, documents: [receipt]}, key), {success: 'Supplier invoice captured'});
    if (r) onClose();
  };
  const cell = 'h-9 w-full min-w-0 rounded-lg border border-line bg-surface-2 px-2 text-[0.84rem] outline-none focus:border-brand';
  return (
    <Modal open onClose={onClose} label="Capture supplier invoice" className="max-w-[640px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.3rem] font-semibold">Capture supplier invoice</h2>
            <p className="text-[0.86rem] text-ink-2">Matched against the GRN of {d.rcvNo}. Finance verifies it in Accounting.</p>
          </div>
          <ModalClose onClick={onClose} />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="min-w-0 text-[0.8rem] font-semibold text-ink-2">
            Invoice no. *
            <input value={no} onChange={e => setNo(e.target.value.slice(0, 40))} className={cn(cell, 'mt-1')} />
          </label>
          <label className="min-w-0 text-[0.8rem] font-semibold text-ink-2">
            Invoice date *
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className={cn(cell, 'mt-1')} />
          </label>
          <label className="min-w-0 text-[0.8rem] font-semibold text-ink-2">
            Total GST (₹) *
            <input inputMode="decimal" value={tax} onChange={e => setTax(e.target.value.replace(/[^0-9.]/g, ''))} className={cn(cell, 'mt-1')} />
          </label>
        </div>
        <div className="thin-scroll mt-4 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[480px] text-[0.84rem]">
            <thead className="bg-surface-2 text-left text-[0.74rem] text-ink-2 uppercase">
              <tr>
                <th className="px-3 py-2">Product</th>
                <th className="px-3 py-2">GRN qty</th>
                <th className="px-3 py-2">Invoice qty</th>
                <th className="px-3 py-2">Rate excl. GST (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {byVariant.map(l => (
                <tr key={l.variantId}>
                  <td className="max-w-[180px] px-3 py-2">
                    <span className="block truncate font-semibold" title={l.name ?? undefined}>
                      {l.sku ?? '—'}
                    </span>
                    <span className="block truncate text-[0.76rem] text-ink-2">{l.name ?? ''}</span>
                  </td>
                  <td className="px-3 py-2">{fmt(accepted(l.variantId))}</td>
                  <td className="px-3 py-2">
                    <input inputMode="numeric" value={qtys[l.variantId] ?? String(accepted(l.variantId))} onChange={e => setQtys(p => ({...p, [l.variantId]: e.target.value.replace(/\D/g, '')}))} aria-label={`Invoice qty ${l.sku ?? ''}`} className={cell} />
                  </td>
                  <td className="px-3 py-2">
                    <input inputMode="decimal" value={rates[l.variantId] ?? ''} onChange={e => setRates(p => ({...p, [l.variantId]: e.target.value.replace(/[^0-9.]/g, '')}))} aria-label={`Rate ${l.sku ?? ''}`} className={cell} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <label className="mt-4 block text-[0.8rem] font-semibold text-ink-2">
          Invoice copy (PDF / image) *
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e => setFile(e.target.files?.[0] ?? null)} className="mt-1 block w-full min-w-0 text-[0.84rem]" />
        </label>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={uploading || w.busy} onClick={submit}>
            Capture invoice
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default function ReceiptDetailsPage() {
  const {id} = useParams<{id: string}>();
  const router = useRouter();
  const can = useCan();
  const res = useLoad(signal => receivingCore.get(id, {signal}), [id]);
  const summary = useLoad(signal => (res.data?.status === 'REVIEW' ? receivingCore.summary(id, {signal}) : Promise.resolve(null)), [id, res.data?.status, res.data?.version]);
  const w = useWrite();
  const [modal, setModal] = useState<'void' | 'dock' | 'challan' | 'invoice' | null>(null);

  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  const r = res.data;
  if (!r) return <PageSkeleton />;
  const posted = r.status === 'GRN_POSTED';
  const closed = r.status === 'CANCELLED' || r.status === 'VOID';
  const editable = isEditable(r.status);
  const writer = can('inventory.receive');
  const cnNos = r.cns.filter(c => !c.voided).map(c => c.cnNo);
  const fields: [string, string][] = [
    ['Receiving', r.rcvNo],
    ['PO Number', r.poNo ?? '—'],
    ['Vendor', r.vendor?.name ?? '—'],
    ['Consignment No.', cnNos.join(', ') || 'Pending'],
    ['Challan', r.challan.no ? `${r.challan.no}${r.challan.date ? ` · ${r.challan.date}` : ''}` : '—'],
    ['GRN', r.grn.nos.join(', ') || (r.grn.status ? r.grn.status.replace('_', ' ').toLowerCase() : '—')],
    ['Vehicle', r.gateEntry?.vehicleRegNo ?? '—'],
    ['Dock', r.staging.dockCode ?? r.dock.code ?? '—'],
    ['Created', fmtDateTime(r.createdAt)],
    ['GRN posted', posted ? fmtDate(r.grnPostedAt) : '—'],
  ];
  const damaged = r.lines.reduce((t, l) => t + l.damagedQty, 0);
  const remarks = [...new Set(r.lines.map(l => l.remarks).filter((x): x is string => !!x))];
  const reload = () => res.retry();

  const pdf = () => {
    downloadBlob(
      makePdf([
        {text: 'FarmX Goods Receipt', size: 18, bold: true},
        {text: `${r.rcvNo}  -  ${r.statusLabel}`, size: 9, color: [0.42, 0.45, 0.5]},
        {rule: true},
        ...fields.map(([k, v]) => ({text: k, right: v})),
        {rule: true},
        ...r.lines.map(i => ({text: `${i.sku ?? '-'} ${i.name ?? ''} (${i.batchNo ?? '-'})`, right: `${fmt(i.countedQty)} / ${i.expectedQty === null ? '-' : fmt(i.expectedQty)}`})),
        ...(damaged > 0 ? [{text: 'Damaged (quarantine)', right: String(damaged), bold: true}] : []),
      ]),
      `receipt-${r.rcvNo}.pdf`,
    );
    toast.success('PDF downloaded');
  };
  const print = () =>
    printHtml(
      `Receipt ${r.rcvNo}`,
      `<div class="bar"></div><h1>Goods Receipt ${esc(r.rcvNo)}</h1><p class="muted">${esc(r.vendor?.name)} · ${esc(r.poNo)} · ${esc(cnNos.join(', '))}</p><table>${r.lines
        .map(i => `<tr><td>${esc(i.sku)} — ${esc(i.name)} (${esc(i.batchNo)})</td><td>${esc(fmt(i.countedQty))} / ${esc(i.expectedQty === null ? '-' : fmt(i.expectedQty))}</td></tr>`)
        .join('')}</table>`,
    ) || toast.error('Pop-up blocked', 'Allow pop-ups to print.');

  return (
    <div className="rise space-y-5">
      <BackLink href={posted ? '/receiving?tab=received' : '/receiving'} label="Back to receiving" />
      <section className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-8">
        <div className="flex flex-wrap items-center gap-3 border-b border-line pb-5">
          <div className="min-w-0 flex-1">
            <h1 className="text-[clamp(1.4rem,2.6vw,1.9rem)] font-semibold tracking-tight">Receipt Details</h1>
            <p className="text-[0.86rem] break-words text-ink-2">
              {r.mode === 'BLIND' ? 'Blind count · ' : ''}Step: {r.step}
            </p>
          </div>
          <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-[0.86rem] font-semibold', posted ? 'border-green/30 bg-green-soft text-green' : closed ? 'border-line bg-muted text-ink-2' : 'border-amber/30 bg-amber-soft text-amber')}>
            {posted ? <Check size={15} className="shrink-0" /> : null} <span className="min-w-0 break-words">{r.statusLabel}</span>
          </span>
        </div>
        <dl className="grid gap-x-10 gap-y-3 border-b border-line py-6 sm:grid-cols-2">
          {fields.map(([k, v]) => (
            <div key={k} className="grid min-w-0 grid-cols-[minmax(0,120px)_12px_minmax(0,1fr)] text-[0.93rem]">
              <dt className="min-w-0 text-ink-2">{k}</dt>
              <span className="text-ink-3">:</span>
              <dd className="min-w-0 font-semibold break-words">{v}</dd>
            </div>
          ))}
        </dl>
        {summary.data?.blockers.length ? (
          <ul className="mt-5 space-y-1 rounded-xl bg-amber-soft px-4 py-3 text-[0.86rem] text-[#b45309] dark:text-amber">
            {summary.data.blockers.map(b => (
              <li key={b}>• {BLOCKER_LABEL[b] ?? b}</li>
            ))}
          </ul>
        ) : null}
        <h2 className="mt-6 mb-4 text-[1.05rem] font-semibold">Received Items</h2>
        {r.lines.length ? (
          <div className="thin-scroll overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[640px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                <tr>
                  <th className="px-4 py-4 text-center">#</th>
                  <th className="px-4 py-4">SKU / Product</th>
                  <th className="px-4 py-4">Batch / Expiry</th>
                  <th className="px-4 py-4 text-right">Expected Qty</th>
                  <th className="px-4 py-4 text-right">Received Qty</th>
                  <th className="px-4 py-4 text-right">Damaged</th>
                  <th className="px-4 py-4 text-right">Accepted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {r.lines.map(i => (
                  <tr key={i.lineNo}>
                    <td className="px-4 py-4 text-center text-ink-3">{i.lineNo}</td>
                    <td className="max-w-[240px] px-4 py-4">
                      <span className="block truncate font-semibold" title={i.sku ?? undefined}>
                        {i.sku ?? '—'}
                      </span>
                      <span className="block truncate text-[0.82rem] text-ink-2" title={i.name ?? undefined}>
                        {i.name ?? '—'}
                        {i.poNo ? ` · ${i.poNo}` : i.poMatch ? '' : ' · Unplanned'}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-mono text-[0.84rem]">
                      {i.batchNo || '—'}
                      <span className="block font-sans text-[0.76rem] text-ink-3">{i.expiryDate ? `Exp ${i.expiryDate}` : ''}</span>
                    </td>
                    <td className="px-4 py-4 text-right">{i.expectedQty === null ? '—' : fmt(i.expectedQty)}</td>
                    <td className={cn('px-4 py-4 text-right font-bold', i.expectedQty !== null && i.countedQty !== i.expectedQty && 'text-amber')}>{r.status === 'QUEUED' || r.status === 'CHALLAN' ? '—' : fmt(i.countedQty)}</td>
                    <td className={cn('px-4 py-4 text-right', i.damagedQty > 0 && 'font-semibold text-red')}>{fmt(i.damagedQty)}</td>
                    <td className="px-4 py-4 text-right font-semibold">{fmt(i.acceptedQty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No lines yet" body="Count this receiving in the workspace." />
        )}
        {damaged > 0 || remarks.length || r.variances.items.length ? (
          <div className="mt-5 space-y-1 rounded-xl bg-surface-2 p-4 text-[0.9rem]">
            {damaged > 0 ? <p className="font-semibold text-red">{fmt(damaged)} units damaged — quarantine</p> : null}
            {r.variances.items.length ? (
              <p className="break-words text-ink-2">
                Variances: {r.variances.items.map(v => `${v.varNo} ${v.typeLabel} ${v.qty} (${v.status.replace('_', ' ').toLowerCase()})`).join(' · ')}
              </p>
            ) : null}
            {remarks.map(x => (
              <p key={x} className="break-words text-ink-2">
                {x}
              </p>
            ))}
          </div>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          {editable && writer ? (
            <>
              <Button variant="outline" onClick={() => router.push(`/receiving/workspace?id=${r.id}`)}>
                Open workspace
              </Button>
              <Button variant="outline" onClick={() => setModal('challan')}>
                {r.challan.no ? 'Edit challan' : 'Capture challan'}
              </Button>
            </>
          ) : null}
          {(editable || r.status === 'RECEIVED' || r.status === 'INSPECTED') && writer ? (
            <Button variant="outline" onClick={() => setModal('dock')}>
              <Warehouse size={16} /> Dock
            </Button>
          ) : null}
          {r.status === 'RECEIVED' ? <Button href={`/receiving/inspection?id=${r.id}`}>Inspect</Button> : null}
          {r.status === 'INSPECTED' ? <Button href={`/receiving/verify/${r.id}`}>GRN checklist</Button> : null}
          {(editable || r.status === 'RECEIVED' || r.status === 'INSPECTED') && writer ? (
            <Button variant="outline" className="!text-red" onClick={() => setModal('void')}>
              {editable ? 'Cancel receiving' : 'Void receiving'}
            </Button>
          ) : null}
          <Button variant="outline" onClick={print}>
            <Printer size={16} /> Print
          </Button>
          <Button variant="outline" onClick={pdf}>
            <Download size={16} /> PDF
          </Button>
          {posted ? (
            <>
              {writer ? (
                <Button variant="outline" onClick={() => setModal('invoice')}>
                  Supplier invoice
                </Button>
              ) : null}
              <Button href="/qr-label">
                <QrCode size={16} /> QR Labels
              </Button>
            </>
          ) : null}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3 [&>*]:min-w-0">
        <Card title="Timeline" icon={<Clock3 size={17} />}>
          <Timeline id={r.id} />
        </Card>
        <Card title="Comments" icon={<MessageSquare size={17} />}>
          <Comments id={r.id} closed={closed} />
        </Card>
        <Card title="Landed charges" icon={<IndianRupee size={17} />}>
          <Charges id={r.id} open={!posted && !closed} />
        </Card>
      </div>
      {r.shipmentId && can('gate.view') ? (
        <Card title="Route to the warehouse" icon={<MapPin size={17} />}>
          <Route shipmentId={r.shipmentId} />
        </Card>
      ) : null}
      <p className="text-[0.8rem] text-ink-2">
        Need the GRN PDF or approval? <Link href={`/inbound/grn/${r.id}`} className="font-semibold text-brand">Open GRN</Link>
      </p>

      <FormModal
        open={modal === 'void'}
        onClose={() => setModal(null)}
        title={editable ? `Cancel ${r.rcvNo}?` : `Void ${r.rcvNo}?`}
        desc={editable ? 'The receiving is cancelled (kept for audit) and its open variances are closed.' : 'Every CN is voided; this works only if no stock has moved yet. Needs the GRN permission.'}
        primary={w.busy ? 'Saving…' : editable ? 'Cancel receiving' : 'Void receiving'}
        cancel="Keep"
        fields={[{label: 'Reason (min 5 characters)', value: '', edit: true, required: true}]}
        onPrimary={async v => {
          const reason = (v[0] ?? '').trim();
          if (reason.length < 5) return toast.error('Reason too short', 'Write at least 5 characters.');
          const ok = await w.run(key => receivingCore.void(r.id, reason, key), {success: 'Receiving closed', reload});
          if (ok) {
            setModal(null);
            reload();
          }
        }}
      />
      <FormModal
        open={modal === 'dock'}
        onClose={() => setModal(null)}
        title="Dock / staging"
        desc="Where this consignment is being unloaded."
        primary={w.busy ? 'Saving…' : 'Save'}
        fields={[{label: 'Dock code', value: r.staging.dockCode ?? '', edit: true}]}
        onPrimary={async v => {
          const dockCode = (v[0] ?? '').trim().slice(0, 20) || null;
          const ok = await w.run(key => receivingCore.staging(r.id, {dockCode, stagingAreaId: r.staging.stagingAreaId}, key), {success: 'Dock saved', reload});
          if (ok) {
            setModal(null);
            reload();
          }
        }}
      />
      <FormModal
        open={modal === 'challan'}
        onClose={() => setModal(null)}
        title="Delivery challan"
        desc="Challan number and date as printed on the vendor's delivery challan."
        primary={w.busy ? 'Saving…' : 'Save challan'}
        fields={[
          {label: 'Challan number', value: r.challan.no ?? '', edit: true, required: true},
          {label: 'Challan date (YYYY-MM-DD)', value: r.challan.date ?? new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10), edit: true, required: true},
        ]}
        onPrimary={async v => {
          const challanDate = (v[1] ?? '').trim();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(challanDate)) return toast.error('Check the date', 'Use YYYY-MM-DD.');
          const ok = await w.run(key => receivingCore.challan(r.id, {challanNo: (v[0] ?? '').trim(), challanDate}, key), {success: 'Challan saved', reload});
          if (ok) {
            setModal(null);
            reload();
          }
        }}
      />
      {modal === 'invoice' ? <InvoiceModal d={r} onClose={() => setModal(null)} /> : null}
    </div>
  );
}
