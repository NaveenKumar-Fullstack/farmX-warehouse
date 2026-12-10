'use client';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {ChevronDown, Trash2} from 'lucide-react';
import {type FlowConfig, GFCard, GFHero, GFPage, GFTabs} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, ProductCell, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {Movement} from '@/mocks/refill.mock';
import {reportsRepository, type ReportsData} from '@/repositories/reports.repository';
import {toast} from '@/store';

/** Figma "Planning & Reports" guided flow (12 / 1 – 8). */
export const REPORTS_FLOW: FlowConfig = {
  module: 'Planning & Reports',
  num: '12',
  base: '/reports',
  steps: [
    {slug: '', label: 'Inventory Planning', code: 'W21.01-W21.10'},
    {slug: 'dashboard', label: 'Reports Dashboard', code: 'W24.01'},
    {slug: 'operational', label: 'Operational Reports', code: 'W24.02'},
    {slug: 'inventory', label: 'Inventory Reports', code: 'W24.03'},
    {slug: 'logistics', label: 'Logistics Reports', code: 'W24.04'},
    {slug: 'vendor', label: 'Vendor Reports', code: 'W24.05'},
    {slug: 'finance', label: 'Finance Reports - View', code: 'W24.06'},
    {slug: 'custom', label: 'Custom / Scheduled Reports', code: 'W24.07'},
  ],
  prevOut: {label: 'Vendor Portal Overview', href: '/vendors/portal'},
  nextOut: {label: 'Team & Tasks', href: '/team'},
};

const useReports = () => useResource(reportsRepository.data);
type Res = ReturnType<typeof useReports>;
const Loading = ({res}: {res: Res}) => (res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : <PageSkeleton />);
const SUB = 'Filter warehouse, period and batch; export documented operational values.';

/* ---------------- charts ---------------- */
function AreaTrend({values, color = '#ff5a14', h = 150, dots = true}: {values: number[]; color?: string; h?: number; dots?: boolean}) {
  const W = 960;
  const lo = Math.min(...values) * 0.75;
  const hi = Math.max(...values) * 1.08;
  const x = (i: number) => 48 + (i * (W - 80)) / (values.length - 1);
  const y = (v: number) => 14 + (1 - (v - lo) / (hi - lo)) * (h - 34);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  const id = `g${color.slice(1)}`;
  return (
    <svg viewBox={`0 0 ${W} ${h}`} className="w-full" style={{height: h}} preserveAspectRatio="none" role="img" aria-label="Trend">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.3, 0.6, 0.9].map(t => (
        <line key={t} x1="30" x2={W - 20} y1={h * t} y2={h * t} stroke="var(--line)" strokeDasharray="4 6" />
      ))}
      <path d={`${line} L${x(values.length - 1)},${h} L${x(0)},${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      {dots
        ? values.map((v, i) => <ellipse key={i} cx={x(i)} cy={y(v)} rx="6" ry="3.5" fill="var(--surface)" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />)
        : null}
    </svg>
  );
}

function PairBars({data, days, h = 150}: {data: [number, number][]; days: string[]; h?: number}) {
  const max = Math.max(...data.flat());
  return (
    <div>
      <div className="flex items-end gap-[3%]" style={{height: h}}>
        {data.map(([a, b], i) => (
          <div key={days[i]} className="flex h-full flex-1 items-end gap-[6%]">
            <span className="flex-1 rounded-t-[3px] bg-[#ff6a1f]" style={{height: `${(a / max) * 100}%`}} title={`${days[i]} inbound ${a}`} />
            <span className="flex-1 rounded-t-[3px] bg-[#ffa66e]" style={{height: `${(b / max) * 100}%`}} title={`${days[i]} outbound ${b}`} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[0.66rem] text-ink-3">
        {days.map(d => (
          <span key={d}>{d}</span>
        ))}
      </div>
    </div>
  );
}

function Ring({pct}: {pct: number}) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const main = (pct - 18) / 100;
  const segs = [
    {v: main, col: '#ff5a14'},
    {v: 0.18, col: '#ff8a3d'},
    {v: 0.1, col: '#ffc49a'},
  ];
  let off = 0;
  return (
    <svg viewBox="0 0 140 140" className="size-[140px]" role="img" aria-label={`Fill rate ${pct}%`}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="#eef0f3" strokeWidth="18" />
      {segs.map((s, i) => {
        const len = s.v * c;
        const el = <circle key={i} cx="70" cy="70" r={r} fill="none" stroke={s.col} strokeWidth="18" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} />;
        off += len;
        return el;
      })}
    </svg>
  );
}

function ScoreBar({label, pct, className}: {label: string; pct: number; className?: string}) {
  return (
    <div className={cn('grid grid-cols-[110px_1fr_40px] items-center gap-3 text-[0.74rem]', className)}>
      <span className="text-ink-2">{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff5a14,#ffa66e)]" style={{width: `${pct}%`}} />
      </span>
      <b className="text-right">{pct}%</b>
    </div>
  );
}

/** "Product image & SKU …" table used under every report. */
function RowsTable({rows}: {rows: ReportsData['rows']}) {
  const router = useRouter();
  return (
    <RTable head={['Product image & SKU', 'Brand · Batch', 'Warehouse location', 'Stock', 'Movement', 'Action']}>
      {rows.map(r => (
        <tr key={r.batch}>
          <RTd>
            <ProductCell name={r.product} sku={r.sku} emoji={r.emoji} />
          </RTd>
          <RTd>
            <p>{r.brand}</p>
            <p className="text-[0.72rem] text-ink-3">
              {r.batch} · {r.expiry}
            </p>
          </RTd>
          <RTd>{r.location}</RTd>
          <RTd>
            <b>{r.stock.toLocaleString('en-IN')}</b> {r.unit}
          </RTd>
          <RTd>
            <Tag>{r.movement}</Tag>
          </RTd>
          <RTd>
            <SmallBtn arrow onClick={() => router.push(`/in-stock/batch/${encodeURIComponent(r.batch)}`)}>
              View batch
            </SmallBtn>
          </RTd>
        </tr>
      ))}
    </RTable>
  );
}

function exportCsv(name: string, rows: ReportsData['rows']) {
  const lines = [['SKU', 'Product', 'Brand', 'Batch', 'Expiry', 'Location', 'Stock', 'Unit', 'Movement'], ...rows.map(r => [r.sku, r.product, r.brand, r.batch, r.expiry, r.location, r.stock, r.unit, r.movement])];
  const blob = new Blob([lines.map(l => l.map(c => `"${c}"`).join(',')).join('\n')], {type: 'text/csv'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast.success('Export ready', `${rows.length} rows · ${name}.csv`);
}
const ExportBtn = ({name, rows}: {name: string; rows: ReportsData['rows']}) => (
  <button type="button" onClick={() => exportCsv(name, rows)} className="mt-3 inline-flex h-10 items-center rounded-xl border border-line bg-surface px-5 text-[0.84rem] font-semibold shadow-card hover:border-brand">
    Export CSV (demo)
  </button>
);

/* ---------------- 12 / 1 Inventory Planning ---------------- */
const MOVES: Movement[] = ['Low Stock', 'Fast Moving', 'Moderate', 'Slow Moving', 'Dead Stock'];
const sel = 'h-11 w-full appearance-none rounded-xl border border-line bg-surface pr-9 pl-3 text-[0.86rem] shadow-card outline-none focus:border-brand';

export function PlanningScreen() {
  const router = useRouter();
  const res = useReports();
  const [sku, setSku] = useState('FX-VET-121');
  const [win, setWin] = useState('7 days');
  const [move, setMove] = useState<Movement>('Low Stock');
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const base = d.forecast[sku] ?? [];
  const n = Number(win.split(' ')[0]);
  const values = n === 7 ? base : Array.from({length: n === 14 ? 10 : 12}, (_, i) => Math.round(base[i % base.length]! * (0.92 + i * 0.02)));
  const rows = move === 'Low Stock' ? d.planItems.filter(i => i.stock < i.minimum) : d.planItems.filter(i => i.movement === move);
  const hero = (
    <>
      <GFHero module="Planning & Reports" title="Planning & Reports" subtitle="Demand forecasting, configurable SKU time windows, warehouse/C&F and logistics performance." />
      <GFTabs cfg={REPORTS_FLOW} />
    </>
  );
  return (
    <GFPage cfg={REPORTS_FLOW} slug="" hero={hero}>
      <div className="grid gap-3 xl:grid-cols-[0.75fr_1.25fr]">
        <GFCard title="Forecast by SKU">
          <AreaTrend values={values} h={130} dots />
          <div className="mt-6 grid grid-cols-[1.2fr_0.8fr] gap-2">
            <label>
              <span className="mb-1.5 block text-[0.72rem] font-semibold">SKU</span>
              <span className="relative block">
                <select aria-label="SKU" value={sku} onChange={e => setSku(e.target.value)} className={sel}>
                  {d.planItems.map(i => (
                    <option key={i.sku} value={i.sku}>
                      {i.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
              </span>
            </label>
            <label>
              <span className="mb-1.5 block text-[0.72rem] font-semibold">Time window</span>
              <span className="relative block">
                <select aria-label="Time window" value={win} onChange={e => setWin(e.target.value)} className={sel}>
                  {['7 days', '14 days', '30 days'].map(o => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
                <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
              </span>
            </label>
          </div>
        </GFCard>
        <GFCard title="Inventory movement classification">
          <div role="tablist" className="mb-4 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-line bg-surface p-1 shadow-card">
            {MOVES.map(m => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={move === m}
                onClick={() => setMove(m)}
                className={cn('rounded-lg px-4 py-2 text-[0.78rem] font-semibold transition', move === m ? 'bg-surface text-brand shadow-[0_2px_10px_-3px_rgba(0,0,0,.25)]' : 'text-ink-2 hover:text-ink')}>
                {m}
              </button>
            ))}
          </div>
          <RTable head={['Product image & SKU', 'Brand · Batch', 'Warehouse location', 'Stock', 'Movement', 'Action']} minW={640}>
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
                    <SmallBtn arrow onClick={() => router.push(`/in-stock/batch/${encodeURIComponent(r.batch)}`)}>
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
          <p className="mt-2 text-[0.66rem] text-ink-3">Movement thresholds are business configurable; labels and counts are sample data, not live rules.</p>
        </GFCard>
      </div>
    </GFPage>
  );
}

/* ---------------- 12 / 2 Reports Dashboard ---------------- */
export function ReportsDashboardScreen() {
  const res = useReports();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const box = 'rounded-[18px] border border-line bg-surface p-4 shadow-card';
  return (
    <GFPage cfg={REPORTS_FLOW} slug="dashboard" section="Reports Dashboard" sectionSub="Warehouse, C&F and logistics performance with distinctive KPI views.">
      <GFCard title="Report visuals">
        <div className="grid gap-3 lg:grid-cols-3">
          <div className={box}>
            <h4 className="mb-3 text-[0.86rem] font-bold">Warehouse throughput</h4>
            <PairBars data={d.throughput} days={d.days} h={140} />
          </div>
          <div className={box}>
            <h4 className="text-[0.86rem] font-bold">C&amp;F fill rate</h4>
            <div className="grid place-items-center py-3" title={`${d.fillRate}% fill rate`}>
              <Ring pct={d.fillRate} />
            </div>
          </div>
          <div className={box}>
            <h4 className="mb-3 text-[0.86rem] font-bold">Logistics ETA accuracy</h4>
            <AreaTrend values={d.eta} color="#4f8fd6" h={140} />
          </div>
        </div>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 12 / 3 – 6 Operational / Inventory / Logistics / Vendor ---------------- */
export function ReportScreen({slug}: {slug: 'operational' | 'inventory' | 'logistics' | 'vendor'}) {
  const res = useReports();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const title = {operational: 'Operational Reports', inventory: 'Inventory Reports', logistics: 'Logistics Reports', vendor: 'Vendor Reports'}[slug];
  return (
    <GFPage cfg={REPORTS_FLOW} slug={slug} section={title} sectionSub={SUB}>
      <GFCard title="Report analytics">
        {slug === 'operational' ? (
          <div className="mb-4 grid gap-4 md:grid-cols-2">
            <ScoreBar label="Vendor scorecard" pct={d.scores.vendor} />
            <ScoreBar label="Compliance" pct={d.scores.compliance} />
          </div>
        ) : slug === 'vendor' ? (
          <div className="mb-4 space-y-2">
            <ScoreBar label="Vendor scorecard" pct={d.scores.vendor} />
            <ScoreBar label="Compliance" pct={d.scores.compliance} />
          </div>
        ) : slug === 'inventory' ? (
          <div className="mb-3">
            <AreaTrend values={d.inventoryTrend} h={170} />
          </div>
        ) : (
          <div className="mb-3">
            <PairBars data={d.throughput} days={d.days} h={150} />
          </div>
        )}
        <RowsTable rows={d.rows} />
        <ExportBtn name={slug === 'vendor' ? 'vendor-report' : `${slug}-report`} rows={d.rows} />
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 12 / 7 & 8 Finance Reports - View / Custom & Scheduled ---------------- */
export function ScheduleScreen({slug}: {slug: 'finance' | 'custom'}) {
  const res = useReports();
  const [form, setForm] = useState({type: slug === 'finance' ? 'Inventory' : 'Inventory', frequency: 'Daily', warehouse: 'All authorized', recipient: 'Warehouse Manager'});
  const [busy, setBusy] = useState(false);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const set = (k: keyof typeof form) => (v: string) => setForm(f => ({...f, [k]: v}));
  const save = async () => {
    setBusy(true);
    try {
      const s = await reportsRepository.saveSchedule(form);
      toast.success('Schedule saved', `${s.id} · ${s.type} · ${s.frequency} → ${s.recipient}`);
      res.retry();
    } catch (e) {
      toast.error('Could not save schedule', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  const Sel = ({label, value, options, k}: {label: string; value: string; options: string[]; k: keyof typeof form}) => (
    <label className="block">
      <span className="mb-1.5 block text-[0.72rem] font-semibold">{label}</span>
      <span className="relative block">
        <select aria-label={label} value={value} onChange={e => set(k)(e.target.value)} className="h-10 w-full appearance-none rounded-lg border border-line bg-surface px-3 pr-9 text-[0.84rem] outline-none focus:border-brand">
          {options.map(o => (
            <option key={o}>{o}</option>
          ))}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
      </span>
    </label>
  );
  return (
    <GFPage cfg={REPORTS_FLOW} slug={slug} section="Custom / Scheduled Reports" sectionSub="Choose report filters and schedule distribution to permitted recipients.">
      <GFCard title="Configure report">
        <div className="grid gap-x-3 gap-y-3 md:grid-cols-2">
          <Sel label="Report type" value={form.type} options={d.options.types} k="type" />
          <Sel label="Frequency" value={form.frequency} options={d.options.frequencies} k="frequency" />
          <Sel label="Warehouse" value={form.warehouse} options={d.options.warehouses} k="warehouse" />
          <label className="block">
            <span className="mb-1.5 block text-[0.72rem] font-semibold">Recipient role</span>
            <input value={form.recipient} onChange={e => set('recipient')(e.target.value)} className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.84rem] outline-none focus:border-brand" />
          </label>
        </div>
        <button type="button" disabled={busy} onClick={save} className={cn(orangeBtn, 'mt-3 px-5')}>
          {busy ? 'Saving…' : 'Save schedule'}
        </button>
      </GFCard>
      {slug === 'custom' ? (
        <GFCard title="Scheduled reports">
          <RTable head={['Schedule', 'Report type', 'Frequency', 'Warehouse', 'Recipient role', 'Next run', '']}>
            {d.schedules.map(s => (
              <tr key={s.id}>
                <RTd className="font-semibold">{s.id}</RTd>
                <RTd>{s.type}</RTd>
                <RTd>{s.frequency}</RTd>
                <RTd>{s.warehouse}</RTd>
                <RTd>{s.recipient}</RTd>
                <RTd>{s.next}</RTd>
                <RTd>
                  <button
                    type="button"
                    aria-label={`Remove ${s.id}`}
                    onClick={async () => {
                      await reportsRepository.removeSchedule(s.id);
                      toast.success('Schedule removed', s.id);
                      res.retry();
                    }}
                    className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-red-soft hover:text-red">
                    <Trash2 size={14} />
                  </button>
                </RTd>
              </tr>
            ))}
          </RTable>
        </GFCard>
      ) : null}
    </GFPage>
  );
}
