'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useMemo, useState} from 'react';
import {FileEdit, RotateCcw} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField} from '@/components/gate/FieldModal';
import {ColorDonut} from '@/components/charts';
import {InvBtn, InvCrumbs, Pill} from '@/components/inventory/InvKit';
import {CounterPicker, CountPill} from '@/components/stock/CountParts';
import {ComingSoon} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {countRepository as C, type Variance, type VarianceLine} from '@/repositories/inventory-count.repository';
import {ADJUST_REQUEST, useCan} from '@/store/shell';

type Kind = 'all' | 'matched' | 'variance' | 'recount';
const KIND = (l: VarianceLine): Exclude<Kind, 'all'> => (l.variance === 0 ? 'matched' : l.needsRecount ? 'recount' : 'variance');
const DIST: {key: Exclude<Kind, 'all'>; label: string; color: string}[] = [
  {key: 'matched', label: 'Matched', color: '#16a34a'},
  {key: 'variance', label: 'Variance', color: '#ff7a2f'},
  {key: 'recount', label: 'Recount Required', color: '#dc2626'},
];
const sgn = (n: number) => (n > 0 ? `+${nf(n)}` : nf(n));
/** The variance value is a rupee amount (|variance| × selling price, else MRP). */
const rupees = (v: number) => `₹${v.toLocaleString('en-IN', {maximumFractionDigits: 2})}`;

/** 03.17 / 03.45 Count Result Review on counts/{id}/variance: request a recount, or raise the adjustment. */
function ReviewPage() {
  const id = useSearchParams().get('count');
  return id ? <Review countId={id} /> : <PickReview />;
}

function PickReview() {
  const {warehouseId} = useDashScope();
  const list = useLoad(sig => C.list({warehouseId, status: 'VARIANCE,RECOUNT,PENDING_APPROVAL'}, 1, 50, {signal: sig}), [warehouseId]);
  return (
    <div className="rise space-y-5">
      <InvCrumbs items={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Stock Count', href: '/in-stock/cycle-count'}, {label: '03.17 Count Result Review'}]} />
      <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Count Result Review</h1>
      <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
        <h2 className="mb-3 font-semibold">Counts waiting for review</h2>
        <Block s={list} h="h-40">
          {d => (
            <ul className="divide-y divide-line">
              {d.items.map(c => (
                <li key={c.id}>
                  <Link href={`/in-stock/cycle-count/review?count=${c.id}`} className="flex items-center gap-3 px-2 py-3 hover:bg-surface-2">
                    <span className="font-mono text-[0.86rem] font-semibold">{c.countNo}</span>
                    <span className="flex-1 text-[0.88rem]">{c.scopeLabel}</span>
                    <CountPill status={c.status} paused={c.paused} />
                  </Link>
                </li>
              ))}
              {!d.items.length ? <li className="py-8 text-center text-ink-3">Nothing to review.</li> : null}
            </ul>
          )}
        </Block>
      </section>
    </div>
  );
}

function Review({countId}: {countId: string}) {
  const can = useCan();
  const [tick, setTick] = useState(0);
  const res = useLoad(sig => C.variance(countId, {signal: sig}), [countId, tick]);
  const [kind, setKind] = useState<Kind>('all');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [recount, setRecount] = useState(false);
  const d = res.data;
  const rows = useMemo(() => (d?.lines ?? []).filter(l => kind === 'all' || KIND(l) === kind), [d, kind]);
  const dist = useMemo(() => Object.fromEntries(DIST.map(x => [x.key, (d?.lines ?? []).filter(l => KIND(l) === x.key).length])), [d]);
  if (!d) return <Block s={res} h="h-96">{() => null}</Block>;
  const c = d.count;
  const t = d.totals;
  const openRecount = c.recounts.find(r => r.status === 'OPEN');

  return (
    <div className="rise space-y-5">
      <InvCrumbs items={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Stock Count', href: '/in-stock/cycle-count'}, {label: '03.17 Count Result Review'}]} />
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Count Result Review</h1>
          <p className="flex flex-wrap items-center gap-2 text-[0.9rem] text-ink-2">
            <span className="font-mono font-semibold">{c.countNo}</span> · {c.scopeLabel} <CountPill status={c.status} paused={c.paused} />
            {c.submittedAt ? <span>· submitted {timeText(c.submittedAt)}</span> : null}
          </p>
        </div>
        {can('counts.manage') && c.status === 'VARIANCE' && !openRecount ? (
          <InvBtn onClick={() => setRecount(true)}>
            <RotateCcw size={16} /> Request recount{sel.size ? ` (${sel.size})` : ''}
          </InvBtn>
        ) : null}
        {can(ADJUST_REQUEST) && c.status === 'VARIANCE' ? (
          <InvBtn variant="orange" href={`/in-stock/adjustment?count=${c.id}${sel.size ? `&lines=${[...sel].join(',')}` : ''}`}>
            <FileEdit size={16} /> Raise adjustment
          </InvBtn>
        ) : null}
        {c.adjustmentId ? <Pill tone="purple">Adjustment raised · awaiting approval</Pill> : null}
      </div>
      {openRecount ? (
        <p className="rounded-xl bg-amber-soft px-4 py-2.5 text-[0.88rem] text-amber">
          Recount {openRecount.recountNo} is open ({openRecount.lines} lines).{' '}
          <Link href={`/in-stock/cycle-count/scan?count=${c.id}`} className="font-semibold underline">
            Open the scanner
          </Link>
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        {(
          [
            ['Lines', nf(t.lines), ''],
            ['Variance lines', nf(t.varianceLines), ''],
            ['Units off', nf(t.units), `net ${sgn(t.net)}`],
            ['Variance value', rupees(t.value), 'at selling price, else MRP'],
            ['Approval tier', t.tier ? `Tier ${t.tier.tier}` : '—', t.tier?.label ?? 'No approval needed'],
          ] as const
        ).map(([k, v, h]) => (
          <div key={k} className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <p className="text-[0.84rem] text-ink-2">{k}</p>
            <p className="mt-1 text-[1.45rem] font-bold">{v}</p>
            {h ? <p className="text-[0.76rem] text-ink-3">{h}</p> : null}
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <h2 className="font-semibold">Results Distribution</h2>
          <div className="mt-3 flex items-center gap-5">
            <ColorDonut size={150} thickness={24} center={nf(t.lines)} sub="Items" parts={DIST.map(x => ({label: x.label, value: dist[x.key] ?? 0, color: x.color}))} />
            <ul className="space-y-2 text-[0.88rem]">
              {DIST.map(x => (
                <li key={x.key} className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{background: x.color}} /> {x.label} <b>{nf(dist[x.key] ?? 0)}</b>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <h2 className="font-semibold">
            Variance Trend <span className="text-[0.8rem] font-normal text-ink-2">(Count vs. System, across counts)</span>
          </h2>
          <ComingSoon className="mt-3" />
        </section>
      </div>

      <section className="rounded-[18px] border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
          <h2 className="flex-1 font-semibold">
            Count Results <span className="text-[0.84rem] font-normal text-ink-2">({nf(rows.length)} items)</span>
          </h2>
          <div className="flex gap-1 rounded-lg bg-surface-2 p-1">
            {([['all', 'All'], ...DIST.map(x => [x.key, x.label])] as [Kind, string][]).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k} className={cn('h-8 rounded-md px-3 text-[0.82rem] font-semibold', kind === k ? 'bg-surface shadow-card' : 'text-ink-2')}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <ResultsTable rows={rows} sel={sel} setSel={setSel} selectable={c.status === 'VARIANCE'} />
      </section>
      {recount ? <RecountModal v={d} lineIds={[...sel]} onClose={() => setRecount(false)} onDone={() => (setRecount(false), setSel(new Set()), setTick(x => x + 1))} /> : null}
    </div>
  );
}

function ResultsTable({rows, sel, setSel, selectable}: {rows: VarianceLine[]; sel: Set<string>; setSel: (s: Set<string>) => void; selectable: boolean}) {
  const offRows = rows.filter(r => r.variance !== 0);
  const all = offRows.length > 0 && offRows.every(r => sel.has(r.id));
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full min-w-[1000px] text-left text-[0.88rem]">
        <thead className="bg-surface-2 text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2 uppercase">
          <tr>
            <th className="px-4 py-3">{selectable ? <input type="checkbox" aria-label="Select page" checked={all} onChange={() => setSel(new Set(all ? [] : offRows.map(r => r.id)))} className="size-4 accent-brand" /> : null}</th>
            {['Bin', 'Product', 'Batch', 'System', 'Counted', 'Recount', 'Variance', '%', 'Value', 'Tier', 'Result'].map(h => (
              <th key={h} className="px-3 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(l => {
            const k = KIND(l);
            return (
              <tr key={l.id}>
                <td className="px-4 py-2.5">
                  {selectable && l.variance !== 0 ? <input type="checkbox" aria-label={`Select line ${l.lineNo}`} checked={sel.has(l.id)} onChange={() => setSel(new Set(sel.has(l.id) ? [...sel].filter(x => x !== l.id) : [...sel, l.id]))} className="size-4 accent-brand" /> : null}
                </td>
                <td className="px-3 py-2.5 font-mono">{l.bin.code ?? '—'}</td>
                <td className="px-3 py-2.5">
                  {l.product.name ?? '—'}
                  <span className="block font-mono text-[0.74rem] text-ink-3">{l.product.sku ?? ''}</span>
                </td>
                <td className="px-3 py-2.5">{l.batch.batchNo ?? '—'}</td>
                <td className="px-3 py-2.5">{l.systemQty === null ? '—' : nf(l.systemQty)}</td>
                <td className="px-3 py-2.5">{l.countedQty === null ? '—' : nf(l.countedQty)}</td>
                <td className="px-3 py-2.5">{l.recountQty === null ? '—' : nf(l.recountQty)}</td>
                <td className={cn('px-3 py-2.5 font-semibold', l.variance < 0 && 'text-red', l.variance > 0 && 'text-green')}>{sgn(l.variance)}</td>
                <td className="px-3 py-2.5">{pctText(l.variancePct)}</td>
                <td className="px-3 py-2.5">{rupees(l.value)}</td>
                <td className="px-3 py-2.5 text-[0.82rem]">{l.tier ? `T${l.tier.tier} · ${l.tier.label}` : '—'}</td>
                <td className="px-3 py-2.5">
                  <Pill tone={k === 'matched' ? 'green' : k === 'recount' ? 'red' : 'orange'}>{DIST.find(x => x.key === k)!.label}</Pill>
                  {l.unexpected ? <span className="ml-1 text-[0.72rem] text-amber">found</span> : null}
                </td>
              </tr>
            );
          })}
          {!rows.length ? (
            <tr>
              <td colSpan={12} className="py-10 text-center text-ink-3">
                No lines here.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

function RecountModal({v, lineIds, onClose, onDone}: {v: Variance; lineIds: string[]; onClose: () => void; onDone: () => void}) {
  const [counter, setCounter] = useState<string[]>([]);
  const write = useWrite();
  const first = v.count.counter?.id;
  const go = async () => {
    if (!counter[0]) return write.setFieldErrors({counterId: 'Pick the recounter.'});
    const r = await write.run(key => C.recount(v.count.id, {counterId: counter[0]!, ...(lineIds.length ? {lineIds} : {})}, key), {success: 'Recount requested'});
    if (r) onDone();
  };
  return (
    <FieldModal
      open
      title="Request recount"
      sub={`${lineIds.length ? `${lineIds.length} selected line(s)` : 'Every variance line'} go to another counter. The recount replaces the first count for the variance.`}
      primary="Request recount"
      onPrimary={go}
      onClose={onClose}
      busy={write.busy}
      error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Recounter (not the first counter)" required>
        <CounterPicker single value={counter} onChange={setCounter} exclude={first ? [first] : []} />
      </FlowField>
      <p className="text-[0.82rem] text-ink-2">The server refuses the same counter (SAME_COUNTER), more than the allowed recounts, or a second open recount.</p>
    </FieldModal>
  );
}

export default function CountReviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReviewPage />
    </Suspense>
  );
}
