'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {ArrowLeft, Check, CircleAlert} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Panel} from '@/components/inbound/InboundParts';
import {ApiErrorState, EmptyState, PageSkeleton} from '@/components/ui/ApiStates';
import {Button} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {BLOCKER_LABEL, fmtDateTime, receivingCore} from '@/repositories/receiving-core.repository';

const th = 'px-2 py-2.5 text-left text-[0.86rem] font-semibold whitespace-nowrap sm:px-3';
const td = 'px-2 py-2.5 text-[0.88rem] sm:px-3';
const pill = 'inline-flex h-10 items-center rounded-full bg-surface px-5 text-[0.9rem] font-semibold shadow-[0_6px_16px_-8px_rgba(16,24,40,.35)] transition hover:text-brand';

/** Figma "GRN release checklist": GET verification (reconciliation + prerequisites) + detail (QC, documents). */
export default function ReceivingVerificationPage() {
  const {id} = useParams<{id: string}>();
  const res = useLoad(signal => Promise.all([receivingCore.verification(id, {signal}), receivingCore.get(id, {signal})]), [id]);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  const [v, d] = res.data;
  const sum = (k: 'expected' | 'received' | 'rejected' | 'accepted' | 'short') => v.lines.reduce((t, i) => t + i[k], 0);
  const posted = v.status === 'GRN_POSTED';
  const pre = (key: string) => v.prerequisites.find(p => p.key === key);
  const qc = pre('INSPECTION');
  const docs = pre('DOCUMENTS');
  const vars = pre('VARIANCE');
  const ready = v.canGenerateGrn;
  const docRows = d.documents.map(x => ({key: x.id, name: x.label, ref: x.refNo ?? '—', status: x.expired ? 'EXPIRED' : x.status}));

  return (
    <div className="rise space-y-4">
      <Link href="/receiving" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-2 uppercase hover:text-brand">
        <ArrowLeft size={13} /> Back to receiving
      </Link>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.5rem,2.6vw,1.85rem)] font-semibold tracking-tight">GRN release checklist</h1>
          <p className="text-[0.95rem] break-words text-ink-2">
            {v.rcvNo} · {d.vendor?.name ?? 'No vendor'} · {d.poNo ?? 'No PO'} · {d.cns.map(c => c.cnNo).join(', ') || 'No CN yet'}
          </p>
        </div>
        <span className={cn('pt-1 text-[0.95rem] font-semibold', posted || ready ? 'text-green' : 'text-amber')}>{posted ? 'GRN generated' : ready ? 'Ready for GRN' : d.statusLabel}</span>
      </div>

      <Panel>
        <h2 className="text-[1.2rem] font-semibold">Quantity reconciliation</h2>
        <p className="mt-2 text-[0.95rem] font-semibold break-words">
          Ordered {fmt(sum('expected'))} · Physically received {fmt(sum('received'))} · Short {fmt(sum('short'))} · Damaged / rejected {fmt(sum('rejected'))} · Accepted {fmt(sum('accepted'))}
        </p>
        {v.lines.length ? (
          <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[680px]">
              <thead className="bg-surface-2">
                <tr>
                  {['SKU / Product', 'Batch', 'Expected', 'Received', 'Rejected', 'Accepted', 'Ownership'].map(h => (
                    <th key={h} className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {v.lines.map(i => (
                  <tr key={i.lineNo}>
                    <td className={cn(td, 'max-w-[240px]')}>
                      <span className="block truncate" title={`${i.sku ?? ''} · ${i.name ?? ''}`}>
                        {i.sku ?? '—'} · {i.name ?? '—'}
                      </span>
                    </td>
                    <td className={td}>{i.batchNo ?? '—'}</td>
                    <td className={td}>{fmt(i.expected)}</td>
                    <td className={td}>{fmt(i.received)}</td>
                    <td className={td}>{fmt(i.rejected)}</td>
                    <td className={td}>{fmt(i.accepted)}</td>
                    <td className={td}>{i.ownership ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No lines" body="Nothing was counted on this receiving." />
        )}
        <p className="mt-3 text-[0.86rem] text-ink-2">
          Physical custody: {fmt(sum('received'))} = {fmt(sum('accepted'))} accepted + {fmt(sum('rejected'))} quarantined. Accounting stock is posted only when the GRN is generated.
        </p>
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-[1.2rem] font-semibold">Quality checks</h2>
          <span className={cn('min-w-0 text-[0.86rem] font-semibold break-words', qc?.done ? 'text-green' : 'text-amber')}>
            {qc?.detail ?? '—'}
            {qc?.ref ? ` · ${qc.ref}` : ''}
            {d.inspection ? ` · ${d.inspection.by?.name ?? 'Inspector'}, ${fmtDateTime(d.inspection.at)}` : ''}
          </span>
        </div>
        {d.inspection?.remarks ? <p className="mt-3 text-[0.9rem] break-words">{d.inspection.remarks}</p> : null}
        <p className="mt-3 text-[0.9rem] break-words">
          {vars?.done ? 'No open variances.' : `Variances awaiting approval: ${vars?.ref ?? vars?.detail ?? '—'}`}
        </p>
        {!qc?.done && v.status === 'RECEIVED' ? (
          <Link href={`/receiving/inspection?id=${v.receivingId}`} className={pill + ' mt-4'}>
            Start inspection
          </Link>
        ) : null}
      </Panel>

      <Panel>
        <h2 className="text-[1.2rem] font-semibold break-words">
          Document clearance · {docs?.ref ?? '—'} verified
        </h2>
        <p className="mt-1 text-[0.86rem] break-words text-ink-2">{docs?.detail}</p>
        {docRows.length ? (
          <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[520px]">
              <thead className="bg-surface-2">
                <tr>
                  {['Document', 'Reference', 'Status'].map(h => (
                    <th key={h} className={th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {docRows.map(x => (
                  <tr key={x.key}>
                    <td className={cn(td, 'break-words')}>{x.name}</td>
                    <td className={cn(td, 'break-all')}>{x.ref}</td>
                    <td className={cn(td, x.status === 'VERIFIED' ? 'text-green' : 'text-amber')}>{x.status.replace('_', ' ').toLowerCase()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {d.shipmentId ? (
          <Link href="/gate/documents" className={pill + ' mt-4'}>
            View documents
          </Link>
        ) : null}
      </Panel>

      <Panel className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-[1_1_260px]">
          {posted ? (
            <h2 className="text-[1.15rem] font-semibold text-green">GRN generated · {d.grn.nos.join(', ') || '—'}</h2>
          ) : ready ? (
            <h2 className="text-[1.15rem] font-semibold text-green">All prerequisites complete</h2>
          ) : (
            <h2 className="text-[1.15rem] font-semibold text-amber">Prerequisites pending</h2>
          )}
          <ul className="mt-2 space-y-1 text-[0.9rem]">
            {v.prerequisites.map(p => (
              <li key={p.key} className={cn('flex min-w-0 items-start gap-2', p.done ? 'text-green' : 'text-[#b45309] dark:text-amber')}>
                {p.done ? <Check size={15} className="mt-0.5 shrink-0" /> : <CircleAlert size={15} className="mt-0.5 shrink-0" />}
                <span className="min-w-0 break-words">
                  {p.label} · {p.done ? p.detail : (BLOCKER_LABEL[p.key] ?? p.detail)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[0.86rem] text-ink-2">GRN will post {fmt(sum('accepted'))} accepted units. Rejected stock remains quarantined and cannot be allocated by FEFO.</p>
        </div>
        {posted || ready ? (
          <Button className="!rounded-full !bg-[#d4380d] !bg-none px-6" href={`/inbound/grn/${v.receivingId}`}>
            {posted ? 'View GRN' : 'Generate GRN'}
          </Button>
        ) : (
          <Button className="!rounded-full px-6" variant="outline" onClick={res.retry}>
            Re-check
          </Button>
        )}
      </Panel>
    </div>
  );
}
