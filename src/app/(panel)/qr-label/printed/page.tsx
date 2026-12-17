'use client';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {CheckCircle2, CircleX, Clock3, FileDown, Loader2, Printer, RotateCcw, ScanLine, Search} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, PickWarehouse, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {HistoryDialog} from '@/components/qr/LabelDialogs';
import {QrDialog, QrHeader, QrSelect, QrTabs, qrBtn, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {Pager} from '@/components/ui/ApiStates';
import {Badge, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {qrRepository as Q, type PrintStatus, type ReprintRequest, type ScanResult} from '@/repositories/qr.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

type Tab = 'log' | 'reprints';
const PRINT_TONE = {QUEUED: 'amber', PRINTING: 'blue', DONE: 'green', FAILED: 'red', CANCELLED: 'grey'} as const;
const REQ_TONE = {PENDING: 'amber', APPROVED: 'green', REJECTED: 'red'} as const;

/** Figma W7.06 "Printed Label Details": scan-verify printed labels, the print log and reprint requests. */
function PrintedView() {
  const expectedReceiptId = useSearchParams().get('receiptId') ?? undefined;
  const {warehouseId, period} = useDashScope();
  const can = useCan();
  const [tab, setTab] = useState<Tab>('log');
  const [tick, setTick] = useState(0);
  const range = {warehouseId, from: period.from, to: period.to};
  const kpis = useLoad(sig => Q.printLogKpis(range, {signal: sig}), [warehouseId, period.from, period.to, tick]);
  const k = kpis.data;
  const cards = [
    {label: 'Print jobs', value: k?.printJobs, icon: Printer, tone: 'bg-orange-soft text-[#d9480f]'},
    {label: 'Labels printed', value: k?.printed, icon: CheckCircle2, tone: 'bg-green-soft text-green'},
    {label: 'Verified', value: k?.verified, icon: ScanLine, tone: 'bg-blue-soft text-blue'},
    {label: 'Invalid scans', value: k?.invalid, icon: CircleX, tone: 'bg-red-soft text-red'},
    {label: 'Reprinted', value: k?.reprinted, icon: RotateCcw, tone: 'bg-[#f3e8ff] text-[#7e22ce]'},
  ];
  const csv = async () => {
    try {
      saveFile(await Q.printLogCsv(range), `print-log-${period.from}-${period.to}.csv`);
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    }
  };

  return (
    <div className="rise space-y-5">
      <QrHeader icon={Printer} title="Printed Label Details" subtitle="Scan printed labels to verify them, follow print jobs and reprint requests.">
        <button onClick={csv} className={qrBtn}>
          <FileDown size={16} /> Export CSV
        </button>
      </QrHeader>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {cards.map(c => (
          <div key={c.label} className={cn(qrCard, 'flex items-center gap-3 p-4')}>
            <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', c.tone)}>
              <c.icon size={19} />
            </span>
            <div>
              <p className="text-[1.4rem] leading-none font-semibold">{kpis.status === 'loading' ? '…' : nf(c.value)}</p>
              <p className="mt-1 text-[0.8rem] text-ink-2">{c.label}</p>
            </div>
          </div>
        ))}
      </div>
      {warehouseId && can('labels.manage') ? <ScanBox warehouseId={warehouseId} expectedReceiptId={expectedReceiptId} onScanned={() => setTick(t => t + 1)} /> : !warehouseId ? <PickWarehouse what="Scanning labels" /> : null}
      <section className={cn(qrCard, 'space-y-4 p-4')}>
        <QrTabs<Tab>
          tabs={[
            {id: 'log', label: 'Print log'},
            {id: 'reprints', label: 'Reprint requests'},
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'log' ? <PrintLog warehouseId={warehouseId} from={period.from} to={period.to} tick={tick} /> : <Reprints warehouseId={warehouseId} />}
      </section>
    </div>
  );
}

function ScanBox({warehouseId, expectedReceiptId, onScanned}: {warehouseId: string; expectedReceiptId?: string; onScanned: () => void}) {
  const [code, setCode] = useState('');
  const [last, setLast] = useState<ScanResult | null>(null);
  const [history, setHistory] = useState<string | null>(null);
  const write = useWrite();
  const scan = async () => {
    const c = code.trim();
    if (!c) return;
    const r = await write.run(key => Q.scan({warehouseId, code: c, ...(expectedReceiptId ? {expectedReceiptId} : {})}, key));
    if (!r) return;
    setLast(r);
    setCode('');
    onScanned();
    if (r.result === 'VERIFIED') toast.success('Label verified', r.code);
  };
  return (
    <section className={cn(qrCard, 'flex flex-wrap items-start gap-4 p-4')}>
      <div className="min-w-0 flex-[1_1_320px]">
        <h2 className="font-semibold">Scan to verify</h2>
        <p className="text-[0.8rem] text-ink-2">Scan or type a printed label code{expectedReceiptId ? ' (checked against this consignment)' : ''}.</p>
        <div className="mt-3 flex gap-2">
          <input value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => e.key === 'Enter' && scan()} autoFocus placeholder="Label code" aria-label="Label code" className="h-10 min-w-0 flex-1 rounded-lg border border-line px-3 font-mono outline-none focus:border-[#d9480f]" />
          <button onClick={scan} disabled={write.busy || !code.trim()} className={qrPrimary}>
            {write.busy ? <Loader2 size={15} className="animate-spin" /> : <ScanLine size={15} />} Verify
          </button>
        </div>
        {write.fieldErrors.code ? <p className="mt-1 text-[0.82rem] text-red">{write.fieldErrors.code}</p> : null}
      </div>
      {last ? (
        <div className={cn('min-w-0 flex-[1_1_280px] rounded-xl border p-3 text-[0.86rem]', last.result === 'VERIFIED' ? 'border-green/30 bg-green-soft/50' : 'border-red/30 bg-red-soft/50')}>
          <p className="flex items-center gap-2 font-semibold">
            {last.result === 'VERIFIED' ? <CheckCircle2 size={16} className="text-green" /> : <CircleX size={16} className="text-red" />}
            {last.code} · {label(last.result)}
          </p>
          {last.reason ? <p className="mt-1 text-red">{label(last.reason)}</p> : null}
          {last.label ? (
            <p className="mt-1 text-ink-2">
              {last.label.name ?? '—'} · {label(last.label.level)} · batch {last.label.batchNo ?? '—'}
            </p>
          ) : null}
          <button onClick={() => setHistory(last.code)} className="mt-2 text-[0.82rem] font-semibold text-[#d9480f] hover:underline">
            View history
          </button>
        </div>
      ) : null}
      {history ? <HistoryDialog code={history} onClose={() => setHistory(null)} /> : null}
    </section>
  );
}

function PrintLog({warehouseId, from, to, tick}: {warehouseId?: string; from: string; to: string; tick: number}) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [status, setStatus] = useState<PrintStatus | ''>('');
  const [reprints, setReprints] = useState(false);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().length >= 2 ? q.trim() : ''), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [warehouseId, from, to, status, reprints, query]);
  const res = useLoad(sig => Q.printLog({warehouseId, from, to, ...(status ? {status} : {}), ...(reprints ? {reprints} : {}), ...(query ? {q: query} : {})}, page, limit, {signal: sig}), [warehouseId, from, to, status, reprints, query, page, limit, tick]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2.5">
        <label className="flex h-10 min-w-0 flex-[1_1_240px] items-center gap-2 rounded-lg border border-line px-3 focus-within:border-[#d9480f]">
          <Search size={16} className="text-ink-3" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search print job, CN or GRN..." aria-label="Search print log" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
        </label>
        <QrSelect label="Status" value={status} onChange={v => setStatus(v as PrintStatus | '')} options={[{value: '', label: 'All status'}, ...(['QUEUED', 'PRINTING', 'DONE', 'FAILED', 'CANCELLED'] as const).map(s => ({value: s, label: label(s)}))]} className="flex-[1_1_150px]" />
        <label className="flex items-center gap-2 text-[0.86rem]">
          <input type="checkbox" checked={reprints} onChange={e => setReprints(e.target.checked)} className="size-4 accent-[#d9480f]" /> Reprints only
        </label>
      </div>
      <Block s={res} h="h-60">
        {d => (
          <>
            <div className="thin-scroll overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[860px] text-left text-[0.88rem]">
                <thead className="bg-surface-2 font-semibold">
                  <tr>
                    {['Print job', 'GRN', 'Format', 'Labels', 'Progress', 'Copies', 'Status', 'Created'].map(h => (
                      <th key={h} className="px-3 py-3">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.items.map(p => (
                    <tr key={p.id}>
                      <td className="px-3 py-3 font-mono text-[0.84rem]">
                        {p.printNo}
                        {p.reprintOf ? <span className="block text-[0.74rem] text-ink-3">reprint · {p.reason ?? '—'}</span> : null}
                      </td>
                      <td className="px-3 py-3 font-mono text-[0.82rem]">{p.grnNo ?? '—'}</td>
                      <td className="px-3 py-3">{p.format}</td>
                      <td className="px-3 py-3">{nf(p.total)}</td>
                      <td className="px-3 py-3">
                        {p.progressLabel}
                        {p.error ? <span className="block text-[0.76rem] text-red">{p.error}</span> : null}
                      </td>
                      <td className="px-3 py-3">{nf(p.copies ?? null)}</td>
                      <td className="px-3 py-3">
                        <Badge tone={PRINT_TONE[p.status]}>{label(p.status)}</Badge>
                      </td>
                      <td className="px-3 py-3 text-[0.82rem]">{timeText(p.createdAt)}</td>
                    </tr>
                  ))}
                  {!d.items.length ? (
                    <tr>
                      <td colSpan={8} className="px-3 py-10 text-center text-ink-3">
                        No print jobs in this period.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
          </>
        )}
      </Block>
    </div>
  );
}

function Reprints({warehouseId}: {warehouseId?: string}) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [status, setStatus] = useState<ReprintRequest['status'] | ''>('');
  const [open, setOpen] = useState<ReprintRequest | null>(null);
  useEffect(() => setPage(1), [warehouseId, status]);
  const res = useLoad(sig => Q.reprintRequests({warehouseId, ...(status ? {status} : {}), page, limit}, {signal: sig}), [warehouseId, status, page, limit]);
  return (
    <div className="space-y-3">
      <QrSelect label="Request status" value={status} onChange={v => setStatus(v as ReprintRequest['status'] | '')} options={[{value: '', label: 'All requests'}, {value: 'PENDING', label: 'Pending approval'}, {value: 'APPROVED', label: 'Approved'}, {value: 'REJECTED', label: 'Rejected'}]} className="w-56" />
      <Block s={res} h="h-60">
        {d => (
          <>
            <div className="thin-scroll overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[760px] text-left text-[0.88rem]">
                <thead className="bg-surface-2 font-semibold">
                  <tr>
                    {['Requested', 'Labels', 'Copies', 'Reason', 'By', 'Status', 'Decision'].map(h => (
                      <th key={h} className="px-3 py-3">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.items.map(r => (
                    <tr key={r.id} onClick={() => setOpen(r)} className="cursor-pointer hover:bg-surface-2">
                      <td className="px-3 py-3 text-[0.84rem]">{timeText(r.requestedAt)}</td>
                      <td className="px-3 py-3">{nf(r.labels)}</td>
                      <td className="px-3 py-3">{nf(r.copies)}</td>
                      <td className="max-w-[220px] truncate px-3 py-3">{r.reason}</td>
                      <td className="px-3 py-3">{r.requestedBy.name ?? '—'}</td>
                      <td className="px-3 py-3">
                        <Badge tone={REQ_TONE[r.status]}>{r.status === 'PENDING' ? 'Pending approval' : label(r.status)}</Badge>
                      </td>
                      <td className="px-3 py-3 text-[0.82rem]">{r.decidedAt ? `${r.decidedBy?.name ?? '—'} · ${timeText(r.decidedAt)}` : '—'}</td>
                    </tr>
                  ))}
                  {!d.items.length ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-10 text-center text-ink-3">
                        No reprint requests.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
          </>
        )}
      </Block>
      {open ? (
        <QrDialog open onClose={() => setOpen(null)} icon={Clock3} tone={open.status === 'REJECTED' ? 'red' : open.status === 'APPROVED' ? 'green' : 'orange'} title={`Reprint request · ${label(open.status)}`} actions={<button onClick={() => setOpen(null)} className={qrBtn}>Close</button>}>
          <p>
            {nf(open.labels)} label(s) × {nf(open.copies)} · {open.reason}
          </p>
          <p className="mt-2 font-mono text-[0.78rem] break-all">{open.codes.slice(0, 20).join(', ')}{open.codes.length > 20 ? ` +${open.codes.length - 20} more` : ''}</p>
          {open.decisionNote ? <p className="mt-2">Note: {open.decisionNote}</p> : null}
          {open.status === 'PENDING' ? <p className="mt-2 text-ink-3">An approver decides this request; the labels print after approval.</p> : null}
        </QrDialog>
      ) : null}
    </div>
  );
}

export default function PrintedLabelsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PrintedView />
    </Suspense>
  );
}
