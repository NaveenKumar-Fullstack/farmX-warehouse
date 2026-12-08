'use client';
import Link from 'next/link';
import {useEffect, useMemo, useState} from 'react';
import {ArrowLeft, Eye, Filter, Printer, ScanQrCode, Search} from 'lucide-react';
import {BoxPager} from '@/components/inbound/InboundParts';
import {QrDoneArt, QrPrinterArt} from '@/components/illustrations/scenes';
import {useClickAway} from '@/components/ui/Dropdown';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {inboundRepository} from '@/repositories/inbound.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';

type Tab = 'pending' | 'generated' | 'printed';
type Row = {sku: string; name: string; qty: number; cn: string; at?: string};
const PAGE = 5;

/** Figma "QR Label Queue": pending / generated / printed labels. */
export default function QrLabelPage() {
  const queue = useResource(warehouseRepository.receiving.qrQueue);
  const history = useResource(inboundRepository.qrHistory);
  const [tab, setTab] = useState<Tab>('pending');
  const [q, setQ] = useState('');
  const [cns, setCns] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const ref = useClickAway<HTMLDivElement>(open, () => setOpen(false));
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab') as Tab | null;
    if (t && ['pending', 'generated', 'printed'].includes(t)) setTab(t);
  }, []);
  useEffect(() => setPage(1), [tab, q, cns]);

  const lists = useMemo(() => {
    const pending: Row[] = (queue.data?.items ?? []).filter(i => !i.generated).map(i => ({sku: i.sku, name: i.name, qty: i.qty, cn: queue.data!.cn}));
    const h = history.data ?? [];
    const gen: Row[] = h.filter(x => !x.printed).map(x => ({sku: x.sku, name: x.name, qty: x.labels, cn: x.cn, at: x.at}));
    const printed: Row[] = h.filter(x => x.printed).map(x => ({sku: x.sku, name: x.name, qty: x.labels, cn: x.cn, at: x.at}));
    return {pending, generated: gen, printed};
  }, [queue.data, history.data]);
  const allCns = useMemo(() => [...new Set(Object.values(lists).flatMap(l => l.map(r => r.cn)))], [lists]);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return lists[tab].filter(r => (!cns.length || cns.includes(r.cn)) && (!n || `${r.sku} ${r.name} ${r.cn}`.toLowerCase().includes(n)));
  }, [lists, tab, q, cns]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);

  const err = queue.status === 'error' ? queue : history.status === 'error' ? history : null;
  if (err) return <ErrorState error={err.error} onRetry={() => (queue.retry(), history.retry())} />;
  if (!queue.data || !history.data) return <PageSkeleton />;

  const tabs: {id: Tab; label: string}[] = [
    {id: 'pending', label: 'Pending Labels'},
    {id: 'generated', label: 'Generated'},
    {id: 'printed', label: 'Printed'},
  ];

  return (
    <div className="rise space-y-6">
      <Link href="/receiving?tab=variances" className="inline-flex items-center gap-2 text-[0.92rem] font-medium text-ink-2 hover:text-brand">
        <ArrowLeft size={17} /> Back to Variances
      </Link>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="flex-1 text-[clamp(1.5rem,2.6vw,1.75rem)] font-semibold tracking-tight">QR Label Queue</h1>
        <div role="tablist" className="flex gap-1 rounded-xl border border-line bg-surface p-1 shadow-card">
          {tabs.map(t => {
            const on = t.id === tab;
            return (
              <button key={t.id} role="tab" aria-selected={on} onClick={() => setTab(t.id)} className={cn('inline-flex h-9 items-center gap-2 rounded-lg px-3 text-[0.86rem] font-medium transition', on ? 'brand-gradient text-white' : 'text-ink-2 hover:bg-muted')}>
                {t.label}
                {on ? <span className="grid size-5 place-items-center rounded-full bg-white text-[0.72rem] font-bold text-brand">{lists[t.id].length}</span> : <span>({lists[t.id].length})</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex h-10 min-w-0 flex-[1_1_280px] items-center gap-2.5 rounded-lg border border-line bg-surface px-3.5 shadow-card sm:max-w-[512px]">
          <Search size={17} className="text-ink-3" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by CN, SKU or Product..." aria-label="Search labels" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none placeholder:text-ink-3" />
        </label>
        <span className="flex-1" />
        <div ref={ref} className="relative">
          <button onClick={() => setOpen(o => !o)} aria-expanded={open} className={cn('inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-[0.9rem] font-semibold shadow-card', cns.length > 0 && 'text-brand')}>
            <Filter size={15} /> Filters {cns.length ? `(${cns.length})` : ''}
          </button>
          {open ? (
            <div className="rise absolute right-0 z-30 mt-2 w-60 rounded-2xl border border-line bg-surface p-2 shadow-pop">
              <p className="px-2 pt-1 pb-2 text-[0.74rem] font-semibold tracking-wider text-ink-3 uppercase">Consignment</p>
              {allCns.map(c => (
                <label key={c} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[0.86rem] hover:bg-muted">
                  <input type="checkbox" checked={cns.includes(c)} onChange={() => setCns(x => (x.includes(c) ? x.filter(y => y !== c) : [...x, c]))} className="size-4 accent-[var(--brand)]" />
                  {c}
                </label>
              ))}
              <button onClick={() => setCns([])} disabled={!cns.length} className="mt-1 w-full rounded-lg px-2 py-1.5 text-left text-[0.82rem] font-semibold text-brand disabled:text-ink-3">
                Clear filter
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        {shown.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[0.9rem]">
              <thead className="border-b border-line text-[0.86rem] font-semibold text-ink-2">
                <tr>
                  <th className="w-20 px-5 py-3.5 text-center">#</th>
                  <th className="px-5 py-3.5">SKU / Product</th>
                  {tab !== 'pending' ? <th className="px-5 py-3.5">Consignment</th> : null}
                  <th className="px-5 py-3.5 text-center">{tab === 'pending' ? 'Qty to Label' : 'Labels'}</th>
                  <th className="px-5 py-3.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((r, k) => (
                  <tr key={r.sku + r.cn + k}>
                    <td className="px-5 py-4 text-center text-ink-2">{(page - 1) * PAGE + k + 1}</td>
                    <td className="px-5 py-4">
                      <span className="block font-semibold">{r.sku}</span>
                      <span className="text-[0.82rem] text-ink-2">({r.name})</span>
                    </td>
                    {tab !== 'pending' ? (
                      <td className="px-5 py-4 text-[0.86rem]">
                        {r.cn}
                        <span className="block text-[0.78rem] text-ink-3">{r.at}</span>
                      </td>
                    ) : null}
                    <td className="px-5 py-4 text-center font-semibold">{fmt(r.qty)}</td>
                    <td className="px-5 py-4 text-center">
                      <Link
                        href={tab === 'pending' ? `/qr-label/generate?sku=${encodeURIComponent(r.sku)}` : '/qr-label/print'}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-sky px-3 text-[0.86rem] font-semibold text-[#0e7490] transition hover:bg-sky-soft dark:text-sky">
                        {tab === 'pending' ? <ScanQrCode size={16} /> : <Printer size={16} />} {tab === 'pending' ? 'Generate QR' : tab === 'generated' ? 'Print' : 'Reprint'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          tab === 'pending' && !q && !cns.length ? (
            <div className="flex flex-col items-center px-5 py-12 text-center">
              <QrDoneArt className="h-44 w-auto max-w-full" />
              <h2 className="mt-4 text-[clamp(1.4rem,2.6vw,1.9rem)] font-semibold tracking-tight">All QR Labels are Completed!</h2>
              <p className="mt-2 max-w-sm text-[1rem] text-ink-2">There are no consignments pending for QR label generation.</p>
              <button onClick={() => setTab('generated')} className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg border border-blue px-7 font-semibold text-blue transition hover:bg-blue-soft">
                <Eye size={17} /> View Generated Labels
              </button>
            </div>
          ) : (
            <EmptyState title="Nothing matches" body="Clear the search or filter." />
          )
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface px-5 py-4 shadow-card">
        <p className="text-[0.88rem] text-ink-2">
          Showing <b className="text-ink">{rows.length ? `${(page - 1) * PAGE + 1}–${Math.min(page * PAGE, rows.length)}` : 0}</b> of <b className="text-ink">{rows.length}</b>
        </p>
        <BoxPager page={page} pages={pages} onPage={setPage} />
      </div>

      {tab === 'pending' && queue.data && lists.pending.length ? (
        <section className="flex flex-col items-center rounded-2xl border border-line bg-surface px-5 py-8 text-center shadow-card">
          <QrPrinterArt className="h-36 w-auto max-w-full" />
          <h2 className="mt-4 text-[1.35rem] font-semibold tracking-tight">Generate QR Labels</h2>
          <p className="mt-1 max-w-md text-[0.92rem] text-ink-2">Create QR labels for each received item so stock can be tracked from put-away to dispatch.</p>
          <Link href="/qr-label/generate" className="mt-4 inline-flex rounded-full bg-green-soft px-4 py-1.5 text-[0.86rem] font-semibold text-green hover:opacity-90">
            Consignment No.: {queue.data.cn}
          </Link>
        </section>
      ) : null}
    </div>
  );
}
