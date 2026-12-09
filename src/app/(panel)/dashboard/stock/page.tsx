'use client';
import Link from 'next/link';
import {useEffect, useMemo, useState} from 'react';
import {ArrowDown, Box} from 'lucide-react';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {ArrowAction, Chip, Drawer, DrawerRow, FBtn, FLink, Panel} from '@/components/dashboard/DashKit';
import {Dropdown} from '@/components/ui/Dropdown';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {STOCK_STATUS_TONE, type LiveStockRow, type StockStatus} from '@/mocks/command.mock';
import {commandRepository} from '@/repositories/command.repository';
import {toast} from '@/store';

const STATUS_FILTERS = [
  {id: 'all', label: 'Status'},
  {id: 'Low Stock', label: 'Low stock'},
  {id: 'Fast Moving', label: 'Fast moving'},
  {id: 'Moderate', label: 'Moderate'},
  {id: 'Slow Moving', label: 'Slow moving'},
  {id: 'Dead Stock', label: 'Dead stock'},
  {id: 'Near Expiry', label: 'Near expiry'},
] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number]['id'];
const CATEGORY_FILTERS = [
  {id: 'all', label: 'All categories'},
  {id: 'Feeds', label: 'Feeds'},
  {id: 'Veterinary', label: 'Veterinary'},
  {id: 'Equipment', label: 'Equipment'},
] as const;
type CategoryFilter = (typeof CATEGORY_FILTERS)[number]['id'];

function exportCsv(rows: LiveStockRow[]) {
  const head = ['SKU', 'Product', 'Category', 'Brand', 'Warehouse', 'Pallet', 'Physical', 'Accounting', 'Days', 'Status'];
  const body = rows.map(r => [r.sku, r.name, r.category, r.brand, r.warehouse, r.pallet, r.physical, r.accounting, r.days, r.status]);
  const csv = [head, ...body].map(line => line.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const a = Object.assign(document.createElement('a'), {href: url, download: 'farmx-live-inventory.csv'});
  a.click();
  URL.revokeObjectURL(url);
  toast.success('CSV exported', `${rows.length} inventory lines`);
}

export default function RealtimeStockPage() {
  const res = useResource(commandRepository.realtime);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [open, setOpen] = useState<LiveStockRow | null>(null);
  const d = res.data;

  // Deep links from other tabs: /dashboard/stock?status=Low%20Stock
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get('status');
    if (s && STATUS_FILTERS.some(f => f.id === s)) setStatus(s as StatusFilter);
  }, []);

  const rows = useMemo(() => (d?.inventory ?? []).filter(r => (status === 'all' || r.status === status) && (category === 'all' || r.category === category)), [d, status, category]);
  const max = Math.max(...(d?.movement.map(m => m.a) ?? [1]));

  // Node totals stay fixed (Figma); only the SKU count follows the list filter.
  const kpis = [
    {label: 'Physical Stock', value: '2,967', hint: 'Counted locations'},
    {label: 'Accounting Stock', value: '2,957', hint: 'GRN & documents'},
    {label: 'EOD Variance', value: '10', hint: 'Investigate by location'},
    {label: 'Visible SKUs', value: String(rows.length), hint: 'Current inventory filter'},
  ];

  return (
    <>
      <DashHero title="Real-time Stock" subtitle="Real-time warehouse stock, orders, activities and next actions." onRefresh={res.retry} />
      <DashTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {kpis.map(k => (
              <Panel key={k.label} className="px-3.5 py-4">
                <p className="text-[1.07rem] text-ink-2">{k.label}</p>
                <p className="mt-1.5 text-[1.95rem] leading-none font-semibold tracking-tight">{k.value}</p>
                <p className="mt-3 text-[0.95rem] text-ink-2">{k.hint}</p>
              </Panel>
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
            <Panel className="p-4">
              <p className="text-[1.07rem] font-semibold">Stock movement · last 7 days</p>
              <div className="mt-6 flex h-[156px] items-end justify-between gap-2" role="img" aria-label="Inbound and outbound units for the last 7 days">
                {d.movement.map(m => (
                  <div key={m.label} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className="flex h-[136px] w-full items-end justify-center gap-0.5">
                      <span title={`${m.label}: ${m.a} in`} className="w-[44%] max-w-[29px] rounded-t-[3px] bg-[#ff6a1f]" style={{height: `${(m.a / max) * 100}%`}} />
                      <span title={`${m.label}: ${m.b} out`} className="w-[44%] max-w-[29px] rounded-t-[3px] bg-[#ffa064]" style={{height: `${(m.a / max) * 100 * (m.b / m.a)}%`}} />
                    </div>
                    <span className="text-[0.8rem] text-ink-3">{m.label}</span>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel className="p-4">
              <p className="text-[1.07rem] font-semibold">By category, subcategory and brand</p>
              <ul className="mt-4 space-y-3">
                {d.category.map(c => (
                  <li key={c.label} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3 text-[0.8rem] text-ink-2">
                    <span>{c.label}</span>
                    <span className="h-[7px] overflow-hidden rounded-full bg-track">
                      <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff6a1f,#ffa064)]" style={{width: `${(c.pct / 90) * 100}%`}} />
                    </span>
                    <span className="text-right font-semibold text-ink">{c.pct}%</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <FLink href="/in-stock/all" variant="orange" className="h-[34px] rounded-[10px] text-[0.8rem]">
                  All SKU inventory
                </FLink>
                <FLink href="/dashboard/ownership" className="h-[34px] rounded-[10px] text-[0.8rem]">
                  Ownership · SOR/Purchase
                </FLink>
              </div>
            </Panel>
          </div>

          <Panel className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="flex flex-1 items-center gap-3 text-[1.3rem] font-semibold">
                <Box size={20} /> Live Inventory Lists
              </h3>
              <Dropdown value={status} onChange={setStatus} options={STATUS_FILTERS} ariaLabel="Filter by status" align="right" className="h-[46px] min-w-[7.9rem] justify-between rounded-xl px-4 text-[1.07rem]" />
              <Dropdown value={category} onChange={setCategory} options={CATEGORY_FILTERS} ariaLabel="Filter by category" align="right" className="h-[46px] min-w-[10.5rem] justify-between rounded-xl px-4 text-[1.07rem]" />
              <FBtn variant="orange" onClick={() => exportCsv(rows)} className="h-[46px] text-[1.07rem]">
                Export CSV <ArrowDown size={16} />
              </FBtn>
            </div>

            <div className="thin-scroll mt-6 overflow-x-auto rounded-2xl bg-surface-2">
              <table className="w-full min-w-[880px] text-left">
                <thead className="text-[0.78rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
                  <tr className="border-b border-line">
                    <th className="px-4 py-5">Product / SKU</th>
                    <th className="px-3 py-5">Category · Brand</th>
                    <th className="px-3 py-5">Warehouse / Pallet</th>
                    <th className="px-3 py-5">Physical</th>
                    <th className="px-3 py-5">Accounting</th>
                    <th className="px-3 py-5">Days</th>
                    <th className="px-3 py-5 text-center">Status</th>
                    <th className="px-4 py-5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="bg-surface text-[0.8rem] whitespace-nowrap [&>tr]:border-b [&>tr]:border-line">
                  {rows.map(r => (
                    <tr key={r.sku} className="hover:bg-surface-2">
                      <td className="px-4 py-4 text-[0.92rem] font-semibold">{r.name}</td>
                      <td className="px-3 py-4 text-ink-2">
                        {r.category} · {r.brand}
                      </td>
                      <td className="px-3 py-4 text-ink-2">
                        {r.warehouse} · {r.pallet}
                      </td>
                      <td className="px-3 py-4 text-ink-2">{r.physical}</td>
                      <td className="px-3 py-4 text-ink-2">{r.accounting}</td>
                      <td className="px-3 py-4 text-ink-2">{r.days}</td>
                      <td className="px-3 py-4 text-center">
                        <Chip tone={STOCK_STATUS_TONE[r.status]} className="px-2 py-1 text-[0.7rem]">
                          {r.status}
                        </Chip>
                      </td>
                      <td className="px-4 py-4 text-center [&_button]:text-[0.8rem]">
                        <ArrowAction onClick={() => setOpen(r)} />
                      </td>
                    </tr>
                  ))}
                  {!rows.length ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-[0.92rem] text-ink-3">
                        No inventory lines match these filters.{' '}
                        <button className="font-semibold text-maroon-ink underline" onClick={() => (setStatus('all'), setCategory('all'))}>
                          Clear filters
                        </button>
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <p className="mt-6 text-[0.92rem] text-ink-2">Physical and accounting counts must reconcile by location at day close. Movement rules are configurable.</p>
          </Panel>
        </div>
      )}

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ''}>
        {open ? (
          <>
            <DrawerRow>
              SKU {open.sku} · {open.category} · {open.brand}
            </DrawerRow>
            <DrawerRow>
              {open.warehouse} · Pallet {open.pallet}
            </DrawerRow>
            <DrawerRow>
              Physical {open.physical} · Accounting {open.accounting} · Variance {open.physical - open.accounting}
            </DrawerRow>
            <DrawerRow>{open.days} days in stock</DrawerRow>
            <div className="py-5">
              <Chip tone={STOCK_STATUS_TONE[open.status as StockStatus]}>{open.status}</Chip>
            </div>
            <div className="mt-2 flex flex-col gap-3">
              {open.status === 'Low Stock' ? (
                <FLink href="/alerts?tab=approvals" variant="orange" className="h-12 text-[1.07rem]">
                  Create refill request
                </FLink>
              ) : null}
              <Link href="/in-stock/all" className="flex h-12 items-center justify-center rounded-xl border border-line bg-surface text-[1.07rem] font-semibold hover:border-line-strong">
                Open in stock ledger
              </Link>
            </div>
          </>
        ) : null}
      </Drawer>
    </>
  );
}
