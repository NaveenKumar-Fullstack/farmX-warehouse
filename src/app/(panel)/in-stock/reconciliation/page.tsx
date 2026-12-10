'use client';
import {useMemo, useState, type ReactNode} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {AlertTriangle, ArrowRight, Box, Calendar, CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck, Download, Eye, Info, Lightbulb, Package, PlayCircle, RefreshCw, Warehouse, Archive} from 'lucide-react';
import {FilterBox, InvBtn, InvCard, InvTabs, InvTable, Pager, Pill, Td} from '@/components/inventory/InvKit';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadCsv, getReconciliation, requestRecount, type MismatchRow} from '@/repositories/inventory-count.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const CAT_TONE: Record<string, StatusTone> = {Grains: 'amber', Inputs: 'purple', 'Crop care': 'green', 'Crop Care': 'green', 'Animal Feed': 'orange', Others: 'grey'};
const STATUS_TONE: Record<MismatchRow['status'], StatusTone> = {Pending: 'orange', 'Recount Requested': 'amber', 'In Review': 'blue'};
type Seg = 'all' | 'pending' | 'requested';

const diffOf = (r: MismatchRow) => r.counted - r.system;
const pctOf = (r: MismatchRow) => (diffOf(r) / r.system) * 100;
const signed = (n: number, d = 0) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${d ? Math.abs(n).toFixed(d) : fmt(Math.abs(n))}`;

function Kpi({label, value, unit, icon, tone, foot}: {label: string; value: string; unit: string; icon: ReactNode; tone: string; foot: ReactNode}) {
  return (
    <div className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <p className="pt-1 text-[0.84rem] text-ink-2">{label}</p>
        <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tone)}>{icon}</span>
      </div>
      <p className="mt-1 text-[1.55rem] leading-tight font-bold tracking-tight">
        {value} <span className="ml-1 text-[0.84rem] font-normal text-ink-2">{unit}</span>
      </p>
      <div className="mt-3 text-[0.76rem] text-ink-2">{foot}</div>
    </div>
  );
}

export default function ReconciliationDashboard() {
  const router = useRouter();
  const res = useResource(getReconciliation);
  const d = res.data;
  const [wh, setWh] = useState('All Warehouses');
  const [period, setPeriod] = useState('01 Jan 2025 – 31 Jan 2025');
  const [seg, setSeg] = useState<Seg>('all');
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(6);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [recount, setRecount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState<Record<string, MismatchRow['status']>>({});

  const rows = useMemo(() => (d?.rows ?? []).map(r => ({...r, status: local[r.id] ?? r.status})), [d, local]);
  const counts = {all: rows.length, pending: rows.filter(r => r.status === 'Pending').length, requested: rows.filter(r => r.status === 'Recount Requested').length};
  const shown = rows.filter(r => (seg === 'all' ? true : seg === 'pending' ? r.status === 'Pending' : r.status === 'Recount Requested'));
  const pages = Math.max(1, Math.ceil(shown.length / per));
  const cur = Math.min(page, pages);
  const slice = shown.slice((cur - 1) * per, cur * per);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const k = d.kpis;
  const reconciledPct = ((k.reconciled / k.totalSkus) * 100).toFixed(1);
  const maxCat = Math.max(...d.categories.map(c => c.units));
  const allOnPage = slice.length > 0 && slice.every(r => sel.has(r.id));
  const recountTargets = sel.size ? rows.filter(r => sel.has(r.id)) : rows.filter(r => r.status === 'Pending').slice(0, 6);

  const toggle = (id: string) => setSel(s => (s.has(id) ? (s.delete(id), new Set(s)) : new Set(s.add(id))));
  const togglePage = () => setSel(s => (allOnPage ? new Set([...s].filter(id => !slice.some(r => r.id === id))) : new Set([...s, ...slice.map(r => r.id)])));

  const confirmRecount = async () => {
    setBusy(true);
    try {
      await requestRecount(recountTargets.map(r => r.id));
      setLocal(l => ({...l, ...Object.fromEntries(recountTargets.map(r => [r.id, 'Recount Requested' as const]))}));
      setSel(new Set());
      toast.success('Recount requested', `${recountTargets.length} SKU${recountTargets.length > 1 ? 's' : ''} sent to the counting team.`);
      setRecount(false);
    } catch (e) {
      toast.error('Could not request recount', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const exportReport = () => {
    downloadCsv('reconciliation-report.csv', [
      ['Warehouse', wh, 'Period', period],
      ['Item', 'SKU', 'Category', 'Counted (Physical)', 'System (Accounting)', 'Difference', 'Variance %', 'Status'],
      ...shown.map(r => [r.name, r.sku, r.category, r.counted, r.system, diffOf(r), pctOf(r).toFixed(2), r.status]),
    ]);
    toast.success('Report exported', `${shown.length} mismatch SKUs downloaded as CSV.`);
  };

  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">03.11 Reconciliation Dashboard</h1>
          <p className="mt-1 text-[0.9rem] text-ink-2">Compare physical stock with accounting stock, identify variances, and start reconciliation review.</p>
        </div>
        <InvBtn variant="orange" href="/in-stock/reconciliation/session">
          <PlayCircle size={17} /> Start Reconciliation Review
        </InvBtn>
      </div>

      <div className="flex flex-wrap gap-3">
        <FilterBox className="min-w-[240px]" label="Warehouse" value={wh} options={d.filters.warehouses} onChange={setWh} icon={<Warehouse size={17} />} />
        <FilterBox className="min-w-[260px]" label="Reconciliation Date" value={period} options={d.filters.periods} onChange={setPeriod} icon={<Calendar size={17} />} />
      </div>

      <InvTabs />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Kpi label="Physical Stock" value={fmt(k.physical)} unit="Units" icon={<Box size={18} />} tone="bg-orange-soft text-brand" foot={<><span className="font-semibold text-green">↑ {k.physicalDelta}</span><span className="ml-4">vs. last period</span></>} />
        <Kpi label="Accounting Stock" value={fmt(k.accounting)} unit="Units" icon={<Archive size={18} />} tone="bg-purple-soft text-purple" foot={<><span className="font-semibold text-green">↑ {k.accountingDelta}</span><span className="ml-4">vs. last period</span></>} />
        <Kpi label="Variance Units" value={fmt(k.varianceUnits)} unit="Units" icon={<AlertTriangle size={18} />} tone="bg-red-soft text-red" foot={`${k.varianceShare} of accounting stock`} />
        <Kpi label="Pending Reviews" value={String(counts.all)} unit="SKUs" icon={<ClipboardCheck size={18} />} tone="bg-orange-soft text-brand" foot={`${k.pendingValue} (variance value)`} />
        <Kpi label="Reconciled SKUs" value={fmt(k.reconciled)} unit="SKUs" icon={<CheckCircle2 size={18} />} tone="bg-[#fff3e4] text-[#e08a12] dark:bg-amber-soft dark:text-amber" foot={<span className="font-medium text-ink">{reconciledPct}% of total SKUs</span>} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_232px]">
        <div className="min-w-0 space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <InvCard title="Stock Comparison Summary">
              <div className="relative grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#f4d9b4] bg-[linear-gradient(180deg,#fdf1df,#f8e4c4)] p-4 text-center dark:border-line dark:bg-none dark:bg-orange-soft">
                  <span className="mx-auto grid size-8 place-items-center rounded-lg bg-surface text-brand"><Box size={15} /></span>
                  <p className="mt-3 text-[0.84rem] text-ink-2">Physical Stock</p>
                  <p className="text-[1.3rem] font-bold">{fmt(k.physical)}</p>
                  <p className="text-[0.8rem] text-ink-2">Units</p>
                  <div className="mx-auto mt-3 grid h-11 w-16 place-items-center rounded-t-full bg-[#ffd36a] text-xl">🌾</div>
                </div>
                <div className="rounded-2xl border border-[#d9d5f6] bg-[linear-gradient(180deg,#efedfc,#e3e0fa)] p-4 text-center dark:border-line dark:bg-none dark:bg-purple-soft">
                  <span className="mx-auto grid size-8 place-items-center rounded-lg bg-surface text-purple"><Archive size={15} /></span>
                  <p className="mt-3 text-[0.84rem] text-ink-2">Accounting Stock</p>
                  <p className="text-[1.3rem] font-bold">{fmt(k.accounting)}</p>
                  <p className="text-[0.8rem] text-ink-2">Units</p>
                  <div className="mx-auto mt-3 grid h-11 w-16 place-items-center rounded-md bg-[#ffd36a] text-xl">📦</div>
                </div>
                <span className="absolute top-1/2 left-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-[0.74rem] font-semibold text-ink-2 shadow-card">VS</span>
              </div>
              <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#f4e2cc] bg-[#fffaf3] p-3 dark:border-line dark:bg-surface-2">
                <span className="grid size-8 place-items-center rounded-lg bg-surface text-brand"><Package size={15} /></span>
                <div className="flex-1 border-r border-line pr-3">
                  <p className="flex items-center gap-1 text-[0.74rem] text-ink-2">Net Variance <Info size={11} /></p>
                  <p className="font-bold">{fmt(k.varianceUnits)} <span className="text-[0.76rem] font-normal text-ink-2">Units</span></p>
                </div>
                <div className="flex-1 text-right">
                  <p className="flex items-center justify-end gap-1 text-[0.74rem] text-ink-2">Variance Rate <Info size={11} /></p>
                  <p className="font-bold text-brand">{k.varianceShare}</p>
                </div>
              </div>
            </InvCard>

            <InvCard
              title="Variance by Category"
              action={
                <Link href="/in-stock/reconciliation/variance" className="text-[0.84rem] font-semibold text-brand hover:underline">
                  View Details →
                </Link>
              }>
              <ul className="mt-4 space-y-5">
                {d.categories.map(c => (
                  <li key={c.label}>
                    <button type="button" onClick={() => router.push('/in-stock/reconciliation/variance')} className="grid w-full grid-cols-[24px_88px_1fr_52px_44px] items-center gap-2 text-left text-[0.88rem] hover:text-brand">
                      <span>{c.emoji}</span>
                      <span>{c.label}</span>
                      <span className="h-2 overflow-hidden rounded-full bg-grey-soft">
                        <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff7a2f,#ff5a14)]" style={{width: `${(c.units / maxCat) * 82}%`}} />
                      </span>
                      <span className="text-right font-semibold">{fmt(c.units)}</span>
                      <span className="text-right text-[0.78rem] text-ink-2">{c.pct}%</span>
                    </button>
                  </li>
                ))}
              </ul>
            </InvCard>
          </div>

          <InvCard
            title="Mismatch SKUs"
            note="(Variance ≠ 0)"
            action={
              <div role="tablist" className="inline-flex rounded-xl bg-surface-2 p-1 text-[0.84rem]">
                {(
                  [
                    ['all', `All (${counts.all})`],
                    ['pending', `Pending (${counts.pending})`],
                    ['requested', `Requested (${counts.requested})`],
                  ] as [Seg, string][]
                ).map(([id, label]) => (
                  <button key={id} role="tab" aria-selected={seg === id} type="button" onClick={() => (setSeg(id), setPage(1))} className={cn('rounded-lg px-3.5 py-1.5 font-medium transition', seg === id ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white' : 'text-ink-2 hover:text-ink')}>
                    {label}
                  </button>
                ))}
              </div>
            }>
            <InvTable
              minW={820}
              head={[
                <input key="c" type="checkbox" aria-label="Select page" checked={allOnPage} onChange={togglePage} className="size-4 accent-brand" />,
                'Item / SKU',
                'Category',
                <span key="cq" className="block text-right">Counted Qty<br /><span className="font-normal">(Physical)</span></span>,
                <span key="sq" className="block text-right">System Qty<br /><span className="font-normal">(Accounting)</span></span>,
                <span key="df" className="block text-right">Difference</span>,
                <span key="vp" className="block text-right">Variance %</span>,
                <span key="st" className="block text-center">Status</span>,
                'Act',
              ]}>
              {slice.map(r => {
                const diff = diffOf(r);
                return (
                  <tr key={r.id}>
                    <Td><input type="checkbox" aria-label={`Select ${r.name}`} checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="size-4 accent-brand" /></Td>
                    <Td>
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-lg">{r.emoji}</span>
                        <span>
                          <span className="block font-semibold">{r.name}</span>
                          <span className="text-[0.76rem] text-ink-2">SKU: {r.sku}</span>
                        </span>
                      </div>
                    </Td>
                    <Td><Pill tone={CAT_TONE[r.category] ?? 'grey'}>{r.category}</Pill></Td>
                    <Td className="text-right">{fmt(r.counted)}</Td>
                    <Td className="text-right text-ink-2">{fmt(r.system)}</Td>
                    <Td className={cn('text-right font-semibold', diff > 0 ? 'text-brand' : 'text-red')}>{signed(diff)}</Td>
                    <Td className={cn('text-right font-semibold', diff > 0 ? 'text-brand' : 'text-red')}>{signed(pctOf(r), 2)}%</Td>
                    <Td className="text-center"><Pill tone={STATUS_TONE[r.status]} className="whitespace-normal">{r.status}</Pill></Td>
                    <Td>
                      <Link href={`/in-stock/reconciliation/variance?sku=${encodeURIComponent(r.sku)}`} aria-label={`Investigate ${r.name}`} className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-orange-soft hover:text-brand">
                        <Eye size={16} />
                      </Link>
                    </Td>
                  </tr>
                );
              })}
            </InvTable>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1">
                <Pager
                  page={cur}
                  pages={pages}
                  onPage={setPage}
                  label={
                    <span className="flex flex-wrap items-center gap-4">
                      <span>Showing {shown.length ? (cur - 1) * per + 1 : 0}–{Math.min(cur * per, shown.length)} of {shown.length} mismatch SKUs</span>
                      <label className="relative inline-flex items-center gap-2">
                        Show
                        <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-ink">
                          {per} per page <ChevronDown size={14} />
                        </span>
                        <select aria-label="Rows per page" value={per} onChange={e => (setPer(+e.target.value), setPage(1))} className="absolute inset-y-0 right-0 w-[110px] cursor-pointer opacity-0">
                          {[6, 10, 20, 50].map(n => <option key={n} value={n}>{n} per page</option>)}
                        </select>
                      </label>
                    </span>
                  }
                />
              </div>
            </div>
          </InvCard>
        </div>

        <InvCard bodyClass="p-5">
          <div className="mx-auto grid h-24 w-32 place-items-center rounded-2xl bg-[linear-gradient(180deg,#fff6ea,#fdebd6)] text-5xl dark:bg-none dark:bg-orange-soft">📋</div>
          <h2 className="mt-4 text-[1.05rem] font-semibold">Reconciliation Actions</h2>
          <p className="mt-1 text-[0.84rem] text-ink-2">Take action on variances and complete stock reconciliation.</p>
          <div className="mt-4 space-y-2.5">
            <Link href="/in-stock/reconciliation/variance" className="flex items-center gap-3 rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-4 py-3 text-white shadow-[0_10px_20px_-12px_#ff5a14] hover:brightness-105">
              <Archive size={16} />
              <span className="flex-1 text-center text-[0.88rem] leading-tight font-semibold">Review Variance<br />({counts.all} SKUs)</span>
              <ChevronRight size={16} />
            </Link>
            <button type="button" onClick={() => setRecount(true)} className="flex w-full items-center gap-3 rounded-xl border border-line px-4 py-3 text-[0.88rem] font-semibold hover:border-brand">
              <RefreshCw size={15} className="text-brand" /> <span className="flex-1 text-left">Request Recount</span> <ChevronRight size={15} className="text-ink-3" />
            </button>
            <button type="button" onClick={exportReport} className="flex w-full items-center gap-3 rounded-xl border border-line px-4 py-3 text-[0.88rem] font-semibold hover:border-brand">
              <Download size={15} /> <span className="flex-1 text-left">Export Report</span> <ChevronRight size={15} className="text-ink-3" />
            </button>
          </div>
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="text-[0.92rem] font-semibold">Reconciliation Progress</h3>
            <div className="mt-2 flex items-center justify-between text-[0.8rem] text-ink-2">
              <span>{fmt(k.reconciled)} of {fmt(k.totalSkus)} SKUs reconciled</span>
              <span className="font-semibold text-ink">{reconciledPct}%</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-grey-soft">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#ff7a2f,#ff5a14)]" style={{width: `${reconciledPct}%`}} />
            </div>
          </div>
          <div className="mt-5 rounded-2xl border border-[#f6e3cf] bg-[#fffaf4] p-4 text-[0.8rem] text-ink-2 dark:border-line dark:bg-surface-2">
            <p className="flex items-center gap-2 text-[0.88rem] font-semibold text-ink"><Lightbulb size={15} className="text-[#e0a512]" /> Quick Tips</p>
            <p className="mt-2">Review high-variance SKUs first.</p>
            <p className="mt-3">Request a recount for suspected counting errors.</p>
            <p className="mt-3">Add remarks and supporting evidence during review.</p>
          </div>
        </InvCard>
      </div>

      <Modal open={recount} onClose={() => !busy && setRecount(false)} label="Request recount" className="max-w-[520px]">
        <div className="p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-orange-soft text-brand"><RefreshCw size={18} /></span>
            <div className="flex-1">
              <h2 className="text-[1.2rem] font-semibold">Request Recount</h2>
              <p className="text-[0.86rem] text-ink-2">{sel.size ? `${sel.size} selected SKU(s)` : 'Top pending SKUs (select rows to choose specific ones)'} will be sent to the counting team.</p>
            </div>
            <ModalClose onClick={() => setRecount(false)} />
          </div>
          <ul className="thin-scroll mt-4 max-h-60 space-y-2 overflow-y-auto">
            {recountTargets.map(r => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2 text-[0.86rem]">
                <span className="text-lg">{r.emoji}</span>
                <span className="flex-1"><span className="font-semibold">{r.name}</span> <span className="text-ink-3">· {r.sku}</span></span>
                <span className={cn('font-semibold', diffOf(r) > 0 ? 'text-brand' : 'text-red')}>{signed(diffOf(r))}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex justify-end gap-2.5">
            <InvBtn onClick={() => setRecount(false)} disabled={busy}>Cancel</InvBtn>
            <InvBtn variant="orange" onClick={confirmRecount} disabled={busy || !recountTargets.length}>
              Send Recount Request <ArrowRight size={15} />
            </InvBtn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
