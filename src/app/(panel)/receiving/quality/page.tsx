'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, Check, CloudUpload, FileText, ImageIcon, X} from 'lucide-react';
import {FormModal} from '@/components/inbound/GateKit';
import {Box, BoxTabs, Chip, GridTable, PageCard, StagePills, dangerBtn, ghostBtn, primaryBtn, recvCrumbs} from '@/components/inbound/RecvKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {grnflowRepository} from '@/repositories/grnflow.repository';
import {toast} from '@/store';

type Tab = 'qc' | 'items' | 'history';
type QcCheck = {param: string; spec: string; pass: boolean; remark: string};
const MAX_NOTE = 250;

/** Figma "Receiving & QC – QC Inspection". */
export default function QualityInspectionPage() {
  const router = useRouter();
  const res = useResource(grnflowRepository.qc);
  const [tab, setTab] = useState<Tab>('qc');
  const [checks, setChecks] = useState<QcCheck[]>([]);
  const [inspector, setInspector] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<string[]>(['COA.pdf']);
  const [reject, setReject] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const d = res.data;
  useEffect(() => {
    if (!d) return;
    setChecks(d.checks);
    setInspector(d.inspectors[0]);
    setNotes(d.notes);
  }, [d]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !checks.length) return <PageSkeleton />;

  const passed = checks.filter(c => c.pass).length;
  const failed = checks.length - passed;
  const result = failed ? 'Fail' : 'Pass';
  const toggle = (i: number) => setChecks(p => p.map((c, j) => (j === i ? {...c, pass: !c.pass} : c)));
  const remark = (i: number, v: string) => setChecks(p => p.map((c, j) => (j === i ? {...c, remark: v} : c)));
  const tabs: {id: Tab; label: string}[] = [
    {id: 'qc', label: 'QC Inspection'},
    {id: 'items', label: `Received Items (${d.received.length})`},
    {id: 'history', label: 'Inspection History'},
  ];

  return (
    <div className="rise space-y-4">
      <PageCard
        crumbs={recvCrumbs('QC Inspection').map((c, i) => (i === 2 ? {label: c.label} : c))}
        title="Receiving & QC – QC Inspection"
        subtitle="Inspect received items, verify quality, and approve for GRN."
        right={
          <div className="grid grid-cols-3 gap-2">
            {[
              ['GRN Ref. (Draft)', d.grn],
              ['ASN No.', d.asn],
              ['Receipt No.', d.receipt],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-line px-3 py-2">
                <p className="text-[0.72rem] font-semibold tracking-[0.04em] text-ink-2">{k}</p>
                <p className="text-[0.9rem] font-bold">{v}</p>
              </div>
            ))}
          </div>
        }>
        <div className="mt-4 border-t border-line pt-4">
          <StagePills className="max-w-none" labels={['ASN Verified', 'Gate & Dock Docked', 'Receiving Received', 'QC Inspection · In Progress', 'GRN Pending', 'QR Pending', 'Put-away Pending']} current={3} />
        </div>
      </PageCard>

      <BoxTabs tabs={tabs} value={tab} onChange={setTab} />

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-4">
          {tab === 'qc' ? (
            <>
              <Box>
                <div className="flex items-center gap-4">
                  <span aria-hidden className="size-16 shrink-0 rounded-xl border border-line" />
                  <div>
                    <p className="text-[1.08rem] font-semibold">{d.item.name}</p>
                    <p className="text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">SKU: {d.item.sku}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
                  {[
                    ['Received Qty', d.item.received],
                    ['Inspection Qty', d.item.inspection],
                    ['Batch No.', d.item.batch],
                    ['Expiry Date', d.item.expiry],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <p className="text-[0.84rem] text-ink-2">{k}</p>
                      <p className="font-bold">{v}</p>
                    </div>
                  ))}
                  <Chip tone="amber">In Inspection</Chip>
                </div>
              </Box>
              <Box title="QC Checkpoints & Results">
                <GridTable head={['#', 'Quality Parameter', 'Specification / Standard', 'Result', 'Remarks']} min={560}>
                  {checks.map((c, i) => (
                    <tr key={c.param}>
                      <td className="px-3 py-2.5 text-ink-2">{String(i + 1).padStart(2, '0')}</td>
                      <td className="px-3 py-2.5 font-medium">{c.param}</td>
                      <td className="px-3 py-2.5">{c.spec}</td>
                      <td className="px-3 py-2.5">
                        <button onClick={() => toggle(i)} aria-label={`${c.param}: ${c.pass ? 'Pass' : 'Fail'}. Click to change`} title="Click to toggle Pass / Fail">
                          {c.pass ? <Chip tone="green" check>Pass</Chip> : <Chip tone="red"><X size={11} strokeWidth={3} /> Fail</Chip>}
                        </button>
                      </td>
                      <td className="px-3 py-1.5">
                        <input value={c.remark} onChange={e => remark(i, e.target.value)} aria-label={`Remarks for ${c.param}`} className="h-8 w-full min-w-[130px] rounded-sm border border-transparent bg-transparent px-1.5 outline-none hover:border-line focus:border-brand" />
                      </td>
                    </tr>
                  ))}
                </GridTable>
              </Box>
              <Box title="QC Notes" right={<span className="text-[0.8rem] font-semibold text-ink-2">{notes.length} / {MAX_NOTE}</span>}>
                <textarea value={notes} maxLength={MAX_NOTE} onChange={e => setNotes(e.target.value)} rows={3} aria-label="QC notes" className="w-full resize-none rounded-sm border border-line px-3 py-2.5 text-[0.88rem] outline-none focus:border-brand" />
              </Box>
            </>
          ) : tab === 'items' ? (
            <Box title="Received Items">
              <GridTable head={['Item', 'SKU', 'Quantity', 'Status']} min={520}>
                {d.received.map(r => (
                  <tr key={r.sku}>
                    <td className="px-3 py-3 font-semibold">{r.name}</td>
                    <td className="px-3 py-3">{r.sku}</td>
                    <td className="px-3 py-3">{r.qty}</td>
                    <td className="px-3 py-3">
                      <Chip tone={r.status === 'Queued' ? 'grey' : 'amber'}>{r.status}</Chip>
                    </td>
                  </tr>
                ))}
              </GridTable>
            </Box>
          ) : (
            <Box title="Inspection History">
              <GridTable head={['QC ID', 'Item', 'Result', 'Inspected', 'By']} min={560}>
                {d.history.map(h => (
                  <tr key={h.id}>
                    <td className="px-3 py-3 font-semibold">{h.id}</td>
                    <td className="px-3 py-3">{h.item}</td>
                    <td className="px-3 py-3">
                      <Chip tone={h.result === 'Pass' ? 'green' : 'red'}>{h.result}</Chip>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{h.at}</td>
                    <td className="px-3 py-3">{h.by}</td>
                  </tr>
                ))}
              </GridTable>
            </Box>
          )}
        </div>

        <aside className="space-y-4">
          <Box title="QC Summary">
            <dl className="space-y-2.5 text-[0.88rem]">
              <div className="flex justify-between">
                <dt className="text-ink-2">Total Checks</dt>
                <dd className="font-bold">{checks.length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-2">Passed</dt>
                <dd>
                  <Chip tone="green">{passed}</Chip>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-2">Failed</dt>
                <dd>
                  <Chip tone="red">{failed}</Chip>
                </dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2.5">
                <dt className="font-medium">Inspection Result</dt>
                <dd>
                  <Chip tone={failed ? 'red' : 'green'}>{result}</Chip>
                </dd>
              </div>
            </dl>
          </Box>
          <Box title="Inspector Details">
            <label htmlFor="qc-insp" className="text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">
              Inspected By
            </label>
            <select id="qc-insp" value={inspector} onChange={e => setInspector(e.target.value)} className="mt-1 h-9 w-full rounded-sm border border-line bg-surface px-2.5 text-[0.86rem] outline-none focus:border-brand">
              {d.inspectors.map(n => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <p className="mt-3 text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">Inspection Date &amp; Time</p>
            <p className="mt-1 rounded-sm border border-line bg-surface-2/60 px-2.5 py-2 text-[0.86rem]">{d.date}</p>
          </Box>
          <Box title="Evidence & Documents">
            <div className="grid grid-cols-2 gap-2">
              {[0, 1].map(i => (
                <span key={i} className="grid h-20 place-items-center rounded-xl border border-line text-ink-3">
                  <ImageIcon size={18} />
                </span>
              ))}
              {files.map(f => (
                <span key={f} title={f} className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl border border-line px-2 text-[0.72rem] font-semibold tracking-[0.04em]">
                  <FileText size={15} className="text-[#b42318]" />
                  <span className="max-w-full truncate">{f}</span>
                </span>
              ))}
              <button onClick={() => fileRef.current?.click()} className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-line text-[0.72rem] font-semibold tracking-[0.04em] text-ink-2 hover:border-brand">
                <CloudUpload size={16} className="text-[#e5480f]" /> Upload
              </button>
              <input
                ref={fileRef}
                type="file"
                hidden
                accept=".pdf,image/png,image/jpeg"
                onChange={e => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  if (f.size > 10 * 1024 * 1024) return toast.error('File too large', 'Maximum 10 MB.');
                  setFiles(p => [...p, f.name]);
                  toast.success('Evidence uploaded', f.name);
                }}
              />
            </div>
          </Box>
        </aside>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/receiving/items" className={ghostBtn}>
          <ArrowLeft size={14} /> Back to Receiving
        </Link>
        <span className="flex-1" />
        <button onClick={() => setReject(true)} className={dangerBtn}>
          <span className="h-3.5 w-1 rounded-sm bg-[#b42318]" /> Reject QC
        </button>
        <button
          onClick={() => {
            if (failed) return toast.error(`${failed} check failed`, 'Resolve the discrepancy or reject QC.');
            toast.success('QC approved', `${d.item.name} · ${passed}/${checks.length} checks passed by ${inspector}`);
            router.push('/inbound/grn');
          }}
          className={cn(primaryBtn, 'min-w-[260px]')}>
          <Check size={15} /> Approve QC &amp; Proceed to GRN <ArrowRight size={14} />
        </button>
      </div>

      <FormModal
        open={reject}
        onClose={() => setReject(false)}
        title="Reject QC"
        desc={`${d.item.name} · batch ${d.item.batch} will move to QC hold and a discrepancy is raised.`}
        primary="Reject & raise discrepancy"
        fields={[
          {label: 'Reason', value: 'Quality below specification', edit: ['Quality below specification', 'Damaged in transit', 'Expiry too short', 'Foreign material found']},
          {label: 'Remarks', value: '', edit: true, required: true},
        ]}
        onPrimary={v => {
          setReject(false);
          toast.success('QC rejected', v[0]);
          router.push('/receiving/variances');
        }}
      />
    </div>
  );
}
