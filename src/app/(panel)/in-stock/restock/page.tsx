'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {ArrowUpRight, BadgeIndianRupee, Building2, Calendar, CheckCircle2, ChevronDown, Clock3, FileText, RefreshCw, ShoppingCart, Truck} from 'lucide-react';
import {ASSETS} from '@/constants/assets';
import {useLoad} from '@/api/useOp';
import {money, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {ListState, monthText, orangeBtn, plainBtn, RefillCard, RefillModal, RefillRowsTable, RefillTabs, REQUEST_KEY, SmallBtn, StatCard, useRefillSelection} from '@/components/refill/RefillKit';
import {PageNav} from '@/components/stock/PageNav';
import {productHref} from '@/components/stock/StockShell';
import {ComingSoon} from '@/components/ui/ApiStates';
import {addDays, istToday} from '@/lib/dateRange';
import {refillRepository as repo} from '@/repositories/refill.repository';
import type {Alert} from '@/repositories/stock.repository';
import {vendorFlowRepository} from '@/repositories/vendor-flow.repository';
import {useScope} from '@/store';
import {useCan, useMe, useWarehouseOptions} from '@/store/shell';

const selectCls = 'h-11 w-full min-w-0 appearance-none truncate rounded-xl border border-line bg-surface pr-9 pl-10 text-[0.88rem] shadow-card outline-none focus:border-brand';

/** This month and the five before it, newest first (YYYY-MM). */
function lastMonths(): string[] {
  const [y, m] = istToday().split('-').map(Number);
  return Array.from({length: 6}, (_, i) => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
}
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

function Donut({parts}: {parts: {label: string; value: number; color: string}[]}) {
  const total = parts.reduce((t, p) => t + p.value, 0);
  const r = 46;
  const c = 2 * Math.PI * r;
  let off = 0;
  return (
    <svg viewBox="0 0 120 120" className="size-[132px]" role="img" aria-label={`${total} purchase orders by status`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--muted)" strokeWidth="14" />
      {parts
        .filter(p => p.value > 0)
        .map(p => {
          const len = (p.value / Math.max(total, 1)) * c;
          const el = <circle key={p.label} cx="60" cy="60" r={r} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray={`${Math.max(len - 1.5, 0.5)} ${c}`} strokeDashoffset={-off} transform="rotate(-90 60 60)" />;
          off += len;
          return el;
        })}
      <text x="60" y="63" textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--ink)">
        {total}
      </text>
      <text x="60" y="77" textAnchor="middle" fontSize="9" fill="var(--ink-2)">
        POs
      </text>
    </svg>
  );
}

/** Refill & Procurement landing: month KPIs, the restock plan, supplier service levels and PO status. */
export default function RefillProcurementPage() {
  const router = useRouter();
  const me = useMe();
  const options = useWarehouseOptions();
  const setWarehouse = useScope(s => s.setWarehouse);
  const {warehouse, warehouseId} = useDashScope();
  const allowed = useCan()(REQUEST_KEY);
  const [months] = useState(lastMonths);
  const [month, setMonth] = useState(months[0]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [row, setRow] = useState<Alert | null>(null);
  const selection = useRefillSelection();

  const kpis = useLoad(signal => repo.kpis({warehouseId, month}, {signal}), [warehouseId, month]);
  const plan = useLoad(signal => repo.plan({warehouseId}, page, limit, {signal}), [warehouseId, page, limit]);
  const vendors = useLoad(
    signal => {
      const to = istToday();
      return vendorFlowRepository.scorecards({warehouseId, from: addDays(to, -89), to}, 1, 5, {signal});
    },
    [warehouseId],
  );
  const k = kpis.data;
  const failed = kpis.status === 'error';
  const rows = plan.data?.items ?? [];
  const scorecards = vendors.data?.items ?? [];
  const pos = k?.pos;
  const parts = pos
    ? [
        {label: 'Issued, awaiting goods', value: Math.max(0, pos.created - pos.inTransit - pos.received - pos.cancelled), color: 'var(--blue)'},
        {label: 'Partially received', value: pos.inTransit, color: 'var(--amber)'},
        {label: 'Received / closed', value: pos.received, color: 'var(--green)'},
        {label: 'Cancelled', value: pos.cancelled, color: 'var(--red)'},
      ]
    : [];
  const start = () => {
    const href = selection.start();
    if (href) router.push(href);
  };
  const refresh = () => {
    kpis.retry();
    plan.retry();
    vendors.retry();
  };
  const name = me?.user.fullName?.split(' ')[0];

  return (
    <div className="rise space-y-5">
      <section className="relative overflow-hidden rounded-[22px]">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[40%] md:block">
          <Image src={ASSETS.warehouse.src} alt="" fill sizes="480px" priority className="object-contain object-right-bottom" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--bg)_0%,color-mix(in_oklab,var(--bg)_60%,transparent)_35%,transparent_75%)]" />
        </div>
        <div className="relative space-y-3 py-1 md:max-w-[68%]">
          <div className="flex flex-wrap items-center gap-2.5 text-[0.82rem]">
            <span className="inline-flex max-w-full items-center rounded-full border border-line bg-surface px-3 py-1.5 font-medium shadow-card" suppressHydrationWarning>
              <span className="truncate" suppressHydrationWarning>
                {greeting()}
                {name ? `, ${name}` : ''}
              </span>
            </span>
            <button type="button" onClick={refresh} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-ink-2 shadow-card hover:border-brand hover:text-brand">
              <RefreshCw size={13} className={kpis.status === 'loading' || plan.status === 'loading' ? 'animate-spin' : undefined} /> Refresh
            </button>
          </div>
          <h1 className="text-[clamp(1.6rem,2.6vw,2rem)] leading-tight font-bold tracking-tight">Refill &amp; Procurement</h1>
          <p className="text-[0.9rem] text-ink-2">Request, approve and procure stock based on demand and reorder levels.</p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <span className="relative w-full min-w-0 sm:w-60">
              <Building2 size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2" />
              <select
                aria-label="Warehouse"
                value={warehouse}
                onChange={e => {
                  setWarehouse(e.target.value);
                  setPage(1);
                }}
                className={selectCls}>
                {options.map(o => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
            </span>
            <span className="relative w-full min-w-0 sm:w-40">
              <Calendar size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2" />
              <select aria-label="Month" value={month} onChange={e => setMonth(e.target.value)} className={selectCls}>
                {months.map(m => (
                  <option key={m} value={m}>
                    {monthText(m)}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
            </span>
          </div>
        </div>
      </section>
      <RefillTabs />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard icon={ShoppingCart} label="Refill requests" href="/in-stock/restock/requests" value={k && nf(k.requests.total)} delta={{pct: k?.delta.requestsPct, vs: 'previous month'}} failed={failed} />
        <StatCard icon={Clock3} tone="orange" label="Under review" href="/in-stock/restock/requests" value={k && nf(k.requests.underReview)} hint="Waiting for an admin" failed={failed} />
        <StatCard icon={CheckCircle2} tone="green" label="Approved" href="/in-stock/restock/requests" value={k && nf(k.requests.approved)} hint={k ? `${nf(k.requests.rejected)} rejected` : undefined} failed={failed} />
        <StatCard icon={FileText} tone="blue" label="POs issued" href="/in-stock/restock/po" value={k && nf(k.pos.created)} hint={k ? `${nf(k.pos.received)} received` : undefined} failed={failed} />
        <StatCard icon={Truck} tone="sky" label="Expected in 7 days" href="/in-stock/restock/expected" value={k && nf(k.expectedNext7d)} hint="Approved orders due" failed={failed} />
        <StatCard icon={BadgeIndianRupee} tone="amber" label="Value awaiting approval" href="/in-stock/restock/requests" value={k && money(k.pendingValuePaise / 100)} hint="Priced requests only, excl. GST" failed={failed} />
      </div>

      <RefillCard
        title="Refill recommendations"
        action={
          <span className="flex flex-wrap gap-2">
            {allowed ? (
              <button type="button" onClick={start} className={orangeBtn}>
                {selection.picked.size ? `Request ${selection.picked.size} selected` : 'Create request'}
              </button>
            ) : null}
            <Link href="/in-stock/restock/expected" className={plainBtn}>
              View inbound
            </Link>
          </span>
        }>
        <ListState res={plan} rows={rows.length} empty={{title: 'Nothing to restock', body: 'Available and inbound stock cover the target of every product. Targets are set in Reorder Rules.'}}>
          <RefillRowsTable rows={rows} selection={allowed ? selection : undefined} action={r => (allowed ? <SmallBtn onClick={() => setRow(r)}>Request refill</SmallBtn> : <SmallBtn arrow href={productHref(r.product.variantId)}>View stock</SmallBtn>)} />
        </ListState>
        {plan.data && plan.status !== 'error' ? <PageNav meta={plan.data.meta} page={page} limit={limit} rows={rows.length} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} /> : null}
      </RefillCard>

      <div className="grid gap-4 lg:grid-cols-3">
        <RefillCard title="Procurement spend">
          <div className="grid place-items-center gap-2 py-12 text-center">
            <BadgeIndianRupee size={22} className="text-ink-3" />
            <ComingSoon />
            <p className="max-w-56 text-[0.8rem] text-ink-3">Monthly purchase spend is not available to the warehouse panel yet.</p>
          </div>
        </RefillCard>

        <RefillCard title="Supplier comparison" action={<span className="text-[0.74rem] text-ink-3">Last 90 days</span>}>
          <ListState res={vendors} rows={scorecards.length} empty={{title: 'No supplier figures yet', body: 'They start with the first GRN in the period.'}}>
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[280px] text-left text-[0.82rem]">
                <thead className="border-b border-line text-[0.7rem] font-semibold text-ink-3">
                  <tr>
                    <th className="py-2.5 pr-2">Supplier</th>
                    <th className="py-2.5 pr-2 text-right">On time, in full</th>
                    <th className="py-2.5 pr-2 text-right">Accepted</th>
                    <th className="py-2.5 text-right">Rating</th>
                  </tr>
                </thead>
                <tbody className="[&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">
                  {scorecards.map(s => (
                    <tr key={s.vendor.id}>
                      <td className="max-w-[130px] truncate py-3 pr-2 font-medium" title={s.vendor.name ?? undefined}>
                        {s.vendor.name ?? '—'}
                      </td>
                      <td className="py-3 pr-2 text-right tabular-nums">{pctText(s.otifPct)}</td>
                      <td className="py-3 pr-2 text-right tabular-nums">{pctText(s.acceptancePct)}</td>
                      <td className="py-3 text-right font-semibold">{s.rating.band ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ListState>
        </RefillCard>

        <RefillCard title={`PO status · ${monthText(month)}`}>
          <ListState res={kpis} rows={pos?.created ?? 0} empty={{title: 'No PO issued this month', body: 'A request becomes a PO once an admin approves it.'}}>
            <div className="grid place-items-center">
              <Donut parts={parts} />
            </div>
            <ul className="mt-4 space-y-2.5 text-[0.84rem]">
              {parts.map(p => (
                <li key={p.label} className="flex items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full" style={{background: p.color}} />
                  <span className="min-w-0 flex-1">{p.label}</span>
                  <b className="tabular-nums">{nf(p.value)}</b>
                </li>
              ))}
            </ul>
          </ListState>
          <Link href="/in-stock/restock/po" className="mt-3 inline-flex items-center gap-1 text-[0.8rem] font-semibold text-brand hover:underline">
            Track POs <ArrowUpRight size={13} />
          </Link>
        </RefillCard>
      </div>
      <RefillModal row={row} onClose={() => setRow(null)} onDone={r => router.push(`/in-stock/restock/requests?id=${r.id}`)} />
    </div>
  );
}
