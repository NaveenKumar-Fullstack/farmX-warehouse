'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';
import {Archive, ArrowLeft, Check, CloudUpload, ImageIcon} from 'lucide-react';
import {Box, BoxTabs, Chip, GridTable, PageCard, Thumb, ghostBtn, primaryBtn, recvCrumbs, type Tone} from '@/components/inbound/RecvKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {DiscType} from '@/mocks/grnflow.mock';
import {grnflowRepository} from '@/repositories/grnflow.repository';
import {toast} from '@/store';

const TABS = [
  {id: 'queue', label: 'Receiving Queue', href: '/receiving'},
  {id: 'progress', label: 'Receiving In Progress', href: '/receiving/workspace'},
  {id: 'pending', label: 'Pending QC', href: '/receiving/quality'},
  {id: 'passed', label: 'QC Passed', href: '/inbound/grn-queue'},
  {id: 'disc', label: 'QC Discrepancy', href: ''},
  {id: 'received', label: 'Received', href: '/receiving?tab=received'},
] as const;
const TYPE_TONE: Record<DiscType, Tone> = {Damaged: 'red', Short: 'amber', Excess: 'blue', Rejected: 'grey'};
const SUMMARY: {type: DiscType; tint: string; text: string}[] = [
  {type: 'Damaged', tint: 'bg-[#fff4f3] dark:bg-red-soft/30', text: 'text-[#b42318]'},
  {type: 'Short', tint: 'bg-[#fffaf0] dark:bg-amber-soft/30', text: 'text-[#b45309] dark:text-amber'},
  {type: 'Excess', tint: 'bg-[#f3f7fd] dark:bg-blue-soft/30', text: 'text-[#1d4ed8] dark:text-blue'},
  {type: 'Rejected', tint: 'bg-surface-2/60', text: 'text-ink-2'},
];

/** Figma "Receiving & QC – QC Discrepancy Review". */
export default function DiscrepancyReviewPage() {
  const router = useRouter();
  const res = useResource(grnflowRepository.discrepancy);
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [evidence, setEvidence] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const [resolved, setResolved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const d = res.data;
  useEffect(() => {
    if (!d) return;
    setReason(d.reasons[0]);
    setComment(d.comment);
    setEvidence(d.evidence);
  }, [d]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !reason) return <PageSkeleton />;

  const units = (t: DiscType) => d.items.filter(i => i.type === t).reduce((s, i) => s + Math.abs(i.received - i.ordered), 0);
  const badComment = tried && !comment.trim();

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={recvCrumbs('QC Discrepancy Review')} icon={<Archive size={22} />} title="Receiving & QC" subtitle="Review and resolve quantity or quality discrepancies found during receiving and QC.">
        <div className="mt-5 border-t border-line pt-4">
          <BoxTabs outline tabs={TABS} value="disc" onChange={id => id !== 'disc' && router.push(TABS.find(t => t.id === id)!.href)} />
        </div>
      </PageCard>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
        <Box className="grid gap-4 sm:grid-cols-[160px_1fr]">
          <AssetImage name="truckPhoto" sizes="160px" className="h-28 w-full -scale-x-100 rounded-xl border border-line object-cover" />
          <div className="min-w-0">
            <h2 className="text-[1.12rem] font-semibold">Shipment – {d.asn}</h2>
            <p className="mt-1 text-[0.86rem] text-ink-2">
              PO: {d.po} · Vendor: {d.vendor}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">
              <div>
                Received: <b className="text-ink">{d.received}</b>
              </div>
              <div>
                Dock: <b className="text-ink">{d.dock}</b>
              </div>
              <div>
                Total Items: <b className="text-ink">{d.skus} SKUs</b>
              </div>
              <div>
                Total Ordered: <b className="text-ink">{d.ordered.toLocaleString('en-IN')} Units</b>
              </div>
            </dl>
          </div>
        </Box>
        <Box title="Discrepancy Summary">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {SUMMARY.map(s => (
              <div key={s.type} className={cn('rounded-xl border border-line p-3', s.tint)}>
                <p className={cn('text-[0.76rem] font-semibold tracking-[0.04em]', s.text)}>{s.type}</p>
                <p className="text-[1.15rem] font-semibold whitespace-nowrap">{units(s.type)} Units</p>
              </div>
            ))}
          </div>
        </Box>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <Box title={`Affected Items (${d.items.length})`}>
          <GridTable head={['SKU / Item', 'Ordered', 'Received', 'Discrepancy', 'Type']} min={470}>
            {d.items.map(i => {
              const v = i.received - i.ordered;
              return (
                <tr key={i.sku}>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-3">
                      <Thumb className="hidden size-9 2xl:grid" />
                      <span>
                        <b className="block">{i.sku}</b>
                        <span className="text-[0.76rem] font-semibold tracking-[0.03em] text-ink-2">{i.name}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5">{i.ordered.toLocaleString('en-IN')}</td>
                  <td className="px-3 py-2.5">{i.received.toLocaleString('en-IN')}</td>
                  <td className={cn('px-3 py-2.5 font-semibold', v < 0 ? 'text-[#b42318]' : 'text-green')}>{v > 0 ? `+${v}` : v}</td>
                  <td className="px-3 py-2.5">
                    <Chip tone={TYPE_TONE[i.type]}>{i.type}</Chip>
                  </td>
                </tr>
              );
            })}
          </GridTable>
        </Box>

        <Box title="Discrepancy Details">
          <label htmlFor="disc-reason" className="text-[0.86rem] font-semibold">
            Reason Code <span className="text-red">*</span>
          </label>
          <select id="disc-reason" value={reason} onChange={e => setReason(e.target.value)} className="mt-1 mb-3 h-9 w-full rounded-sm border border-line bg-surface px-2.5 text-[0.86rem] outline-none focus:border-brand">
            {d.reasons.map(r => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <label htmlFor="disc-comment" className="text-[0.86rem] font-semibold">
            Comments <span className="text-red">*</span>
          </label>
          <textarea id="disc-comment" rows={3} value={comment} onChange={e => setComment(e.target.value)} aria-invalid={badComment || undefined} className={cn('mt-1 w-full resize-none rounded-sm border border-line px-3 py-2 text-[0.86rem] outline-none focus:border-brand', badComment && 'border-red')} />
          {badComment ? <p className="text-[0.8rem] text-red">Comments are required.</p> : null}
          <p className="mt-3 text-[0.86rem] font-semibold">Evidence ({evidence.length})</p>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {evidence.map(f => (
              <figure key={f} className="min-w-0">
                <span className="grid h-16 place-items-center rounded-lg border border-line text-ink-3">
                  <ImageIcon size={16} />
                </span>
                <figcaption title={f} className="mt-1 truncate text-[0.74rem] font-semibold tracking-[0.02em] text-ink-2">
                  {f}
                </figcaption>
              </figure>
            ))}
            <button onClick={() => fileRef.current?.click()} className="flex h-16 items-center justify-center gap-1.5 rounded-lg border border-dashed border-line text-[0.76rem] font-semibold text-ink-2 hover:border-brand">
              <CloudUpload size={15} className="text-[#e5480f]" /> Upload More
            </button>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept="image/png,image/jpeg,.pdf"
              onChange={e => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                if (f.size > 10 * 1024 * 1024) return toast.error('File too large', 'Maximum 10 MB.');
                setEvidence(p => [...p, f.name]);
                toast.success('Evidence added', f.name);
              }}
            />
          </div>
        </Box>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <p className={cn('min-w-[260px] flex-1 rounded-xl border px-4 py-2.5 text-[0.86rem]', resolved ? 'border-green/25 bg-green-soft text-[#0f6b4f] dark:text-green' : 'border-[#fde3c4] bg-[#fffaf0] dark:border-line dark:bg-amber-soft/30')}>
          <b>{resolved ? 'Resolved:' : 'Next Step:'}</b> {resolved ? 'Received quantities updated. The consignment is ready for GRN.' : 'Resolve the discrepancy to update received quantities and proceed to GRN.'}
        </p>
        <button
          onClick={() => {
            toast.success('Sent back for review', `${d.asn} returned to receiving`);
            router.push('/receiving/items');
          }}
          className={ghostBtn}>
          <ArrowLeft size={14} /> Send Back for Review
        </button>
        {resolved ? (
          <button onClick={() => router.push('/inbound/grn-queue')} className={primaryBtn}>
            Go to GRN Queue
          </button>
        ) : (
          <button
            onClick={() => {
              setTried(true);
              if (!comment.trim()) return toast.error('Add comments', 'Explain the discrepancy before resolving.');
              setResolved(true);
              toast.success('Discrepancy resolved', `${reason} · ${evidence.length} evidence files`);
            }}
            className={primaryBtn}>
            <Check size={15} /> Resolve Discrepancy
          </button>
        )}
      </div>
    </div>
  );
}
