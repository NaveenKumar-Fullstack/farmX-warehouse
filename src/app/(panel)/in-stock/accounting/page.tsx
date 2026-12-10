'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {Ban, Box, CalendarDays, Check, ChevronDown, CircleCheck, Clock3, Download, Eye, FileText, Filter, FlaskConical, MapPin, MoreHorizontal, MoreVertical, Plus, RefreshCw, ScanLine, Search} from 'lucide-react';
import {ColorDonut} from '@/components/charts';
import {FilterBox, InvBtn, InvHeader, InvKpi, InvTabs, Pill} from '@/components/inventory/InvKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {downloadCsv, inventoryStockRepository, type AccountingStock, type DocStatus, type DocType, type LedgerRow} from '@/repositories/inventory-stock.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const TYPE_TONE: Record<DocType, StatusTone> = {GRN: 'orange', Invoice: 'purple', Adjustment: 'blue'};
const STATUS_TONE: Record<DocStatus, StatusTone> = {Verified: 'green', Pending: 'amber', Completed: 'purple', Posted: 'green', Rejected: 'red'};
const DATE_RANGES = ['01 Sep – 30 Sep', '01 Aug – 31 Aug', 'All Dates'];
const PERIODS = {'Last 3 Months': 3, 'Last 6 Months': 6, 'Last 12 Months': 12} as const;
type Period = keyof typeof PERIODS;
const inr = (n: number) => `₹ ${n < 0 ? '-' : ''}${fmt(Math.abs(n))}`;

/** Stock value (bars, ₹ Cr) with document count line. */
function ValueTrend({data}: {data: AccountingStock['trend']}) {
  const W = 360;
  const H = 150;
  const left = 26;
  const top = 8;
  const bottom = 20;
  const plotH = H - top - bottom;
  const step = (W - left - 8) / data.length;
  const yv = (v: number) => top + plotH * (1 - v / 10);
  const maxDocs = Math.max(...data.map(d => d.docs)) * 1.12;
  const yd = (v: number) => top + plotH * (1 - v / maxDocs);
  const cx = (i: number) => left + step * i + step / 2;
  const bw = Math.min(22, step * 0.48);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Stock value trend">
      <defs>
        <linearGradient id="acc-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fb923c" />
          <stop offset="1" stopColor="#fed7aa" />
        </linearGradient>
      </defs>
      {[0, 2, 4, 6, 8, 10].map(t => (
        <g key={t}>
          <line x1={left} x2={W - 4} y1={yv(t)} y2={yv(t)} stroke="var(--line)" />
          <text x={left - 5} y={yv(t) + 3} fontSize="7" textAnchor="end" fill="var(--ink-3)">
            {t ? `${t} Cr` : '0'}
          </text>
        </g>
      ))}
      {data.map((d, i) => (
        <g key={d.label}>
          <rect className="grow-bar" x={cx(i) - bw / 2} y={yv(d.value)} width={bw} height={yv(0) - yv(d.value)} rx="3" fill="url(#acc-bar)">
            <title>{`${d.label}: ₹ ${d.value} Cr · ${d.docs} documents`}</title>
          </rect>
          <text x={cx(i)} y={H - 6} fontSize="8" textAnchor="middle" fill="var(--ink-2)">
            {d.label}
          </text>
        </g>
      ))}
      <polyline points={data.map((d, i) => `${cx(i)},${yd(d.docs)}`).join(' ')} fill="none" stroke="#f97316" strokeWidth="1.6" />
      {data.map((d, i) => (
        <circle key={d.label} cx={cx(i)} cy={yd(d.docs)} r="3" fill="var(--surface)" stroke="#f97316" strokeWidth="1.6" />
      ))}
    </svg>
  );
}

/** Semicircle gauge (Reconciliation Health). */
function HalfGauge({pct}: {pct: number}) {
  const r = 46;
  const c = Math.PI * r;
  return (
    <svg viewBox="0 0 120 72" className="w-[130px]" role="img" aria-label={`${pct}% matched`}>
      <defs>
        <linearGradient id="recon-g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#16a34a" />
          <stop offset="0.75" stopColor="#22c55e" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <path d="M 14 62 A 46 46 0 0 1 106 62" fill="none" stroke="var(--track)" strokeWidth="10" strokeLinecap="round" />
      <path d="M 14 62 A 46 46 0 0 1 106 62" fill="none" stroke="url(#recon-g)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} />
      <text x="60" y="52" textAnchor="middle" fontSize="17" fontWeight="700" fill="var(--ink)">
        {pct}%
      </text>
      <text x="60" y="66" textAnchor="middle" fontSize="8" fill="var(--ink-3)">
        Matched
      </text>
    </svg>
  );
}

export default function AccountingStockPage() {
  const router = useRouter();
  const res = useResource(inventoryStockRepository.accounting);
  const d = res.data;
  const [supplier, setSupplier] = useState('All Suppliers');
  const [range, setRange] = useState(DATE_RANGES[0]!);
  const [type, setType] = useState('All Documents');
  const [status, setStatus] = useState('All Status');
  const [q, setQ] = useState('');
  const [period, setPeriod] = useState<Period>('Last 6 Months');
  const [sel, setSel] = useState<string[]>([]);
  const [menu, setMenu] = useState<string | null>(null);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const month = range === 'All Dates' ? null : range.slice(3, 6);
    return (d?.ledger ?? []).filter(
      l =>
        (supplier === 'All Suppliers' || l.supplier === supplier) &&
        (!month || l.month === month) &&
        (type === 'All Documents' || l.type === type) &&
        (status === 'All Status' || l.status === status) &&
        (!s || `${l.no} ${l.ref} ${l.supplier}`.toLowerCase().includes(s)),
    );
  }, [d, supplier, range, type, status, q]);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const k = d.kpis;
  const trend = d.trend.slice(-PERIODS[period]);
  const allSel = rows.length > 0 && rows.every(r => sel.includes(r.no));
  const exportRows = (list: LedgerRow[]) => {
    downloadCsv('document-ledger.csv', [['Document No.', 'Type', 'Reference No.', 'Supplier', 'Document Date', 'Stock Value (INR)', 'Status'], ...list.map(l => [l.no, l.type, l.ref, l.supplier, l.date, l.value, l.status])]);
    toast.success('Export ready', `${list.length} ledger record(s) downloaded as CSV.`);
  };
  const resetFilters = () => {
    setSupplier('All Suppliers');
    setRange('All Dates');
    setType('All Documents');
    setStatus('All Status');
    setQ('');
    toast.info('Filters cleared', 'Showing all ledger documents.');
  };

  return (
    <div className="rise space-y-5">
      <InvHeader
        icon={<Box size={22} />}
        title="Accounting Stock"
        subtitle="Real-time on-hand inventory across warehouses, zones and locations."
        actions={
          <>
            <InvBtn href="/in-stock/cycle-count/scan">
              <ScanLine size={16} className="text-brand" /> Scan &amp; Count
            </InvBtn>
            <InvBtn
              onClick={() => {
                res.retry();
                toast.success('Accounting stock refreshed', 'Ledger re-synced with posted GRNs and invoices.');
              }}>
              <RefreshCw size={16} className="text-brand" /> Update Stock
            </InvBtn>
            <InvBtn variant="orange" href="/in-stock/adjustment">
              <Plus size={16} /> Add Adjustment
            </InvBtn>
          </>
        }
      />
      <InvTabs />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InvKpi label="Accounting Stock Value" value={k.value} icon={<Box size={20} />} tone="orange" delta={`↑ ${k.valueDelta}`} />
        <InvKpi label="Total Stock (Acct.)" value={fmt(k.total)} unit="Units" icon={<CircleCheck size={20} />} tone="green" delta={`↑ ${k.totalDelta}`} />
        <button type="button" className="text-left" onClick={() => { setType('GRN'); setStatus('Pending'); }}>
          <InvKpi label="Pending GRN" value={k.pendingGrn} icon={<FlaskConical size={20} />} tone="amber" hint={`${k.pendingGrnPct} of total`} />
        </button>
        <button type="button" className="text-left" onClick={() => { setType('Invoice'); setStatus('Pending'); }}>
          <InvKpi label="Pending Invoice" value={k.pendingInvoice} icon={<Ban size={20} />} tone="red" hint={`${k.pendingInvoicePct} of total`} />
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1fr_1.1fr_0.65fr]">
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <h2 className="text-[1.02rem] font-semibold">
            Document Status <span className="text-[0.84rem] font-normal text-ink-3">(Last 30 Days)</span>
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-5">
            <ColorDonut parts={d.docStatus.map(s => ({label: s.label, value: s.pct, color: s.color}))} center={fmt(d.totalRecords)} sub="Documents" size={132} thickness={16} />
            <ul className="min-w-[150px] flex-1 space-y-3 text-[0.84rem]">
              {d.docStatus.map(s => (
                <li key={s.label}>
                  <button type="button" onClick={() => setStatus(s.label === 'Correction' ? 'All Status' : s.label)} className="flex w-full items-center gap-2 text-left hover:text-brand">
                    <span className="size-2 rounded-full" style={{background: s.color}} />
                    <span className="flex-1 text-ink-2">{s.label}</span>
                    <span className="text-right leading-tight">
                      <b>{s.pct}%</b>
                      <span className="block text-[0.74rem] text-ink-3">({s.count})</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex-1 text-[1.02rem] font-semibold">Stock Value Trend (Accounting)</h2>
            <label className="relative inline-flex h-8 items-center gap-2 rounded-lg border border-line px-2.5 text-[0.76rem] text-ink-2">
              {period} <ChevronDown size={13} />
              <select aria-label="Trend period" value={period} onChange={e => setPeriod(e.target.value as Period)} className="absolute inset-0 cursor-pointer opacity-0">
                {Object.keys(PERIODS).map(p => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-2 flex gap-5 text-[0.76rem] text-ink-2">
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-orange" /> Stock Value (₹ Cr)</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#fdba74]" /> Documents</span>
          </div>
          <div className="mt-2">
            <ValueTrend data={trend} />
          </div>
        </section>

        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card lg:col-span-2 xl:col-span-1">
          <h2 className="text-[1.02rem] font-semibold">Reconciliation Health</h2>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-2">
            <Link href="/in-stock/reconciliation" aria-label="Open reconciliation" className="mt-8">
              <HalfGauge pct={d.health.pct} />
            </Link>
            <Link href="/in-stock/reconciliation/variance" className="rounded-xl border border-[#fde1cc] bg-orange-soft/60 px-3 py-2 dark:border-line">
              <span className="block text-[0.72rem] text-brand">Variance Value</span>
              <b className="text-[1rem] text-[#c2410c] dark:text-orange">{d.health.varianceValue}</b>
            </Link>
          </div>
          <div className="mt-2 space-y-1.5 text-[0.84rem]">
            <p className="flex justify-between"><span className="text-ink-2">Matched</span><b>{fmt(d.health.matched)}</b></p>
            <p className="flex justify-between"><span className="text-ink-2">Variance</span><b>{fmt(d.health.variance)}</b></p>
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <FilterBox label="Suppliers" value={supplier} options={['All Suppliers', ...new Set(d.ledger.map(l => l.supplier))]} onChange={setSupplier} icon={<MapPin size={15} />} className="flex-1" />
        <FilterBox label="Date Range" value={range} options={DATE_RANGES} onChange={setRange} icon={<CalendarDays size={15} />} className="flex-1" />
        <FilterBox label="Document Type" value={type} options={['All Documents', 'GRN', 'Invoice', 'Adjustment']} onChange={setType} icon={<FileText size={15} />} className="flex-1" />
        <FilterBox label="Stock Status" value={status} options={['All Status', 'Verified', 'Pending', 'Completed', 'Posted', 'Rejected']} onChange={setStatus} icon={<Box size={15} />} className="flex-1" />
        <button type="button" aria-label="Clear filters" title="Clear filters" onClick={resetFilters} className="grid size-12 place-items-center rounded-xl border border-line bg-surface text-ink-2 shadow-card hover:text-brand">
          <Filter size={17} />
        </button>
        <label className="flex h-12 min-w-[240px] flex-[1.4] items-center gap-2 rounded-xl border border-line bg-surface px-3.5 shadow-card">
          <Search size={16} className="text-ink-3" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by SKU, Item or Batch..." className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none placeholder:text-ink-3" />
        </label>
      </div>

      <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="flex-1 text-[1.02rem] font-semibold">
            Document Ledger <span className="text-[0.84rem] font-normal text-ink-3">({fmt(d.totalRecords)} Records)</span>
          </h2>
          <InvBtn className="h-9 text-brand" onClick={() => exportRows(sel.length ? rows.filter(r => sel.includes(r.no)) : rows)}>
            <Download size={15} /> Export
          </InvBtn>
          <div className="relative">
            <button type="button" aria-label="More ledger actions" onClick={() => setMenu(m => (m === 'head' ? null : 'head'))} className="grid size-9 place-items-center rounded-lg text-ink-3 hover:bg-muted">
              <MoreVertical size={17} />
            </button>
            {menu === 'head' ? (
              <div className="absolute top-10 right-0 z-20 w-48 overflow-hidden rounded-xl border border-line bg-surface py-1 text-[0.84rem] shadow-pop">
                <button type="button" className="block w-full px-3.5 py-2 text-left hover:bg-muted" onClick={() => router.push('/in-stock/reconciliation')}>Run reconciliation</button>
                <button type="button" className="block w-full px-3.5 py-2 text-left hover:bg-muted" onClick={() => { setMenu(null); window.print(); }}>Print ledger</button>
              </div>
            ) : null}
          </div>
        </div>
        <div className="thin-scroll mt-4 overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left">
            <thead className="text-[0.8rem] font-semibold text-ink-2">
              <tr className="border-b border-line">
                <th className="w-12 px-3 py-3"><input type="checkbox" aria-label="Select all" checked={allSel} onChange={() => setSel(allSel ? [] : rows.map(r => r.no))} className="size-4 accent-[#ff5a14]" /></th>
                <th className="px-3 py-3">Document No.</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Reference No.</th>
                <th className="px-3 py-3">Supplier</th>
                <th className="px-3 py-3">Document<br />Date</th>
                <th className="px-3 py-3">Stock Value<br />(₹)</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="text-[0.86rem] [&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">
              {rows.map(l => {
                const href = `/in-stock/accounting/${encodeURIComponent(l.no)}`;
                return (
                  <tr key={l.no} className="hover:bg-surface-2">
                    <td className="px-3 py-3.5"><input type="checkbox" aria-label={`Select ${l.no}`} checked={sel.includes(l.no)} onChange={() => setSel(s => (s.includes(l.no) ? s.filter(x => x !== l.no) : [...s, l.no]))} className="size-4 accent-[#ff5a14]" /></td>
                    <td className="max-w-[120px] px-3 py-3.5">
                      <Link href={href} className="hover:text-brand">{l.no}</Link>
                    </td>
                    <td className="px-3 py-3.5"><Pill tone={TYPE_TONE[l.type]} className="rounded-md">{l.type}</Pill></td>
                    <td className="max-w-[120px] px-3 py-3.5 text-ink-2">{l.ref}</td>
                    <td className="px-3 py-3.5">
                      <span className="flex items-center gap-2">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-green-soft text-[0.62rem] font-bold text-green">{l.supplier[0]}</span>
                        <span className="max-w-[130px]">{l.supplier}</span>
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-ink-2">{l.date}</td>
                    <td className="px-3 py-3.5 font-semibold">{inr(l.value)}</td>
                    <td className="px-3 py-3.5">
                      <Pill tone={STATUS_TONE[l.status]} className="rounded-md">
                        {l.status === 'Pending' ? <Clock3 size={11} /> : <Check size={11} />} {l.status}
                      </Pill>
                    </td>
                    <td className="relative px-3 py-3.5">
                      <div className="flex items-center justify-center gap-1 text-ink-3">
                        <Link href={href} aria-label={`View ${l.no}`} className="grid size-7 place-items-center rounded-md hover:bg-muted hover:text-brand"><Eye size={16} /></Link>
                        <button type="button" aria-label={`More for ${l.no}`} onClick={() => setMenu(m => (m === l.no ? null : l.no))} className="grid size-7 place-items-center rounded-md hover:bg-muted hover:text-ink"><MoreHorizontal size={18} /></button>
                      </div>
                      {menu === l.no ? (
                        <div className="absolute top-12 right-3 z-20 w-44 overflow-hidden rounded-xl border border-line bg-surface py-1 text-[0.84rem] shadow-pop">
                          <button type="button" className="block w-full px-3.5 py-2 text-left hover:bg-muted" onClick={() => router.push(href)}>Open document</button>
                          <button type="button" className="block w-full px-3.5 py-2 text-left hover:bg-muted" onClick={() => { setMenu(null); exportRows([l]); }}>Download CSV</button>
                          <button type="button" className="block w-full px-3.5 py-2 text-left hover:bg-muted" onClick={() => router.push('/in-stock/reconciliation/variance')}>View variance</button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {!rows.length ? (
                <tr>
                  <td colSpan={9} className="px-3 py-10 text-center text-ink-3">
                    No documents match these filters. <button type="button" onClick={resetFilters} className="font-semibold text-brand">Clear filters</button>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
