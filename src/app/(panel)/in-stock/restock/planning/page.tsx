'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {nf, useDashScope} from '@/components/dashboard/useDash';
import {Chips, dayText, ListState, ProductCell, ProductPicker, RefillCard, RefillHeader, RefillModal, RefillRowsTable, RefillTabs, REQUEST_KEY, requestHref, RTable, RTd, SearchBox, SmallBtn, Tag, useDebounced} from '@/components/refill/RefillKit';
import {PageNav} from '@/components/stock/PageNav';
import {productHref} from '@/components/stock/StockShell';
import {addDays, istToday} from '@/lib/dateRange';
import {stockRepository, type Alert, type Trend, type Velocity} from '@/repositories/stock.repository';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

const PERIODS = [
  {key: '7', label: '7 days'},
  {key: '14', label: '14 days'},
  {key: '30', label: '30 days'},
  {key: '90', label: '90 days'},
] as const;
type Move = 'LOW' | Velocity;
const MOVES: readonly {key: Move; label: string}[] = [
  {key: 'LOW', label: 'Low stock'},
  {key: 'FAST', label: 'Fast moving'},
  {key: 'MODERATE', label: 'Moderate'},
  {key: 'SLOW', label: 'Slow moving'},
  {key: 'DEAD', label: 'Dead stock'},
];
const VEL_TONE: Record<Velocity, StatusTone> = {FAST: 'green', MODERATE: 'blue', SLOW: 'amber', DEAD: 'red'};
const VEL_LABEL: Record<Velocity, string> = {FAST: 'Fast moving', MODERATE: 'Moderate', SLOW: 'Slow moving', DEAD: 'Dead stock'};

/** Units issued per day: one line, zero-based axis, value on hover. */
function DemandChart({series}: {series: Trend['series']}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 960;
  const H = 180;
  const max = Math.max(1, ...series.map(d => d.outbound));
  const x = (i: number) => (series.length < 2 ? W / 2 : (i * W) / (series.length - 1));
  const y = (v: number) => 10 + (1 - v / max) * (H - 12);
  const line = series.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.outbound)}`).join(' ');
  const at = hover === null ? undefined : series[hover];
  const ticks = [...new Set([0, Math.floor((series.length - 1) / 2), series.length - 1])];
  return (
    <div className="flex gap-2.5">
      <div className="flex shrink-0 flex-col justify-between pb-6 text-right text-[0.7rem] text-ink-3 tabular-nums" aria-hidden>
        <span>{nf(max)}</span>
        <span>{max > 1 ? nf(Math.round(max / 2)) : ''}</span>
        <span>0</span>
      </div>
      <div className="min-w-0 flex-1">
        <div
          className="relative h-[180px]"
          onMouseLeave={() => setHover(null)}
          onMouseMove={e => {
            const b = e.currentTarget.getBoundingClientRect();
            setHover(Math.max(0, Math.min(series.length - 1, Math.round(((e.clientX - b.left) / b.width) * (series.length - 1)))));
          }}>
          <svg viewBox={`0 0 ${W} ${H}`} className="size-full" preserveAspectRatio="none" role="img" aria-label={`Units issued per day, highest ${max}`}>
            <defs>
              <linearGradient id="demandFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ff5a14" stopOpacity=".2" />
                <stop offset="1" stopColor="#ff5a14" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 0.5, 1].map(t => (
              <line key={t} x1="0" x2={W} y1={y(max * t)} y2={y(max * t)} stroke="var(--line)" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={`${line} L${x(series.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="url(#demandFill)" />
            <path d={line} fill="none" stroke="#ff5a14" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="var(--ink-3)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" /> : null}
          </svg>
          {at && hover !== null ? (
            <>
              <span className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-brand" style={{left: `${(x(hover) / W) * 100}%`, top: `${(y(at.outbound) / H) * 100}%`}} />
              <div
                className="pointer-events-none absolute top-1 z-10 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[0.74rem] whitespace-nowrap shadow-pop"
                style={hover < series.length / 2 ? {left: `calc(${(x(hover) / W) * 100}% + 10px)`} : {right: `calc(${100 - (x(hover) / W) * 100}% + 10px)`}}>
                <b className="tabular-nums">{nf(at.outbound)} units</b>
                <span className="ml-2 text-ink-3">{dayText(at.day)}</span>
              </div>
            </>
          ) : null}
        </div>
        <div className="mt-1.5 flex justify-between text-[0.7rem] text-ink-3">
          {ticks.map(i => (
            <span key={i}>{series[i] ? new Date(series[i].day).toLocaleDateString('en-IN', {day: '2-digit', month: 'short'}) : ''}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Units issued per day for the scope or one SKU (dashboard/movement-trend). */
function DemandCard({warehouseId}: {warehouseId?: string}) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]['key']>('30');
  const [product, setProduct] = useState<{variantId: string; name: string; sku: string} | null>(null);
  const days = Number(period);
  const res = useLoad(
    signal => {
      const to = istToday();
      return stockRepository.trend({warehouseId, from: addDays(to, 1 - days), to, variantId: product?.variantId}, {signal});
    },
    [warehouseId, days, product?.variantId],
  );
  const series = res.data?.series ?? [];
  const out = res.data?.totals.outbound ?? 0;
  return (
    <RefillCard title={product ? `Demand trend · ${product.name}` : 'Demand trend · all products'} action={<Chips tabs={PERIODS} value={period} onChange={setPeriod} label="Period" />}>
      <div className="mb-5 flex flex-wrap items-center gap-x-8 gap-y-3">
        <div className="w-full min-w-0 sm:w-80">
          <ProductPicker warehouseId={warehouseId} placeholder="Search one product or SKU" onPick={p => setProduct({variantId: p.variantId, name: p.name, sku: p.sku})} />
        </div>
        {product ? (
          <button type="button" onClick={() => setProduct(null)} className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full bg-orange-soft px-3 py-1.5 text-[0.78rem] font-semibold text-brand">
            <span className="truncate">{product.sku}</span> <X size={13} className="shrink-0" aria-label="Show all products" />
          </button>
        ) : null}
        <dl className="flex gap-8">
          {(
            [
              ['Units issued', res.data && res.status !== 'error' ? nf(out) : '—'],
              ['Average per day', res.data && res.status !== 'error' && series.length ? nf(out / series.length, 1) : '—'],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-[0.74rem] text-ink-2">{k}</dt>
              <dd className="text-[1.15rem] font-bold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <ListState res={res} rows={out} empty={{title: 'No stock was issued in this period', body: 'Demand appears here once orders or transfers leave the warehouse.'}}>
        <DemandChart series={series} />
      </ListState>
    </RefillCard>
  );
}

/** Low stock (stock/alerts) or one movement class (stock/products, class set by the nightly job). */
function MovementCard({warehouseId}: {warehouseId?: string}) {
  const router = useRouter();
  const allowed = useCan()(REQUEST_KEY);
  const [move, setMove] = useState<Move>('LOW');
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [row, setRow] = useState<Alert | null>(null);
  useEffect(() => setPage(1), [move, q, warehouseId]);
  const low = useLoad(signal => (move === 'LOW' ? stockRepository.alerts({type: 'all', warehouseId, q}, page, limit, {signal}) : Promise.resolve(undefined)), [move, warehouseId, q, page, limit]);
  const cls = useLoad(signal => (move === 'LOW' ? Promise.resolve(undefined) : stockRepository.products({warehouseId, q, velocityClass: move, sort: 'onHand'}, page, limit, {signal})), [move, warehouseId, q, page, limit]);
  const res = move === 'LOW' ? low : cls;
  const count = res.data?.items.length ?? 0;
  const products = cls.data?.items ?? [];
  return (
    <RefillCard title="Low stock and dead stock actions">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Chips tabs={MOVES} value={move} onChange={setMove} label="Movement class" />
        <SearchBox value={text} onChange={setText} placeholder="Search product or SKU" />
      </div>
      <ListState res={res} rows={count} empty={move === 'LOW' ? {title: 'No low-stock product', body: 'Every product with a reorder level is above its minimum.'} : {title: 'No product in this class', body: 'Classes are set every night from the units issued.'}}>
        {move === 'LOW' ? (
          <RefillRowsTable rows={low.data?.items ?? []} action={r => (allowed ? <SmallBtn onClick={() => setRow(r)}>Request refill</SmallBtn> : <SmallBtn arrow href={productHref(r.product.variantId)}>View stock</SmallBtn>)} />
        ) : (
          <RTable head={['Product & SKU', 'Brand', 'Main bin', 'Available', 'On hand', 'Issued, 30 days', 'Days of cover', 'Movement', 'Action']} minW={1000}>
            {products.map(p => (
              <tr key={p.variantId} className="transition hover:bg-muted/40">
                <RTd>
                  <ProductCell name={p.name} sku={`${p.sku} · ${p.packLabel}`} href={productHref(p.variantId)} imageUrl={p.imageUrl} />
                </RTd>
                <RTd>
                  <p className="max-w-[150px] truncate" title={p.brandName ?? undefined}>
                    {p.brandName ?? '—'}
                  </p>
                </RTd>
                <RTd className="whitespace-nowrap">
                  {p.primaryBin?.code ?? '—'}
                  {p.binCount > 1 ? <span className="text-[0.72rem] text-ink-3"> +{p.binCount - 1}</span> : null}
                </RTd>
                <RTd className="font-semibold tabular-nums">{nf(p.available)}</RTd>
                <RTd className="tabular-nums">{nf(p.physical)}</RTd>
                <RTd className="tabular-nums">{nf(p.issued30d)}</RTd>
                <RTd className="tabular-nums">{nf(p.daysOfCover)}</RTd>
                <RTd>{p.velocityClass ? <Tag tone={VEL_TONE[p.velocityClass]}>{VEL_LABEL[p.velocityClass]}</Tag> : '—'}</RTd>
                <RTd>
                  <span className="flex gap-1.5">
                    <SmallBtn arrow href={productHref(p.variantId)}>
                      View batches
                    </SmallBtn>
                    {allowed && warehouseId && (p.velocityClass === 'FAST' || p.velocityClass === 'MODERATE') ? <SmallBtn href={requestHref({variantIds: [p.variantId], warehouseId})}>Request refill</SmallBtn> : null}
                  </span>
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </ListState>
      {res.data && res.status !== 'error' ? <PageNav meta={res.data.meta} page={page} limit={limit} rows={count} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} /> : null}
      <RefillModal row={row} onClose={() => setRow(null)} onDone={r => router.push(`/in-stock/restock/requests?id=${r.id}`)} />
    </RefillCard>
  );
}

/** W4.09 Stock Planning Dashboard. */
export default function StockPlanningPage() {
  const {warehouseId} = useDashScope();
  return (
    <div className="rise space-y-5">
      <RefillHeader title="Stock Planning Dashboard" subtitle="Daily demand by product, and what to refill, hold or clear." />
      <RefillTabs />
      <DemandCard warehouseId={warehouseId} />
      <MovementCard warehouseId={warehouseId} />
    </div>
  );
}
