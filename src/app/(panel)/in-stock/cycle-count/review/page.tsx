'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {AlertCircle, Check, CheckCircle2, ClipboardCheck, Clock, Columns3, Download, Eye, FileText, Hourglass, Loader2, PanelRightOpen, RefreshCw, RotateCcw, ScanLine, X} from 'lucide-react';
import {FilterBox, InvBtn, InvCrumbs, InvTable, Pager, Pill, Td} from '@/components/inventory/InvKit';
import {ColorDonut, LineArea} from '@/components/charts';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {decideCountReview, downloadCsv, getCountReview, type ResultKind, type ResultRow} from '@/repositories/inventory-count.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

type Action = 'approve' | 'recount' | 'adjust';
type Col = 'UOM' | 'System Qty' | 'Counted Qty' | 'Difference' | 'Variance %' | 'Result';
const COLS: Col[] = ['UOM', 'System Qty', 'Counted Qty', 'Difference', 'Variance %', 'Result'];
const RESULT_TONE: Record<ResultKind, StatusTone> = {Matched: 'orange', Variance: 'red', Recount: 'red'};
const sgn = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `-${fmt(-n)}` : '0');
const pctOf = (r: ResultRow) => ((r.counted - r.system) / r.system) * 100;
const DIST = [
  {key: 'matched', label: 'Matched', color: '#ff6a1f'},
  {key: 'variance', label: 'Variance', color: '#ff9a52'},
  {key: 'pending', label: 'Pending Approval', color: '#ffd4ad'},
  {key: 'recount', label: 'Recount Required', color: '#ff6f86'},
] as const;

export default function CountResultReview() {
  const router = useRouter();
  const res = useResource(getCountReview);
  const d = res.data;
  const [f, setF] = useState({result: 'All Results', zone: 'Z1 – Receiving', warehouse: 'WH-A (Main)', category: 'All Categories'});
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [hidden, setHidden] = useState<Set<Col>>(new Set());
  const [colsOpen, setColsOpen] = useState(false);
  const [panel, setPanel] = useState(true);
  const [action, setAction] = useState<Action>('approve');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState<Action | null>(null);
  const [view, setView] = useState<ResultRow | null>(null);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const k = d.kpis;
  const share = (n: number) => `${((n / k.total) * 100).toFixed(1)}%`;
  const rows = d.rows.filter(r => (f.result === 'All Results' || r.result === f.result) && (f.zone === 'All Zones' || r.zone === f.zone) && (f.category === 'All Categories' || r.category === f.category));
  const per = 8;
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const cur = Math.min(page, pages);
  const slice = rows.slice((cur - 1) * per, cur * per);
  const show = (c: Col) => !hidden.has(c);
  const setFilter = (key: keyof typeof f) => (v: string) => (setF({...f, [key]: v}), setPage(1));

  const decide = async (a: Action) => {
    setBusy(a);
    try {
      const ids = sel.size ? [...sel] : d.rows.filter(r => r.result !== 'Matched').map(r => r.id);
      await decideCountReview({action: a, remarks, ids});
      if (a === 'approve') {
        toast.success('Count approved', `Count ${d.info.countNo} closed — ${fmt(k.total)} items posted to stock.`);
        router.push('/in-stock/cycle-count');
      } else if (a === 'recount') {
        toast.info('Sent for recount', `${sel.size || k.variance + k.recount} item(s) sent back to the counting team.`);
        router.push('/in-stock/cycle-count/scan');
      } else {
        toast.info('Create adjustment', 'Opening stock adjustment for the variance items.');
        router.push(`/in-stock/adjustment?sku=${encodeURIComponent((slice.find(r => sel.has(r.id)) ?? d.rows[0]!).sku)}`);
      }
    } catch (e) {
      toast.error('Action failed', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const exportCsv = () => {
    downloadCsv(`count-results-${d.info.countNo}.csv`, [['Item', 'SKU', 'UOM', 'System Qty', 'Counted Qty', 'Difference', 'Variance %', 'Result'], ...rows.map(r => [r.name, r.sku, r.uom, r.system, r.counted, r.counted - r.system, pctOf(r).toFixed(2), r.result])]);
    toast.success('Exported', `${fmt(rows.length)} count results downloaded.`);
  };

  const kpis = [
    {label: 'Matched', v: k.matched, icon: CheckCircle2, tone: 'bg-orange-soft text-brand'},
    {label: 'Variance', v: k.variance, icon: AlertCircle, tone: 'bg-red-soft text-red'},
    {label: 'Pending Approval', v: k.pending, icon: Clock, tone: 'bg-[#fff3e4] text-[#e08a12] dark:bg-amber-soft dark:text-amber'},
    {label: 'Recount Required', v: k.recount, icon: RefreshCw, tone: 'bg-orange-soft text-brand'},
  ];
  const dist = {matched: k.matched, variance: k.variance, pending: k.pending, recount: k.recount};

  return (
    <div className="rise grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-5">
        <InvCrumbs items={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Stock Count', href: '/in-stock/cycle-count'}, {label: '03.17 Count Result Review'}]} />
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand"><ClipboardCheck size={22} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Count Result Review</h1>
            <p className="mt-1 text-[0.9rem] text-ink-2">Review the completed count results, resolve variances, and approve to close the count.</p>
          </div>
          {!panel ? (
            <InvBtn variant="outline-orange" onClick={() => setPanel(true)}>
              <PanelRightOpen size={15} /> Count Approval
            </InvBtn>
          ) : null}
        </div>

        <div className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-[auto_1fr_1fr_1fr_1fr_1fr]">
            <span className="hidden size-9 place-items-center rounded-lg bg-orange-soft text-brand sm:grid"><FileText size={16} /></span>
            {[
              ['Count No.', d.info.countNo],
              ['Count Type', d.info.type],
              ['Warehouse', d.info.warehouse],
              ['Zone', d.info.zone],
              ['Counted By', d.info.countedBy],
            ].map(([a, b]) => (
              <div key={a}>
                <p className="text-[0.74rem] text-ink-2">{a}</p>
                <p className="font-semibold">{b}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[0.74rem] text-ink-2">Completed On</p>
              <p className="font-semibold">{d.info.completedOn}</p>
            </div>
            <Pill tone="orange" className="border border-[#f6c8a5] px-3 py-1.5">Status: {d.info.status}</Pill>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map(x => (
            <button key={x.label} type="button" onClick={() => setF({...f, result: x.label === 'Recount Required' ? 'Recount' : x.label === 'Pending Approval' ? 'Variance' : x.label})} className="flex items-start justify-between gap-2 rounded-[18px] border border-line bg-surface p-4 text-left shadow-card hover:border-brand/50">
              <span>
                <span className="block text-[0.84rem] text-ink-2">{x.label}</span>
                <span className="block text-[1.5rem] font-bold">{fmt(x.v)}</span>
                <span className="mt-2 block text-[0.9rem]">Items</span>
                <span className="block text-[0.76rem] text-ink-2">{share(x.v)} of total</span>
              </span>
              <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', x.tone)}><x.icon size={18} /></span>
            </button>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
            <h2 className="font-semibold">Results Distribution</h2>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-6">
              <ColorDonut size={150} thickness={24} center={fmt(k.total)} sub="Items" parts={DIST.map(x => ({label: x.label, value: dist[x.key], color: x.color}))} />
              <ul className="space-y-3 text-[0.84rem]">
                {DIST.map(x => (
                  <li key={x.key} className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-2.5 rounded-full" style={{background: x.color}} />
                    <span className="w-24">{x.label}</span>
                    <span className="text-right"><b className="block">{dist[x.key]}</b><span className="text-[0.74rem] text-ink-2">({share(dist[x.key])})</span></span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold">Variance Trend <span className="text-[0.8rem] font-normal text-ink-2">(Count vs. System)</span></h2>
              <span className="flex-1" />
              <span className="rounded-md bg-brand px-2 py-0.5 text-[0.76rem] font-bold text-white">{d.trend[d.trend.length - 1]!.a}%</span>
            </div>
            <div className="mt-3">
              <LineArea data={d.trend} yTicks={[8, 12, 16, 20, 24]} format={v => `${v}%`} tone="orange" height={200} width={520} />
            </div>
          </section>
        </div>

        <div className="flex flex-wrap gap-3">
          <FilterBox label="Result" value={f.result} options={d.filters.result} onChange={setFilter('result')} />
          <FilterBox className="min-w-[170px]" label="Zone" value={f.zone} options={d.filters.zone} onChange={setFilter('zone')} />
          <FilterBox label="Warehouse" value={f.warehouse} options={d.filters.warehouse} onChange={setFilter('warehouse')} />
          <FilterBox className="min-w-[170px]" label="Item Category" value={f.category} options={d.filters.category} onChange={setFilter('category')} />
        </div>

        <section className="rounded-[18px] border border-line bg-surface shadow-card">
          <div className="relative flex flex-wrap items-center gap-2 p-4">
            <h2 className="flex-1 font-semibold">Count Results <span className="text-[0.84rem] font-normal text-ink-2">({fmt(rows.length)} Items)</span></h2>
            <InvBtn className="h-9" onClick={exportCsv}><Download size={14} /> Export</InvBtn>
            <InvBtn className="h-9" onClick={() => setColsOpen(o => !o)}><Columns3 size={14} /> Columns</InvBtn>
            {colsOpen ? (
              <div className="absolute top-14 right-4 z-10 w-48 rounded-xl border border-line bg-surface p-2 shadow-pop">
                {COLS.map(c => (
                  <label key={c} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[0.84rem] hover:bg-muted">
                    <input type="checkbox" className="accent-brand" checked={show(c)} onChange={() => setHidden(h => (h.has(c) ? (h.delete(c), new Set(h)) : new Set(h.add(c))))} />
                    {c}
                  </label>
                ))}
              </div>
            ) : null}
          </div>
          <InvTable
            minW={720}
            className="px-0"
            head={[
              <input key="c" type="checkbox" aria-label="Select page" className="size-4 accent-brand" checked={slice.length > 0 && slice.every(r => sel.has(r.id))} onChange={e => setSel(s => new Set(e.target.checked ? [...s, ...slice.map(r => r.id)] : [...s].filter(id => !slice.some(r => r.id === id))))} />,
              'Item / SKU',
              ...COLS.filter(show).map(c => <span key={c} className={cn('block', c === 'UOM' || c === 'Result' ? 'text-center' : 'text-right')}>{c}</span>),
              '',
            ]}>
            {slice.map(r => {
              const diff = r.counted - r.system;
              const tone = diff > 0 ? 'text-brand' : diff < 0 ? 'text-red' : '';
              return (
                <tr key={r.id}>
                  <Td><input type="checkbox" aria-label={`Select ${r.name}`} className="size-4 accent-brand" checked={sel.has(r.id)} onChange={() => setSel(s => (s.has(r.id) ? (s.delete(r.id), new Set(s)) : new Set(s.add(r.id))))} /></Td>
                  <Td>
                    <span className="flex items-center gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-lg">{r.emoji}</span>
                      <span><span className="block font-semibold">{r.name}</span><span className="text-[0.74rem] text-ink-2">SKU: {r.sku}</span></span>
                    </span>
                  </Td>
                  {show('UOM') ? <Td className="text-center">{r.uom}</Td> : null}
                  {show('System Qty') ? <Td className="text-right">{fmt(r.system)}</Td> : null}
                  {show('Counted Qty') ? <Td className="text-right">{fmt(r.counted)}</Td> : null}
                  {show('Difference') ? <Td className={cn('text-right font-semibold', tone)}>{sgn(diff)}</Td> : null}
                  {show('Variance %') ? <Td className={cn('text-right font-semibold', tone)}>{diff > 0 ? '+' : ''}{pctOf(r).toFixed(2)}%</Td> : null}
                  {show('Result') ? <Td className="text-center"><Pill tone={RESULT_TONE[r.result]}>{r.result}</Pill></Td> : null}
                  <Td><button type="button" aria-label={`View ${r.name}`} onClick={() => setView(r)} className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-orange-soft hover:text-brand"><Eye size={15} /></button></Td>
                </tr>
              );
            })}
            {!slice.length ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-ink-3">No results match the filters.</td>
              </tr>
            ) : null}
          </InvTable>
          <div className="px-4 pb-4">
            <Pager page={cur} pages={pages} onPage={setPage} label={`Showing ${rows.length ? (cur - 1) * per + 1 : 0}–${Math.min(cur * per, rows.length)} of ${fmt(rows.length)} items`} />
          </div>
        </section>
      </div>

      {panel ? (
        <aside className="rounded-[18px] border border-line bg-surface p-5 shadow-card xl:sticky xl:top-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-orange-soft text-brand"><ClipboardCheck size={16} /></span>
            <h2 className="flex-1 text-[1.05rem] font-semibold">Count Approval</h2>
            <button type="button" aria-label="Close panel" onClick={() => setPanel(false)} className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-muted"><X size={16} /></button>
          </div>
          <dl className="mt-4 space-y-2 rounded-xl bg-surface-2 p-3.5 text-[0.84rem]">
            {[
              ['Count No.', d.info.countNo],
              ['Warehouse', d.info.warehouse],
              ['Zone', d.info.zone],
              ['Total Items', fmt(k.total)],
            ].map(([a, b]) => (
              <div key={a} className="flex justify-between"><dt className="text-ink-2">{a}</dt><dd className="font-semibold">{b}</dd></div>
            ))}
            <div className="flex justify-between border-t border-line pt-2"><dt className="text-ink-2">Total Variance</dt><dd className="font-semibold text-red">{k.variance} Items ({share(k.variance)})</dd></div>
          </dl>

          <h3 className="mt-5 text-[0.9rem] font-semibold">Approval Summary</h3>
          <ul className="mt-2 space-y-2 text-[0.84rem]">
            {[
              [Check, 'Matched', k.matched, 'text-brand'],
              [AlertCircle, 'Variance', k.variance, 'text-red'],
              [Hourglass, 'Pending Approval', k.pending, 'text-[#e08a12]'],
              [RotateCcw, 'Recount Required', k.recount, 'text-brand'],
            ].map(([Icon, label, v, cls]) => {
              const I = Icon as typeof Check;
              return (
                <li key={label as string} className="flex items-center gap-2">
                  <I size={13} className={cls as string} />
                  <span className="flex-1 text-ink-2">{label as string}</span>
                  <b>{v as number} Items</b>
                </li>
              );
            })}
          </ul>

          <h3 className="mt-5 text-[0.9rem] font-semibold">Approval Action</h3>
          <div className="mt-2 space-y-2.5" role="radiogroup" aria-label="Approval action">
            {(
              [
                ['approve', 'Approve', 'Accept the count results and close the count.'],
                ['recount', 'Send for Recount', 'Recount selected variance or all items.'],
                ['adjust', 'Create Adjustment', 'Create a stock adjustment based on the count differences.'],
              ] as [Action, string, string][]
            ).map(([id, title, sub]) => (
              <button key={id} type="button" role="radio" aria-checked={action === id} onClick={() => setAction(id)} className={cn('flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition', action === id ? 'border-brand bg-[#fffaf5] dark:bg-orange-soft' : 'border-line hover:border-brand/50')}>
                <span className={cn('mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2', action === id ? 'border-brand' : 'border-line-strong')}>{action === id ? <span className="size-1.5 rounded-full bg-brand" /> : null}</span>
                <span>
                  <span className="block text-[0.88rem] font-semibold">{title}</span>
                  <span className="block text-[0.76rem] text-ink-2">{sub}</span>
                </span>
              </button>
            ))}
          </div>

          <h3 className="mt-5 text-[0.9rem] font-semibold">Remarks <span className="font-normal text-ink-2">(Optional)</span></h3>
          <textarea rows={4} value={remarks} onChange={e => setRemarks(e.target.value.slice(0, 500))} placeholder="Add remarks about the approval, recount or adjustment..." className="mt-2 w-full resize-none rounded-xl border border-line bg-surface px-3 py-2.5 text-[0.86rem] outline-none focus:border-brand" />
          <p className="text-right text-[0.74rem] text-ink-3">{remarks.length} / 500</p>

          <div className="mt-4 space-y-2.5">
            <InvBtn variant="orange" className="w-full" onClick={() => decide(action)} disabled={!!busy}>
              {busy === action ? <Loader2 size={15} className="animate-spin" /> : action === 'approve' ? <Check size={15} /> : action === 'recount' ? <RefreshCw size={15} /> : <ScanLine size={15} />}
              {action === 'approve' ? 'Approve' : action === 'recount' ? 'Send for Recount' : 'Create Adjustment'}
            </InvBtn>
            <InvBtn className="w-full" onClick={() => decide('recount')} disabled={!!busy}>
              {busy === 'recount' && action !== 'recount' ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} className="text-brand" />} Send for Recount
            </InvBtn>
          </div>
        </aside>
      ) : null}

      <Modal open={!!view} onClose={() => setView(null)} label="Count result" className="max-w-[440px]">
        {view ? (
          <div className="p-5">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{view.emoji}</span>
              <div className="flex-1"><p className="font-semibold">{view.name}</p><p className="text-[0.8rem] text-ink-2">SKU: {view.sku} · {view.zone}</p></div>
              <ModalClose onClick={() => setView(null)} />
            </div>
            <dl className="mt-4 space-y-2 text-[0.88rem]">
              <div className="flex justify-between"><dt className="text-ink-2">System Qty</dt><dd className="font-semibold">{fmt(view.system)} {view.uom}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-2">Counted Qty</dt><dd className="font-semibold">{fmt(view.counted)} {view.uom}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-2">Difference</dt><dd className="font-semibold">{sgn(view.counted - view.system)} ({pctOf(view).toFixed(2)}%)</dd></div>
              <div className="flex justify-between"><dt className="text-ink-2">Result</dt><dd><Pill tone={RESULT_TONE[view.result]}>{view.result}</Pill></dd></div>
            </dl>
            {view.result !== 'Matched' ? (
              <div className="mt-5 flex gap-2.5">
                <InvBtn className="flex-1" href={`/in-stock/reconciliation/variance?sku=${view.sku}`}>Investigate</InvBtn>
                <InvBtn variant="orange" className="flex-1" href={`/in-stock/adjustment?sku=${view.sku}`}>Adjust Stock</InvBtn>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
