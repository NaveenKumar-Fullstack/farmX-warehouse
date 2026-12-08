'use client';
import {useMemo, useState} from 'react';
import {ArrowDownUp, Download, Filter} from 'lucide-react';
import {SubPageHeader} from '@/components/dashboard/Hero';
import {OrdersTable} from '@/components/dashboard/OrdersTable';
import {useClickAway} from '@/components/ui/Dropdown';
import {Card, EmptyState, ErrorState, PageSkeleton, PillTabs} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';

/** "5:00 PM" → minutes after midnight (for ETA sorting); non-times sort last. */
const etaMinutes = (eta: string) => {
  const m = eta.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return 24 * 60;
  return ((Number(m[1]) % 12) + (m[3]!.toUpperCase() === 'PM' ? 12 : 0)) * 60 + Number(m[2]);
};

/** Figma "Orders": stage tabs, warehouse filter, ETA sort and CSV export. */
export default function OrdersPage() {
  const res = useResource(warehouseRepository.orders);
  const [tab, setTab] = useState<string>('all');
  const [whs, setWhs] = useState<string[]>([]);
  const [sort, setSort] = useState<'none' | 'asc' | 'desc'>('none');
  const [open, setOpen] = useState(false);
  const ref = useClickAway<HTMLDivElement>(open, () => setOpen(false));
  const d = res.data;
  const warehouses = useMemo(() => [...new Set((d?.orders ?? []).map(o => o.warehouse))], [d]);
  const rows = useMemo(() => {
    const list = (d?.orders ?? []).filter(o => (tab === 'all' || o.status === tab) && (!whs.length || whs.includes(o.warehouse)));
    return sort === 'none' ? list : [...list].sort((a, b) => (etaMinutes(a.eta) - etaMinutes(b.eta)) * (sort === 'asc' ? 1 : -1));
  }, [d, tab, whs, sort]);

  const exportCsv = () => {
    const csv = ['Order ID,Customer,Route,Warehouse,SKUs,Detail,Status,ETA', ...rows.map(o => [o.id, o.customer, o.route, o.warehouse, String(o.skus), o.detail, o.status, o.eta].map(v => `"${v.replace(/"/g, '""')}"`).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    Object.assign(document.createElement('a'), {href: url, download: 'farmx-orders.csv'}).click();
    URL.revokeObjectURL(url);
    toast.success('Orders exported', `${rows.length} rows`);
  };

  return (
    <>
      <SubPageHeader title="Orders" count="46 Active" subtitle="Operational alerts, assignments and completed handoffs." />
      {res.status === 'error' ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : (
        <Card pad={false} className="rise overflow-hidden">
          <div className="flex items-center gap-2 border-b border-line p-3">
            <div className="min-w-0 flex-1">
              <PillTabs tabs={d.tabs} value={tab} onChange={setTab} />
            </div>
            <button
              onClick={() => setSort(s => (s === 'none' ? 'asc' : s === 'asc' ? 'desc' : 'none'))}
              aria-label={`Sort by ETA (${sort === 'none' ? 'off' : sort === 'asc' ? 'earliest first' : 'latest first'})`}
              title="Sort by ETA"
              className={cn('grid size-9 place-items-center rounded-lg hover:bg-muted', sort === 'none' ? 'text-ink-2' : 'bg-brand-soft text-brand')}>
              <ArrowDownUp size={17} />
            </button>
            <div ref={ref} className="relative">
              <button onClick={() => setOpen(o => !o)} aria-label="Filter by warehouse" aria-expanded={open} className={cn('relative grid size-9 place-items-center rounded-lg hover:bg-muted', whs.length ? 'bg-brand-soft text-brand' : 'text-ink-2')}>
                <Filter size={17} />
                {whs.length ? <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-brand text-[0.6rem] font-bold text-white">{whs.length}</span> : null}
              </button>
              {open ? (
                <div className="rise absolute right-0 top-11 z-30 w-60 rounded-2xl border border-line bg-surface p-2 shadow-pop">
                  <p className="px-2 pt-1 pb-2 text-[0.74rem] font-semibold tracking-wider text-ink-3 uppercase">Warehouse</p>
                  {warehouses.map(w => (
                    <label key={w} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-[0.86rem] hover:bg-muted">
                      <input type="checkbox" checked={whs.includes(w)} onChange={() => setWhs(x => (x.includes(w) ? x.filter(y => y !== w) : [...x, w]))} className="size-4 accent-[var(--brand)]" />
                      {w}
                    </label>
                  ))}
                  <button onClick={() => setWhs([])} disabled={!whs.length} className="mt-1 w-full rounded-lg px-2 py-1.5 text-left text-[0.82rem] font-semibold text-brand disabled:text-ink-3">
                    Clear filter
                  </button>
                </div>
              ) : null}
            </div>
            <button onClick={exportCsv} disabled={!rows.length} aria-label="Download CSV" className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-muted disabled:opacity-40">
              <Download size={17} />
            </button>
          </div>
          {rows.length ? <OrdersTable orders={rows} note={d.note} /> : <EmptyState title="No orders match" body="Try another stage or clear the warehouse filter." />}
        </Card>
      )}
    </>
  );
}
