'use client';
import {useState} from 'react';
import {ProductCell, RefillCard, RefillHeader, RefillTabs, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {Movement} from '@/mocks/refill.mock';
import {refillRepository} from '@/repositories/refill.repository';

const MOVES: Movement[] = ['Low Stock', 'Fast Moving', 'Moderate', 'Slow Moving', 'Dead Stock'];
const PERIODS = ['7 days', '14 days', '30 days'];

/** Smooth-ish area trend of daily demand. */
function Trend({values}: {values: number[]}) {
  const W = 960;
  const H = 150;
  const lo = Math.min(...values) * 0.7;
  const hi = Math.max(...values) * 1.08;
  const x = (i: number) => 48 + (i * (W - 72)) / (values.length - 1);
  const y = (v: number) => 14 + (1 - (v - lo) / (hi - lo)) * (H - 28);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[170px] w-full" preserveAspectRatio="none" role="img" aria-label="Demand trend">
      <defs>
        <linearGradient id="demandFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff5a14" stopOpacity=".2" />
          <stop offset="1" stopColor="#ff5a14" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map(t => (
        <line key={t} x1="30" x2={W - 20} y1={H * t} y2={H * t} stroke="var(--line)" strokeDasharray="4 6" />
      ))}
      <path d={`${line} L${x(values.length - 1)},${H} L${x(0)},${H} Z`} fill="url(#demandFill)" />
      <path d={line} fill="none" stroke="#ff5a14" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      {values.map((v, i) => (
        <ellipse key={i} cx={x(i)} cy={y(v)} rx="7" ry="4" fill="var(--surface)" stroke="#ff5a14" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

const sel = 'h-11 appearance-none rounded-xl border border-line bg-surface pr-9 pl-3 text-[0.86rem] shadow-card outline-none focus:border-brand';

export default function StockPlanningPage() {
  const res = useResource(refillRepository.data);
  const [period, setPeriod] = useState(PERIODS[0]!);
  const [sku, setSku] = useState('FX-VET-121');
  const [move, setMove] = useState<Movement>('Low Stock');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const base = d.demand[sku] ?? [];
  const n = Number(period.split(' ')[0]);
  // Longer periods repeat the weekly shape with a gentle drift so the chart stays readable.
  const values = n === 7 ? base : Array.from({length: n === 14 ? 10 : 12}, (_, i) => Math.round(base[i % base.length]! * (0.9 + i * 0.02)));
  // Low Stock (default) lists everything under minimum, as in the Figma; other chips filter by movement class.
  const rows = move === 'Low Stock' ? d.items.filter(i => i.stock < i.minimum) : d.items.filter(i => i.movement === move);

  return (
    <div className="rise space-y-5">
      <RefillHeader title="Stock Planning Dashboard" subtitle="Forecast- and inventory-logic-driven demand by warehouse; quantity is editable only in the request." />
      <RefillTabs />
      <RefillCard title="Demand trend by SKU">
        <Trend values={values} />
        <div className="mt-4 flex flex-wrap gap-2">
          <label>
            <span className="mb-1.5 block text-[0.72rem] font-semibold">Period</span>
            <span className="relative block">
              <select aria-label="Period" value={period} onChange={e => setPeriod(e.target.value)} className={cn(sel, 'w-[92px]')}>
                {PERIODS.map(p => (
                  <option key={p}>{p}</option>
                ))}
              </select>
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[0.7rem]">▾</span>
            </span>
          </label>
          <label>
            <span className="mb-1.5 block text-[0.72rem] font-semibold">SKU</span>
            <span className="relative block">
              <select aria-label="SKU" value={sku} onChange={e => setSku(e.target.value)} className={cn(sel, 'w-[182px]')}>
                {d.items.map(i => (
                  <option key={i.sku} value={i.sku}>
                    {i.name}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[0.7rem]">▾</span>
            </span>
          </label>
        </div>
      </RefillCard>
      <RefillCard title="Low stock and dead stock actions">
        <div role="tablist" className="mb-4 inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface p-1 shadow-card">
          {MOVES.map(m => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={move === m}
              onClick={() => setMove(m)}
              className={cn('rounded-lg px-4 py-2 text-[0.8rem] font-semibold transition', move === m ? 'bg-surface text-brand shadow-[0_2px_10px_-3px_rgba(0,0,0,.25)]' : 'text-ink-2 hover:text-ink')}>
              {m}
            </button>
          ))}
        </div>
        <RTable head={['Product image & SKU', 'Brand · Batch', 'Warehouse location', 'Stock', 'Movement', 'Action']}>
          {rows.length ? (
            rows.map(r => (
              <tr key={r.sku}>
                <RTd>
                  <ProductCell name={r.name} sku={r.sku} emoji={r.emoji} />
                </RTd>
                <RTd>
                  <p>{r.brand}</p>
                  <p className="text-[0.72rem] text-ink-3">
                    {r.batch} · {r.expiry}
                  </p>
                </RTd>
                <RTd>{r.location}</RTd>
                <RTd>
                  <b>{r.stock}</b> {r.unit}
                </RTd>
                <RTd>
                  <Tag>{r.movement}</Tag>
                </RTd>
                <RTd>
                  <SmallBtn arrow href={`/storage?q=${encodeURIComponent(r.batch)}`}>
                    View batch
                  </SmallBtn>
                </RTd>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={6} className="py-8 text-center text-ink-3">
                No SKUs in this movement class.
              </td>
            </tr>
          )}
        </RTable>
        <p className="mt-2 text-[0.68rem] text-ink-3">Movement thresholds are business configurable; labels and counts are sample data, not live rules.</p>
      </RefillCard>
    </div>
  );
}
