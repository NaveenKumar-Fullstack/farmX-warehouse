'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {AlertTriangle, CheckCircle2, ChevronsUpDown, Download, Eye, Filter, Lock, Network, RefreshCw, Search, ShieldCheck, ShieldHalf, ShoppingCart, SlidersHorizontal, Sigma, Tag as TagIcon, Timer, Truck, Warehouse} from 'lucide-react';
import {Box, OpsHead, Pager, Tag, downloadCsv, usePaged} from '@/components/ops/OpsKit';
import {Icon} from '@/components/ui/Icon';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Row = OpsDb['atp']['rows'][number];
const CATS = ['Cattle Feed', 'Poultry Premix', 'Raw Grains', 'Cold Vaccines'];
/** ATP = On-Hand − Reserved − Safety − Quarantine + In-Transit (ETA < 24h). */
const atpOf = (r: Row) => Math.max(r.onHand - r.reserved - r.safety - r.qc + r.pipeline, 0);
const health = (r: Row) => {
  const pct = atpOf(r) / Math.max(r.onHand, 1);
  if (pct < 0.1) return {label: 'Critical', cls: 'bg-red-soft text-red'};
  if (r.sync === 'Throttled') return {label: 'Low Buffer', cls: 'bg-amber-soft text-[#b45309]'};
  // Cold-chain stock is allocated faster than it can be replenished.
  if (pct < 0.35 || r.zone.includes('°C')) return {label: 'High Demand', cls: 'bg-amber-soft text-[#b45309]'};
  return {label: 'Healthy', cls: 'bg-green-soft text-green'};
};

export default function AtpPage() {
  const {data: d, update, status, error, retry} = useOps('atp');
  const [cat, setCat] = useState('all');
  const [hub, setHub] = useState('CW01 - Central');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [edit, setEdit] = useState<Row | null>(null);
  const [view, setView] = useState<Row | null>(null);
  const [rules, setRules] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.rows ?? []).filter(r => (cat === 'all' || r.category === cat) && (hub === 'all' || r.hub === hub) && (!n || `${r.sku} ${r.name} ${r.lot}`.toLowerCase().includes(n)));
  }, [d, cat, hub, q]);
  const pg = usePaged(rows, 5, `${cat}${hub}${q}`);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const sum = (k: 'onHand' | 'reserved' | 'safety' | 'pipeline' | 'qc') => d.rows.reduce((t, r) => t + r[k], 0);
  const physical = sum('onHand');
  const net = d.rows.reduce((t, r) => t + atpOf(r), 0);
  const totalUnits = d.nodes.reduce((t, n) => t + n.units, 0);
  const hubs = [...new Set(d.rows.map(r => r.hub))];

  const sync = () => {
    setSyncing(true);
    setTimeout(() => {
      update(x => ({...x, synced: 'just now'}));
      setSyncing(false);
      toast.success('Storefront synced', `${d.rows.filter(r => r.sync === 'Live').length} SKUs pushed to Shopify & FarmX app`);
    }, 800);
  };
  const saveRow = () => {
    if (!edit) return;
    if (edit.safety < 0 || edit.safety > edit.onHand) return toast.error('Safety buffer must be between 0 and on-hand');
    update(x => ({...x, rows: x.rows.map(r => (r.id === edit.id ? edit : r))}));
    toast.success('Buffer updated', `${edit.name}: ATP now ${fmt(atpOf(edit))}`);
    setEdit(null);
  };

  return (
    <div className="rise space-y-5">
      <OpsHead
        crumbs={['Core Operations', 'Order Fulfilment', 'W3.13 Available-to-Promise (ATP)']}
        title="Available-to-Promise (ATP) Inventory"
        badge={<span className="rounded-md bg-surface-2 px-2 py-0.5 text-[0.74rem] font-semibold text-ink-2">Live W3 Engine</span>}
        subtitle="Real-time sellable inventory calculations across multi-nodal warehouses after active pick reservations, safety buffers, transit pipelines, and quarantine holds."
        actions={
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-[0.84rem] shadow-card">
                <span className="size-2 rounded-full bg-green" /> Storefront Synced: <b>{d.synced}</b>
              </span>
              <button onClick={sync} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-soft px-3 text-[0.86rem] font-semibold">
                <RefreshCw size={15} className={cn(syncing && 'animate-spin')} /> Sync Now
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => (downloadCsv('farmx-atp.csv', ['SKU', 'Name', 'Hub', 'On-hand', 'Reserved', 'Safety', 'Pipeline', 'QC', 'Net ATP', 'Sync'], rows.map(r => [r.sku, r.name, r.hub, r.onHand, r.reserved, r.safety, r.pipeline, r.qc, atpOf(r), r.sync])), toast.success('ATP exported', `${rows.length} SKUs`))} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-soft px-3 text-[0.86rem] font-semibold">
                <Download size={15} /> Export CSV
              </button>
              <button onClick={() => setRules(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#b23a0b] px-3 text-[0.86rem] font-semibold text-white">
                <SlidersHorizontal size={15} /> Buffer Rules
              </button>
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {(
          [
            ['Physical stock', physical, Warehouse, 'text-ink-2', <span key="p">On-floor assets <b className="text-green">+3.2% vs wk</b></span>, ''],
            ['Reserved', sum('reserved'), Lock, 'text-amber', <span key="r" className="rounded bg-amber-soft px-1.5 text-[#b45309]">Picking / Packing ({((sum('reserved') / physical) * 100).toFixed(1)}%)</span>, ''],
            ['Safety buffer', sum('safety'), ShieldHalf, 'text-blue', <span key="s" className="rounded bg-blue-soft px-1.5 text-blue">Node Protection</span>, ''],
            ['In-transit', sum('pipeline'), Truck, 'text-blue', <span key="t" className="rounded bg-blue-soft px-1.5 text-blue">ETA &lt; 24h (Dock In)</span>, ''],
            ['Quarantine', sum('qc'), AlertTriangle, 'text-red', <span key="q" className="rounded bg-red-soft px-1.5 text-red">QC Lab Hold</span>, 'text-red'],
          ] as const
        ).map(([label, v, I, ic, foot, vc]) => (
          <Box key={label} className="p-4">
            <p className="flex items-start justify-between text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
              {label} <I size={18} className={ic} />
            </p>
            <b className={cn('mt-2 block text-[1.7rem]', vc)}>{fmt(v)}</b>
            <p className="mt-1 text-[0.76rem] text-ink-2">{foot}</p>
          </Box>
        ))}
        <div className="relative overflow-hidden rounded-2xl bg-[#0f6b47] p-4 text-white shadow-card">
          <p className="flex items-start justify-between text-[0.72rem] font-semibold tracking-[0.06em] uppercase">
            Net ATP (Sellable) <TagIcon size={18} />
          </p>
          <b className="mt-2 block text-[1.7rem]">{fmt(net)}</b>
          <p className="mt-1 flex justify-between text-[0.76rem]">
            Availability Rate <b className="rounded bg-white/15 px-1.5">{((net / physical) * 100).toFixed(1)}%</b>
          </p>
        </div>
      </div>

      <Box className="flex flex-wrap items-center gap-2 p-3">
        {searching ? (
          <label className="flex h-10 min-w-56 items-center gap-2 rounded-lg bg-blue-soft/70 px-3">
            <Search size={16} />
            <input autoFocus value={q} onChange={e => setQ(e.target.value)} onBlur={() => !q && setSearching(false)} placeholder="SKU, name or lot…" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
          </label>
        ) : (
          <button onClick={() => setSearching(true)} aria-label="Search" className="grid size-10 place-items-center rounded-lg bg-surface-2">
            <Search size={16} />
          </button>
        )}
        <label className="relative flex h-10 items-center rounded-lg bg-surface-2">
          <select value={hub} onChange={e => setHub(e.target.value)} aria-label="Warehouse" className="h-full appearance-none bg-transparent pr-8 pl-3 text-[0.88rem] font-semibold outline-none">
            <option value="all">All Warehouses</option>
            {hubs.map(h => (
              <option key={h} value={h}>
                {h === 'CW01 - Central' ? 'CW01 - Central Warehouse' : h}
              </option>
            ))}
          </select>
          <ChevronsUpDown size={15} className="pointer-events-none absolute right-2.5" />
        </label>
        <span className="inline-flex h-10 items-center gap-2 rounded-lg bg-surface-2 px-3 text-[0.88rem] font-semibold">
          All Storage Types <Filter size={15} />
        </span>
        <div className="no-scrollbar flex flex-1 gap-1.5 overflow-x-auto">
          {[['all', `All (${d.rows.length} SKUs)`] as const, ...CATS.map(c => [c, c] as const)].map(([id, l]) => (
            <button key={id} onClick={() => setCat(id)} className={cn('h-9 shrink-0 rounded-lg px-3 text-[0.84rem] font-semibold', cat === id ? 'bg-[#b23a0b] text-white' : 'bg-surface-2 text-ink-2')}>
              {l}
            </button>
          ))}
        </div>
      </Box>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-blue/20 bg-blue-soft/60 px-4 py-3 text-[0.84rem]">
        <span className="flex-1">
          <span className="flex items-center gap-1 font-bold text-ink-2">
            <Sigma size={15} className="text-brand" /> ATP COMPUTATION LOGIC:
          </span>
          <code className="mt-1 inline-block rounded bg-surface px-2 py-1 font-mono text-[0.8rem]">ATP = On-Hand - Reserved - Safety Stock - Quarantine + In-Transit (ETA &lt; 24h)</code>
        </span>
        {(
          [
            ['bg-green', 'Buffer Safe (>35%)'],
            ['bg-amber', 'Allocation Pressure'],
            ['bg-red', 'Critical Shortfall (<10%)'],
          ] as const
        ).map(([c, l]) => (
          <span key={l} className="inline-flex items-center gap-1.5 text-ink-2">
            <span className={cn('size-2 rounded-full', c)} /> {l}
          </span>
        ))}
      </div>

      <Box className="overflow-hidden">
        {pg.shown.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-[0.86rem]">
              <thead className="bg-table-head text-[0.72rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                <tr>
                  <th className="px-4 py-3.5">SKU &amp; Formulation</th>
                  <th className="px-3 py-3.5">Storage Hub / Zone</th>
                  <th className="px-3 py-3.5 text-right">Physical On-Hand</th>
                  <th className="bg-amber-soft/40 px-3 py-3.5 text-right">Reserved (Pick)</th>
                  <th className="px-3 py-3.5 text-right">Safety Buffer</th>
                  <th className="px-3 py-3.5 text-right">Pipeline (24H)</th>
                  <th className="px-3 py-3.5 text-right">QC Hold</th>
                  <th className="bg-green-soft/40 px-3 py-3.5 text-right">Net ATP (Sellable)</th>
                  <th className="px-3 py-3.5 text-center">Storefront Sync</th>
                  <th className="px-4 py-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pg.shown.map(r => {
                  const h = health(r);
                  return (
                    <tr key={r.id} className="hover:bg-surface-2">
                      <td className="max-w-[230px] px-4 py-4">
                        <span className="flex items-start gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-soft text-brand">
                            <Icon name={r.icon} size={17} />
                          </span>
                          <span>
                            <b className="block">{r.name}</b>
                            <span className="font-mono text-[0.74rem] text-ink-2">
                              {r.sku} • {r.lot}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-4">
                        <b className="block">{r.hub}</b>
                        <span className="text-[0.78rem] text-ink-2">{r.zone}</span>
                      </td>
                      <td className="px-3 py-4 text-right">{fmt(r.onHand)}</td>
                      <td className="bg-amber-soft/30 px-3 py-4 text-right text-[#c2410c]">{fmt(r.reserved)}</td>
                      <td className="px-3 py-4 text-right text-blue">{fmt(r.safety)}</td>
                      <td className="px-3 py-4 text-right text-blue">+{fmt(r.pipeline)}</td>
                      <td className="px-3 py-4 text-right">{fmt(r.qc)}</td>
                      <td className="bg-green-soft/30 px-3 py-4 text-right">
                        <b className="text-[1.05rem] text-[#0f6b47] dark:text-green">{fmt(atpOf(r))}</b> <span className={cn('ml-1 rounded px-1.5 py-0.5 text-[0.7rem] font-semibold', h.cls)}>{h.label}</span>
                      </td>
                      <td className="px-3 py-4 text-center">
                        <button
                          onClick={() => (update(x => ({...x, rows: x.rows.map(y => (y.id === r.id ? {...y, sync: y.sync === 'Live' ? 'Throttled' : 'Live'} : y))})), toast.info(`${r.sku} ${r.sync === 'Live' ? 'throttled' : 'live'} on storefront`))}
                          className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.78rem] font-semibold', r.sync === 'Live' ? 'bg-green-soft text-green' : 'bg-muted text-ink-2')}>
                          {r.sync === 'Live' ? <CheckCircle2 size={13} /> : <RefreshCw size={13} />} {r.sync}
                        </button>
                      </td>
                      <td className="px-4 py-4">
                        <span className="flex justify-center gap-3 text-ink-2">
                          {r.sync === 'Throttled' ? (
                            <button onClick={() => (update(x => ({...x, rows: x.rows.map(y => (y.id === r.id ? {...y, pipeline: y.pipeline + 200} : y))})), toast.success('Replenishment ordered', `+200 units of ${r.sku} in pipeline`))} aria-label={`Replenish ${r.sku}`} className="text-[#c2410c] hover:brightness-110">
                              <ShoppingCart size={17} />
                            </button>
                          ) : (
                            <button onClick={() => setEdit({...r})} aria-label={`Adjust buffer for ${r.sku}`} className="hover:text-brand">
                              <SlidersHorizontal size={17} />
                            </button>
                          )}
                          <button onClick={() => setView(r)} aria-label={`View ${r.sku}`} className="hover:text-brand">
                            <Eye size={17} />
                          </button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No SKUs match" />
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-[0.86rem]">
          <span className="flex-1 text-ink-2">
            Showing <b className="text-ink">{pg.from} - {pg.to}</b> of <b className="text-ink">{rows.length}</b> SKUs monitored in real-time
          </span>
          <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} />
        </div>
      </Box>

      <div className="grid gap-5 xl:grid-cols-2">
        <Box className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck size={20} className="text-brand" />
            <p className="flex-1 text-[1.15rem] font-semibold">Storefront Allocation Safety Rules</p>
            <Tag tone="green">Automated Guardrails ON</Tag>
          </div>
          <p className="mt-2 text-[0.9rem] text-ink-2">Rules protect from farm-level overselling during peak rural sowing cycles and flash buying rushes.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-surface-2 p-4">
              <p className="flex items-center gap-1.5 font-semibold">
                <Timer size={15} className="text-brand" /> Cart Hold Lease Duration
              </p>
              <b className="text-[1.6rem] text-brand">{d.cartLeaseMins} Mins</b>
              <p className="text-[0.82rem] text-ink-2">Unchecked shopping cart allocations expire and auto-revert to ATP.</p>
            </div>
            <div className="rounded-xl bg-surface-2 p-4">
              <p className="font-semibold">
                <span className="text-blue">!</span> Dynamic Buffer Throttling
              </p>
              <b className="text-[1.6rem] text-brand">{d.floorPct}% Floor</b>
              <p className="text-[0.82rem] text-ink-2">Storefront cuts off &apos;Instant Buy&apos; when physical inventory hits {d.floorPct}% safety margin.</p>
            </div>
          </div>
          <p className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[0.84rem]">
            <span className="inline-flex items-center gap-1.5 text-ink-2">
              <CheckCircle2 size={15} className="text-green" /> B2B API Endpoint connected to Shopify &amp; FarmX Mobile Farmer App
            </span>
            <button onClick={() => setRules(true)} className="font-semibold text-[#c2410c]">
              Configure Rules →
            </button>
          </p>
        </Box>
        <Box className="p-5">
          <div className="flex items-center gap-2">
            <Network size={20} className="text-brand" />
            <p className="flex-1 text-[1.15rem] font-semibold">Regional Node Distribution</p>
            <span className="text-[0.84rem] text-ink-2">{d.nodes.length} Nodes</span>
          </div>
          <p className="mt-3 flex justify-between text-[0.84rem]">
            Node Network Share <b>{fmt(totalUnits)} Units Active</b>
          </p>
          <div className="mt-2 flex h-3 overflow-hidden rounded-full">
            {d.nodes.map(n => (
              <span key={n.name} style={{width: `${(n.units / totalUnits) * 100}%`, background: n.tone}} />
            ))}
          </div>
          <ul className="mt-4 space-y-2.5">
            {d.nodes.map(n => (
              <li key={n.name} className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-3">
                <span className="size-3 rounded-full" style={{background: n.tone}} />
                <span className="flex-1">
                  <b className="block text-[0.9rem]">{n.name}</b>
                  <span className="text-[0.78rem] text-ink-2">{n.sub}</span>
                </span>
                <span className="text-right">
                  <b className="block">{fmt(n.units)} Units</b>
                  <span className="text-[0.78rem] font-semibold" style={{color: n.tone}}>
                    {fmt(Math.round(n.units * 0.725))} ATP (72%)
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between text-[0.84rem]">
            <span>
              Intra-node transfer pipeline: <b>{fmt(sum('pipeline'))} units en-route</b>
            </span>
            <Link href="/transfer" className="font-semibold text-[#c2410c]">
              Transfer Orders ↗
            </Link>
          </p>
        </Box>
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} label="Adjust buffer" className="max-w-md p-6">
        {edit ? (
          <>
            <p className="text-[1.15rem] font-semibold">{edit.name}</p>
            <p className="text-[0.86rem] text-ink-2">
              {edit.sku} · {edit.hub}
            </p>
            {(
              [
                ['safety', 'Safety buffer'],
                ['qc', 'QC hold'],
                ['pipeline', 'In-transit (ETA < 24h)'],
              ] as const
            ).map(([k, l]) => (
              <label key={k} className="mt-3 block">
                <span className="mb-1 block text-[0.86rem] font-semibold">{l}</span>
                <input type="number" min={0} value={edit[k]} onChange={e => setEdit({...edit, [k]: Math.max(0, Math.floor(Number(e.target.value) || 0))})} className="h-10 w-full rounded-lg border border-line bg-surface-2 px-3 outline-none focus:border-brand" />
              </label>
            ))}
            <p className="mt-4 rounded-xl bg-green-soft px-4 py-3 font-semibold text-[#0f6b47]">New net ATP: {fmt(atpOf(edit))}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setEdit(null)}>
                Cancel
              </Button>
              <Button onClick={saveRow}>Save</Button>
            </div>
          </>
        ) : null}
      </Modal>
      <Modal open={!!view} onClose={() => setView(null)} label="SKU" className="max-w-md p-6">
        {view ? (
          <>
            <p className="text-[1.15rem] font-semibold">{view.name}</p>
            <p className="font-mono text-[0.82rem] text-ink-2">
              {view.sku} · {view.lot}
            </p>
            <ul className="mt-4 space-y-1.5 text-[0.9rem]">
              {(
                [
                  ['On-hand', view.onHand, ''],
                  ['− Reserved', view.reserved, 'text-[#c2410c]'],
                  ['− Safety buffer', view.safety, 'text-blue'],
                  ['− Quarantine', view.qc, 'text-red'],
                  ['+ In-transit', view.pipeline, 'text-blue'],
                ] as const
              ).map(([k, v, c]) => (
                <li key={k} className="flex justify-between">
                  <span className="text-ink-2">{k}</span>
                  <b className={c}>{fmt(v)}</b>
                </li>
              ))}
              <li className="flex justify-between border-t border-line pt-2 text-[1.05rem]">
                <b>= Net ATP</b>
                <b className="text-[#0f6b47]">{fmt(atpOf(view))}</b>
              </li>
            </ul>
            <Button className="mt-5 w-full" onClick={() => setView(null)}>
              Close
            </Button>
          </>
        ) : null}
      </Modal>
      <Modal open={rules} onClose={() => setRules(false)} label="Buffer rules" className="max-w-md p-6">
        <p className="text-[1.15rem] font-semibold">Storefront buffer rules</p>
        <label className="mt-4 block">
          <span className="mb-1 flex justify-between text-[0.86rem] font-semibold">
            Cart hold lease <span>{d.cartLeaseMins} min</span>
          </span>
          <input type="range" min={5} max={60} step={5} value={d.cartLeaseMins} onChange={e => update(x => ({...x, cartLeaseMins: Number(e.target.value)}))} className="w-full accent-[var(--brand)]" />
        </label>
        <label className="mt-4 block">
          <span className="mb-1 flex justify-between text-[0.86rem] font-semibold">
            Throttle floor <span>{d.floorPct}%</span>
          </span>
          <input type="range" min={1} max={20} value={d.floorPct} onChange={e => update(x => ({...x, floorPct: Number(e.target.value)}))} className="w-full accent-[var(--brand)]" />
        </label>
        <Button
          className="mt-5 w-full"
          onClick={() => {
            update(x => ({...x, rows: x.rows.map(r => ({...r, sync: atpOf(r) / Math.max(r.onHand, 1) < x.floorPct / 100 ? 'Throttled' : r.sync}))}));
            setRules(false);
            toast.success('Rules applied', 'SKUs under the floor are throttled on the storefront.');
          }}>
          Apply rules
        </Button>
      </Modal>
    </div>
  );
}
