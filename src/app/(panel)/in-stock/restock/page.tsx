'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {ArrowUp, ArrowUpRight, BadgeIndianRupee, Calendar, CheckCircle2, ChevronDown, Clock3, FileText, Hourglass, Package, ShoppingCart, Truck, Box} from 'lucide-react';
import {MiniSelect, orangeBtn} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {ApprovalStatus, Recommendation} from '@/mocks/refill.mock';
import {refillRepository} from '@/repositories/refill.repository';
import {toast} from '@/store';

const KPI_ICON = {cart: ShoppingCart, clock: Clock3, check: CheckCircle2, file: FileText, truck: Truck, rupee: BadgeIndianRupee} as const;
const KPI_TILE = {grey: 'bg-muted text-ink-2', amber: 'bg-[#fff3e4] text-[#f59e0b]', green: 'bg-green-soft text-green'} as const;

function StatusChip({s}: {s: ApprovalStatus}) {
  if (s === 'Approved')
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-green-soft px-2.5 py-1 text-[0.76rem] font-semibold text-[#128a5c]">
        <CheckCircle2 size={14} className="fill-green text-white" /> Approved
      </span>
    );
  if (s === 'Refill Requested')
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl bg-blue-soft px-2.5 py-1.5 text-left text-[0.74rem] leading-tight font-semibold text-[#2f5bd3]">
        <CheckCircle2 size={14} className="shrink-0 fill-blue text-white" /> Refill
        <br />
        Requested
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff8e8] px-2.5 py-1 text-[0.76rem] font-semibold text-[#b4570d]">
      <Hourglass size={13} className="text-[#d97706]" /> {s === 'Pending' ? 'Pending' : 'Under Review'}
    </span>
  );
}

/** Area line chart for procurement spend (₹ lakh). */
function SpendChart({months, values}: {months: string[]; values: number[]}) {
  const W = 220;
  const H = 96;
  const max = 100;
  const x = (i: number) => 22 + (i * (W - 34)) / (values.length - 1);
  const y = (v: number) => 8 + (1 - v / max) * (H - 18);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  const last = values.length - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H + 14}`} className="h-auto w-full" role="img" aria-label="Procurement spend, last 6 months">
      <defs>
        <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff5a14" stopOpacity=".28" />
          <stop offset="1" stopColor="#ff5a14" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[100, 80, 60, 40, 20].map(t => (
        <g key={t}>
          <text x="0" y={y(t) + 2} fontSize="5" fill="var(--ink-3)">
            {t}L
          </text>
          <line x1="20" x2={W} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray="2 2" strokeWidth=".5" />
        </g>
      ))}
      <path d={`${line} L${x(last)},${y(0) + 2} L${x(0)},${y(0) + 2} Z`} fill="url(#spendFill)" />
      <path d={line} fill="none" stroke="#ff5a14" strokeWidth="1.2" />
      {values.map((v, i) => (
        <circle key={i} cx={x(i)} cy={y(v)} r="2" fill="var(--surface)" stroke="#ff5a14" strokeWidth=".9" />
      ))}
      <text x={x(last) - 6} y={y(values[last]!) - 6} fontSize="5.5" fontWeight="700" fill="#ff5a14" textAnchor="end">
        ₹{values[last]}L
      </text>
      {months.map((m, i) => (
        <text key={m} x={x(i)} y={H + 10} fontSize="5" fill="var(--ink-3)" textAnchor="middle">
          {m}
        </text>
      ))}
    </svg>
  );
}

function Donut({parts}: {parts: {label: string; value: number; color: string}[]}) {
  const total = parts.reduce((t, p) => t + p.value, 0);
  const r = 46;
  const c = 2 * Math.PI * r;
  let off = 0;
  return (
    <svg viewBox="0 0 120 120" className="size-[132px]" role="img" aria-label={`${total} purchase orders by status`}>
      {parts.map(p => {
        const len = (p.value / total) * c;
        const el = <circle key={p.label} cx="60" cy="60" r={r} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${len - 1.5} ${c - len + 1.5}`} strokeDashoffset={-off} transform="rotate(-90 60 60)" />;
        off += len;
        return el;
      })}
      <text x="60" y="61" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--ink)">
        {total}
      </text>
      <text x="60" y="76" textAnchor="middle" fontSize="8.5" fill="var(--ink-2)">
        POs
      </text>
    </svg>
  );
}

export default function RefillProcurementPage() {
  const router = useRouter();
  const res = useResource(refillRepository.dashboard);
  const [wh, setWh] = useState('Main Warehouse – Eluru');
  const [month, setMonth] = useState('Nov 2026');
  const [range, setRange] = useState('Last 6 Months');
  const [picked, setPicked] = useState<string[]>(['W4.08']);
  const [busy, setBusy] = useState('');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const toggle = (c: string) => setPicked(p => (p.includes(c) ? p.filter(x => x !== c) : [...p, c]));
  const allOn = picked.length === d.recommendations.length;
  const act = async (r: Recommendation, next: ApprovalStatus) => {
    setBusy(r.code);
    try {
      await refillRepository.updateRecommendation(r.code, next);
      toast.success(next === 'Under Review' ? 'Sent for approval' : 'Purchase order raised', `${r.product} · ${r.suggested.toLocaleString('en-IN')} ${r.unit}`);
      res.retry();
    } finally {
      setBusy('');
    }
  };
  const bulk = async (kind: 'approval' | 'po') => {
    const rows = d.recommendations.filter(r => picked.includes(r.code));
    if (!rows.length) return toast.error('Select at least one item');
    const target = rows.filter(r => (kind === 'po' ? r.status === 'Approved' : r.status !== 'Approved'));
    if (!target.length) return toast.error(kind === 'po' ? 'Only approved items can be converted to a PO' : 'Selected items are already approved');
    for (const r of target) await refillRepository.updateRecommendation(r.code, kind === 'po' ? 'Approved' : 'Under Review');
    toast.success(kind === 'po' ? `PO created for ${target.length} item${target.length > 1 ? 's' : ''}` : `${target.length} item${target.length > 1 ? 's' : ''} sent for approval`);
    res.retry();
  };
  const poTotal = d.poStatus.reduce((t, p) => t + p.value, 0);

  return (
    <div className="rise space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[22px]">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[40%] md:block">
          <Image src="/Forklift with Pallets (3).png" alt="" fill sizes="480px" priority className="object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--bg)_0%,color-mix(in_oklab,var(--bg)_60%,transparent)_35%,transparent_75%)]" />
        </div>
        <div className="relative space-y-3 py-1 md:max-w-[68%]">
          <div className="flex flex-wrap items-center gap-2.5 text-[0.82rem]">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-medium shadow-card">
              <span className="text-[#f59e0b]">☀</span> Good Morning, Aisha 👋
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-ink-2 shadow-card">
              <span className="inline-flex items-center gap-1.5 font-semibold text-green">
                <span className="size-1.5 rounded-full bg-green" /> Live
              </span>
              <span className="text-ink-3">•</span> Updated 27 Nov 2026, 10:42 AM (2 min ago) <span aria-hidden>↻</span>
            </span>
          </div>
          <h1 className="text-[clamp(1.6rem,2.6vw,2rem)] leading-tight font-bold tracking-tight">Refill &amp; Procurement</h1>
          <p className="text-[0.9rem] text-ink-2">Request, approve and procure stock based on demand and inventory logic.</p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <MiniSelect label="Warehouse" value={wh} options={['Main Warehouse – Eluru', 'Mother WH – Eluru', 'Satellite WH – Guntur']} onChange={setWh} className="w-[190px]" />
            <span className="relative inline-flex">
              <Calendar size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2" />
              <select aria-label="Month" value={month} onChange={e => setMonth(e.target.value)} className="h-11 w-[130px] appearance-none rounded-xl border border-line bg-surface pr-9 pl-9 text-[0.9rem] shadow-card outline-none focus:border-brand">
                {['Nov 2026', 'Oct 2026', 'Sep 2026'].map(m => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
            </span>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {d.kpis.map(k => {
          const Icon = KPI_ICON[k.icon];
          const value = k.id === 'value';
          return (
            <div key={k.id} className={cn('rounded-[18px] border p-4 shadow-card', value ? 'border-[#ffd9b0] bg-[#fff6ea] dark:bg-[#2a1d10]' : 'border-line bg-surface')}>
              <div className="flex items-start justify-between gap-2">
                <p className="truncate text-[0.8rem] text-ink-2">{k.label}</p>
                <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', KPI_TILE[k.tone])}>
                  <Icon size={17} />
                </span>
              </div>
              <p className="mt-0.5 text-[1.45rem] font-bold tracking-tight">{k.value}</p>
              <p className="mt-2 text-[0.74rem]">
                {'delta' in k ? <span className="font-medium text-green">{k.delta}</span> : null} {'hint' in k ? <span className="text-ink-3">{k.hint}</span> : null}
              </p>
            </div>
          );
        })}
      </div>

      {/* Recommendations */}
      <section className="rounded-[20px] border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <Package size={18} className="text-ink-2" />
          <h2 className="text-[1rem] font-bold">Refill Recommendations</h2>
          <span className="rounded-md bg-orange-soft px-2 py-1 text-[0.74rem] font-medium text-[#e2551b]">Auto-generated from demand &amp; reorder rules</span>
          <span className="flex-1" />
          <button type="button" onClick={() => bulk('approval')} className="h-9 rounded-xl border border-line bg-surface px-3.5 text-[0.84rem] font-semibold shadow-card hover:border-brand">
            Send for Approval
          </button>
          <button type="button" onClick={() => bulk('po')} className={cn(orangeBtn, 'h-9 px-4')}>
            Create PO
          </button>
          <Link href="/in-stock/restock/expected" className="inline-flex h-9 items-center rounded-xl border border-line bg-surface px-3.5 text-[0.84rem] font-semibold shadow-card hover:border-brand">
            View Inbound
          </Link>
        </div>
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead className="border-y border-line text-[0.7rem] font-semibold tracking-wider text-ink-3 uppercase">
              <tr>
                <th className="w-10 px-4 py-4">
                  <input type="checkbox" aria-label="Select all" checked={allOn} onChange={() => setPicked(allOn ? [] : d.recommendations.map(r => r.code))} className="size-4 accent-brand" />
                </th>
                {['Item code', 'Material / product', 'Current stock', 'Reorder level', 'Suggested qty', 'Preferred vendor', 'Approval status', 'Action'].map(h => (
                  <th key={h} className={cn('px-2 py-4', h === 'Action' && 'text-center')}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-[0.84rem] [&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">
              {d.recommendations.map(r => (
                <tr key={r.code}>
                  <td className="px-4 py-4">
                    <input type="checkbox" aria-label={`Select ${r.product}`} checked={picked.includes(r.code)} onChange={() => toggle(r.code)} className="size-4 accent-brand" />
                  </td>
                  <td className="px-2 py-4">{r.code}</td>
                  <td className="px-2 py-4">
                    <span className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-[1.2rem]" aria-hidden>
                        {r.emoji}
                      </span>
                      <span className="max-w-[110px] font-semibold">{r.product}</span>
                    </span>
                  </td>
                  <td className="px-2 py-4 text-center">
                    <b>{r.stock.toLocaleString('en-IN')}</b> {r.unit}
                  </td>
                  <td className="px-2 py-4 text-center">
                    <b>{r.reorder.toLocaleString('en-IN')}</b> {r.unit}
                  </td>
                  <td className="px-2 py-4">
                    <span className="inline-block rounded-md bg-orange-soft px-2.5 py-1 font-semibold text-[#e2551b]">
                      {r.suggested.toLocaleString('en-IN')} {r.unit}
                    </span>
                  </td>
                  <td className="px-2 py-4">
                    <span className="flex items-center gap-2 text-ink-2">
                      <Truck size={13} className="shrink-0" />
                      <span className="max-w-[110px] text-ink">{r.vendor}</span>
                    </span>
                  </td>
                  <td className="px-2 py-4">
                    <StatusChip s={r.status} />
                  </td>
                  <td className="px-2 py-4 text-center">
                    {r.status === 'Approved' ? (
                      <button type="button" disabled={busy === r.code} onClick={() => router.push('/in-stock/restock/po')} className={cn(orangeBtn, 'h-9 px-4 text-[0.8rem]')}>
                        Create PO
                      </button>
                    ) : (
                      <button type="button" disabled={busy === r.code || r.status === 'Under Review'} onClick={() => act(r, 'Under Review')} className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[0.8rem] leading-tight font-medium shadow-card hover:border-brand disabled:opacity-100">
                        Send for
                        <br />
                        Approval
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <div className="flex items-start gap-3">
            <h2 className="flex-1 text-[1rem] leading-snug font-bold">Procurement Spend</h2>
            <MiniSelect label="Spend period" value={range} options={['Last 6 Months', 'Last 3 Months', 'This Year']} onChange={setRange} className="w-[140px]" />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <p className="text-[1.55rem] font-bold tracking-tight">{d.spend.total}</p>
            <p className="text-[0.76rem] text-ink-3">
              <span className="inline-flex items-center gap-0.5 font-medium text-green">
                <ArrowUp size={12} /> {d.spend.delta}
              </span>{' '}
              vs previous 6 months
            </p>
          </div>
          <div className="mt-4">
            <SpendChart months={d.spend.months} values={d.spend.values} />
          </div>
        </section>

        <section className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[1rem] font-bold">
            <Box size={17} className="text-ink-2" /> Supplier Comparison
          </h2>
          <table className="mt-4 w-full text-left text-[0.84rem]">
            <thead className="border-b border-line text-[0.64rem] font-semibold tracking-wider text-ink-3 uppercase">
              <tr>
                <th className="py-2.5">Supplier</th>
                <th className="py-2.5 text-right">Avg. price</th>
                <th className="py-2.5 text-right">On-time</th>
                <th className="py-2.5 text-right">Rating</th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">
              {d.suppliers.map(s => (
                <tr key={s.name}>
                  <td className="py-3.5 pr-2">{s.name}</td>
                  <td className="py-3.5 text-right">{s.price}</td>
                  <td className="py-3.5 text-right">{s.onTime}</td>
                  <td className="py-3.5 text-right whitespace-nowrap">
                    <span className="text-[#f59e0b]">★</span> {s.rating}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[1rem] font-bold">
            <FileText size={17} className="text-ink-2" /> PO Status
          </h2>
          <div className="mt-3 grid place-items-center">
            <Donut parts={d.poStatus} />
          </div>
          <ul className="mt-4 space-y-2.5 text-[0.84rem]">
            {d.poStatus.map(p => (
              <li key={p.label} className="flex items-center gap-2">
                <span className="size-2 rounded-full" style={{background: p.color}} />
                <span className="flex-1">{p.label}</span>
                <b>{p.value}</b>
                <span className="text-ink-3">({Math.round((p.value / poTotal) * 1000) / 10}%)</span>
              </li>
            ))}
          </ul>
          <Link href="/in-stock/restock/po" className="mt-3 inline-flex items-center gap-1 text-[0.8rem] font-semibold text-brand hover:underline">
            Track POs <ArrowUpRight size={13} />
          </Link>
        </section>
      </div>
    </div>
  );
}
