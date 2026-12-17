'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {ArrowLeftRight, BadgeCheck, CalendarDays, FileText, Layers, Package, Paperclip, ShieldAlert, ThumbsDown, TriangleAlert, Upload, Zap} from 'lucide-react';
import {isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {InvBtn, InvCard, InvHeader, InvTable, Pill, Td} from '@/components/inventory/InvKit';
import {ComingSoon} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {accountingRepository as A, paise, resolveInvoice, type Invoice, type InvoiceStatus} from '@/repositories/accounting.repository';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

const TONE: Record<InvoiceStatus, StatusTone> = {PENDING: 'amber', VERIFIED: 'blue', POSTED: 'green', REJECTED: 'red'};
const sgnPaise = (p: number | null) => (p === null ? '—' : `${p > 0 ? '+' : ''}${paise(p)}`);
const Head = ({icon, title}: {icon: ReactNode; title: ReactNode}) => (
  <h2 className="mb-3 flex items-center gap-2 text-[1rem] font-semibold">
    <span className="text-brand">{icon}</span>
    {title}
  </h2>
);
/** The server's separation-of-duties refusal (409 SAME_USER) and version conflicts carry their reason in details. */
const reasonOf = (e: unknown) => {
  if (!isApiError(e)) return null;
  const d = e.details as {reason?: string} | undefined;
  return d?.reason ?? e.code;
};

/** Supplier invoice detail (N45): verify (N47, accounting.verify) → approve & post (N48, accounting.post); reject (N49). */
export default function InvoiceDetailPage() {
  const {grn} = useParams<{grn: string}>();
  const {warehouseId} = useDashScope();
  const key = decodeURIComponent(grn);
  const id = useLoad(sig => resolveInvoice(key, warehouseId, {signal: sig}), [key, warehouseId]);
  if (id.status === 'success' && !id.data)
    return (
      <div className="rise space-y-4">
        <InvHeader crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Accounting Stock', href: '/in-stock/accounting'}, {label: key}]} title="Supplier invoice" />
        <p className="rounded-xl bg-surface-2 px-4 py-6 text-center text-ink-2">No supplier invoice matches “{key}”.</p>
      </div>
    );
  return id.data ? <Detail id={id.data} /> : <Block s={id} h="h-96">{() => null}</Block>;
}

function Detail({id}: {id: string}) {
  const can = useCan();
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const doc = useLoad(sig => A.document(id, {signal: sig}), [id, tick]);
  const [dialog, setDialog] = useState<'verify' | 'approve' | 'reject' | null>(null);
  const [sod, setSod] = useState<string | null>(null);
  const d = doc.data;
  if (!d) return <Block s={doc} h="h-96">{() => null}</Block>;
  const canVerify = can('accounting.verify') && d.status === 'PENDING';
  const canPost = can('accounting.post') && d.status === 'VERIFIED';
  const canReject = can('accounting.verify') && (d.status === 'PENDING' || d.status === 'VERIFIED');

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Accounting Stock', href: '/in-stock/accounting'}, {label: d.docNo}]}
        title="Accounting Stock Detail"
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            Supplier invoice <span className="font-mono font-semibold">{d.invoiceNo}</span> · {d.vendor?.name ?? '—'} <Pill tone={TONE[d.status]}>{label(d.status)}</Pill>
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {canReject ? (
              <InvBtn onClick={() => setDialog('reject')}>
                <ThumbsDown size={16} /> Reject
              </InvBtn>
            ) : null}
            {canVerify ? (
              <InvBtn variant="orange" onClick={() => setDialog('verify')}>
                <BadgeCheck size={16} /> Verify
              </InvBtn>
            ) : null}
            {canPost ? (
              <InvBtn variant="orange" onClick={() => setDialog('approve')}>
                <Upload size={16} /> Approve &amp; post
              </InvBtn>
            ) : null}
          </div>
        }
      />
      {sod ? (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red/30 bg-red-soft px-4 py-3 text-[0.88rem] text-red">
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Separation of duties</p>
            <p>{sod}</p>
          </div>
        </div>
      ) : null}
      {d.hasDiscrepancy ? (
        <InvCard>
          <Head icon={<TriangleAlert size={17} className="text-red" />} title={<span className="text-red">Discrepancy Alert</span>} />
          <p className="text-[0.88rem] text-ink-2">
            The invoice differs from the GRN{d.valueDiffPaise !== null ? ` by ${sgnPaise(d.valueDiffPaise)}` : ''}. Verifying it needs a note.
          </p>
        </InvCard>
      ) : null}
      {d.status === 'REJECTED' && d.rejectReason ? <p className="rounded-xl bg-red-soft px-4 py-3 text-[0.88rem] text-red">Rejected: {d.rejectReason}</p> : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <InvCard>
              <Head icon={<Package size={16} />} title="Item Details" />
              <ul className="space-y-2 text-[0.88rem]">
                <Row k="Document" v={<span className="font-mono">{d.docNo}</span>} />
                <Row k="Receiving" v={<span className="font-mono">{d.rcvNo}</span>} />
                <Row k="GRN" v={<span className="font-mono">{d.grnNos.join(', ') || '—'}</span>} />
                <Row k="Invoice date" v={d.invoiceDate} />
                <Row k="Lines" v={nf(d.lines.length)} />
              </ul>
            </InvCard>
            <InvCard>
              <Head icon={<ArrowLeftRight size={16} />} title="Supplier Details" />
              <ul className="space-y-2 text-[0.88rem]">
                <Row k="Vendor" v={d.vendor?.name ?? '—'} />
                <Row k="Code" v={d.vendor?.code ?? '—'} />
                <Row k="Invoice no." v={d.invoiceNo} />
              </ul>
            </InvCard>
          </div>

          <InvCard>
            <Head icon={<Layers size={16} />} title="Quantity & Value Summary" />
            <InvTable minW={860} head={['Product', 'GRN qty', 'Invoice qty', 'Qty diff', 'PO rate', 'Invoice rate', 'Rate diff', 'Amount']}>
              {d.lines.map(l => (
                <tr key={l.variantId}>
                  <Td>
                    {l.name ?? '—'} <span className="font-mono text-[0.74rem] text-ink-3">{l.sku ?? ''}</span>
                  </Td>
                  <Td>{nf(l.grnQty)}</Td>
                  <Td>{nf(l.invoiceQty)}</Td>
                  <Td className={cn('font-semibold', l.qtyDiff !== 0 && 'text-red')}>{l.qtyDiff > 0 ? `+${nf(l.qtyDiff)}` : nf(l.qtyDiff)}</Td>
                  <Td>{paise(l.poRatePaise)}</Td>
                  <Td>{paise(l.ratePaise)}</Td>
                  <Td className={cn(!!l.rateDiffPaise && 'font-semibold text-red')}>{sgnPaise(l.rateDiffPaise)}</Td>
                  <Td className="font-semibold">{paise(l.amountPaise)}</Td>
                </tr>
              ))}
            </InvTable>
            <ul className="mt-3 ml-auto max-w-xs space-y-1 text-[0.88rem]">
              <Row k="Taxable" v={paise(d.taxablePaise)} />
              <Row k="Tax" v={paise(d.taxPaise)} />
              <Row k="Invoice total" v={<b>{paise(d.totalPaise)}</b>} />
              <Row k="GRN value" v={paise(d.grnValuePaise)} />
              <Row k="Difference" v={<span className={cn(!!d.valueDiffPaise && 'font-semibold text-red')}>{sgnPaise(d.valueDiffPaise)}</span>} />
            </ul>
          </InvCard>

          <InvCard>
            <Head icon={<FileText size={16} />} title="Journal Entries" />
            <ComingSoon />
          </InvCard>
        </div>

        <div className="space-y-5">
          <InvCard>
            <Head icon={<Zap size={16} />} title="Verification Timeline" />
            <ol className="space-y-3 border-l border-line pl-4">
              {d.history.map((h, i) => (
                <li key={i} className="relative text-[0.86rem]">
                  <span className={cn('absolute top-1.5 -left-[21px] size-2.5 rounded-full', h.action === 'REJECTED' ? 'bg-red' : 'bg-brand')} />
                  <b>{label(h.action)}</b> · {h.by}
                  <span className="block text-[0.76rem] text-ink-3">{timeText(h.at)}</span>
                  {h.note ? <span className="block text-[0.8rem] text-ink-2">“{h.note}”</span> : null}
                </li>
              ))}
            </ol>
          </InvCard>
          <InvCard>
            <Head icon={<Paperclip size={16} />} title={`Attached Documents (${d.documents.length})`} />
            <ul className="space-y-2 text-[0.86rem]">
              {d.documents.map((f, i) => (
                <li key={f.url}>
                  <a href={f.url} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">
                    {i === 0 ? 'Invoice copy' : (f.fileName ?? `Document ${i + 1}`)}
                  </a>
                  <span className="text-ink-3">
                    {' '}
                    · {f.mime} · {Math.max(1, Math.round(f.sizeBytes / 1024))} KB
                  </span>
                </li>
              ))}
              {!d.documents.length ? <li className="text-ink-3">No documents.</li> : null}
            </ul>
          </InvCard>
          <InvCard>
            <Head icon={<CalendarDays size={16} />} title="Activity Log" />
            <p className="text-[0.84rem] text-ink-2">
              Every step is in the timeline above. <Link href="/in-stock/accounting" className="font-semibold text-brand hover:underline">Back to the ledger</Link>
            </p>
          </InvCard>
        </div>
      </div>
      {dialog ? (
        <DecisionModal
          doc={d}
          kind={dialog}
          onClose={() => setDialog(null)}
          onSod={m => (setSod(m), setDialog(null))}
          onDone={() => (setDialog(null), setSod(null), reload())}
          reload={reload}
        />
      ) : null}
    </div>
  );
}

const Row = ({k, v}: {k: string; v: ReactNode}) => (
  <li className="flex justify-between gap-3">
    <span className="text-ink-2">{k}</span>
    <span className="text-right">{v}</span>
  </li>
);

function DecisionModal({doc, kind, onClose, onSod, onDone, reload}: {doc: Invoice; kind: 'verify' | 'approve' | 'reject'; onClose: () => void; onSod: (m: string) => void; onDone: () => void; reload: () => void}) {
  const [text, setText] = useState('');
  const write = useWrite();
  const needs = kind === 'reject' ? 'reason' : kind === 'verify' && doc.hasDiscrepancy ? 'note' : null;
  const go = async () => {
    const t = text.trim();
    if (kind === 'reject' && (t.length < 5 || t.length > 500)) return write.setFieldErrors({reason: 'Reason: 5 to 500 characters.'});
    if (needs === 'note' && !t) return write.setFieldErrors({note: 'The invoice has a discrepancy: add a note.'});
    const r = await write.run(
      key => (kind === 'verify' ? A.verify(doc.id, doc.version, t || null, key) : kind === 'approve' ? A.approve(doc.id, doc.version, t || null, key) : A.reject(doc.id, doc.version, t, key)),
      {
        success: kind === 'verify' ? 'Invoice verified' : kind === 'approve' ? 'Invoice approved and posted' : 'Invoice rejected',
        reload,
        onError: e => {
          if (isApiError(e) && e.status === 409 && reasonOf(e) === 'SAME_USER') {
            onSod(e.message || 'You captured or verified this invoice, so another user has to take this step.');
            return true;
          }
          return false;
        },
      },
    );
    if (r) onDone();
  };
  const title = kind === 'verify' ? 'Verify invoice' : kind === 'approve' ? 'Approve & post invoice' : 'Reject invoice';
  const sub =
    kind === 'verify'
      ? 'Checks the invoice against the GRN. The person who captured it cannot verify it.'
      : kind === 'approve'
        ? 'Posts the invoice to accounting. The person who captured it cannot post it.'
        : 'Sends the invoice back to the capturer with your reason.';
  return (
    <FieldModal open title={title} sub={sub} primary={kind === 'approve' ? 'Approve & post' : kind === 'verify' ? 'Verify' : 'Reject'} tone={kind === 'reject' ? 'red' : 'brand'} onPrimary={go} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <p className="text-[0.88rem]">
        {doc.invoiceNo} · {doc.vendor?.name ?? '—'} · <b>{paise(doc.totalPaise)}</b>
      </p>
      <FlowField label={kind === 'reject' ? 'Reason' : 'Note'} required={!!needs}>
        <textarea value={text} onChange={e => setText(e.target.value.slice(0, 500))} rows={3} className={fieldCls} aria-label={kind === 'reject' ? 'Reason' : 'Note'} />
      </FlowField>
    </FieldModal>
  );
}
