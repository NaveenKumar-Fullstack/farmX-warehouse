'use client';
import Link from 'next/link';
import {useEffect, useState, type ReactNode} from 'react';
import {AlertTriangle, Archive, Box, Calendar, CheckCircle2, ClipboardCheck, Eye, PlayCircle, RotateCcw} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField} from '@/components/gate/FieldModal';
import {InvBtn, InvCard, InvTabs, InvTable, Pill, Td} from '@/components/inventory/InvKit';
import {CounterPicker} from '@/components/stock/CountParts';
import {Pager} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {accountingRepository as A, paise, type MismatchItem} from '@/repositories/accounting.repository';
import {adjustmentRepository, countRepository as C} from '@/repositories/inventory-count.repository';
import {ADJUST_REQUEST, useCan} from '@/store/shell';

type Seg = '' | MismatchItem['status'];
const signed = (n: number) => (n > 0 ? `+${nf(n)}` : nf(n));
const today = () => new Date().toISOString().slice(0, 10);

function Kpi({label: l, value, unit, icon, tone, foot}: {label: string; value: ReactNode; unit?: string; icon: ReactNode; tone: string; foot?: ReactNode}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <div className="min-w-0">
        <p className="text-[0.84rem] text-ink-2">{l}</p>
        <p className="mt-1 text-[1.5rem] leading-tight font-bold">
          {value} {unit ? <span className="text-[0.8rem] font-normal text-ink-2">{unit}</span> : null}
        </p>
        {foot ? <div className="mt-1 text-[0.78rem] text-ink-3">{foot}</div> : null}
      </div>
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tone)}>{icon}</span>
    </div>
  );
}

/** 03.11 Reconciliation Dashboard: accounting kpis, reconciliation by date, live mismatches (N13). */
export default function ReconciliationDashboard() {
  const can = useCan();
  const {warehouseId} = useDashScope();
  const [date, setDate] = useState(today());
  const [seg, setSeg] = useState<Seg>('');
  const [categoryId, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [tick, setTick] = useState(0);
  const [recount, setRecount] = useState<MismatchItem | null>(null);
  useEffect(() => setPage(1), [seg, categoryId, warehouseId]);
  const live = date === today();
  const kpis = useLoad(sig => A.kpis(warehouseId, {signal: sig}), [warehouseId, tick]);
  const recon = useLoad(sig => A.reconciliation(warehouseId, date, {signal: sig}), [warehouseId, date, tick]);
  const mm = useLoad(sig => A.mismatches({warehouseId, status: seg || undefined, categoryId: categoryId || undefined}, page, limit, {signal: sig}), [warehouseId, seg, categoryId, page, limit, tick]);
  const pendingAdj = useLoad(sig => adjustmentRepository.list({warehouseId, status: 'PENDING_APPROVAL'}, 1, 5, {signal: sig}), [warehouseId, tick]);
  const k = kpis.data;
  const r = recon.data;
  const s = mm.data?.summary;
  const cats = mm.data?.byCategory ?? [];
  const maxCat = Math.max(1, ...cats.map(c => Math.abs(c.varianceUnits)));

  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">03.11 Reconciliation Dashboard</h1>
          <p className="mt-1 text-[0.9rem] text-ink-2">Compare physical stock with accounting stock, find variances and start a review.</p>
        </div>
        <InvBtn variant="orange" href="/in-stock/reconciliation/session">
          <PlayCircle size={17} /> Start Reconciliation Review
        </InvBtn>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-[0.88rem]">
          <Calendar size={16} className="text-ink-3" /> Reconciliation date
          <input type="date" value={date} max={today()} onChange={e => setDate(e.target.value || today())} aria-label="Reconciliation date" className="bg-transparent outline-none" />
        </label>
        {r ? <Pill tone={r.status === 'MATCHED' ? 'green' : r.status === 'PENDING' ? 'orange' : 'grey'}>{label(r.status)}</Pill> : null}
        {r?.asOf ? <span className="text-[0.8rem] text-ink-3">as of {timeText(r.asOf)}</span> : null}
      </div>

      <InvTabs />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Kpi label="Physical Stock" value={r?.physical === null || !r ? (live ? nf(k?.physical) : '—') : nf(r.physical)} unit="Units" icon={<Box size={18} />} tone="bg-orange-soft text-brand" foot={r ? `Opening ${r.opening === null ? '—' : nf(r.opening)} · closing ${r.closing === null ? '—' : nf(r.closing)}` : undefined} />
        <Kpi label="Accounting Stock" value={r?.accounting === null || !r ? (live ? nf(k?.accounting) : '—') : nf(r.accounting)} unit="Units" icon={<Archive size={18} />} tone="bg-purple-soft text-purple" foot={k?.unposted ? `${nf(k.unposted.pendingGrn)} units await a GRN` : undefined} />
        <Kpi label="Variance Units" value={r?.variance === null || !r ? '—' : signed(r.variance)} unit="Units" icon={<AlertTriangle size={18} />} tone="bg-red-soft text-red" foot={live && s ? `${pctText(s.variancePct)} of accounting stock` : undefined} />
        <Kpi label="Pending Reviews" value={live ? nf(s?.pendingSkus) : '—'} unit="SKUs" icon={<ClipboardCheck size={18} />} tone="bg-orange-soft text-brand" foot={live && s ? `${paise(s.varianceValuePaise)} at stake` : 'Live only'} />
        <Kpi label="Reconciled SKUs" value={live ? nf(s?.reconciledSkus) : '—'} unit="SKUs" icon={<CheckCircle2 size={18} />} tone="bg-green-soft text-green" foot={live && s ? `of ${nf(s.totalSkus)} SKUs` : 'Live only'} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0 space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <InvCard title="Stock Comparison Summary" note={`(${date})`}>
              <Block s={recon} h="h-40">
                {d => (
                  <ul className="grid grid-cols-2 gap-3 text-[0.88rem]">
                    {(
                      [
                        ['Opening', d.opening],
                        ['Inbound', d.inbound],
                        ['Outbound', d.outbound],
                        ['Adjustments', d.adjustments],
                        ['Closing', d.closing],
                        ['Pending adjustments', d.pendingAdjustments],
                      ] as const
                    ).map(([l, v]) => (
                      <li key={l} className="rounded-xl bg-surface-2 p-3">
                        <p className="text-ink-2">{l}</p>
                        <p className="text-[1.15rem] font-bold">{v === null ? '—' : nf(v)}</p>
                      </li>
                    ))}
                    {d.unpostedReceivings ? (
                      <li className="col-span-2 text-[0.8rem] text-ink-2">
                        Unposted receivings: {nf(d.unpostedReceivings.pendingGrn)} pending GRN · {nf(d.unpostedReceivings.rejected)} rejected
                      </li>
                    ) : null}
                  </ul>
                )}
              </Block>
            </InvCard>

            <InvCard
              title="Variance by Category"
              action={
                <Link href="/in-stock/reconciliation/variance" className="text-[0.84rem] font-semibold text-brand hover:underline">
                  View Details →
                </Link>
              }>
              {live ? (
                <ul className="mt-2 space-y-4">
                  {cats.map(c => (
                    <li key={c.rootCategoryId ?? 'none'}>
                      <button type="button" onClick={() => setCategory(c.rootCategoryId ?? '')} className={cn('grid w-full grid-cols-[110px_1fr_60px_52px] items-center gap-3 text-left text-[0.86rem]', categoryId === c.rootCategoryId && 'font-semibold text-brand')}>
                        <span className="truncate">{c.name ?? 'Uncategorised'}</span>
                        <span className="h-2 overflow-hidden rounded-full bg-grey-soft">
                          <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff7a2f,#ff5a14)]" style={{width: `${(Math.abs(c.varianceUnits) / maxCat) * 100}%`}} />
                        </span>
                        <span className="text-right font-semibold">{signed(c.varianceUnits)}</span>
                        <span className="text-right text-ink-2">{pctText(c.variancePct)}</span>
                      </button>
                    </li>
                  ))}
                  {!cats.length ? <li className="py-6 text-center text-ink-3">{mm.status === 'loading' ? 'Loading…' : 'No variance by category.'}</li> : null}
                </ul>
              ) : (
                <p className="text-[0.86rem] text-ink-2">Mismatches are live only. Past dates show the day&apos;s reconciliation totals.</p>
              )}
            </InvCard>
          </div>

          <InvCard
            title="Mismatch SKUs"
            action={
              <div className="flex gap-1 rounded-lg bg-surface-2 p-1">
                {(
                  [
                    ['', 'All'],
                    ['PENDING', 'Pending'],
                    ['RECOUNT_REQUESTED', 'Recount requested'],
                  ] as [Seg, string][]
                ).map(([k2, l]) => (
                  <button key={k2} type="button" onClick={() => setSeg(k2)} aria-pressed={seg === k2} className={cn('h-8 rounded-md px-3 text-[0.82rem] font-semibold', seg === k2 ? 'bg-surface shadow-card' : 'text-ink-2')}>
                    {l}
                  </button>
                ))}
              </div>
            }>
            {categoryId ? (
              <button type="button" onClick={() => setCategory('')} className="mb-2 text-[0.8rem] font-semibold text-brand">
                Clear category filter ×
              </button>
            ) : null}
            <Block s={mm} h="h-60">
              {d => (
                <>
                  <InvTable minW={900} head={['SKU', 'Product', 'Category', 'Physical', 'Accounting', 'Difference', 'Variance', 'Status', '']}>
                    {d.items.map(m => (
                      <tr key={m.variantId}>
                        <Td className="font-mono text-[0.84rem]">{m.sku ?? '—'}</Td>
                        <Td>{m.name ?? '—'}</Td>
                        <Td>{m.category ?? '—'}</Td>
                        <Td>{nf(m.physical)}</Td>
                        <Td>{nf(m.accounting)}</Td>
                        <Td className={cn('font-semibold', m.difference < 0 ? 'text-red' : 'text-green')}>{signed(m.difference)}</Td>
                        <Td>{pctText(m.variancePct)}</Td>
                        <Td>
                          <Pill tone={m.status === 'PENDING' ? 'orange' : 'amber'}>{label(m.status)}</Pill>
                        </Td>
                        <Td>
                          <div className="flex gap-2 text-[0.84rem] font-semibold whitespace-nowrap">
                            <Link href={`/in-stock/reconciliation/variance?variant=${m.variantId}${m.countId ? `&count=${m.countId}` : ''}`} className="text-brand hover:underline" aria-label={`Investigate ${m.sku ?? m.name}`}>
                              <Eye size={15} />
                            </Link>
                            {can('counts.manage') && m.status === 'PENDING' ? (
                              <button type="button" onClick={() => setRecount(m)} className="text-ink-2 hover:text-brand" aria-label={`Request recount for ${m.sku ?? m.name}`}>
                                <RotateCcw size={15} />
                              </button>
                            ) : null}
                            {m.countId ? (
                              <Link href={`/in-stock/cycle-count/review?count=${m.countId}`} className="text-ink-2 hover:text-brand">
                                Count
                              </Link>
                            ) : null}
                          </div>
                        </Td>
                      </tr>
                    ))}
                    {!d.items.length ? (
                      <tr>
                        <Td className="py-10 text-center text-ink-3">No mismatches. Physical and accounting stock agree.</Td>
                      </tr>
                    ) : null}
                  </InvTable>
                  <Pager meta={{page: d.page, limit: d.limit, total: d.total}} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
                </>
              )}
            </Block>
          </InvCard>
        </div>

        <InvCard title="Reconciliation Actions">
          <div className="space-y-2">
            <InvBtn href="/in-stock/reconciliation/session" className="w-full justify-start">
              <PlayCircle size={16} /> Review sessions
            </InvBtn>
            {can(ADJUST_REQUEST) ? (
              <InvBtn href="/in-stock/adjustment" className="w-full justify-start">
                <ClipboardCheck size={16} /> Request adjustment
              </InvBtn>
            ) : null}
            <InvBtn href="/in-stock/accounting" className="w-full justify-start">
              <Archive size={16} /> Accounting stock
            </InvBtn>
          </div>
          <h3 className="mt-5 mb-2 text-[0.88rem] font-semibold">Adjustments awaiting approval</h3>
          <Block s={pendingAdj} h="h-24">
            {d => (
              <ul className="space-y-2 text-[0.84rem]">
                {d.items.map(a => (
                  <li key={a.id} className="rounded-lg bg-surface-2 px-3 py-2">
                    <span className="font-mono font-semibold">{a.adjNo}</span> · {signed(a.totalUnits)} units
                    <span className="block text-[0.76rem] text-ink-3">
                      {label(a.reasonCode)}
                      {a.approvalTier ? ` · tier ${a.approvalTier}` : ''}
                    </span>
                  </li>
                ))}
                {!d.items.length ? <li className="text-ink-3">None.</li> : null}
              </ul>
            )}
          </Block>
        </InvCard>
      </div>
      {recount ? <RecountModal item={recount} onClose={() => setRecount(null)} onDone={() => (setRecount(null), setTick(t => t + 1))} /> : null}
    </div>
  );
}

/** "Request recount" = a SKU count (every bin holding the variant). */
function RecountModal({item, onClose, onDone}: {item: MismatchItem; onClose: () => void; onDone: () => void}) {
  const {warehouseId} = useDashScope();
  const [counter, setCounter] = useState<string[]>([]);
  const write = useWrite();
  const go = async () => {
    if (!warehouseId) return write.setFieldErrors({warehouseId: 'Pick a warehouse in the header.'});
    const r = await write.run(key => C.create({warehouseId, countType: 'SKU', scope: {variantId: item.variantId}, blind: true, ...(counter[0] ? {counterId: counter[0], counterIds: counter} : {}), remarks: 'Recount from reconciliation mismatch'}, key), {success: 'Recount count created'});
    if (r) onDone();
  };
  return (
    <FieldModal open title={`Request recount · ${item.sku ?? item.name ?? ''}`} sub="Creates a blind SKU count over every bin that holds this product." primary="Create recount" onPrimary={go} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Counter">
        <CounterPicker single value={counter} onChange={setCounter} />
      </FlowField>
    </FieldModal>
  );
}
