'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {Boxes, Printer, QrCode, ScanQrCode, Search} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, PickWarehouse, nf, useDashScope} from '@/components/dashboard/useDash';
import {QrHeader, QrSelect, QrTabs, qrBtn, qrCard} from '@/components/qr/QrParts';
import {ComingSoon, Pager} from '@/components/ui/ApiStates';
import {Badge} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {LEVELS, qrRepository as Q, type Level, type QueueFilter, type QueueRow, type QueueStatus} from '@/repositories/qr.repository';
import {toast} from '@/store';

const TABS: {id: QueueStatus; label: string}[] = [
  {id: 'PENDING', label: 'Pending'},
  {id: 'IN_PROGRESS', label: 'In Progress'},
  {id: 'COMPLETED', label: 'Completed'},
];
const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});

/** Figma W7.01 "QR Label Queue" on GET labels/queue (C17): one row per received consignment. */
export default function QrQueuePage() {
  const {warehouseId, period} = useDashScope();
  const [tab, setTab] = useState<QueueStatus>('PENDING');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<Level | ''>('');
  const [rows, setRows] = useState<QueueRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().length >= 2 ? q.trim() : ''), 300);
    return () => clearTimeout(t);
  }, [q]);

  const filter: QueueFilter = {warehouseId, status: tab, ...(query ? {q: query} : {}), ...(level ? {level} : {}), ...(tab === 'COMPLETED' ? {from: period.from, to: period.to} : {})};
  const kpis = useLoad(sig => Q.queueKpis(warehouseId, {signal: sig}), [warehouseId]);
  const list = useLoad(
    async sig => {
      const p = await Q.queue(filter, undefined, {signal: sig});
      setRows(p.items);
      setCursor(p.meta.nextCursor ?? null);
      return p;
    },
    [warehouseId, tab, query, level, period.from, period.to],
  );
  const loadMore = async () => {
    if (!cursor) return;
    setMore(true);
    try {
      const p = await Q.queue(filter, cursor);
      setRows(r => [...r, ...p.items]);
      setCursor(p.meta.nextCursor ?? null);
    } catch (e) {
      toast.error('Could not load more', errorMessage(e));
    } finally {
      setMore(false);
    }
  };

  const cards = [
    {label: 'Pending Consignments', value: kpis.data?.pendingConsignments, icon: Boxes, tone: 'bg-orange-soft text-[#d9480f]'},
    {label: 'Labels Generated Today', value: kpis.data?.labelsGenerated, icon: QrCode, tone: 'bg-green-soft text-green'},
    {label: 'Ready to Print', value: kpis.data?.readyToPrint, icon: Printer, tone: 'bg-blue-soft text-blue'},
    {label: 'Units Waiting', value: kpis.data?.totalUnits, icon: ScanQrCode, tone: 'bg-[#f3e8ff] text-[#7e22ce]'},
  ];

  return (
    <div className="rise space-y-5">
      <QrHeader icon={QrCode} title="QR Label Queue" subtitle="Received consignments awaiting QR labels. Start with the hierarchy, then generate and print.">
        <span className={cn(qrBtn, 'cursor-default gap-2')} title="Consignments enter the queue when receiving is confirmed">
          Import CN <ComingSoon />
        </span>
      </QrHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(k => (
          <div key={k.label} className={cn(qrCard, 'flex items-center gap-4 p-4 sm:p-5')}>
            <span className={cn('grid size-12 shrink-0 place-items-center rounded-xl', k.tone)}>
              <k.icon size={22} />
            </span>
            <div className="min-w-0">
              <p className="text-[clamp(1.5rem,2.6vw,2rem)] leading-none font-semibold tracking-tight">{kpis.status === 'loading' ? '…' : nf(k.value)}</p>
              <p className="mt-1 text-[0.86rem] text-ink-2">{k.label}</p>
            </div>
          </div>
        ))}
      </div>

      <section className={cn(qrCard, 'space-y-4 p-4')}>
        <QrTabs tabs={TABS.map(t => ({...t, ...(t.id === 'PENDING' && kpis.data ? {count: kpis.data.pendingConsignments} : {})}))} value={tab} onChange={setTab} />
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
          <label className="flex h-10 items-center gap-2 rounded-lg border border-line px-3 focus-within:border-[#d9480f]">
            <Search size={16} className="shrink-0 text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by CN or PO number..." aria-label="Search consignments" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
          </label>
          <QrSelect label="Label level" value={level} onChange={v => setLevel(v as Level | '')} options={[{value: '', label: 'All levels'}, ...LEVELS.map(l => ({value: l, label: l.charAt(0) + l.slice(1).toLowerCase()}))]} />
        </div>
        {tab === 'COMPLETED' ? <p className="text-[0.82rem] text-ink-3">Completed consignments use the date range in the header (at most 92 days).</p> : null}

        <Block s={list} h="h-60">
          {() => (
            <div className="overflow-hidden rounded-xl border border-line">
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-[0.88rem]">
                  <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                    <tr>
                      <th className="px-4 py-3.5">Consignment (CN)</th>
                      <th className="px-3 py-3.5">PO No.</th>
                      <th className="px-3 py-3.5">Vendor</th>
                      <th className="px-3 py-3.5">Products</th>
                      <th className="px-3 py-3.5">Batch</th>
                      <th className="px-3 py-3.5">Total Qty</th>
                      <th className="px-3 py-3.5">Label Status</th>
                      <th className="px-3 py-3.5">QR Labels</th>
                      <th className="px-3 py-3.5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map(c => {
                      const first = c.lines[0];
                      return (
                        <tr key={c.receiptId} className="hover:bg-surface-2">
                          <td className="px-4 py-4">
                            <span className="block font-mono font-medium text-[#0f6b4f] dark:text-green">{c.cnNo}</span>
                            <span className="text-[0.78rem] text-ink-2">
                              {dmy(c.createdAt)} · {c.productCount} product{c.productCount === 1 ? '' : 's'}
                            </span>
                          </td>
                          <td className="px-3 py-4 font-mono">{c.poNo ?? '—'}</td>
                          <td className="max-w-[140px] px-3 py-4">{c.vendor?.name ?? '—'}</td>
                          <td className="max-w-[160px] px-3 py-4">
                            {first?.name ?? '—'}
                            {c.lines.length > 1 ? <span className="block text-[0.74rem] text-ink-2">+{c.lines.length - 1} more</span> : null}
                          </td>
                          <td className="px-3 py-4 font-mono text-[0.84rem]">{first?.batchNo ?? '—'}</td>
                          <td className="px-3 py-4">
                            {nf(c.totalQty)} {first?.uom ?? ''}
                          </td>
                          <td className="px-3 py-4">
                            <Badge tone={c.labelStatus === 'PENDING' ? 'amber' : c.labelStatus === 'IN_PROGRESS' ? 'blue' : c.labelStatus === 'VOID' ? 'grey' : 'green'}>{c.labelStatus.replace('_', ' ').toLowerCase().replace(/^\w/, x => x.toUpperCase())}</Badge>
                          </td>
                          <td className="px-3 py-4 font-semibold">{nf(c.labelsCount)}</td>
                          <td className="px-3 py-4">
                            {c.labelStatus === 'PENDING' ? (
                              <Link href={`/qr-label/hierarchy?receiptId=${c.receiptId}`} className="inline-flex h-8 items-center rounded-md border border-red px-3 text-[0.82rem] font-medium whitespace-nowrap text-red hover:bg-red-soft">
                                Generate QR
                              </Link>
                            ) : (
                              <Link href={`/qr-label/labels?receiptId=${c.receiptId}`} className="inline-flex h-8 items-center rounded-md border border-line-strong px-3 text-[0.82rem] font-medium whitespace-nowrap hover:border-[#d9480f]">
                                View / Print
                              </Link>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {!rows.length ? (
                      <tr>
                        <td colSpan={9} className="px-4 py-10 text-center text-ink-3">
                          {query || level ? 'Nothing matches these filters.' : `No ${TABS.find(t => t.id === tab)!.label.toLowerCase()} consignments.`}
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Block>
        <Pager meta={{nextCursor: cursor, limit: 20}} page={1} limit={20} onLoadMore={loadMore} loading={more} />
      </section>
      {!warehouseId ? <PickWarehouse what="Generating and printing labels" /> : null}
    </div>
  );
}
