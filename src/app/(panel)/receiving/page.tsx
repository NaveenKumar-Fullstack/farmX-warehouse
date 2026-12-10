'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useState} from 'react';
import Link from 'next/link';
import {ArrowRight, ChevronLeft, ChevronRight, Download, Eye, Radio, Search, SlidersHorizontal, Trash2, Truck} from 'lucide-react';
import {FormModal} from '@/components/inbound/GateKit';
import {ConfirmDialog} from '@/components/gate/GateDialogs';
import {IconBtn} from '@/components/gate/GateParts';
import {ReceivingWizard} from '@/components/receiving/ReceivingWizard';
import {NextSteps, ReceiptConfirmed, RecvEmpty, RecvStatusChip, RecvTabs, type RecvTab, VarianceChip} from '@/components/receiving/RecvParts';
import {PageHead} from '@/components/ui/PageHead';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import type {ConfirmResult} from '@/repositories/receiving.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {Receipt, Variance} from '@/types';

const PAGE = 4;
const total = (r: Receipt, k: 'expected' | 'received') => r.items.reduce((t, i) => t + i[k], 0);

function ReceivingView() {
  const router = useRouter();
  const params = useSearchParams();
  const res = useResource(warehouseRepository.receiving.queue);
  const [tab, setTab] = useState<RecvTab>((params.get('tab') as RecvTab) || 'pending');
  const [q, setQ] = useState('');
  const [vendors, setVendors] = useState<string[]>([]);
  const [filters, setFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [start, setStart] = useState<Receipt | null>(null);
  const [done, setDone] = useState<ConfirmResult | null>(null);
  const [del, setDel] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [partial, setPartial] = useState<Receipt | null>(null);
  const [partials, setPartials] = useState<Record<string, number>>({});
  const [noPending, setNoPending] = useState(false);
  const d = res.data;

  useEffect(() => setPage(1), [tab, q, vendors]);
  const changeTab = (t: RecvTab) => {
    setTab(t);
    router.replace(`/receiving?tab=${t}`, {scroll: false});
  };

  const allVendors = useMemo(() => [...new Set([...(d?.pending ?? []), ...(d?.received ?? [])].map(r => r.vendor))], [d]);
  const match = (x: {id?: string; shipmentId?: string; vendor: string; po: string; product: string}) => {
    const n = q.trim().toLowerCase();
    return (!vendors.length || vendors.includes(x.vendor)) && (!n || `${x.id ?? ''} ${x.shipmentId ?? ''} ${x.vendor} ${x.po} ${x.product}`.toLowerCase().includes(n));
  };
  const rows = useMemo<(Receipt | Variance)[]>(() => {
    if (!d) return [];
    return tab === 'variances' ? d.variances.filter(match) : (tab === 'pending' ? d.pending : d.received).filter(match);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, tab, q, vendors]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);

  const exportCsv = () => {
    const head = ['Shipment ID', 'Vendor', 'Product', 'PO Number', 'Expected Qty', 'Received Qty', 'Damaged Qty', 'Status'];
    const lines = rows.map(r =>
      'shipmentId' in r
        ? [r.shipmentId, r.vendor, r.product, r.po, r.expected, r.received, r.damaged, r.kind]
        : [r.id, r.vendor, r.product, r.po, total(r, 'expected'), r.status === 'Received' ? total(r, 'received') : '', r.damaged ?? '', r.status],
    );
    const csv = [head, ...lines].map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    Object.assign(document.createElement('a'), {href: url, download: `farmx-receiving-${tab}.csv`}).click();
    URL.revokeObjectURL(url);
    toast.success('Export ready', `${rows.length} rows`);
  };

  const counts = {pending: d?.pending.length ?? 0, received: d?.received.length ?? 0, variances: d?.variances.length ?? 0};

  return (
    <div className="space-y-5">
      <PageHead title="Receiving Queue" subtitle="Every vehicle is identified, checked and timestamped before it enters.">
        <RecvTabs tab={tab} counts={counts} onChange={changeTab} />
      </PageHead>

      {res.status === 'error' && !d ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card">
            <Link href="/receiving/live" className="order-last inline-flex h-10 items-center gap-2 rounded-xl bg-orange-soft px-4 text-[0.88rem] font-semibold text-[#b4430d] dark:text-orange">
              <Radio size={16} /> Live board
            </Link>
            <label className="flex h-11 min-w-0 flex-[1_1_280px] items-center gap-3 rounded-xl bg-blue-soft/70 px-4 sm:max-w-md">
              <Search size={18} className="text-ink-2" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by Shipment ID, Vendor, PO Number..." aria-label="Search receiving" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none placeholder:text-ink-3" />
            </label>
            <span className="flex-1" />
            <div className="relative">
              <button onClick={() => setFilters(f => !f)} aria-expanded={filters} className={cn('inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold', vendors.length > 0 && 'text-brand')}>
                <SlidersHorizontal size={16} /> Filters {vendors.length ? `(${vendors.length})` : ''}
              </button>
              {filters ? (
                <div className="pop-in absolute right-0 z-20 mt-2 w-60 rounded-2xl border border-line bg-surface p-3 shadow-pop">
                  <p className="px-1 pb-2 text-[0.74rem] font-semibold tracking-wider text-ink-3 uppercase">Vendor</p>
                  {allVendors.map(o => (
                    <label key={o} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-[0.86rem] hover:bg-muted">
                      <input type="checkbox" checked={vendors.includes(o)} onChange={e => setVendors(t => (e.target.checked ? [...t, o] : t.filter(x => x !== o)))} className="size-4 accent-[var(--brand)]" />
                      {o}
                    </label>
                  ))}
                  <div className="mt-2 flex justify-between border-t border-line px-1 pt-2">
                    <button onClick={() => setVendors([])} className="text-[0.84rem] text-ink-2">
                      Clear
                    </button>
                    <button onClick={() => setFilters(false)} className="text-[0.84rem] font-semibold text-brand">
                      Done
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
            <button onClick={exportCsv} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold">
              <Download size={16} /> Export
            </button>
          </div>

          {tab === 'pending' && (!d.pending.length || noPending) ? (
            <RecvEmpty received={counts.received} onGate={() => router.push('/gate')} onHistory={() => changeTab('received')} />
          ) : (
            <section className="rise overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
              {shown.length ? (
                <div className="thin-scroll overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-[0.9rem]">
                    <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                      <tr>
                        <th className="px-4 py-5">Shipment ID</th>
                        <th className="px-4 py-5">Vendor</th>
                        <th className="px-4 py-5">PO Number</th>
                        <th className="px-4 py-5 text-center">Expected Qty</th>
                        <th className="px-4 py-5 text-center">Received Qty</th>
                        <th className="px-4 py-5 text-center">Damaged Qty</th>
                        <th className="px-4 py-5 text-center">Status</th>
                        {tab !== 'variances' ? <th className="px-4 py-5 text-center">Action</th> : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {shown.map(r => {
                        const isVar = 'shipmentId' in r;
                        const id = isVar ? r.shipmentId : r.id;
                        const exp = isVar ? r.expected : total(r, 'expected');
                        const rec = isVar ? r.received : r.status === 'Received' ? total(r, 'received') : null;
                        const dmg = isVar ? r.damaged : r.status === 'Received' ? (r.damaged ?? 0) : null;
                        return (
                          <tr key={isVar ? r.id : r.id} onClick={isVar ? () => router.push(`/receiving/variances/${r.id}`) : undefined} className={cn('rise transition hover:bg-surface-2', isVar && 'cursor-pointer')}>
                            <td className="px-4 py-5">
                              <span className="flex items-center gap-2 font-bold">
                                <Truck size={17} className="text-ink-2" /> {id}
                              </span>
                            </td>
                            <td className="max-w-[230px] px-4 py-5">
                              <span className="block font-semibold">{r.vendor}</span>
                              <span className="text-[0.82rem] text-ink-2">{r.product}</span>
                            </td>
                            <td className="px-4 py-5">
                              <span className="rounded-md bg-blue-soft px-2 py-1 font-mono text-[0.84rem] font-semibold">{r.po}</span>
                            </td>
                            <td className="px-4 py-5 text-center font-semibold">{fmt(exp)}</td>
                            <td className="px-4 py-5 text-center">{rec === null ? '—' : <b className={cn(rec !== exp && 'text-amber')}>{fmt(rec)}</b>}</td>
                            <td className="px-4 py-5 text-center">{dmg === null ? '—' : <span className={cn(dmg > 0 && 'font-semibold text-red')}>{dmg}</span>}</td>
                            <td className="px-4 py-5 text-center">{isVar ? <VarianceChip kind={r.kind} qty={r.kind === 'damaged' ? r.damaged : r.kind === 'short' ? r.shortage : r.excess} /> : (
                              <span className="inline-flex flex-col items-center gap-1">
                                <RecvStatusChip status={r.status} />
                                {partials[r.id] ? <span className="text-[0.74rem] font-semibold whitespace-nowrap text-[#b45309] dark:text-amber">Partial · {fmt(total(r, 'expected') - partials[r.id])} pending</span> : null}
                              </span>
                            )}</td>
                            {tab === 'pending' && !isVar ? (
                              <td className="px-4 py-5 text-center">
                                <button onClick={() => setStart(r)} className="brand-gradient inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[0.88rem] font-semibold text-white shadow-[0_8px_18px_-10px_var(--brand)] hover:brightness-105">
                                  Start <ArrowRight size={15} />
                                </button>
                              </td>
                            ) : tab === 'received' && !isVar ? (
                              <td className="px-4 py-5">
                                <span className="flex justify-center gap-2">
                                  <IconBtn label={`View ${r.id}`} onClick={() => router.push(`/receiving/${r.id}`)} tone="green">
                                    <Eye size={17} />
                                  </IconBtn>
                                  <IconBtn label={`Delete ${r.id}`} onClick={() => setDel(r)} tone="red">
                                    <Trash2 size={16} />
                                  </IconBtn>
                                </span>
                              </td>
                            ) : null}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="Nothing matches" body="Clear the search or vendor filter." />
              )}
              <div className="flex flex-wrap items-center gap-3 px-4 py-4 text-[0.84rem]">
                <p className="flex-1 text-ink-2">
                  Showing <b className="text-ink">{rows.length ? `${(page - 1) * PAGE + 1} - ${Math.min(page * PAGE, rows.length)}` : 0}</b> out of {rows.length}
                  {tab !== 'pending' ? (
                    <>
                      {' '}
                      <span className="mx-1">•</span> <span className="font-medium text-[#c2410c] dark:text-orange">Receiving scale synchronized at 10:30 AM</span>
                    </>
                  ) : null}
                </p>
                <nav aria-label="Pages" className="flex items-center gap-2">
                  <button disabled={page === 1} onClick={() => setPage(p => p - 1)} aria-label="Previous page" className="grid size-9 place-items-center rounded-lg bg-surface-2 text-ink-2 disabled:opacity-40">
                    <ChevronLeft size={16} />
                  </button>
                  {Array.from({length: pages}, (_, i) => i + 1)
                    .filter(n => n === 1 || n === pages || Math.abs(n - page) <= 1)
                    .map((n, i, arr) => (
                      <span key={n} className="flex items-center gap-2">
                        {i > 0 && n - arr[i - 1]! > 1 ? <span className="text-ink-3">…</span> : null}
                        <button onClick={() => setPage(n)} aria-current={page === n ? 'page' : undefined} className={cn('grid size-9 place-items-center rounded-lg font-semibold', page === n ? 'brand-gradient text-white' : 'bg-orange-soft text-brand')}>
                          {n}
                        </button>
                      </span>
                    ))}
                  <button disabled={page === pages} onClick={() => setPage(p => p + 1)} aria-label="Next page" className="grid size-9 place-items-center rounded-lg bg-surface-2 text-ink-2 disabled:opacity-40">
                    <ChevronRight size={16} />
                  </button>
                </nav>
              </div>
            </section>
          )}
          <NextSteps steps={d.steps} active={start ? 1 : 0} />
          <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
            <p className="text-[0.86rem] font-semibold text-ink-2">Related actions</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                onClick={() => (d.pending[0] ? setPartial(d.pending[0]) : toast.error('No pending shipment', 'Nothing is waiting to be received.'))}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#fdd5bd] bg-orange-soft px-4 text-[0.88rem] font-semibold text-[#b4430d] dark:border-line dark:text-orange">
                Partial shipment receiving <ArrowRight size={15} />
              </button>
              <button onClick={() => (changeTab('pending'), setNoPending(v => !v))} aria-pressed={noPending} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#fdd5bd] bg-orange-soft px-4 text-[0.88rem] font-semibold text-[#b4430d] dark:border-line dark:text-orange">
                {noPending ? 'Show pending queue' : 'No pending receiving'} <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </>
      )}

      {start ? (
        <ReceivingWizard
          receipt={start}
          onClose={() => setStart(null)}
          onDone={r => {
            setStart(null);
            setDone(r);
            res.retry();
          }}
        />
      ) : null}
      <FormModal
        open={!!partial}
        onClose={() => setPartial(null)}
        title="Partial shipment receiving"
        desc="Record the received quantity and keep the balance open."
        primary="Save partial receipt"
        fields={
          partial
            ? [
                {label: 'Shipment', value: partial.id},
                {label: 'Vendor', value: partial.vendor},
                {label: 'Expected quantity', value: `${fmt(total(partial, 'expected'))} bags`},
                {label: 'Physically received (bags)', value: String(partials[partial.id] ?? Math.round(total(partial, 'expected') * 0.98)), edit: true, required: true},
              ]
            : []
        }
        onPrimary={v => {
          if (!partial) return;
          const exp = total(partial, 'expected');
          const n = Number(v[3].replace(/[^0-9]/g, ''));
          if (!n || n >= exp) return toast.error('Check the quantity', `Enter 1 – ${fmt(exp - 1)} bags; a full receipt uses Start.`);
          setPartials(p => ({...p, [partial.id]: n}));
          toast.success('Partial receipt saved', `${partial.id} · ${fmt(n)} received · ${fmt(exp - n)} pending`);
          setPartial(null);
        }}
      />
      <ReceiptConfirmed result={done} onClose={() => setDone(null)} onView={() => done && router.push(`/receiving/${done.receipt.id}`)} onLabels={() => router.push('/qr-label')} />
      <ConfirmDialog
        open={!!del}
        busy={busy}
        title={`Delete ${del?.id ?? ''}?`}
        body={`Receipt ${del?.cn ?? ''} from ${del?.vendor ?? ''} will be removed from history.`}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (!del) return;
          setBusy(true);
          await warehouseRepository.receiving.remove(del.id);
          setBusy(false);
          toast.success('Receipt deleted', del.id);
          setDel(null);
          res.retry();
        }}
      />
    </div>
  );
}

export default function ReceivingPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReceivingView />
    </Suspense>
  );
}
