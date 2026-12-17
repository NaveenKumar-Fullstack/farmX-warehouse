'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {CheckSquare, History, Printer, QrCode, RotateCcw, Search, Square} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {HistoryDialog, ReprintDialog} from '@/components/qr/LabelDialogs';
import {QrHeader, QrImg, QrSelect, QrTabs, qrBtn, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {Pager} from '@/components/ui/ApiStates';
import {Badge, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {LEVELS, qrRepository as Q, type LabelFilter, type LabelRow, type LabelsMeta, type Level} from '@/repositories/qr.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

/** Figma W7.05 "Generated Labels": with ?receiptId (or ?jobId) the labels themselves; without, the label-job history (N08). */
function LabelsView() {
  const sp = useSearchParams();
  const receiptId = sp.get('receiptId') ?? undefined;
  const jobId = sp.get('jobId') ?? undefined;
  return (
    <div className="rise space-y-5">
      <QrHeader icon={QrCode} title="Generated Labels" subtitle="Generated QR labels with product mapping, print and scan status." />
      {receiptId || jobId ? <LabelList receiptId={receiptId} jobId={jobId} /> : <JobHistory />}
    </div>
  );
}

function JobHistory() {
  const {warehouseId, period} = useDashScope();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().length >= 2 ? q.trim() : ''), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [warehouseId, query, period.from, period.to]);
  const res = useLoad(sig => Q.jobs({warehouseId, ...(query ? {q: query} : {}), from: period.from, to: period.to, page, limit}, {signal: sig}), [warehouseId, query, period.from, period.to, page, limit]);
  return (
    <Block s={res} h="h-80">
      {d => (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(
              [
                ['Label batches', d.kpis.batches],
                ['Labels generated', d.kpis.labelsGenerated],
                ['Scan-validated', d.kpis.validated],
                ['Reprints', d.kpis.reprints],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className={cn(qrCard, 'p-4')}>
                <p className="text-[1.6rem] leading-none font-semibold">{nf(v)}</p>
                <p className="mt-1 text-[0.84rem] text-ink-2">{k}</p>
              </div>
            ))}
          </div>
          <section className={cn(qrCard, 'space-y-3 p-4')}>
            <label className="flex h-10 max-w-md items-center gap-2 rounded-lg border border-line px-3 focus-within:border-[#d9480f]">
              <Search size={16} className="text-ink-3" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search job, CN, GRN or SKU..." aria-label="Search label jobs" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
            </label>
            <div className="thin-scroll overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[900px] text-left text-[0.88rem]">
                <thead className="bg-surface-2 font-semibold">
                  <tr>
                    {['Job', 'CN / GRN', 'Product', 'Batch', 'Labels', 'Printed', 'Verified', 'Reprints', 'Status', 'Generated'].map(h => (
                      <th key={h} className="px-3 py-3">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.items.map(j => (
                    <tr key={j.id} className="hover:bg-surface-2">
                      <td className="px-3 py-3">
                        <Link href={`/qr-label/labels?jobId=${j.id}`} className="font-mono font-medium text-[#0f6b4f] hover:underline dark:text-green">
                          {j.jobNo}
                        </Link>
                      </td>
                      <td className="px-3 py-3 font-mono text-[0.82rem]">
                        <Link href={`/qr-label/labels?receiptId=${j.receiptId}`} className="hover:underline">
                          {j.cnNo ?? '—'}
                        </Link>
                        <span className="block text-ink-3">{j.grnNo ?? '—'}</span>
                      </td>
                      <td className="px-3 py-3">
                        {j.product.name ?? '—'}
                        <span className="block font-mono text-[0.76rem] text-ink-2">{j.product.sku ?? ''}</span>
                      </td>
                      <td className="px-3 py-3 font-mono text-[0.82rem]">{j.batchNo ?? '—'}</td>
                      <td className="px-3 py-3">{nf(j.labels)}</td>
                      <td className="px-3 py-3">{nf(j.printed)}</td>
                      <td className="px-3 py-3">{nf(j.verified)}</td>
                      <td className="px-3 py-3">{nf(j.reprints)}</td>
                      <td className="px-3 py-3">
                        <Badge tone={j.status === 'GENERATED' ? 'green' : j.status === 'FAILED' ? 'red' : j.status === 'CANCELLED' ? 'grey' : 'blue'}>{label(j.status)}</Badge>
                      </td>
                      <td className="px-3 py-3 text-[0.82rem]">{timeText(j.generatedAt ?? j.createdAt)}</td>
                    </tr>
                  ))}
                  {!d.items.length ? (
                    <tr>
                      <td colSpan={10} className="px-3 py-10 text-center text-ink-3">
                        No label jobs in this period.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <Pager meta={{total: d.total, page: d.page, limit: d.limit}} page={page} limit={limit} onPage={setPage} onLimit={setLimit} />
          </section>
        </div>
      )}
    </Block>
  );
}

type Tab = 'ALL' | Level;
function LabelList({receiptId, jobId}: {receiptId?: string; jobId?: string}) {
  const can = useCan();
  const [tab, setTab] = useState<Tab>('ALL');
  const [printStatus, setPrintStatus] = useState<NonNullable<LabelFilter['printStatus']> | ''>('');
  const [scanStatus, setScanStatus] = useState<NonNullable<LabelFilter['scanStatus']> | ''>('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<LabelRow[]>([]);
  const [meta, setMeta] = useState<LabelsMeta>({});
  const [more, setMore] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [history, setHistory] = useState<string | null>(null);
  const [reprint, setReprint] = useState<string[] | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().length >= 2 ? q.trim() : ''), 300);
    return () => clearTimeout(t);
  }, [q]);
  const filter: LabelFilter & {facets: boolean} = {...(jobId ? {jobId} : {receiptId}), ...(tab !== 'ALL' ? {level: tab} : {}), ...(printStatus ? {printStatus} : {}), ...(scanStatus ? {scanStatus} : {}), ...(query ? {q: query} : {}), facets: true};
  const res = useLoad(
    async sig => {
      const p = await Q.labels(filter, undefined, {signal: sig});
      setRows(p.items);
      setMeta(p.meta);
      setChecked([]);
      return p;
    },
    [receiptId, jobId, tab, printStatus, scanStatus, query],
  );
  const loadMore = async () => {
    if (!meta.nextCursor) return;
    setMore(true);
    try {
      const p = await Q.labels(filter, meta.nextCursor);
      setRows(r => [...r, ...p.items]);
      setMeta(m => ({...p.meta, facets: m.facets}));
    } catch (e) {
      toast.error('Could not load more', errorMessage(e));
    } finally {
      setMore(false);
    }
  };
  const facet = meta.facets?.level ?? {};
  const allOn = rows.length > 0 && rows.every(r => checked.includes(r.code));

  return (
    <section className={cn(qrCard, 'space-y-4 p-4')}>
      <div className="flex flex-wrap items-center gap-3">
        <QrTabs<Tab> tabs={[{id: 'ALL', label: 'All Labels', ...(meta.total !== undefined && tab === 'ALL' ? {count: meta.total} : {})}, ...LEVELS.map(l => ({id: l as Tab, label: label(l), ...(facet[l] !== undefined ? {count: facet[l]} : {})}))]} value={tab} onChange={setTab} />
        <span className="flex-1" />
        {receiptId ? (
          <Link href={`/qr-label/print?receiptId=${receiptId}`} className={qrPrimary}>
            <Printer size={15} /> Print
          </Link>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2.5">
        <label className="flex h-10 min-w-0 flex-[1_1_240px] items-center gap-2 rounded-lg border border-line px-3 focus-within:border-[#d9480f]">
          <Search size={16} className="text-ink-3" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search label code or SKU..." aria-label="Search labels" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
        </label>
        <QrSelect label="Print status" value={printStatus} onChange={v => setPrintStatus(v as NonNullable<LabelFilter['printStatus']> | '')} options={[{value: '', label: 'All print status'}, {value: 'PRINTED', label: 'Printed'}, {value: 'NOT_PRINTED', label: 'Not printed'}]} className="flex-[1_1_160px]" />
        <QrSelect label="Scan status" value={scanStatus} onChange={v => setScanStatus(v as NonNullable<LabelFilter['scanStatus']> | '')} options={[{value: '', label: 'All scan status'}, {value: 'VERIFIED', label: 'Verified'}, {value: 'INVALID', label: 'Invalid'}, {value: 'NOT_SCANNED', label: 'Not scanned'}]} className="flex-[1_1_160px]" />
      </div>
      <Block s={res} h="h-72">
        {() => (
          <div className="thin-scroll overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[1000px] text-left text-[0.88rem]">
              <thead className="bg-surface-2 font-semibold">
                <tr>
                  <th className="w-12 px-4 py-3">
                    <button onClick={() => setChecked(allOn ? [] : rows.map(r => r.code))} aria-label="Select all shown">
                      {allOn ? <CheckSquare size={18} className="text-[#d9480f]" /> : <Square size={18} className="text-ink-3" />}
                    </button>
                  </th>
                  {['QR Code', 'Label ID', 'Product / SKU', 'Batch', 'Expiry', 'Level', 'Qty per Label', 'Print', 'Scan', ''].map(h => (
                    <th key={h} className="px-3 py-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(r => {
                  const on = checked.includes(r.code);
                  return (
                    <tr key={r.code} className={on ? 'bg-orange-soft/40' : 'hover:bg-surface-2'}>
                      <td className="px-4 py-3">
                        <button onClick={() => setChecked(c => (on ? c.filter(x => x !== r.code) : [...c, r.code]))} aria-label={`Select ${r.code}`} aria-pressed={on}>
                          {on ? <CheckSquare size={18} className="text-[#d9480f]" /> : <Square size={18} className="text-ink-3" />}
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        <QrImg value={r.code} className="size-10" />
                      </td>
                      <td className="px-3 py-3 font-mono text-[0.82rem]">
                        {r.code}
                        {r.parentCode ? <span className="block text-ink-3">in {r.parentCode}</span> : null}
                      </td>
                      <td className="px-3 py-3">
                        {r.name ?? '—'}
                        <span className="block font-mono text-[0.76rem] text-ink-2">{r.sku ?? ''}</span>
                      </td>
                      <td className="px-3 py-3 font-mono text-[0.82rem]">{r.batchNo ?? '—'}</td>
                      <td className="px-3 py-3 text-[0.84rem]">{r.expiryDate ?? '—'}</td>
                      <td className="px-3 py-3">{label(r.level)}</td>
                      <td className="px-3 py-3">
                        {nf(r.qtyPerLabel)} {r.uom ?? ''}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={r.printStatus === 'PRINTED' ? 'green' : 'amber'}>{r.printStatus === 'PRINTED' ? `Printed${r.printCount > 1 ? ` ×${r.printCount}` : ''}` : 'Not printed'}</Badge>
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={r.scanStatus === 'VERIFIED' ? 'green' : r.scanStatus === 'INVALID' ? 'red' : 'grey'}>{label(r.scanStatus ?? 'NOT_SCANNED')}</Badge>
                        {r.status !== 'ACTIVE' ? <span className="ml-1 text-[0.76rem] text-ink-3">{label(r.status)}</span> : null}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <button onClick={() => setHistory(r.code)} aria-label={`History of ${r.code}`} className="grid size-8 place-items-center rounded-md hover:bg-muted">
                          <History size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {!rows.length ? (
                  <tr>
                    <td colSpan={11} className="px-3 py-10 text-center text-ink-3">
                      No labels match.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </Block>
      <Pager meta={meta} page={1} limit={50} onLoadMore={loadMore} loading={more} rowsShown={rows.length} />
      {checked.length ? (
        <div className="rise flex flex-wrap items-center gap-3 rounded-xl border border-line px-4 py-3 text-[0.9rem]">
          <b>{checked.length} selected</b>
          <span className="flex-1" />
          <button onClick={() => setChecked([])} className={qrBtn}>
            Clear
          </button>
          {can('labels.manage') ? (
            <button onClick={() => setReprint(checked)} className={qrPrimary}>
              <RotateCcw size={15} /> Request reprint
            </button>
          ) : null}
        </div>
      ) : null}
      {history ? <HistoryDialog code={history} onClose={() => setHistory(null)} /> : null}
      {reprint ? <ReprintDialog codes={reprint} onClose={() => setReprint(null)} onDone={() => (setReprint(null), setChecked([]))} /> : null}
    </section>
  );
}

export default function GeneratedLabelsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LabelsView />
    </Suspense>
  );
}
